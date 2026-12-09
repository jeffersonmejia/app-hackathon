import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REAL_BUILDINGS,
  SHELTERS,
  ZARACAY_DEFAULT_POINT,
} from '../data/santoDomingoData';
import {
  buildUrbanBuildingsList,
  clampCameraAboveGround,
  clampTargetToCorridor,
  computeAtmosphereParams,
  computeWaterFlowParams,
  isVegetationRoofColor,
  packWaterDepthTextureData,
} from './waterSceneMath';
import {
  SCENARIO_PRESETS,
  classifyInamhiLitoral,
  computeHydrologySummary,
} from './inamhi';
import {
  buildSantoDomingoTerrain,
  getScenarioFloodResult,
  latLonToGrid,
  runBathtubFloodFill,
} from './hydrology';
import { findSafeEvacuationRoute } from './routing';

test('INAMHI Litoral precipitation scale classifies thresholds accurately', () => {
  assert.equal(classifyInamhiLitoral(6).level, 'bajo');
  assert.equal(classifyInamhiLitoral(14).level, 'medio');
  assert.equal(classifyInamhiLitoral(30).level, 'alto');
  assert.equal(classifyInamhiLitoral(58).level, 'muy_alto');
  assert.equal(classifyInamhiLitoral(72.3).level, 'critico');
});

test('Hydrology condition parameters increase river stage monotonically', () => {
  const normal = computeHydrologySummary(SCENARIO_PRESETS.normal.conditions);
  const moderado = computeHydrologySummary(SCENARIO_PRESETS.nino_moderado.conditions);
  const fuerte = computeHydrologySummary(SCENARIO_PRESETS.nino_fuerte.conditions);

  assert.ok(normal.riverRiseM < 1.3, `Expected normal riverRiseM < 1.3, got ${normal.riverRiseM}`);
  assert.ok(
    moderado.riverRiseM > normal.riverRiseM + 1.0,
    `Expected moderado (${moderado.riverRiseM}) > normal + 1.0`,
  );
  assert.ok(
    fuerte.riverRiseM > moderado.riverRiseM + 1.0,
    `Expected fuerte (${fuerte.riverRiseM}) > moderado + 1.0`,
  );

  // Increasing culvert blockage raises river level under identical rain
  const cleanDrain = computeHydrologySummary({
    scenarioId: 'inamhi_vivo',
    rain24hMm: 45,
    soilSaturationPct: 75,
    culvertBlockagePct: 0,
    upstreamInflowPct: 20,
  });
  const cloggedDrain = computeHydrologySummary({
    scenarioId: 'inamhi_vivo',
    rain24hMm: 45,
    soilSaturationPct: 75,
    culvertBlockagePct: 55,
    upstreamInflowPct: 20,
  });
  assert.ok(cloggedDrain.riverRiseM > cleanDrain.riverRiseM);
});

test('Bathtub flood fill stays in channel during Normal and expands realistically under El Niño', () => {
  const terrain = buildSantoDomingoTerrain();
  const normalFlood = getScenarioFloodResult(terrain, 0.85, 'normal');
  const modFlood = getScenarioFloodResult(terrain, 2.55, 'nino_moderado');
  const strongFlood = getScenarioFloodResult(terrain, 4.05, 'nino_fuerte');

  assert.ok(
    normalFlood.floodedPercent < 3.5,
    `Normal should keep water mostly in channel (<3.5%), got ${normalFlood.floodedPercent}%`,
  );
  assert.ok(
    modFlood.floodedPercent > normalFlood.floodedPercent + 3,
    `Moderado (${modFlood.floodedPercent}%) must expand over normal`,
  );
  assert.ok(
    strongFlood.floodedPercent > modFlood.floodedPercent + 5,
    `Fuerte (${strongFlood.floodedPercent}%) must expand over moderado`,
  );

  // Critical Zaracay riverside point floods under El Niño Fuerte
  const { row, col } = latLonToGrid(ZARACAY_DEFAULT_POINT.lat, ZARACAY_DEFAULT_POINT.lon);
  const strongDepth = strongFlood.depths[row * terrain.cols + col];
  assert.ok(strongDepth > 0.8, `Expected Zaracay ribera flooded > 0.8m, got ${strongDepth}`);
});

