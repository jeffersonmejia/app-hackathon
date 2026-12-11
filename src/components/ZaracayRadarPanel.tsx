import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Layers,
  MapPin,
  Radar,
} from 'lucide-react';
import {
  BRIDGES,
  CORRIDOR_BOUNDS,
  RIO_POVE_WAYPOINTS,
  STREET_SEGMENTS,
  type ShelterPoint,
} from '../data/santoDomingoData';
import { latLonToGrid, type TerrainModel } from '../sim/hydrology';
import type { EvacuationRouteResult } from '../sim/routing';

interface ZaracayRadarPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  terrain: TerrainModel;
  shelters: ShelterPoint[];
  selectedPoint: {
    row: number;
    col: number;
    lat: number;
    lon: number;
    label: string;
  };
  route: EvacuationRouteResult;
  riverRiseM: number;
  isFloodAlert?: boolean;
  onSelectCell: (row: number, col: number) => void;
}

// Match CORRIDOR_BOUNDS aspect ratio (dLon / dLat = 0.009613 / 0.006867 ≈ 1.40)
const WORLD_W = 350;
const WORLD_H = 250;

function project(lat: number, lon: number): { x: number; y: number } {
  const nx = (lon - CORRIDOR_BOUNDS.lonMin) / (CORRIDOR_BOUNDS.lonMax - CORRIDOR_BOUNDS.lonMin);
  const ny = (CORRIDOR_BOUNDS.latMax - lat) / (CORRIDOR_BOUNDS.latMax - CORRIDOR_BOUNDS.latMin);
  return {
    x: nx * WORLD_W,
    y: ny * WORLD_H,
  };
}

function unproject(x: number, y: number): { lat: number; lon: number } {
  const nx = Math.max(0.005, Math.min(0.995, x / WORLD_W));
  const ny = Math.max(0.005, Math.min(0.995, y / WORLD_H));
  return {
    lon: CORRIDOR_BOUNDS.lonMin + nx * (CORRIDOR_BOUNDS.lonMax - CORRIDOR_BOUNDS.lonMin),
    lat: CORRIDOR_BOUNDS.latMax - ny * (CORRIDOR_BOUNDS.latMax - CORRIDOR_BOUNDS.latMin),
  };
}

