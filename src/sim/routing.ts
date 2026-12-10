import { BRIDGES, ShelterPoint } from '../data/santoDomingoData';
import { FloodSimulationResult, TerrainModel, gridToLatLon, latLonToGrid } from './hydrology';

export interface RouteCoordinate {
  row: number;
  col: number;
  lat: number;
  lon: number;
  elevation: number;
  depthM: number;
}

export interface EvacuationRouteResult {
  targetShelter: ShelterPoint | null;
  shelterStatus: 'candidato_alcanzable' | 'sin_refugio_seco' | 'ruta_no_disponible';
  startDepthM: number;
  startElevationM: number;
  isStartFlooded: boolean;
  path: RouteCoordinate[];
  distanceM: number;
  walkMinutes: number;
  streetsUsed: string[];
  maxRouteDepthM: number;
}

// Physical cell spacing for Barrio Zaracay corridor (~1,070m / 47 cols = ~23m, ~763m / 47 rows = ~16m)
const CELL_METERS_X = 23;
const CELL_METERS_Y = 16;
const WALK_SPEED_M_PER_MIN = 70; // ~4.2 km/h brisk evacuation walk
const BRIDGE_CLEARANCE_M = 125;

function distanceMeters(latA: number, lonA: number, latB: number, lonB: number): number {
  const meanLat = ((latA + latB) / 2) * Math.PI / 180;
  return Math.hypot((latA - latB) * 111_320, (lonA - lonB) * 111_320 * Math.cos(meanLat));
}

function isNearMappedBridge(lat: number, lon: number): boolean {
  return BRIDGES.some((bridge) => distanceMeters(lat, lon, bridge.lat, bridge.lon) < BRIDGE_CLEARANCE_M);
}