test('Safe evacuation routing finds dry shelter path avoiding flooded cells', () => {
  const terrain = buildSantoDomingoTerrain();
  const strongFlood = runBathtubFloodFill(terrain, 4.0);
  const { row, col } = latLonToGrid(ZARACAY_DEFAULT_POINT.lat, ZARACAY_DEFAULT_POINT.lon);

  const route = findSafeEvacuationRoute(terrain, strongFlood, row, col, SHELTERS);
  assert.equal(route.shelterStatus, 'seguro');
  assert.ok(route.targetShelter !== null);
  assert.ok(route.path.length > 2, 'Expected multi-step path to shelter');
  assert.ok(route.distanceM > 50);
  assert.ok(route.walkMinutes >= 1);

  // Destination shelter must be completely dry
  const endPoint = route.path[route.path.length - 1];
  assert.ok(endPoint.depthM < 0.15, `Expected dry shelter destination, got ${endPoint.depthM}`);
});

test('Urban roof filter excludes grass/canopy false positives and preserves real roofs', () => {
  assert.equal(isVegetationRoofColor(0x4a5a42), true);
  assert.equal(isVegetationRoofColor(0x3a4630), true);
  assert.equal(isVegetationRoofColor(0xa95552), false); // terracotta roof
  assert.equal(isVegetationRoofColor(0xc3cbc9), false); // light concrete roof

  const filtered = buildUrbanBuildingsList(REAL_BUILDINGS);
  assert.ok(filtered.length > 90 && filtered.length < REAL_BUILDINGS.length);
  for (const b of filtered) {
    assert.equal(isVegetationRoofColor(b.roofHex), false);
  }
});

test('Water flow parameters scale monotonically with river stage and pack RGBA depth texture properly', () => {
  const calm = computeWaterFlowParams(0.8);
  const flood = computeWaterFlowParams(4.5);
  assert.ok(flood.flowSpeed > calm.flowSpeed);
  assert.ok(flood.waveAmp > calm.waveAmp);
  assert.ok(flood.foamIntensity > calm.foamIntensity);

  const depths = new Float32Array([3.0, 0.0, 0.0, 6.0]);
  const river = new Uint8Array([1, 0, 0, 1]);
  const tex = packWaterDepthTextureData(2, 2, depths, river, 1.5);
  // Row 0 of terrain maps to texRow=1 (flipped for UV alignment)
  assert.equal(tex[(1 * 2 + 0) * 4], 128); // ~3.0 / 6.0 * 255
  assert.equal(tex[(1 * 2 + 0) * 4 + 1], 255);
  assert.equal(tex[(0 * 2 + 1) * 4], 255); // row 1 col 1 -> texRow 0 col 1
});

test('Atmosphere weather and anti-underground camera bounds behave deterministically', () => {
  const sunny = computeAtmosphereParams(8);
  const storm = computeAtmosphereParams(86);

  assert.equal(sunny.rainIntensity, 0);
  assert.equal(sunny.isSunny, true);
  assert.ok(sunny.sunVisibility > 0.9);
  assert.ok(storm.rainIntensity > 0.9);
  assert.equal(storm.isSunny, false);
  assert.ok(storm.cloudDarkness > sunny.cloudDarkness + 0.6);
  assert.ok(storm.sedimentMix > sunny.sedimentMix + 0.6);

  // Camera ground clamping prevents dipping under terrain
  assert.equal(clampCameraAboveGround(-3.5, 2.1, 1.9), 4.0);
  assert.equal(clampCameraAboveGround(12.0, 2.1, 1.9), 12.0);

  const clampedTarget = clampTargetToCorridor(28, -5, -22, 2.0);
  assert.equal(clampedTarget.x, 15.5);
  assert.equal(clampedTarget.z, -10.5);
  assert.equal(clampedTarget.y, 2.15);
});