export function ZaracayRadarPanel({
  open,
  onToggleOpen,
  terrain,
  shelters,
  selectedPoint,
  route,
  riverRiseM,
  isFloodAlert = false,
  onSelectCell,
}: ZaracayRadarPanelProps) {
  const [mapMode, setMapMode] = useState<'satellite' | 'vector'>('satellite');
  const [zoomedIn, setZoomedIn] = useState(false);

  const isRedState = isFloodAlert || riverRiseM >= 1.8 || route.isStartFlooded;
  const isWarningState = !isRedState && riverRiseM >= 1.25;

  const riverPath = useMemo(() => {
    return RIO_POVE_WAYPOINTS.map(([lat, lon], idx) => {
      const p = project(lat, lon);
      return `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');
  }, []);

  const streetPaths = useMemo(() => {
    return STREET_SEGMENTS.map((street) => ({
      id: street.id,
      kind: street.kind,
      d: street.points
        .map(([lat, lon], idx) => {
          const p = project(lat, lon);
          return `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(' '),
    }));
  }, []);

  const routePath = useMemo(() => {
    if (route.path.length < 2) return '';
    return route.path
      .map((pt, idx) => {
        const p = project(pt.lat, pt.lon);
        return `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');
  }, [route.path]);

  const userPos = useMemo(
    () => project(selectedPoint.lat, selectedPoint.lon),
    [selectedPoint.lat, selectedPoint.lon],
  );

  // Square viewBox centered on the selected marker without distorting the 1.40 corridor aspect ratio
  const viewBox = useMemo(() => {
    const size = zoomedIn ? 150 : 250;
    const vx = Math.max(0, Math.min(WORLD_W - size, userPos.x - size / 2));
    const vy = Math.max(0, Math.min(WORLD_H - size, userPos.y - size / 2));
    return { vx, vy, size };
  }, [zoomedIn, userPos.x, userPos.y]);

  const handleRadarMapClick = (ev: React.MouseEvent<SVGSVGElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const svgX = viewBox.vx + ((ev.clientX - rect.left) / rect.width) * viewBox.size;
    const svgY = viewBox.vy + ((ev.clientY - rect.top) / rect.height) * viewBox.size;
    const { lat, lon } = unproject(svgX, svgY);
    const { row, col } = latLonToGrid(lat, lon, terrain.bounds);
    onSelectCell(row, col);
  };

  const riverStrokeColor = isRedState
    ? '#DC2626'
    : isWarningState
      ? '#D97706'
      : '#0284C7';
  const riverStrokeWidth = isRedState
    ? Math.min(9.5, 4.5 + riverRiseM * 1.1)
    : Math.min(6.5, 3.5 + riverRiseM * 0.75);
  const floodBandWidth = isRedState ? Math.min(30, 14 + riverRiseM * 4.2) : 14;
  const floodBandOpacity = isRedState ? Math.min(0.45, 0.24 + riverRiseM * 0.05) : isWarningState ? 0.2 : 0;

  return (
    <aside
      aria-label="Radar circular Barrio Zaracay"
      className="pointer-events-none absolute left-4 bottom-4 z-30 flex flex-col items-start gap-2"
    >
      {/* Expanded Circular iOS 27 Liquid Glass Radar Minimap */}
      {open ? (
        <div className="pointer-events-auto relative flex flex-col items-center">
          {/* Circular Liquid Glass Bezel — shifts to crimson Liquid Glass on flood alert */}
          <div
            className={`relative w-[226px] h-[226px] sm:w-[256px] sm:h-[256px] rounded-full p-2 backdrop-blur-2xl backdrop-saturate-[190%] transition-all duration-300 ${
              isRedState
                ? 'bg-rose-500/55 border border-rose-200/80 ring-4 ring-rose-500/25 shadow-[0_22px_54px_-10px_rgba(225,29,72,0.52),inset_0_1px_1px_rgba(255,255,255,0.65)]'
                : 'bg-white/48 border border-white/75 shadow-[0_22px_54px_-12px_rgba(15,23,42,0.34),inset_0_1px_1px_rgba(255,255,255,0.92),inset_0_-1px_1px_rgba(255,255,255,0.3)]'
            }`}
          >
            {/* Top Compass / Alert Indicator in Liquid Glass */}
            <span
              aria-hidden="true"
              className={`absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full text-[9.5px] font-semibold tracking-wide backdrop-blur-xl border shadow-sm transition-colors ${
                isRedState
                  ? 'bg-rose-600/90 text-white border-rose-200/80'
                  : 'bg-white/82 text-[#0B1220] border-white/85'
              }`}
            >
              {isRedState ? 'Alerta' : 'N'}
            </span>

            {/* Clipped Circular Offline / Calibrated Orthophoto & Vector Radar */}
            <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-100 ring-1 ring-black/10">
              <svg
                viewBox={`${viewBox.vx.toFixed(1)} ${viewBox.vy.toFixed(1)} ${viewBox.size} ${viewBox.size}`}
                onClick={handleRadarMapClick}
                className="w-full h-full cursor-crosshair select-none"
                role="img"
                aria-label="Radar interactivo de Barrio Zaracay y Río Pove"
              >
                {/* Base Layer: Orthophoto Satellite or Clean Cartographic Vector */}
                <rect x="0" y="0" width={WORLD_W} height={WORLD_H} fill="#EEF3F8" />
                {mapMode === 'satellite' ? (
                  <>
                    <image
                      href="/assets/zaracay_ortho.jpg"
                      x="0"
                      y="0"
                      width={WORLD_W}
                      height={WORLD_H}
                      preserveAspectRatio="none"
                    />
                    <rect
                      x="0"
                      y="0"
                      width={WORLD_W}
                      height={WORLD_H}
                      fill={isRedState ? 'rgba(220, 38, 38, 0.08)' : 'rgba(15, 23, 42, 0.06)'}
                    />
                  </>
                ) : (
                  <>
                    {/* Safe elevated north and south terraces */}
                    <path
                      d={`M0,0 L${WORLD_W},0 L${WORLD_W},66 Q215,88 92,108 L0,100 Z`}
                      fill="rgba(16, 185, 129, 0.1)"
                    />
                    <path
                      d={`M0,${WORLD_H} L${WORLD_W},${WORLD_H} L${WORLD_W},166 Q205,192 0,214 Z`}
                      fill="rgba(16, 185, 129, 0.1)"
                    />
                  </>
                )}

                {/* Street network */}
                {streetPaths.map((street) => (
                  <path
                    key={street.id}
                    d={street.d}
                    fill="none"
                    stroke={
                      mapMode === 'satellite'
                        ? street.kind === 'avenida'
                          ? 'rgba(255, 255, 255, 0.65)'
                          : 'rgba(255, 255, 255, 0.35)'
                        : street.kind === 'avenida'
                          ? '#CBD5E1'
                          : '#E2E8F0'
                    }
                    strokeWidth={street.kind === 'avenida' ? 2.6 : 1.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {/* Flood Corridor Band */}
                {floodBandOpacity > 0 && (
                  <path
                    d={riverPath}
                    fill="none"
                    stroke={isRedState ? '#EF4444' : '#F59E0B'}
                    strokeOpacity={floodBandOpacity}
                    strokeWidth={floodBandWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Río Pove Centerline */}
                <path
                  d={riverPath}
                  fill="none"
                  stroke={riverStrokeColor}
                  strokeOpacity={0.94}
                  strokeWidth={riverStrokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={riverPath}
                  fill="none"
                  stroke={isRedState ? 'rgba(254, 202, 202, 0.78)' : 'rgba(186, 230, 253, 0.68)'}
                  strokeWidth={1.3}
                  strokeDasharray="5 7"
                  strokeLinecap="round"
                />

                {/* Active Safe Evacuation Route */}
                {routePath && (
                  <>
                    <path
                      d={routePath}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity={0.85}
                      strokeWidth={5.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={routePath}
                      fill="none"
                      stroke="#059669"
                      strokeWidth={3.2}
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {/* Bridges */}
                {BRIDGES.map((bridge) => {
                  const pos = project(bridge.lat, bridge.lon);
                  const closed = isRedState && bridge.id !== 'puente_calazacon';
                  return (
                    <g key={bridge.id} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}>
                      <circle
                        r={closed ? 5.2 : 4}
                        fill={closed ? '#DC2626' : '#475569'}
                        stroke="#FFFFFF"
                        strokeWidth={1.3}
                      />
                    </g>
                  );
                })}

                {/* Safe High-Ground Shelters */}
                {shelters.map((shelter) => {
                  const pos = project(shelter.lat, shelter.lon);
                  const isTarget = route.targetShelter?.id === shelter.id;
                  return (
                    <g key={shelter.id} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}>
                      {isTarget && <circle r={11.5} fill="rgba(5, 150, 105, 0.25)" />}
                      <circle
                        r={isTarget ? 6.8 : 4.8}
                        fill={isTarget ? '#059669' : '#10B981'}
                        stroke="#FFFFFF"
                        strokeWidth={1.6}
                      />
                      {isTarget && (
                        <text
                          y={2.4}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="6.8"
                          fontWeight="700"
                        >
                          R
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Active User Marker */}
                <g transform={`translate(${userPos.x.toFixed(1)}, ${userPos.y.toFixed(1)})`}>
                  {route.isStartFlooded && (
                    <circle
                      r={16}
                      fill="rgba(239, 68, 68, 0.25)"
                      stroke="#DC2626"
                      strokeWidth={1.3}
                      strokeOpacity={0.85}
                    />
                  )}
                  <circle
                    r={11}
                    fill={route.isStartFlooded || isRedState ? 'rgba(220, 38, 38, 0.22)' : 'rgba(0, 122, 255, 0.22)'}
                  />
                  <circle r={6.4} fill="#FFFFFF" />
                  <circle r={4.4} fill={route.isStartFlooded || isRedState ? '#DC2626' : '#007AFF'} />
                </g>
              </svg>
            </div>

            {/* Compact Floating Liquid Glass Circular Controls along the Right Bezel */}
            <div className="absolute -right-2.5 top-7 z-20 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={onToggleOpen}
                title="Ocultar radar"
                aria-label="Ocultar radar Zaracay"
                className="w-8 h-8 rounded-full bg-white/78 hover:bg-white/95 backdrop-blur-xl backdrop-saturate-[180%] border border-white/80 shadow-[0_6px_16px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.95)] flex items-center justify-center text-[#0B1220] transition-all duration-150 active:scale-[0.94] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setMapMode((m) => (m === 'satellite' ? 'vector' : 'satellite'))}
                title={mapMode === 'satellite' ? 'Cambiar a mapa vectorial' : 'Cambiar a vista satélite'}
                aria-label="Cambiar capa del radar"
                className="w-8 h-8 rounded-full bg-white/78 hover:bg-white/95 backdrop-blur-xl backdrop-saturate-[180%] border border-white/80 shadow-[0_6px_16px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.95)] flex items-center justify-center text-[#007AFF] transition-all duration-150 active:scale-[0.94] cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoomedIn((z) => !z)}
                title={zoomedIn ? 'Ver corredor completo' : 'Acercar a tu marcador'}
                aria-label={zoomedIn ? 'Alejar radar' : 'Acercar radar en tu marcador'}
                className={`w-8 h-8 rounded-full backdrop-blur-xl backdrop-saturate-[180%] border shadow-[0_6px_16px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.95)] flex items-center justify-center transition-all duration-150 active:scale-[0.94] cursor-pointer ${
                  zoomedIn
                    ? 'bg-[#007AFF] text-white border-[#007AFF]'
                    : 'bg-white/78 hover:bg-white/95 text-[#0B1220] border-white/80'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Slim Bottom Liquid Glass Street Tag tucked cleanly under the circular radar */}
          <div
            className={`mt-2 px-3.5 py-1.5 rounded-full backdrop-blur-2xl backdrop-saturate-[190%] border flex items-center gap-1.5 max-w-[240px] transition-all duration-200 ${
              isRedState
                ? 'bg-rose-600/85 border-rose-200/75 text-white shadow-[0_10px_26px_rgba(225,29,72,0.38),inset_0_1px_0_rgba(255,255,255,0.45)]'
                : 'bg-white/72 border-white/75 text-[#0B1220] shadow-[0_10px_28px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.92)]'
            }`}
          >
            <MapPin
              className={`w-3 h-3 shrink-0 ${isRedState ? 'text-white' : 'text-[#007AFF]'}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold truncate">{selectedPoint.label}</span>
          </div>
        </div>
      ) : (
        /* Collapsed Bottom-Left Liquid Glass Pill Button */
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          className={`pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 backdrop-blur-2xl backdrop-saturate-[190%] border rounded-full text-xs font-semibold transition-all duration-150 active:scale-[0.97] cursor-pointer ${
            isRedState
              ? 'bg-rose-600/85 border-rose-200/75 text-white hover:bg-rose-600 shadow-[0_12px_30px_rgba(225,29,72,0.42),inset_0_1px_0_rgba(255,255,255,0.45)]'
              : 'bg-white/70 border-white/65 text-[#0B1220] hover:bg-white/85 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.9)]'
          }`}
        >
          <Radar
            className={`w-4 h-4 ${isRedState ? 'text-white' : 'text-[#007AFF]'}`}
            aria-hidden="true"
          />
          <span>{isRedState ? 'Radar · Alerta' : 'Radar'}</span>
          <ChevronRight
            className={`w-3.5 h-3.5 ${isRedState ? 'text-rose-100' : 'text-slate-600'}`}
            aria-hidden="true"
          />
        </button>
      )}
    </aside>
  );
}
