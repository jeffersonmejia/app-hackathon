import { clampCameraAboveGround, clampTargetToCorridor } from './waterSceneMath';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraTourStop {
  id: string;
  label: string;
  subtitle: string;
  pos: [number, number, number];
  target: [number, number, number];
  dwellSec: number;
  travelSec: number;
}

export interface CameraTourPose {
  pos: Vec3Tuple;
  target: Vec3Tuple;
  stopIndex: number;
  stopId: string;
  label: string;
  subtitle: string;
  isDwelling: boolean;
}

/**
 * Curated cinematic auto-tour of Santo Domingo's Barrio Zaracay & Río Pove Digital Twin.
 * Starts directly at the Edificio Municipal (GAD Municipal) and glides seamlessly through
 * every major civic landmark, commercial corridor, bridges, river channel, and safe zone.
 */
export const AUTO_TOUR_STOPS: CameraTourStop[] = [
  {
    id: 'municipio',
    label: 'Edificio Municipal (GAD)',
    subtitle: 'Palacio Municipal, mural del colibrí y Plaza Cívica',
    pos: [-12.65, 5.55, 0.55],
    target: [-9.25, 4.35, -0.88],
    dwellSec: 4.5,
    travelSec: 3.4,
  },
  {
    id: 'zaracay',
    label: 'Parque Zaracay e Iglesia Matriz',
    subtitle: 'Monumento a Joaquín Zaracay, pérgola y Banco Pichincha',
    pos: [-10.25, 5.85, -0.25],
    target: [-13.45, 4.05, -0.88],
    dwellSec: 4.5,
    travelSec: 3.6,
  },
  {
    id: 'av_quito',
    label: 'Corredor Comercial Av. Quito',
    subtitle: 'Banco del Pacífico, buses Ejecutrans y semáforos inteligentes',
    pos: [-6.4, 7.2, 4.8],
    target: [-5.8, 3.3, -1.8],
    dwellSec: 4.0,
    travelSec: 3.6,
  },
  {
    id: 'puente_toachi',
    label: 'Puente Av. Río Toachi y Ribera',
    subtitle: 'Puente vehicular, Caminería Ecológica y Grand Hotel',
    pos: [2.4, 6.6, 10.1],
    target: [0.3, 1.85, 0.85],
    dwellSec: 4.8,
    travelSec: 3.8,
  },
  {
    id: 'rio_calazacon',
    label: 'Río Pove y Puente Calazacón',
    subtitle: 'Cauce principal, Barrio Zaracay Sur y Tienda TuTi',
    pos: [12.4, 7.9, 9.6],
    target: [10.6, 2.4, -1.2],
    dwellSec: 4.4,
    travelSec: 4.0,
  },
  {
    id: 'panoramica',
    label: 'Panorámica Barrio Zaracay',
    subtitle: 'Cuenca del Río Pove y refugios seguros en cota alta',
    pos: [0.0, 14.5, 22.2],
    target: [0.0, 1.4, -0.5],
    dwellSec: 4.5,
    travelSec: 4.2,
  },
];

/**
 * C²-continuous Ken Perlin smootherstep curve (0 velocity & 0 acceleration at both ends)
 * eliminating all abrupt starts, stops, or micro-jitters during camera transitions.
 */
export function smootherstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Pre-validates and clamps a camera preset or tour keyframe against terrain clearance
 * and OrbitControls minimum distance so animations ALWAYS converge cleanly with zero jitter.
 */
export function sanitizeCameraGoal(
  rawPos: readonly [number, number, number],
  rawTarget: readonly [number, number, number],
  sampleGroundY: (x: number, z: number) => number,
  minGroundClearance = 1.25,
  minOrbitDistance = 2.6,
): { pos: Vec3Tuple; target: Vec3Tuple } {
  const tGround = sampleGroundY(rawTarget[0], rawTarget[2]);
  const target = clampTargetToCorridor(rawTarget[0], rawTarget[1], rawTarget[2], tGround);

  let px = rawPos[0];
  let py = rawPos[1];
  let pz = rawPos[2];

  // Guarantee minimum distance from target so OrbitControls never fights the camera goal
  const dx = px - target.x;
  const dy = py - target.y;
  const dz = pz - target.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < minOrbitDistance) {
    const safeDist = Math.max(dist, 0.001);
    const scale = minOrbitDistance / safeDist;
    px = target.x + dx * scale;
    py = target.y + dy * scale;
    pz = target.z + dz * scale;
  }

  const pGround = sampleGroundY(px, pz);
  py = clampCameraAboveGround(py, pGround, minGroundClearance);

  return {
    pos: { x: px, y: py, z: pz },
    target,
  };
}

/**
 * Interpolates smoothly between two sanitized camera poses using C² smootherstep easing.
 */