test('Multi-lane traffic solver prevents collisions at intersections and brakes for floods', async () => {
  const {
    computeMinVehicleClearance,
    createTrafficVehicles,
    stepTrafficVehicles,
  } = await import('./trafficSim');

  // Two crossing perpendicular roads (East-West & North-South) intersecting at (0, 0)
  const roads = [
    {
      id: 'ew',
      length: 20,
      isBridge: false,
      sample: (t: number) => ({ x: (t - 0.5) * 20, z: 0, tx: 1, tz: 0 }),
    },
    {
      id: 'ns',
      length: 20,
      isBridge: false,
      sample: (t: number) => ({ x: 0, z: (t - 0.5) * 20, tx: 0, tz: 1 }),
    },
  ];

  const vehicles = createTrafficVehicles(
    [
      { id: 0, roadIdx: 0, dir: 1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: false },
      { id: 1, roadIdx: 0, dir: 1, slotIndexInLane: 1, totalInLane: 2, kind: 'bus', bodyHex: 0x0369a1, isBridge: false },
      { id: 2, roadIdx: 0, dir: -1, slotIndexInLane: 0, totalInLane: 2, kind: 'suv', bodyHex: 0xffffff, isBridge: false },
      { id: 3, roadIdx: 0, dir: -1, slotIndexInLane: 1, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: false },
      { id: 4, roadIdx: 1, dir: 1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: false },
      { id: 5, roadIdx: 1, dir: -1, slotIndexInLane: 0, totalInLane: 2, kind: 'sedan', bodyHex: 0x1d4ed8, isBridge: false },
    ],
    roads,
  );

  // Run 260 simulation ticks on dry streets -> verify vehicles stay collision-free and advance
  const initialT = vehicles.map((v) => v.t);
  for (let step = 0; step < 260; step++) {
    stepTrafficVehicles(vehicles, roads, 0.05, () => 0);
    const clearance = computeMinVehicleClearance(vehicles);
    assert.ok(
      clearance > 0.05,
      `Detected vehicle collision at step ${step}: clearance=${clearance.toFixed(3)}`,
    );
  }
  assert.ok(
    vehicles.some((v, idx) => Math.abs(v.t - initialT[idx]) > 0.05),
    'Expected traffic vehicles to keep flowing smoothly without permanent deadlock',
  );

  // Flood the street -> non-bridge vehicles smoothly brake to a halt
  for (let step = 0; step < 40; step++) {
    stepTrafficVehicles(vehicles, roads, 0.05, () => 0.85);
  }
  assert.ok(
    vehicles.every((v) => v.floodStopped && v.currentSpeedWorld < 0.05),
    'Expected vehicles to brake cleanly to a halt when street floods > 0.36m',
  );
});

test('3D street and sidewalk ribbon builder generates valid non-NaN terrain-draped geometry', async () => {
  const { buildTerrainRibbonData } = await import('./roadNetworkBuilder');
  const pts = [
    { x: -10, z: -2 },
    { x: -5, z: 0 },
    { x: 2, z: 3 },
  ];
  const sampleY = (x: number, z: number) => 2.0 + Math.sin(x * 0.2) * 0.4 + Math.cos(z * 0.3) * 0.3;
  const road = buildTerrainRibbonData(pts, 0.36, sampleY, 0.056);
  const walk = buildTerrainRibbonData(pts, 0.55, sampleY, 0.036);

  assert.ok(road.vertexCount >= 90, `Expected densely subdivided road ribbon, got ${road.vertexCount}`);
  assert.ok(road.totalLength > 12);
  assert.equal(road.positions.length, road.vertexCount * 3);
  assert.equal(road.uvs.length, road.vertexCount * 2);
  assert.ok(road.indices.length > 0);
  for (let i = 0; i < road.positions.length; i++) {
    assert.ok(Number.isFinite(road.positions[i]), `Non-finite vertex coordinate at ${i}`);
  }
  // Road center crown must sit cleanly above the sidewalk under-ribbon to prevent z-fighting
  assert.ok(road.positions[4] > walk.positions[4], 'Road crown should sit above sidewalk base');
});

