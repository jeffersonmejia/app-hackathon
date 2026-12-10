export type ScenarioId = 'normal' | 'nino_moderado' | 'nino_fuerte' | 'inamhi_vivo';

export type InamhiAlertLevel = 'bajo' | 'medio' | 'alto' | 'muy_alto' | 'critico';

export interface InamhiTierInfo {
  level: InamhiAlertLevel;
  label: string;
  rangeLabel: string;
  advisory: string;
  badgeClasses: string;
  accentHex: string;
}

export interface SimulationConditions {
  scenarioId: ScenarioId;
  rain24hMm: number;
  hourlyRainfallMm?: number[];
  soilSaturationPct: number;
  culvertBlockagePct: number;
  upstreamInflowPct: number;
}

export interface HydrologySummary {
  inamhi: InamhiTierInfo;
  runoffCoeff: number;
  blockageMultiplier: number;
  effectiveRainMm: number;
  curveNumber: number;
  runoffVolumeM3: number;
  peakDischargeM3s: number;
  riverRiseM: number;
}

export interface HydraulicGeometry {
  drainageAreaM2: number;
  channelLengthM: number;
  channelSlope: number;
  channelBottomWidthM: number;
}

export const SCENARIO_PRESETS: Record<
  Exclude<ScenarioId, 'inamhi_vivo'>,
  {
    label: string;
    shortLabel: string;
    description: string;
    conditions: SimulationConditions;
  }
> = {
  normal: {
    label: 'Normal',
    shortLabel: 'Normal',
    description: 'Caudal contenido dentro del cauce del Río Pove.',
    conditions: {
      scenarioId: 'normal',
      rain24hMm: 8,
      soilSaturationPct: 35,
      culvertBlockagePct: 5,
      upstreamInflowPct: 5,
    },
  },
  nino_moderado: {
    label: 'El Niño moderado',
    shortLabel: 'El Niño Mod.',
    description: 'Desbordamiento en riberas bajas de Zaracay y Marina Peñaherrera.',
    conditions: {
      scenarioId: 'nino_moderado',
      rain24hMm: 38,
      soilSaturationPct: 70,
      culvertBlockagePct: 25,
      upstreamInflowPct: 20,
    },
  },
  nino_fuerte: {
    label: 'El Niño fuerte',
    shortLabel: 'El Niño Fuerte',
    description: 'Crecida extrema con saturación de suelo y taponamiento de ductos.',
    conditions: {
      scenarioId: 'nino_fuerte',
      rain24hMm: 86,
      soilSaturationPct: 90,
      culvertBlockagePct: 45,
      upstreamInflowPct: 40,
    },
  },
};

/**
 * Categorizes scenario rainfall using reference ranges for the Litoral region.
 * These labels do not claim to reproduce a live or official INAMHI warning.
 */
export function classifyInamhiLitoral(rain24hMm: number): InamhiTierInfo {
  if (rain24hMm > 70) {
    return {
      level: 'critico',
      label: 'Crítico (referencia Litoral)',
      rangeLabel: '> 70 mm / 24h',
      advisory: 'Rango muy intenso en el escenario. Consulta las alertas oficiales y no uses esta categoría como aviso de evacuación.',
      badgeClasses: 'text-rose-700 bg-rose-50 border-rose-200',
      accentHex: '#be123c',
    };
  }
  if (rain24hMm >= 42) {
    return {
      level: 'muy_alto',
      label: 'Muy alto (referencia Litoral)',
      rangeLabel: '42 – 70 mm / 24h',
      advisory: 'Rango alto en el escenario. La app no determina por sí sola si corresponde evacuar; sigue las indicaciones oficiales.',
      badgeClasses: 'text-orange-700 bg-orange-50 border-orange-200',
      accentHex: '#c2410c',
    };
  }
  if (rain24hMm >= 19) {
    return {
      level: 'alto',
      label: 'Alto (referencia Litoral)',
      rangeLabel: '19 – 41 mm / 24h',
      advisory: 'Rango de lluvia elevado en el escenario. Verifica avisos oficiales y condiciones observadas en tu sector.',
      badgeClasses: 'text-amber-700 bg-amber-50 border-amber-200',
      accentHex: '#b45309',
    };
  }
  if (rain24hMm >= 10) {
    return {
      level: 'medio',
      label: 'Medio (referencia Litoral)',
      rangeLabel: '10 – 18 mm / 24h',
      advisory: 'Rango intermedio en el escenario; no representa una alerta meteorológica oficial.',
      badgeClasses: 'text-sky-700 bg-sky-50 border-sky-200',
      accentHex: '#0369a1',
    };
  }
  return {
    level: 'bajo',
    label: 'Bajo (referencia Litoral)',
    rangeLabel: '< 10 mm / 24h',
    advisory: 'Rango bajo en el escenario. No descarta peligros locales ni reemplaza los avisos oficiales.',
    badgeClasses: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    accentHex: '#047857',
  };
}

/**
 * Event runoff from the NRCS/SCS Curve Number equation, followed by a Manning
 * normal-depth estimate for a simplified channel cross-section.
 * Land-cover fraction, channel section and catchment boundary remain assumptions.
 */
