export interface WorldPointXZ {
  x: number;
  z: number;
}

export interface SolidObstacle2D {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cosY: number;
  sinY: number;
}

export interface RoadCorridor2D {
  id: string;
  halfWidth: number;
  points: WorldPointXZ[];
}

// Calibrated real-world architectural & human proportions (1 world unit ≈ 30.5 m visual diorama scale)
// Guarantees every NPC is strictly shorter than even a 1-story house (< 40% of 1-floor building height)
export const BUILDING_FLOOR_HEIGHT = 0.34;
export const PED_BASE_HEIGHT = 0.285;
export const PED_MIN_SCALE = 0.40;
export const PED_MAX_SCALE = 0.47;
export const VEHICLE_SCALE = 0.78;

/**
 * Creates a 2D oriented bounding box (OBB) matching a Three.js mesh rotated by yawRad around +Y.
 */
export function createOBB(
  id: string,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  yawRad = 0,
): SolidObstacle2D {
  return {
    id,
    cx,
    cz,
    halfW: Math.max(0.02, width * 0.5),
    halfD: Math.max(0.02, depth * 0.5),
    cosY: Math.cos(yawRad),
    sinY: Math.sin(yawRad),
  };
}

/**
 * Minimum Euclidean distance in XZ from point (px, pz) to segment AB.
 */
export function pointToSegmentDistanceXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-9) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return Math.hypot(px - cx, pz - cz);
}

/**
 * Signed clearance from a point (x, z) with radius r to an OBB.
 * Returns < 0 if overlapping, >= 0 if separated.
 */
export function signedClearancePointToOBB(
  x: number,
  z: number,
  radius: number,
  box: SolidObstacle2D,
): number {
  const dx = x - box.cx;
  const dz = z - box.cz;
  // Transform world delta into OBB local frame (inverse of Three.js Ry(yaw))
  const lx = dx * box.cosY - dz * box.sinY;
  const lz = dx * box.sinY + dz * box.cosY;

  const qx = Math.abs(lx) - box.halfW;
  const qz = Math.abs(lz) - box.halfD;

  if (qx <= 0 && qz <= 0) {
    // Strictly inside OBB: negative penetration depth
    return Math.max(qx, qz) - radius;
  }
  const outsideDist = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  return outsideDist - radius;
}

/**
 * Checks whether a circular footprint (x, z, radius) overlaps ANY solid obstacle in the list.
 */
export function isPointInsideAnyObstacle(
  x: number,
  z: number,
  radius: number,
  obstacles: readonly SolidObstacle2D[],
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    if (signedClearancePointToOBB(x, z, radius, obstacles[i]) < 0) {
      return true;
    }
  }
  return false;
}

/**
 * Iteratively resolves any overlap between an entity (pedestrian or vehicle) and all solid OBB obstacles,
 * pushing it smoothly outside the nearest building/planter face so it NEVER clips through walls.
 */
export function resolveNonCollidingPosition(
  x: number,
  z: number,
  radius: number,
  obstacles: readonly SolidObstacle2D[],
  maxPasses = 4,
): { x: number; z: number; collided: boolean } {
  let px = x;
  let pz = z;
  let collided = false;

  for (let pass = 0; pass < maxPasses; pass++) {
    let movedThisPass = false;
    for (let i = 0; i < obstacles.length; i++) {
      const box = obstacles[i];
      const dx = px - box.cx;
      const dz = pz - box.cz;
      // Local coordinates inside OBB
      const lx = dx * box.cosY - dz * box.sinY;
      const lz = dx * box.sinY + dz * box.cosY;

      const clampedX = Math.max(-box.halfW, Math.min(box.halfW, lx));
      const clampedZ = Math.max(-box.halfD, Math.min(box.halfD, lz));
      const diffX = lx - clampedX;
      const diffZ = lz - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq >= radius * radius) continue;

      collided = true;
      movedThisPass = true;
      let pushLocalX = 0;
      let pushLocalZ = 0;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist + 0.008;
        pushLocalX = (diffX / dist) * push;
        pushLocalZ = (diffZ / dist) * push;
      } else {
        // Center is strictly inside OBB: eject through nearest face
        const penX = box.halfW - Math.abs(lx);
        const penZ = box.halfD - Math.abs(lz);
        if (penX < penZ) {
          pushLocalX = (lx >= 0 ? 1 : -1) * (penX + radius + 0.012);
        } else {
          pushLocalZ = (lz >= 0 ? 1 : -1) * (penZ + radius + 0.012);
        }
      }

      // Rotate local push vector back to world XZ (Three.js Ry(yaw))
      px += pushLocalX * box.cosY + pushLocalZ * box.sinY;
      pz += -pushLocalX * box.sinY + pushLocalZ * box.cosY;
    }
    if (!movedThisPass) break;
  }

  return { x: px, z: pz, collided };
}

/**
 * Filters generic urban buildings so ZERO buildings overlap any 3D road corridor,
 * concrete sidewalk, bridge span, or handcrafted landmark footprint.
 */
export function filterBuildingsOutsideCorridors<
  T extends { x: number; z: number; widthScale: number; depthScale: number; yawRad: number },
>(
  buildings: readonly T[],
  roadCorridors: readonly RoadCorridor2D[],
  reservedObstacles: readonly SolidObstacle2D[],
  extraRoadMargin = 0.05,
): T[] {
  const out: T[] = [];

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const bHalfExtent = Math.max(b.widthScale, b.depthScale) * 0.46;

    // 1. Check clearance from every road & sidewalk corridor
    let blocksRoad = false;
    for (let r = 0; r < roadCorridors.length && !blocksRoad; r++) {
      const road = roadCorridors[r];
      const minClearance = road.halfWidth + bHalfExtent + extraRoadMargin;
      for (let s = 0; s < road.points.length - 1; s++) {
        const a = road.points[s];
        const c = road.points[s + 1];
        const d = pointToSegmentDistanceXZ(b.x, b.z, a.x, a.z, c.x, c.z);
        if (d < minClearance) {
          blocksRoad = true;
          break;
        }
      }
    }
    if (blocksRoad) continue;

    // 2. Check clearance from reserved landmark & bridge OBB footprints
    if (isPointInsideAnyObstacle(b.x, b.z, bHalfExtent + 0.04, reservedObstacles)) {
      continue;
    }

    out.push(b);
  }

  return out;
}