test('Human scale is strictly smaller than even 1-story buildings and OBB collision guard prevents clipping', async () => {
  const {
    BUILDING_FLOOR_HEIGHT,
    PED_BASE_HEIGHT,
    PED_MAX_SCALE,
    createOBB,
    filterBuildingsOutsideCorridors,
    isPointInsideAnyObstacle,
    resolveNonCollidingPosition,
  } = await import('./collisionGuard');
  const { STREET_SEGMENTS } = await import('../data/santoDomingoData');
  const { VEHICLE_TRAFFIC_ROUTES, ZARACAY_LANDMARKS } = await import('./waterSceneMath');

  // 1. Every pedestrian must be < 45% the height of even a 1-story building
  const maxPedHeight = PED_BASE_HEIGHT * PED_MAX_SCALE;
  assert.ok(
    maxPedHeight < BUILDING_FLOOR_HEIGHT * 0.45,
    `Pedestrian height (${maxPedHeight.toFixed(3)}) must be strictly smaller than 1-story building (${BUILDING_FLOOR_HEIGHT})`,
  );

  // 2. OBB collision solver cleanly ejects any overlapping entity from a rotated building
  const rotatedBldg = createOBB('bldg_test', 2.0, -1.5, 1.2, 0.8, 0.65);
  const res = resolveNonCollidingPosition(2.05, -1.48, 0.08, [rotatedBldg]);
  assert.equal(res.collided, true);
  assert.equal(
    isPointInsideAnyObstacle(res.x, res.z, 0.075, [rotatedBldg]),
    false,
    'Resolved position must lie strictly outside the rotated building OBB',
  );

  // 3. Corridor filter strips all generic buildings blocking real roads and traffic routes
  const terrain = buildSantoDomingoTerrain();
  const project = (lat: number, lon: number) => {
    const fx = (lon - terrain.bounds.lonMin) / (terrain.bounds.lonMax - terrain.bounds.lonMin);
    const fz = (terrain.bounds.latMax - lat) / (terrain.bounds.latMax - terrain.bounds.latMin);
    return { x: (fx - 0.5) * 35.0, z: (fz - 0.5) * 25.0 };
  };

  const corridors = [
    ...STREET_SEGMENTS.map((seg, i) => ({
      id: `s_${i}`,
      halfWidth: seg.kind === 'avenida' ? 0.44 : 0.25,
      points: seg.points.map(([lat, lon]) => project(lat, lon)),
    })),
    ...VEHICLE_TRAFFIC_ROUTES.map((r) => ({
      id: r.id,
      halfWidth: 0.44,
      points: r.points.map(([lat, lon]) => project(lat, lon)),
    })),
  ];
  const landmarks = ZARACAY_LANDMARKS.map((lm) => {
    const p = project(lm.lat, lm.lon);
    return createOBB(lm.id, p.x, p.z, lm.widthM, lm.depthM, lm.yawRad);
  });
  const rawBuildings = buildUrbanBuildingsList(REAL_BUILDINGS).map((b) => ({
    ...b,
    ...project(b.lat, b.lon),
  }));
  const cleanBuildings = filterBuildingsOutsideCorridors(rawBuildings, corridors, landmarks, 0.04);
  assert.ok(cleanBuildings.length >= 40, `Expected dense urban buildings retained, got ${cleanBuildings.length}`);

  const cleanOBBs = cleanBuildings.map((b, i) =>
    createOBB(`cb_${i}`, b.x, b.z, b.widthScale, b.depthScale, b.yawRad),
  );
  // Every sampled point along every vehicle traffic lane must have zero overlap with any surviving building!
  for (const route of VEHICLE_TRAFFIC_ROUTES) {
    for (let s = 0; s < route.points.length - 1; s++) {
      const a = project(route.points[s][0], route.points[s][1]);
      const b = project(route.points[s + 1][0], route.points[s + 1][1]);
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const px = a.x + (b.x - a.x) * t;
        const pz = a.z + (b.z - a.z) * t;
        assert.equal(
          isPointInsideAnyObstacle(px, pz, 0.22, cleanOBBs),
          false,
          `Vehicle route ${route.id} segment ${s} clipped a surviving building!`,
        );
      }
    }
  }
});