export function computeHydrologySummary(
  conditions: SimulationConditions,
  geometry: HydraulicGeometry = {
    drainageAreaM2: 820_000,
    channelLengthM: 1_700,
    channelSlope: 0.018,
    channelBottomWidthM: 12,
  },
): HydrologySummary {
  const rain = Math.max(0, Math.min(140, conditions.rain24hMm));
  const sat = Math.max(20, Math.min(95, conditions.soilSaturationPct));
  const block = Math.max(0, Math.min(60, conditions.culvertBlockagePct));
  const upstream = Math.max(0, Math.min(50, conditions.upstreamInflowPct));
  const soilCurveNumber = 68 + sat * 0.21;
  const imperviousShare = 0.3;
  const curveNumber = imperviousShare * 98 + (1 - imperviousShare) * soilCurveNumber;
  const retentionMm = (25_400 / curveNumber) - 254;
  const initialLossMm = 0.2 * retentionMm;
  const runoffDepthFor = (rainMm: number) =>
    rainMm <= initialLossMm
      ? 0
      : ((rainMm - initialLossMm) ** 2) / (rainMm + 0.8 * retentionMm);

  const profile = normalizeHourlyRainfall(conditions.hourlyRainfallMm, rain);
  let cumulativeRain = 0;
  let cumulativeRunoff = 0;
  let peakHourlyRunoffMm = 0;
  for (const hourRain of profile) {
    cumulativeRain += hourRain;
    const nextRunoff = runoffDepthFor(cumulativeRain);
    peakHourlyRunoffMm = Math.max(peakHourlyRunoffMm, nextRunoff - cumulativeRunoff);
    cumulativeRunoff = nextRunoff;
  }

  const effectiveRainMm = cumulativeRunoff;
  const runoffCoeff = rain > 0 ? effectiveRainMm / rain : 0;
  const runoffVolumeM3 = (effectiveRainMm / 1000) * geometry.drainageAreaM2;
  // Blocked drainage raises local water retention; the same assumed blockage factor
  // is used here as a conveyance reduction until mapped culvert capacities are available.
  const blockageMultiplier = 1 / Math.max(0.4, 1 - (block / 100) * 0.75);
  const peakDischargeM3s =
    ((peakHourlyRunoffMm / 1000) * geometry.drainageAreaM2 * (1 + upstream / 100) * blockageMultiplier) /
    3600;
  const riverRiseM = manningNormalDepth(
    peakDischargeM3s,
    geometry.channelBottomWidthM,
    geometry.channelSlope,
  );

  return {
    inamhi: classifyInamhiLitoral(rain),
    runoffCoeff: Math.round(runoffCoeff * 100) / 100,
    blockageMultiplier: Math.round(blockageMultiplier * 100) / 100,
    effectiveRainMm: Math.round(effectiveRainMm * 10) / 10,
    curveNumber: Math.round(curveNumber * 10) / 10,
    runoffVolumeM3: Math.round(runoffVolumeM3),
    peakDischargeM3s: Math.round(peakDischargeM3s * 100) / 100,
    riverRiseM,
  };
}

function normalizeHourlyRainfall(hourly: number[] | undefined, totalMm: number): number[] {
  if (totalMm <= 0) return new Array(24).fill(0);
  if (!hourly || hourly.length === 0 || hourly.some((value) => !Number.isFinite(value) || value < 0)) {
    return new Array(24).fill(totalMm / 24);
  }
  const safe = hourly.slice(0, 24);
  while (safe.length < 24) safe.push(0);
  const sum = safe.reduce((total, value) => total + value, 0);
  return sum > 0 ? safe.map((value) => value * (totalMm / sum)) : new Array(24).fill(totalMm / 24);
}

function manningNormalDepth(dischargeM3s: number, bottomWidthM: number, slope: number): number {
  if (dischargeM3s <= 0) return 0;
  const n = 0.04;
  const sideSlope = 1.5;
  const frictionSlope = Math.max(0.0005, Math.min(0.1, slope));
  const capacityAt = (depth: number) => {
    const area = bottomWidthM * depth + sideSlope * depth * depth;
    const wettedPerimeter = bottomWidthM + 2 * depth * Math.sqrt(1 + sideSlope * sideSlope);
    const hydraulicRadius = area / Math.max(0.01, wettedPerimeter);
    return (1 / n) * area * hydraulicRadius ** (2 / 3) * Math.sqrt(frictionSlope);
  };
  let low = 0;
  let high = 8;
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    if (capacityAt(mid) < dischargeM3s) low = mid;
    else high = mid;
  }
  return Math.round(((low + high) / 2) * 100) / 100;
}

export function buildConditionsFromWeatherDay(
  rain24hMm: number,
  soilMoisturePct: number,
  culvertBlockagePct = 25,
  upstreamInflowPct = 25,
  hourlyRainfallMm?: number[],
): SimulationConditions {
  return {
    scenarioId: 'inamhi_vivo',
    rain24hMm: Math.round(rain24hMm * 10) / 10,
    hourlyRainfallMm,
    soilSaturationPct: Math.max(30, Math.min(95, Math.round(soilMoisturePct))),
    culvertBlockagePct,
    upstreamInflowPct,
  };
}