export function interpolateCameraPose(
  startPos: Vec3Tuple,
  startTarget: Vec3Tuple,
  goalPos: Vec3Tuple,
  goalTarget: Vec3Tuple,
  rawProgress: number,
): { pos: Vec3Tuple; target: Vec3Tuple; done: boolean } {
  const clamped = Math.max(0, Math.min(1, rawProgress));
  const e = smootherstep(clamped);
  return {
    pos: {
      x: startPos.x + (goalPos.x - startPos.x) * e,
      y: startPos.y + (goalPos.y - startPos.y) * e,
      z: startPos.z + (goalPos.z - startPos.z) * e,
    },
    target: {
      x: startTarget.x + (goalTarget.x - startTarget.x) * e,
      y: startTarget.y + (goalTarget.y - startTarget.y) * e,
      z: startTarget.z + (goalTarget.z - startTarget.z) * e,
    },
    done: clamped >= 1,
  };
}

/**
 * Computes total loop duration of the guided camera tour in seconds.
 */
export function getAutoTourCycleDuration(stops: readonly CameraTourStop[] = AUTO_TOUR_STOPS): number {
  let total = 0;
  for (let i = 0; i < stops.length; i++) {
    total += stops[i].dwellSec + stops[i].travelSec;
  }
  return Math.max(1, total);
}

/**
 * Evaluates exact smooth camera position & look-at target for the Automatic Guided Tour
 * at `elapsedTourSec` (t = 0 begins cleanly at stop 0: Edificio Municipal).
 */
export function evaluateAutoTourPose(
  elapsedTourSec: number,
  stops: readonly CameraTourStop[] = AUTO_TOUR_STOPS,
): CameraTourPose {
  if (stops.length === 0) {
    return {
      pos: { x: 0, y: 14.5, z: 22.5 },
      target: { x: 0, y: 1.3, z: -0.5 },
      stopIndex: 0,
      stopId: 'panoramica',
      label: 'Panorámica',
      subtitle: '',
      isDwelling: true,
    };
  }

  const cycle = getAutoTourCycleDuration(stops);
  let t = ((elapsedTourSec % cycle) + cycle) % cycle;

  for (let i = 0; i < stops.length; i++) {
    const cur = stops[i];
    const next = stops[(i + 1) % stops.length];

    if (t < cur.dwellSec) {
      // Gentle, barely-perceptible cinematic orbit drift during dwell (zero shake!)
      const u = cur.dwellSec > 0 ? t / cur.dwellSec : 0;
      const driftAngle = Math.sin(u * Math.PI) * 0.045;
      const dx = cur.pos[0] - cur.target[0];
      const dz = cur.pos[2] - cur.target[2];
      const cosA = Math.cos(driftAngle);
      const sinA = Math.sin(driftAngle);
      return {
        pos: {
          x: cur.target[0] + dx * cosA - dz * sinA,
          y: cur.pos[1] + Math.sin(u * Math.PI) * 0.14,
          z: cur.target[2] + dx * sinA + dz * cosA,
        },
        target: { x: cur.target[0], y: cur.target[1], z: cur.target[2] },
        stopIndex: i,
        stopId: cur.id,
        label: cur.label,
        subtitle: cur.subtitle,
        isDwelling: true,
      };
    }
    t -= cur.dwellSec;

    if (t < cur.travelSec) {
      const u = cur.travelSec > 0 ? t / cur.travelSec : 1;
      const e = smootherstep(u);
      // Slight gentle arc lift mid-flight so camera clears roofs and trees gracefully
      const arcLift = Math.sin(e * Math.PI) * 1.15;
      const pos: Vec3Tuple = {
        x: cur.pos[0] + (next.pos[0] - cur.pos[0]) * e,
        y: cur.pos[1] + (next.pos[1] - cur.pos[1]) * e + arcLift,
        z: cur.pos[2] + (next.pos[2] - cur.pos[2]) * e,
      };
      const target: Vec3Tuple = {
        x: cur.target[0] + (next.target[0] - cur.target[0]) * e,
        y: cur.target[1] + (next.target[1] - cur.target[1]) * e,
        z: cur.target[2] + (next.target[2] - cur.target[2]) * e,
      };
      const showNext = u > 0.55;
      const activeStop = showNext ? next : cur;
      return {
        pos,
        target,
        stopIndex: showNext ? (i + 1) % stops.length : i,
        stopId: activeStop.id,
        label: activeStop.label,
        subtitle: activeStop.subtitle,
        isDwelling: false,
      };
    }
    t -= cur.travelSec;
  }

  const first = stops[0];
  return {
    pos: { x: first.pos[0], y: first.pos[1], z: first.pos[2] },
    target: { x: first.target[0], y: first.target[1], z: first.target[2] },
    stopIndex: 0,
    stopId: first.id,
    label: first.label,
    subtitle: first.subtitle,
    isDwelling: true,
  };
}