test('Traffic light phases cycle cleanly and vehicles stop and wait behind RED signals', async () => {
  const {
    createTrafficVehicles,
    evaluateSignalState,
    stepTrafficVehicles,
  } = await import('./trafficSim');

  // 1. Verify full 18s cycle transitions cleanly without conflicting greens
  assert.deepEqual(evaluateSignalState(1.0, 0), { ew: 'green', ns: 'red' });
  assert.deepEqual(evaluateSignalState(8.0, 0), { ew: 'yellow', ns: 'red' });
  assert.deepEqual(evaluateSignalState(11.0, 0), { ew: 'red', ns: 'green' });
  assert.deepEqual(evaluateSignalState(17.0, 0), { ew: 'red', ns: 'yellow' });

  // 2. Vehicle on EW road approaching intersection at (0, 0) while EW light is RED (t=10..15s)
  const ewRoad = [
    {
      id: 'av_quito_test',
      length: 20,
      isBridge: false,
      axis: 'ew' as const,
      sample: (t: number) => ({ x: (t - 0.5) * 20, z: 0, tx: 1, tz: 0 }),
    },
  ];
  const signals = [{ id: 'sig_0', x: 0, z: 0, phaseOffsetSec: 0 }];
  const vehicles = createTrafficVehicles(
    [
      {
        id: 0,
        roadIdx: 0,
        dir: 1,
        slotIndexInLane: 0,
        totalInLane: 1,
        kind: 'taxi',
        bodyHex: 0xfacc15,
        isBridge: false,
      },
    ],
    ewRoad,
  );

  // Place taxi 1.3 units West of intersection (x = -1.3) heading East (+X) toward RED light
  vehicles[0].t = 0.435;
  vehicles[0].currentSpeedWorld = vehicles[0].maxSpeedWorld;

  for (let i = 0; i < 45; i++) {
    stepTrafficVehicles(vehicles, ewRoad, 0.05, () => 0, signals, 11.0);
  }
  assert.equal(vehicles[0].signalStopped, true, 'Taxi must flag signalStopped at red light');
  assert.ok(
    vehicles[0].currentSpeedWorld < 0.05,
    `Taxi should wait nearly stationary at red light, speed=${vehicles[0].currentSpeedWorld.toFixed(3)}`,
  );
  assert.ok(
    vehicles[0].x < -0.55,
    `Taxi front must stay behind stop line before intersection, got x=${vehicles[0].x.toFixed(3)}`,
  );

  // Switch light to GREEN (elapsedSec = 1.0) -> taxi accelerates cleanly through intersection
  for (let i = 0; i < 60; i++) {
    stepTrafficVehicles(vehicles, ewRoad, 0.05, () => 0, signals, 1.0);
  }
  assert.equal(vehicles[0].signalStopped, false, 'Taxi must release signalStopped on green light');
  assert.ok(
    vehicles[0].x > 0.5,
    `Taxi should cross cleanly past intersection on green light, got x=${vehicles[0].x.toFixed(3)}`,
  );
});