export function findSafeEvacuationRoute(
  terrain: TerrainModel,
  flood: FloodSimulationResult,
  startRow: number,
  startCol: number,
  shelters: ShelterPoint[],
): EvacuationRouteResult {
  const { rows, cols, elevations, riverMask, streetMask, streetNames } = terrain;
  const r0 = Math.max(0, Math.min(rows - 1, Math.round(startRow)));
  const c0 = Math.max(0, Math.min(cols - 1, Math.round(startCol)));
  const startIdx = r0 * cols + c0;
  const startDepthM = Math.round(flood.depths[startIdx] * 100) / 100;
  const startElevationM = Math.round(elevations[startIdx] * 10) / 10;
  const isStartFlooded = startDepthM >= 0.15;

  // Keep only dry candidate sites away from mapped bridge approaches. This is
  // a conservative demo filter, not a certified structural safety radius.
  const shelterCells = shelters
    .map((shelter) => {
      const { row, col } = latLonToGrid(shelter.lat, shelter.lon, terrain.bounds, rows, cols);
      const idx = row * cols + col;
      return {
        shelter,
        row,
        col,
        idx,
        depth: flood.depths[idx],
      };
    })
    .filter((s) => s.depth < 0.15 && riverMask[s.idx] === 0 && !isNearMappedBridge(s.shelter.lat, s.shelter.lon));

  if (shelterCells.length === 0) {
    return {
      targetShelter: null,
      shelterStatus: 'sin_refugio_seco',
      startDepthM,
      startElevationM,
      isStartFlooded,
      path: [],
      distanceM: 0,
      walkMinutes: 0,
      streetsUsed: [],
      maxRouteDepthM: startDepthM,
    };
  }

  // Dijkstra multi-target from startCell to find nearest reachable dry shelter avoiding flooded cells
  const total = rows * cols;
  const dist = new Float64Array(total).fill(Infinity);
  const parent = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  const shelterIndexMap = new Map<number, (typeof shelterCells)[number]>();
  for (const sc of shelterCells) {
    shelterIndexMap.set(sc.idx, sc);
  }

  dist[startIdx] = 0;

  // Min-heap array [cost, cellIdx]
  const heap: [number, number][] = [[0, startIdx]];
  const pushHeap = (cost: number, idx: number) => {
    heap.push([cost, idx]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  };
  const popHeap = (): [number, number] | undefined => {
    if (heap.length === 0) return undefined;
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const n = heap.length;
      while (true) {
        let smallest = i;
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        if (l < n && heap[l][0] < heap[smallest][0]) smallest = l;
        if (r < n && heap[r][0] < heap[smallest][0]) smallest = r;
        if (smallest === i) break;
        const tmp = heap[i];
        heap[i] = heap[smallest];
        heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  const dirs = [
    [-1, 0, CELL_METERS_Y],
    [1, 0, CELL_METERS_Y],
    [0, -1, CELL_METERS_X],
    [0, 1, CELL_METERS_X],
    [-1, -1, Math.hypot(CELL_METERS_X, CELL_METERS_Y)],
    [-1, 1, Math.hypot(CELL_METERS_X, CELL_METERS_Y)],
    [1, -1, Math.hypot(CELL_METERS_X, CELL_METERS_Y)],
    [1, 1, Math.hypot(CELL_METERS_X, CELL_METERS_Y)],
  ];

  let reachedTarget: (typeof shelterCells)[number] | null = null;

  while (heap.length > 0) {
    const popped = popHeap();
    if (!popped) break;
    const [currCost, u] = popped;
    if (visited[u]) continue;
    visited[u] = 1;

    const hitShelter = shelterIndexMap.get(u);
    if (hitShelter) {
      reachedTarget = hitShelter;
      break;
    }

    const r = Math.floor(u / cols);
    const c = u % cols;
    const currDepth = flood.depths[u];

    for (let d = 0; d < dirs.length; d++) {
      const nr = r + dirs[d][0];
      const nc = c + dirs[d][1];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const v = nr * cols + nc;
      if (visited[v]) continue;

      // No crossing is recommended: bridge condition/clearance has not been verified.
      if (riverMask[v] === 1 && riverMask[u] === 0) continue;

      const nextDepth = flood.depths[v];
      // Strict flood avoidance once on dry land (<0.25m).
      // When escaping a flooded origin, strongly penalize deep water while still allowing exit through adjacent street/bank cells.
      if (currDepth < 0.25) {
        if (nextDepth >= 0.25) continue;
      } else if (nextDepth > startDepthM + 1.25 && nextDepth > currDepth + 0.45) {
        continue;
      }

      const streetMultiplier = streetMask[v] === 1 ? 0.72 : 1.15;
      const wetPenalty = nextDepth >= 0.25 ? 25 + nextDepth * 40 : nextDepth > 0.05 ? 1 + nextDepth * 6 : 1;
      const stepCost = dirs[d][2] * streetMultiplier * wetPenalty;
      const newCost = currCost + stepCost;

      if (newCost < dist[v]) {
        dist[v] = newCost;
        parent[v] = u;
        pushHeap(newCost, v);
      }
    }
  }

  if (!reachedTarget) {
    return {
      targetShelter: null,
      shelterStatus: 'ruta_no_disponible',
      startDepthM,
      startElevationM,
      isStartFlooded,
      path: [],
      distanceM: 0,
      walkMinutes: 0,
      streetsUsed: [],
      maxRouteDepthM: startDepthM,
    };
  }

  // Reconstruct path
  const indices: number[] = [];
  let trace = reachedTarget.idx;
  while (trace !== -1) {
    indices.push(trace);
    trace = parent[trace];
  }
  indices.reverse();

  let distanceM = 0;
  let maxRouteDepthM = 0;
  const streetsSet = new Set<string>();
  const path: RouteCoordinate[] = [];

  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i];
    const rr = Math.floor(idx / cols);
    const cc = idx % cols;
    const { lat, lon } = gridToLatLon(rr, cc, terrain.bounds, rows, cols);
    const depthM = Math.round(flood.depths[idx] * 100) / 100;
    if (depthM > maxRouteDepthM) maxRouteDepthM = depthM;
    const sName = streetNames[idx];
    if (sName) streetsSet.add(sName);

    if (i > 0) {
      const prevIdx = indices[i - 1];
      const pr = Math.floor(prevIdx / cols);
      const pc = prevIdx % cols;
      distanceM += Math.hypot((rr - pr) * CELL_METERS_Y, (cc - pc) * CELL_METERS_X);
    }

    path.push({
      row: rr,
      col: cc,
      lat,
      lon,
      elevation: Math.round(elevations[idx] * 10) / 10,
      depthM,
    });
  }

  const roundedDist = Math.max(40, Math.round(distanceM));
  const walkMinutes = Math.max(1, Math.round(roundedDist / WALK_SPEED_M_PER_MIN));
  const streetsUsed =
    streetsSet.size > 0
      ? Array.from(streetsSet)
      : ['Vías barriales locales hacia cota alta'];

  return {
    targetShelter: reachedTarget.shelter,
    shelterStatus: 'candidato_alcanzable',
    startDepthM,
    startElevationM,
    isStartFlooded,
    path,
    distanceM: roundedDist,
    walkMinutes,
    streetsUsed,
    maxRouteDepthM,
  };
}