test('Spatial ambient zone weights, INAMHI storm thunder tiers, and new TuTi/bank landmarks validate cleanly', async () => {
  const { computeInamhiStormParams, computeSpatialZoneWeights } = await import('./ambientAudio');
  const { VEHICLE_TRAFFIC_ROUTES, ZARACAY_LANDMARKS } = await import('./waterSceneMath');
  const { createOBB, isPointInsideAnyObstacle } = await import('./collisionGuard');

  // 1. Spatial zone audio weights prioritize each respective acoustic zone
  const parkWeights = computeSpatialZoneWeights(-12.5, -0.9);
  assert.ok(
    parkWeights.parkWeight > 0.9 && parkWeights.parkWeight > parkWeights.riverWeight,
    `Expected Parque Zaracay to maximize parkWeight, got ${JSON.stringify(parkWeights)}`,
  );

  const riverWeights = computeSpatialZoneWeights(1.2, 2.1);
  assert.ok(
    riverWeights.riverWeight > 0.9 && riverWeights.riverWeight > parkWeights.riverWeight,
    `Expected Río Pove channel to maximize riverWeight, got ${JSON.stringify(riverWeights)}`,
  );

  const aveWeights = computeSpatialZoneWeights(-2.0, -5.0);
  assert.ok(
    aveWeights.avenueWeight > 0.7,
    `Expected Av. Quito arterial to have strong avenueWeight, got ${JSON.stringify(aveWeights)}`,
  );

  // 2. INAMHI Litoral storm lightning & thunder couple monotonically with rain intensity
  const dryStorm = computeInamhiStormParams(8);
  const altoStorm = computeInamhiStormParams(35);
  const muyAltoStorm = computeInamhiStormParams(60);
  const criticoStorm = computeInamhiStormParams(86);

  assert.equal(dryStorm.lightningEnabled, false);
  assert.equal(altoStorm.lightningEnabled, true);
  assert.ok(muyAltoStorm.intervalSec < altoStorm.intervalSec);
  assert.ok(criticoStorm.intervalSec < muyAltoStorm.intervalSec);
  assert.ok(criticoStorm.intensity > altoStorm.intensity);

  // 3. Both perimeter Tiendas TuTi plus Banco del Pacífico, Botica Santo Domingo & Banco Guayaquil exist and clear all traffic lanes
  const requiredIds = [
    'tuti_calazacon',
    'tuti_29_mayo',
    'banco_pacifico_quito',
    'botica_sto_domingo',
    'banco_guayaquil_pio_xii',
  ];
  for (const id of requiredIds) {
    assert.ok(
      ZARACAY_LANDMARKS.some((lm) => lm.id === id),
      `Missing real-world landmark: ${id}`,
    );
  }

  const terrain = buildSantoDomingoTerrain();
  const project = (lat: number, lon: number) => {
    const fx = (lon - terrain.bounds.lonMin) / (terrain.bounds.lonMax - terrain.bounds.lonMin);
    const fz = (terrain.bounds.latMax - lat) / (terrain.bounds.latMax - terrain.bounds.latMin);
    return { x: (fx - 0.5) * 35.0, z: (fz - 0.5) * 25.0 };
  };

  const newLandmarkOBBs = ZARACAY_LANDMARKS.filter((lm) => requiredIds.includes(lm.id)).map((lm) => {
    const p = project(lm.lat, lm.lon);
    return createOBB(lm.id, p.x, p.z, lm.widthM, lm.depthM, lm.yawRad);
  });

  for (const route of VEHICLE_TRAFFIC_ROUTES) {
    for (let s = 0; s < route.points.length - 1; s++) {
      const a = project(route.points[s][0], route.points[s][1]);
      const b = project(route.points[s + 1][0], route.points[s + 1][1]);
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const px = a.x + (b.x - a.x) * t;
        const pz = a.z + (b.z - a.z) * t;
        assert.equal(
          isPointInsideAnyObstacle(px, pz, 0.18, newLandmarkOBBs),
          false,
          `Vehicle route ${route.id} segment ${s} overlapped one of the new landmarks!`,
        );
      }
    }
  }
});





