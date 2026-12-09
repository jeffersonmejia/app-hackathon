import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BRIDGES,
  REAL_BUILDINGS,
  REAL_TREES,
  RIO_POVE_WAYPOINTS,
  STREET_SEGMENTS,
  ShelterPoint,
} from '../data/santoDomingoData';
import { FloodSimulationResult, TerrainModel } from '../sim/hydrology';
import { EvacuationRouteResult } from '../sim/routing';
import {
  MovingRouteSpec,
  PEDESTRIAN_WALK_PATHS,
  VEHICLE_TRAFFIC_ROUTES,
  ZARACAY_LANDMARKS,
  buildUrbanBuildingsList,
  clampCameraAboveGround,
  clampTargetToCorridor,
  computeAtmosphereParams,
  computeWaterFlowParams,
  packWaterDepthTextureData,
} from '../sim/waterSceneMath';
import {
  TrafficInitConfig,
  TrafficRoadPath,
  TrafficSignalIntersection,
  VehicleKind,
  createTrafficVehicles,
  evaluateSignalState,
  stepTrafficVehicles,
} from '../sim/trafficSim';
import { createZaracayTextureBundle, ZaracayTextureBundle } from '../sim/proceduralTextures';
import { computeInamhiStormParams } from '../sim/ambientAudio';
import {
  PedestrianRig,
  TrafficLightRig,
  VehicleRig,
  buildDetailedBridgeGroup,
  buildDetailedLandmarkGroup,
  buildEcologicalBoardwalkGroup,
  buildGranizadoTentStandGroup,
  buildSeatedUrbanCharacterGroup,
  buildStreetVendorGroup,
  buildTrafficLightGroup,
  buildTropicalPalmGroup,
  createRealisticPedestrianRig,
  createRealisticVehicleRig,
} from '../sim/proceduralModels';
import { buildDetailedRoadNetworkGroup } from '../sim/roadNetworkBuilder';
import {
  BUILDING_FLOOR_HEIGHT,
  PED_MAX_SCALE,
  PED_MIN_SCALE,
  RoadCorridor2D,
  SolidObstacle2D,
  VEHICLE_SCALE,
  createOBB,
  filterBuildingsOutsideCorridors,
  resolveNonCollidingPosition,
} from '../sim/collisionGuard';

export type CameraPresetId = 'panoramica' | 'zaracay' | 'municipio' | 'puente' | 'cenital';

interface TerrainViewport3DProps {
  terrain: TerrainModel;
  flood: FloodSimulationResult;
  riverRiseM: number;
  rain24hMm: number;
  shelters: ShelterPoint[];
  selectedPoint: { row: number; col: number; label: string };
  route: EvacuationRouteResult;
  onSelectCell: (row: number, col: number) => void;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  onCameraZoneChange?: (pos: { x: number; z: number }) => void;
  onThunderStrike?: (intensity: number, delaySec: number) => void;
}

interface ProjectedLabel {
  id: string;
  text: string;
  kind: 'shelter' | 'user';
  x: number;
  y: number;
  visible: boolean;
}

interface FlowParticleSeed {
  t: number;
  lateralNorm: number;
  speedMul: number;
  lengthScale: number;
  phase: number;
}

interface VolumetricCloudPuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  ox: number;
  oy: number;
  oz: number;
  baseScaleW: number;
  baseScaleH: number;
  speed: number;
  isShadowBase: boolean;
  phase: number;
}

interface RainDropSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  scale: number;
}

interface SplashRingSeed {
  x: number;
  z: number;
  phase: number;
  speed: number;
}

interface PedestrianAgent {
  curveIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  lateralOffset: number;
  phase: number;
  scale: number;
  closed: boolean;
  isBridge: boolean;
  rig: PedestrianRig;
}

interface TrafficLightPoleNode {
  rig: TrafficLightRig;
  axis: 'ew' | 'ns';
  phaseOffsetSec: number;
}

// 1.40:1 aspect ratio matching 1792x1280 Esri World Imagery orthophoto
const WORLD_WIDTH = 35.0;
const WORLD_DEPTH = 25.0;
const ELEV_SCALE = 0.17;
const TERRAIN_SEGMENTS = 95;
const WATER_SEGMENTS_X = 127;
const WATER_SEGMENTS_Z = 95;
const FLOW_PARTICLE_COUNT = 260;
const BOULDER_COUNT = 150;
const CLOUD_CLUSTER_COUNT = 22;
const PUFFS_PER_CLOUD = 4;
const RAIN_COUNT = 2200;
const SPLASH_COUNT = 160;
const PEDESTRIAN_COUNT = 54;

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  panoramica: { pos: [0, 14.5, 22.5], target: [0, 1.3, -0.5] },
  zaracay: { pos: [-10.55, 5.25, -0.35], target: [-13.45, 3.92, -0.88] },
  municipio: { pos: [-13.85, 4.95, 0.05], target: [-9.25, 4.55, -0.95] },
  puente: { pos: [2.2, 6.4, 10.2], target: [0.3, 1.5, 0.8] },
  cenital: { pos: [0, 29.0, 0.2], target: [0, 1.2, 0] },
};

// Pre-allocated scratch math helpers outside the render loop (zero GC churn)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _colorB = new THREE.Color();
const _curvePt = new THREE.Vector3();
const _curveTan = new THREE.Vector3();
const _lateralDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _fogDay = new THREE.Color(0xcde2f3);
const _fogRain = new THREE.Color(0x7c8a98);
const _cloudDayCrown = new THREE.Color(0xfffdf8);
const _cloudDayBase = new THREE.Color(0xd5e3f2);
const _cloudStormCrown = new THREE.Color(0x64748b);
const _cloudStormBase = new THREE.Color(0x3a4756);

// Palms along Av. Quito boulevard median & Santo Domingo plazas
const PALM_LOCATIONS: [number, number, number][] = [
  [-0.25496, -79.16805, 1.1],
  [-0.25474, -79.1674, 1.05],
  [-0.25418, -79.1667, 1.15],
  [-0.25364, -79.1660, 1.0],
  [-0.25298, -79.1652, 1.1],
  [-0.25236, -79.1645, 1.05],
  [-0.25488, -79.16585, 1.05],
  [-0.25462, -79.16555, 1.0],
  [-0.2568, -79.1627, 1.15],
];

function gridToWorld(row: number, col: number, rows: number, cols: number): { x: number; z: number } {
  return {
    x: (col / (cols - 1) - 0.5) * WORLD_WIDTH,
    z: (row / (rows - 1) - 0.5) * WORLD_DEPTH,
  };
}

function worldToGrid(x: number, z: number, rows: number, cols: number): { row: number; col: number } {
  const col = Math.round((x / WORLD_WIDTH + 0.5) * (cols - 1));
  const row = Math.round((z / WORLD_DEPTH + 0.5) * (rows - 1));
  return {
    row: Math.max(0, Math.min(rows - 1, row)),
    col: Math.max(0, Math.min(cols - 1, col)),
  };
}

function elevToWorldY(elev: number, minElev: number): number {
  return (elev - minElev) * ELEV_SCALE;
}

function bilinearSampleGrid(grid: ArrayLike<number>, rows: number, cols: number, fx: number, fz: number): number {
  const fCol = Math.max(0, Math.min(cols - 1, fx * (cols - 1)));
  const fRow = Math.max(0, Math.min(rows - 1, fz * (rows - 1)));
  const r0 = Math.min(rows - 2, Math.floor(fRow));
  const c0 = Math.min(cols - 2, Math.floor(fCol));
  const tr = fRow - r0;
  const tc = fCol - c0;
  const v00 = grid[r0 * cols + c0];
  const v01 = grid[r0 * cols + c0 + 1];
  const v10 = grid[(r0 + 1) * cols + c0];
  const v11 = grid[(r0 + 1) * cols + c0 + 1];
  return v00 * (1 - tr) * (1 - tc) + v01 * (1 - tr) * tc + v10 * tr * (1 - tc) + v11 * tr * tc;
}

function hashSeed(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function buildRedondelGroup(textures: ZaracayTextureBundle): THREE.Group {
  const group = new THREE.Group();
  const kerbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curbYellowBlack,
    roughness: 0.72,
    metalness: 0.05,
  });
  const kerb = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.058, 8, 28), kerbMat);
  kerb.rotation.x = Math.PI / 2;
  kerb.position.y = 0.042;
  group.add(kerb);

  const turfMat = new THREE.MeshStandardMaterial({
    color: 0x2f6829,
    roughness: 0.9,
    metalness: 0.02,
  });
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.068, 24), turfMat);
  lawn.position.y = 0.034;
  group.add(lawn);

  // Iconic Redondel Pío XII white curved perimeter metal guardrail ("baranda metálica blanca")
  const whiteRailMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    metalness: 0.35,
  });
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 6, 28), whiteRailMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.y = 0.165;
  const midRail = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.009, 6, 28), whiteRailMat);
  midRail.rotation.x = Math.PI / 2;
  midRail.position.y = 0.115;
  group.add(topRail, midRail);

  const postGeo = new THREE.CylinderGeometry(0.009, 0.011, 0.14, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const post = new THREE.Mesh(postGeo, whiteRailMat);
    post.position.set(Math.cos(a) * 0.42, 0.105, Math.sin(a) * 0.42);
    group.add(post);
  }

  // Central white commemorative pedestal + 2 ornamental palms + 2 lamps
  const monumentMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.5,
    metalness: 0.15,
  });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.36, 10), monumentMat);
  pedestal.position.y = 0.23;
  group.add(pedestal);

  for (const angle of [0.6, 3.74]) {
    const palm = buildTropicalPalmGroup(0.62);
    palm.position.set(Math.cos(angle) * 0.24, 0.06, Math.sin(angle) * 0.24);
    group.add(palm);
  }
  return group;
}

function buildShelterBeaconGroup(isDry: boolean, category: ShelterPoint['category']): THREE.Group {
  const group = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.16,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 14), baseMat);
  base.position.y = 0.06;
  group.add(base);

  const mastColor = isDry
    ? category === 'hospital'
      ? 0x059669
      : 0x0f766e
    : 0xd97706;
  const mastMat = new THREE.MeshStandardMaterial({
    color: mastColor,
    roughness: 0.35,
    metalness: 0.25,
  });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.15, 10), mastMat);
  mast.position.y = 0.65;
  group.add(mast);

  const crownMat = new THREE.MeshStandardMaterial({
    color: isDry ? 0x10b981 : 0xf59e0b,
    emissive: isDry ? 0x064e3b : 0x78350f,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.3,
  });
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crownMat);
  crown.position.y = 1.38;
  group.add(crown);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const contact = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), shadowMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.02;
  group.add(contact);

  return group;
}

function buildUserPinGroup(isFlooded: boolean): THREE.Group {
  const group = new THREE.Group();

  const ringMat = new THREE.MeshBasicMaterial({
    color: isFlooded ? 0xe11d48 : 0x2563eb,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.64, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.48,
    metalness: 0.3,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.45, 10), stemMat);
  stem.position.y = 0.74;
  group.add(stem);

  const headMat = new THREE.MeshStandardMaterial({
    color: isFlooded ? 0xe11d48 : 0x2563eb,
    emissive: isFlooded ? 0x881337 : 0x1e3a8a,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.2,
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 14), headMat);
  head.position.y = 1.62;
  group.add(head);

  return group;
}

export function TerrainViewport3D({
  terrain,
  flood,
  riverRiseM,
  rain24hMm,
  shelters,
  selectedPoint,
  route,
  onSelectCell,
  cameraPreset,
  cameraTrigger,
  onCameraZoneChange,
  onThunderStrike,
}: TerrainViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [orthoLoaded, setOrthoLoaded] = useState(false);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  const onSelectCellRef = useRef(onSelectCell);
  onSelectCellRef.current = onSelectCell;
  const onCameraZoneChangeRef = useRef(onCameraZoneChange);
  onCameraZoneChangeRef.current = onCameraZoneChange;
  const onThunderStrikeRef = useRef(onThunderStrike);
  onThunderStrikeRef.current = onThunderStrike;

  const sceneStateRef = useRef({
    terrain,
    flood,
    riverRiseM,
    rain24hMm,
    shelters,
    selectedPoint,
    route,
  });
  sceneStateRef.current = {
    terrain,
    flood,
    riverRiseM,
    rain24hMm,
    shelters,
    selectedPoint,
    route,
  };

  const updateDynamicSceneRef = useRef<(() => void) | null>(null);
  const animateCameraToRef = useRef<((preset: CameraPresetId) => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL no está disponible en este dispositivo.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1200, container.clientHeight || 720);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Se interrumpió el contexto gráfico 3D. Recarga la página.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcde2f3);
    const sceneFog = new THREE.FogExp2(0xcde2f3, 0.0055);
    scene.fog = sceneFog;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createZaracayTextureBundle(maxAniso);

    const aspect = (container.clientWidth || 1200) / Math.max(1, container.clientHeight || 720);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 6000);
    const initialCam = CAMERA_PRESETS.panoramica;
    camera.position.set(...initialCam.pos);
    camera.lookAt(...initialCam.target);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    // Strict vertical angle ceiling so camera can never dip underneath the terrain
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.minDistance = 2.6;
    controls.maxDistance = 42;
    controls.update();

    // Atmospheric Tropical Sky Dome with Rayleigh + Mie Scattering & Radiant Sun
    const skyUniforms = {
      uTopColor: { value: new THREE.Color(0x1b63ba) },
      uMidColor: { value: new THREE.Color(0x5ea6e8) },
      uHorizonColor: { value: new THREE.Color(0xd7ecfc) },
      uSunDir: { value: new THREE.Vector3(0.2, 0.25, -0.94).normalize() },
      uSunVis: { value: 1.0 },
      uFlash: { value: 0.0 },
    };
    const skyGeo = new THREE.SphereGeometry(280, 36, 22);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uSunVis;
        uniform float uFlash;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 lowerSky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          vec3 skyCol = mix(lowerSky, uTopColor, smoothstep(0.18, 0.85, h));
          // Subtle warm Andean horizon haze
          float hazeBand = exp(-h * 9.5) * 0.16 * uSunVis;
          skyCol += vec3(1.0, 0.94, 0.82) * hazeBand;
          // Mie atmospheric forward-scattering aureole + solar core
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          skyCol += vec3(1.0, 0.88, 0.65) * pow(sunAmt, 5.0) * 0.26 * uSunVis;
          skyCol += vec3(1.0, 0.94, 0.78) * pow(sunAmt, 24.0) * 0.55 * uSunVis;
          skyCol += vec3(1.0, 0.99, 0.92) * smoothstep(0.9955, 0.9992, sunAmt) * 1.45 * uSunVis;
          // Subtle tropical storm lightning sky glow
          skyCol += vec3(0.75, 0.84, 0.98) * uFlash;
          gl_FragColor = vec4(skyCol, 1.0);
        }
      `,
    });
    const skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDomeMesh);

    const sunDiscGeo = new THREE.SphereGeometry(4.4, 24, 18);
    const sunDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfffff0,
      fog: false,
      transparent: true,
      opacity: 0.98,
    });
    const sunDiscMesh = new THREE.Mesh(sunDiscGeo, sunDiscMat);
    scene.add(sunDiscMesh);

    const sunGlowMat = new THREE.SpriteMaterial({
      map: textures.sunGlow,
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    const sunHaloSprite = new THREE.Sprite(sunGlowMat);
    sunHaloSprite.scale.set(34, 34, 1);
    scene.add(sunHaloSprite);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(22, 28, -16);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.left = -22;
      keyLight.shadow.camera.right = 22;
      keyLight.shadow.camera.top = 18;
      keyLight.shadow.camera.bottom = -18;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.38);
    rimLight.position.set(-16, 14, 18);
    scene.add(rimLight);

    const { rows, cols, elevations, riverMask, minElevation } = terrain;

    const sampleTerrainAt = (
      lat: number,
      lon: number,
    ): { x: number; y: number; z: number; row: number; col: number } => {
      const fx = Math.max(
        0,
        Math.min(1, (lon - terrain.bounds.lonMin) / (terrain.bounds.lonMax - terrain.bounds.lonMin)),
      );
      const fz = Math.max(
        0,
        Math.min(1, (terrain.bounds.latMax - lat) / (terrain.bounds.latMax - terrain.bounds.latMin)),
      );
      const elev = bilinearSampleGrid(elevations, rows, cols, fx, fz);
      return {
        x: (fx - 0.5) * WORLD_WIDTH,
        y: elevToWorldY(elev, minElevation),
        z: (fz - 0.5) * WORLD_DEPTH,
        row: Math.max(0, Math.min(rows - 1, Math.round(fz * (rows - 1)))),
        col: Math.max(0, Math.min(cols - 1, Math.round(fx * (cols - 1)))),
      };
    };

    const sampleGroundYAtWorld = (wx: number, wz: number): number => {
      const halfW = WORLD_WIDTH * 0.5;
      const halfD = WORLD_DEPTH * 0.5;
      if (Math.abs(wx) <= halfW && Math.abs(wz) <= halfD) {
        const fx = Math.max(0, Math.min(1, wx / WORLD_WIDTH + 0.5));
        const fz = Math.max(0, Math.min(1, wz / WORLD_DEPTH + 0.5));
        const elev = bilinearSampleGrid(elevations, rows, cols, fx, fz);
        return elevToWorldY(elev, minElevation);
      }
      const edgeDist = Math.max(0, Math.abs(wx) - halfW, Math.abs(wz) - halfD);
      const hillWave = Math.sin(wx * 0.08) * Math.cos(wz * 0.08) * 0.45;
      return Math.max(0.2, 1.35 - Math.min(0.9, edgeDist * 0.015) + hillWave);
    };

    const sampleHeightAtWorld = (
      wx: number,
      wz: number,
      depthsArr: Float32Array,
    ): { groundY: number; depthM: number } => {
      const fx = Math.max(0, Math.min(1, wx / WORLD_WIDTH + 0.5));
      const fz = Math.max(0, Math.min(1, wz / WORLD_DEPTH + 0.5));
      const elev = bilinearSampleGrid(elevations, rows, cols, fx, fz);
      const depthM = bilinearSampleGrid(depthsArr, rows, cols, fx, fz);
      return {
        groundY: elevToWorldY(elev, minElevation),
        depthM,
      };
    };

    // 0. Extended Santo Domingo Valley Apron
    const valleyGeo = new THREE.PlaneGeometry(180, 150, 64, 52);
    valleyGeo.rotateX(-Math.PI / 2);
    const vPos = valleyGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < vPos.count; i++) {
      const vx = vPos.getX(i);
      const vz = vPos.getZ(i);
      const insideCore = Math.abs(vx) < WORLD_WIDTH * 0.48 && Math.abs(vz) < WORLD_DEPTH * 0.48;
      if (insideCore) {
        vPos.setY(i, -0.45);
      } else {
        const edgeDist = Math.max(0, Math.abs(vx) - WORLD_WIDTH * 0.49, Math.abs(vz) - WORLD_DEPTH * 0.49);
        const cx = Math.max(-WORLD_WIDTH * 0.5, Math.min(WORLD_WIDTH * 0.5, vx));
        const cz = Math.max(-WORLD_DEPTH * 0.5, Math.min(WORLD_DEPTH * 0.5, vz));
        const rimGround = sampleGroundYAtWorld(cx, cz);
        const farPlain = 0.65 + Math.sin(vx * 0.075) * Math.cos(vz * 0.075) * 0.5;
        const blend = 1 - Math.exp(-edgeDist * 0.14);
        vPos.setY(i, rimGround * (1 - blend) + farPlain * blend - 0.06);
      }
    }
    valleyGeo.computeVertexNormals();
    const valleyMat = new THREE.MeshStandardMaterial({
      color: 0xd9e4d2,
      map: textures.valleyGround,
      roughness: 0.94,
      metalness: 0.02,
    });
    const valleyMesh = new THREE.Mesh(valleyGeo, valleyMat);
    valleyMesh.receiveShadow = !isSoftwareGl;
    scene.add(valleyMesh);

    // 1. High-resolution Copernicus DEM Terrain Mesh draped with Esri World Imagery orthophoto
    const terrainGeo = new THREE.PlaneGeometry(
      WORLD_WIDTH,
      WORLD_DEPTH,
      TERRAIN_SEGMENTS,
      TERRAIN_SEGMENTS,
    );
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const tCols = TERRAIN_SEGMENTS + 1;
    const tRows = TERRAIN_SEGMENTS + 1;
    for (let r = 0; r < tRows; r++) {
      const fz = r / (tRows - 1);
      for (let c = 0; c < tCols; c++) {
        const fx = c / (tCols - 1);
        const idx = r * tCols + c;
        const elev = bilinearSampleGrid(elevations, rows, cols, fx, fz);
        tPos.setY(idx, elevToWorldY(elev, minElevation));
      }
    }
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.fallbackGround,
      roughness: 0.9,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    scene.add(terrainMesh);

    let orthoTexture: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.load('/assets/zaracay_ortho.jpg', (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      orthoTexture = tex;
      terrainMat.map = tex;
      terrainMat.needsUpdate = true;
      setOrthoLoaded(true);
    });

    // 2. Detailed Single-Span Post-Tensioned Río Pove Bridges (GAD yellow/lead-grey rails, yellow-black curbs & stone gabions)
    const bridgesGroup = new THREE.Group();
    const bridgeDeckAnchors: { x: number; z: number; deckY: number; radius: number }[] = [];
    for (let bi = 0; bi < BRIDGES.length; bi++) {
      const b = BRIDGES[bi];
      const p = sampleTerrainAt(b.lat, b.lon);
      const grp = buildDetailedBridgeGroup(b.lengthScale, textures, bi === 0 ? 'toachi' : 'calazacon');
      const deckBaseY = p.y + 0.95;
      grp.position.set(p.x, deckBaseY, p.z);
      grp.rotation.y = b.rotationRad;
      bridgesGroup.add(grp);
      bridgeDeckAnchors.push({ x: p.x, z: p.z, deckY: deckBaseY + 0.145, radius: 1.55 * b.lengthScale });
    }
    scene.add(bridgesGroup);

    // 2a-pre. Caminería Ecológica Río Pove (varnished wooden plank walkway on steel pilings along Zaracay bank)
    const boardwalkWestCoords: [number, number][] = [
      [-0.25516, -79.16578],
      [-0.25534, -79.16624],
      [-0.25556, -79.16674],
      [-0.25578, -79.16725],
      [-0.25602, -79.16778],
    ];
    const boardwalkEastCoords: [number, number][] = [
      [-0.25484, -79.16455],
      [-0.25466, -79.16398],
      [-0.25450, -79.16342],
    ];
    const boardwalkWest = buildEcologicalBoardwalkGroup(
      boardwalkWestCoords.map(([lat, lon]) => sampleTerrainAt(lat, lon)),
      textures,
    );
    const boardwalkEast = buildEcologicalBoardwalkGroup(
      boardwalkEastCoords.map(([lat, lon]) => sampleTerrainAt(lat, lon)),
      textures,
    );
    scene.add(boardwalkWest, boardwalkEast);

    const resolveSurfaceYForMover = (wx: number, wz: number, isBridgeCorridor: boolean): number => {
      const groundY = sampleGroundYAtWorld(wx, wz);
      if (isBridgeCorridor) {
        for (let b = 0; b < bridgeDeckAnchors.length; b++) {
          const anchor = bridgeDeckAnchors[b];
          const d = Math.hypot(wx - anchor.x, wz - anchor.z);
          if (d < anchor.radius) {
            // Smooth ramp transition onto & off the elevated bridge deck
            const rampT = d < anchor.radius * 0.72 ? 1 : 1 - (d - anchor.radius * 0.72) / (anchor.radius * 0.28);
            const smoothT = rampT * rampT * (3 - 2 * rampT);
            return groundY * (1 - smoothT) + anchor.deckY * smoothT;
          }
        }
      }
      return groundY;
    };

    // 2a. Detailed 3D Terrain-Conforming Street, Sidewalk, Street-Name, Crosswalk & Streetlamp Network
    const roadNetwork = buildDetailedRoadNetworkGroup({
      streets: STREET_SEGMENTS,
      projectLatLon: (lat, lon) => {
        const p = sampleTerrainAt(lat, lon);
        return { x: p.x, z: p.z };
      },
      sampleGroundY: sampleGroundYAtWorld,
      sampleBridgeSurfaceY: (wx, wz) => resolveSurfaceYForMover(wx, wz, true),
      textures,
      maxAnisotropy: maxAniso,
    });
    scene.add(roadNetwork.group);

    // 2b. Iconic Santo Domingo Landmarks (Iglesia Matriz, Banco Pichincha, Parque Zaracay, Av. Quito, Grand Hotel, Marista Pío XII)
    const landmarksGroup = new THREE.Group();
    const nonParkLandmarkObstacles: SolidObstacle2D[] = [];
    const buildingReservedObstacles: SolidObstacle2D[] = [];
    let plazaPos = sampleTerrainAt(-0.25449, -79.16883);

    for (const lm of ZARACAY_LANDMARKS) {
      const p = sampleTerrainAt(lm.lat, lm.lon);
      const grp = buildDetailedLandmarkGroup(lm, textures);
      grp.position.set(p.x, p.y - 0.03, p.z);
      landmarksGroup.add(grp);

      const obb = createOBB(lm.id, p.x, p.z, lm.widthM, lm.depthM, lm.yawRad);
      buildingReservedObstacles.push(obb);
      if (lm.kind === 'plaza_monument') {
        plazaPos = p;
      } else {
        nonParkLandmarkObstacles.push(obb);
      }
    }

    // Reserve bridge spans so no generic buildings spawn beneath/inside bridges
    for (let bi = 0; bi < BRIDGES.length; bi++) {
      const br = BRIDGES[bi];
      const bp = sampleTerrainAt(br.lat, br.lon);
      buildingReservedObstacles.push(
        createOBB(`bridge_${bi}`, bp.x, bp.z, 1.5, 2.9 * br.lengthScale, br.rotationRad),
      );
    }

    // Parque Zaracay internal solid obstacles (central circular fountain planter & 4 raised garden beds)
    const parkInternalObstacles: SolidObstacle2D[] = [
      createOBB('zaracay_fountain', plazaPos.x + 0.16, plazaPos.z, 1.24, 1.24, 0),
      createOBB('zaracay_bed_ne', plazaPos.x + 0.72, plazaPos.z - 0.8, 0.72, 0.76, 0),
      createOBB('zaracay_bed_se', plazaPos.x + 0.72, plazaPos.z + 0.8, 0.72, 0.76, 0),
      createOBB('zaracay_bed_nw', plazaPos.x - 0.64, plazaPos.z - 0.8, 0.92, 0.72, 0),
      createOBB('zaracay_bed_sw', plazaPos.x - 0.64, plazaPos.z + 0.8, 0.92, 0.72, 0),
    ];

    const redondelPos = sampleTerrainAt(-0.25742, -79.16532);
    const redondelGrp = buildRedondelGroup(textures);
    redondelGrp.position.set(redondelPos.x, redondelPos.y + 0.01, redondelPos.z);
    landmarksGroup.add(redondelGrp);
    const redondelObb = createOBB('redondel_pio_xii', redondelPos.x, redondelPos.z, 0.95, 0.95, 0);
    nonParkLandmarkObstacles.push(redondelObb);
    buildingReservedObstacles.push(redondelObb);

    // Boulevard & Park Tropical Palm Trees
    for (const [lat, lon, sc] of PALM_LOCATIONS) {
      const pp = sampleTerrainAt(lat, lon);
      const palm = buildTropicalPalmGroup(sc);
      palm.position.set(pp.x, pp.y - 0.02, pp.z);
      palm.rotation.y = (lat + lon) * 1000;
      landmarksGroup.add(palm);
    }
    scene.add(landmarksGroup);

    // Build road & walkway corridors so ZERO generic buildings overlap streets, sidewalks, or traffic lanes
    const roadCorridors: RoadCorridor2D[] = [
      ...STREET_SEGMENTS.map((seg, idx) => ({
        id: `street_${idx}_${seg.name}`,
        halfWidth: seg.kind === 'avenida' ? 0.44 : 0.25,
        points: seg.points.map(([lat, lon]) => {
          const pt = sampleTerrainAt(lat, lon);
          return { x: pt.x, z: pt.z };
        }),
      })),
      ...VEHICLE_TRAFFIC_ROUTES.map((routeSpec) => ({
        id: `veh_${routeSpec.id}`,
        halfWidth: 0.44,
        points: routeSpec.points.map(([lat, lon]) => {
          const pt = sampleTerrainAt(lat, lon);
          return { x: pt.x, z: pt.z };
        }),
      })),
    ];

    // 3. Multi-Style Authentic Santo Domingo Urban Buildings (Commercial Av. Quito, Residential Zaracay, Modern Glass)
    const rawUrbanBuildings = buildUrbanBuildingsList(REAL_BUILDINGS).map((b) => {
      const pos = sampleTerrainAt(b.lat, b.lon);
      const wallH = b.floors * BUILDING_FLOOR_HEIGHT;
      return { ...pos, ...b, wallH };
    });
    const buildingMeta = filterBuildingsOutsideCorridors(
      rawUrbanBuildings,
      roadCorridors,
      buildingReservedObstacles,
      0.04,
    );

    const filteredBuildingOBBs: SolidObstacle2D[] = buildingMeta.map((b, i) =>
      createOBB(`bldg_${i}`, b.x, b.z, b.widthScale, b.depthScale, b.yawRad),
    );
    const buildingAndLandmarkObstacles: SolidObstacle2D[] = [
      ...nonParkLandmarkObstacles,
      ...filteredBuildingOBBs,
    ];
    const solidObstacles: SolidObstacle2D[] = [
      ...buildingAndLandmarkObstacles,
      ...parkInternalObstacles,
    ];

    const commercialBuildings = buildingMeta.filter((b) => b.style === 'commercial');
    const residentialBuildings = buildingMeta.filter((b) => b.style === 'residential');
    const modernBuildings = buildingMeta.filter((b) => b.style === 'modern');

    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const wallCommMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeCommercial,
      bumpMap: textures.facadeBump,
      bumpScale: 0.018,
      roughness: 0.78,
      metalness: 0.04,
    });
    const wallResMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeResidential,
      bumpMap: textures.facadeBump,
      bumpScale: 0.016,
      roughness: 0.84,
      metalness: 0.03,
    });
    const wallModMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeModernGlass,
      bumpMap: textures.facadeBump,
      bumpScale: 0.016,
      roughness: 0.44,
      metalness: 0.22,
    });

    const populateWallInstanced = (
      list: typeof buildingMeta,
      mat: THREE.MeshStandardMaterial,
    ): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(wallGeo, mat, Math.max(1, list.length));
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const baseGroundY = b.y - 0.05;
        _dummy.position.set(b.x, baseGroundY + b.wallH * 0.5, b.z);
        _dummy.rotation.set(0, b.yawRad, 0);
        _dummy.scale.set(b.widthScale, b.wallH, b.depthScale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(b.wallHex);
        mesh.setColorAt(i, _color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      return mesh;
    };

    const wallsCommMesh = populateWallInstanced(commercialBuildings, wallCommMat);
    const wallsResMesh = populateWallInstanced(residentialBuildings, wallResMat);
    const wallsModMesh = populateWallInstanced(modernBuildings, wallModMat);
    scene.add(wallsCommMesh, wallsResMesh, wallsModMesh);

    const roofGeo = new THREE.BoxGeometry(1.08, 0.075, 1.08);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roofZinc,
      bumpMap: textures.roofBump,
      bumpScale: 0.015,
      roughness: 0.54,
      metalness: 0.14,
    });
    const roofsMesh = new THREE.InstancedMesh(roofGeo, roofMat, buildingMeta.length);
    roofsMesh.castShadow = !isSoftwareGl;

    for (let i = 0; i < buildingMeta.length; i++) {
      const b = buildingMeta[i];
      const baseGroundY = b.y - 0.05;
      _dummy.position.set(b.x, baseGroundY + b.wallH + 0.036, b.z);
      _dummy.rotation.set(0, b.yawRad, 0);
      _dummy.scale.set(b.widthScale, 1, b.depthScale);
      _dummy.updateMatrix();
      roofsMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(b.roofHex);
      roofsMesh.setColorAt(i, _color);
    }
    roofsMesh.instanceMatrix.needsUpdate = true;
    if (roofsMesh.instanceColor) roofsMesh.instanceColor.needsUpdate = true;
    roofsMesh.computeBoundingSphere();
    scene.add(roofsMesh);

    // 4. Multi-Crown Deep-Tropical Riparian & Neighborhood Trees (excluding handcrafted Parque Zaracay & Edificio Municipal)
    const filteredTrees = REAL_TREES.filter(
      ([lat, lon]) =>
        !(lat > -0.25515 && lat < -0.25385 && lon > -79.16995 && lon < -79.16745),
    );
    const treeMeta = filteredTrees.map(([lat, lon, scale], idx) => {
      const base = sampleTerrainAt(lat, lon);
      const jx = (((idx * 73) % 100) / 100 - 0.5) * 0.34;
      const jz = (((idx * 41) % 100) / 100 - 0.5) * 0.34;
      return {
        ...base,
        x: Math.max(-WORLD_WIDTH * 0.49, Math.min(WORLD_WIDTH * 0.49, base.x + jx)),
        z: Math.max(-WORLD_DEPTH * 0.49, Math.min(WORLD_DEPTH * 0.49, base.z + jz)),
        scale,
      };
    });

    const trunkGeo = new THREE.CylinderGeometry(0.028, 0.048, 0.25, 6);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4e3629,
      roughness: 0.92,
      metalness: 0.02,
    });
    const trunksMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeMeta.length);

    const crownGeo = new THREE.IcosahedronGeometry(0.21, 1);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
    });
    const crownsMainMesh = new THREE.InstancedMesh(crownGeo, crownMat, treeMeta.length);
    const crownsTopMesh = new THREE.InstancedMesh(crownGeo, crownMat, treeMeta.length);
    crownsMainMesh.castShadow = !isSoftwareGl;

    for (let i = 0; i < treeMeta.length; i++) {
      const t = treeMeta[i];
      const vFrac = hashSeed(i * 91.7 + 17.3);
      const s = t.scale * (0.48 + vFrac * 0.36);
      const ang = (i * 1.1) % (Math.PI * 2);

      _dummy.position.set(t.x, t.y + 0.1 * s, t.z);
      _dummy.rotation.set(0, ang, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      trunksMesh.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, t.y + 0.27 * s, t.z);
      _dummy.rotation.set(0, ang * 0.7, 0);
      _dummy.scale.set(s * 1.18, s * 0.78, s * 1.1);
      _dummy.updateMatrix();
      crownsMainMesh.setMatrixAt(i, _dummy.matrix);

      // Offset upper tropical canopy cluster for organic volumetric silhouette
      _dummy.position.set(t.x + Math.cos(ang) * 0.08 * s, t.y + 0.38 * s, t.z + Math.sin(ang) * 0.08 * s);
      _dummy.rotation.set(0, ang * 1.3, 0);
      _dummy.scale.set(s * 0.85, s * 0.68, s * 0.82);
      _dummy.updateMatrix();
      crownsTopMesh.setMatrixAt(i, _dummy.matrix);

      const shade = vFrac * 0.048;
      _color.setRGB(0.018 + shade * 0.38, 0.085 + shade * 0.78, 0.022 + shade * 0.32);
      crownsMainMesh.setColorAt(i, _color);
      _color.setRGB(0.024 + shade * 0.42, 0.105 + shade * 0.84, 0.026 + shade * 0.35);
      crownsTopMesh.setColorAt(i, _color);
    }
    trunksMesh.instanceMatrix.needsUpdate = true;
    trunksMesh.computeBoundingSphere();
    crownsMainMesh.instanceMatrix.needsUpdate = true;
    if (crownsMainMesh.instanceColor) crownsMainMesh.instanceColor.needsUpdate = true;
    crownsMainMesh.computeBoundingSphere();
    crownsTopMesh.instanceMatrix.needsUpdate = true;
    if (crownsTopMesh.instanceColor) crownsTopMesh.instanceColor.needsUpdate = true;
    crownsTopMesh.computeBoundingSphere();
    scene.add(trunksMesh, crownsMainMesh, crownsTopMesh);

    // 5. Realistic Río Pove Water Surface
    const waterDepthBytes = new Uint8Array(rows * cols * 4);
    const waterDepthTex = new THREE.DataTexture(waterDepthBytes, cols, rows, THREE.RGBAFormat);
    waterDepthTex.minFilter = THREE.LinearFilter;
    waterDepthTex.magFilter = THREE.LinearFilter;
    waterDepthTex.wrapS = THREE.ClampToEdgeWrapping;
    waterDepthTex.wrapT = THREE.ClampToEdgeWrapping;
    waterDepthTex.needsUpdate = true;

    const waterUniforms = {
      uTime: { value: 0 },
      uFlowSpeed: { value: 1.2 },
      uWaveAmp: { value: 0.9 },
      uFoamIntensity: { value: 0.6 },
      uSedimentMix: { value: 0.35 },
      uSunVis: { value: 0.65 },
      uDepthTex: { value: waterDepthTex },
    };

    const waterGeo = new THREE.PlaneGeometry(
      WORLD_WIDTH,
      WORLD_DEPTH,
      WATER_SEGMENTS_X,
      WATER_SEGMENTS_Z,
    );
    waterGeo.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      roughness: 0.22,
      metalness: 0.1,
      envMapIntensity: 0.42,
      depthWrite: false,
    });

    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.uniforms.uFlowSpeed = waterUniforms.uFlowSpeed;
      shader.uniforms.uWaveAmp = waterUniforms.uWaveAmp;
      shader.uniforms.uFoamIntensity = waterUniforms.uFoamIntensity;
      shader.uniforms.uSedimentMix = waterUniforms.uSedimentMix;
      shader.uniforms.uSunVis = waterUniforms.uSunVis;
      shader.uniforms.uDepthTex = waterUniforms.uDepthTex;

      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uFlowSpeed;
        uniform float uWaveAmp;
        uniform sampler2D uDepthTex;
        varying vec2 vWaterUv;
        varying vec3 vWaterWorldPos;
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `
        #include <beginnormal_vertex>
        vec4 wdNorm = texture2D(uDepthTex, uv);
        float wetNorm = smoothstep(0.015, 0.16, max(wdNorm.r * 6.0, wdNorm.g * 0.45));
        vec2 flowDirN = normalize(vec2(-0.92, 0.39));
        float alongN = dot(position.xz, flowDirN);
        float crossN = dot(position.xz, vec2(-flowDirN.y, flowDirN.x));
        float phase1N = alongN * 2.8 - uTime * (2.9 * uFlowSpeed) + crossN * 1.1;
        float phase2N = alongN * 5.2 - uTime * (4.1 * uFlowSpeed) - crossN * 2.5;
        float dSlope = (cos(phase1N) * 0.15 + sin(phase2N) * 0.11) * uWaveAmp * wetNorm;
        objectNormal = normalize(objectNormal + vec3(-flowDirN.x * dSlope, 0.0, -flowDirN.y * dSlope));
        `,
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vWaterUv = uv;
        vec4 wdVert = texture2D(uDepthTex, uv);
        float wetVert = smoothstep(0.015, 0.16, max(wdVert.r * 6.0, wdVert.g * 0.45));
        vec2 flowDirV = normalize(vec2(-0.92, 0.39));
        float alongV = dot(position.xz, flowDirV);
        float crossV = dot(position.xz, vec2(-flowDirV.y, flowDirV.x));
        float w1 = sin(alongV * 2.8 - uTime * (2.9 * uFlowSpeed) + crossV * 1.1);
        float w2 = cos(alongV * 5.2 - uTime * (4.1 * uFlowSpeed) - crossV * 2.5);
        float w3 = sin(position.x * 7.2 + position.z * 5.8 - uTime * (2.6 * uFlowSpeed));
        float waveH = (w1 * 0.044 + w2 * 0.026 + w3 * 0.018) * uWaveAmp * wetVert;
        transformed.y += waveH;
        vWaterWorldPos = transformed;
        `,
      );

      shader.fragmentShader =
        `
        uniform float uTime;
        uniform float uFlowSpeed;
        uniform float uFoamIntensity;
        uniform float uSedimentMix;
        uniform float uSunVis;
        uniform sampler2D uDepthTex;
        varying vec2 vWaterUv;
        varying vec3 vWaterWorldPos;
        ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec4 wdFrag = texture2D(uDepthTex, vWaterUv);
        float dMeters = wdFrag.r * 6.0;
        float isChannel = wdFrag.g;
        float wetAlpha = smoothstep(0.018, 0.18, max(dMeters, isChannel * 0.44));
        if (wetAlpha < 0.015) discard;
        float depthNorm = clamp(dMeters / 3.0, 0.0, 1.0);
        vec2 flowDirF = normalize(vec2(-0.92, 0.39));
        float alongF = dot(vWaterWorldPos.xz, flowDirF);
        float crossF = dot(vWaterWorldPos.xz, vec2(-flowDirF.y, flowDirF.x));
        float streakA = sin(alongF * 5.6 - uTime * (4.0 * uFlowSpeed) + sin(crossF * 4.2) * 1.5);
        float streakB = cos(alongF * 9.8 - uTime * (5.6 * uFlowSpeed) - crossF * 4.9);
        float swirl = sin(vWaterWorldPos.x * 2.4 + vWaterWorldPos.z * 2.1 - uTime * 1.6);
        float waveCrest = smoothstep(0.35, 0.92, 0.5 + 0.34 * streakA + 0.24 * streakB);
        float shoreEdge = smoothstep(0.02, 0.18, wetAlpha) * (1.0 - smoothstep(0.22, 0.58, wetAlpha));

        vec3 clearShallow = vec3(0.08, 0.32, 0.33);
        vec3 clearDeep = vec3(0.035, 0.16, 0.21);
        vec3 muddyShallow = vec3(0.27, 0.21, 0.13);
        vec3 muddyDeep = vec3(0.15, 0.11, 0.07);

        vec3 shallowCol = mix(clearShallow, muddyShallow, uSedimentMix);
        vec3 deepCol = mix(clearDeep, muddyDeep, uSedimentMix);
        vec3 col = mix(shallowCol, deepCol, depthNorm);
        col += vec3(0.03, 0.022, 0.012) * swirl * uSedimentMix;

        vec3 foamCol = mix(vec3(0.84, 0.91, 0.92), vec3(0.72, 0.67, 0.58), uSedimentMix * 0.72);
        float sunGlint = smoothstep(0.68, 0.98, streakA * streakB) * 0.25 * uSunVis;
        col = mix(col, foamCol, clamp(waveCrest * 0.34 * uFoamIntensity + shoreEdge * 0.42 * uFoamIntensity, 0.0, 0.76));
        col += vec3(0.95, 0.93, 0.82) * sunGlint;

        diffuseColor.rgb = col;
        diffuseColor.a = mix(0.68, 0.92, max(depthNorm, uSedimentMix * 0.45)) * wetAlpha;
        `,
      );
    };

    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.renderOrder = 2;
    scene.add(waterMesh);

    // 5b. Riverbank Boulders & Riprap
    const riverPoints = RIO_POVE_WAYPOINTS.map(([lat, lon]) => {
      const p = sampleTerrainAt(lat, lon);
      return new THREE.Vector3(p.x, p.y, p.z);
    });
    const riverCurve = new THREE.CatmullRomCurve3(riverPoints);

    const boulderGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.05,
    });
    const bouldersMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, BOULDER_COUNT);
    for (let i = 0; i < BOULDER_COUNT; i++) {
      const t = hashSeed(i * 5.7 + 0.3);
      const side = i % 2 === 0 ? 1 : -1;
      const bankOffset = side * (0.36 + hashSeed(i * 8.9 + 1.1) * 0.32);
      riverCurve.getPointAt(t, _curvePt);
      riverCurve.getTangentAt(t, _curveTan);
      _lateralDir.set(-_curveTan.z, 0, _curveTan.x).normalize();
      const bx = _curvePt.x + _lateralDir.x * bankOffset;
      const bz = _curvePt.z + _lateralDir.z * bankOffset;
      const by = sampleGroundYAtWorld(bx, bz);
      const s = 0.55 + hashSeed(i * 13.1 + 2.2) * 0.72;
      _dummy.position.set(bx, by - 0.015, bz);
      _dummy.rotation.set(hashSeed(i * 2.3) * 3, hashSeed(i * 4.1) * 3, 0);
      _dummy.scale.set(s * 1.25, s * 0.56, s * 1.05);
      _dummy.updateMatrix();
      bouldersMesh.setMatrixAt(i, _dummy.matrix);

      // Realistic wet Andean basalt/river-stone tones in linear space
      const tone = 0.055 + hashSeed(i * 19.3) * 0.065;
      _color.setRGB(tone * 1.06, tone * 0.98, tone * 0.88);
      bouldersMesh.setColorAt(i, _color);
    }
    bouldersMesh.instanceMatrix.needsUpdate = true;
    if (bouldersMesh.instanceColor) bouldersMesh.instanceColor.needsUpdate = true;
    bouldersMesh.computeBoundingSphere();
    scene.add(bouldersMesh);

    // 6. Real-Time Flowing River Foam & Turbulence Streaks
    const particleGeo = new THREE.CapsuleGeometry(0.022, 0.15, 4, 6);
    particleGeo.rotateX(Math.PI / 2);
    const particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.04,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const flowParticlesMesh = new THREE.InstancedMesh(particleGeo, particleMat, FLOW_PARTICLE_COUNT);
    flowParticlesMesh.frustumCulled = false;
    flowParticlesMesh.renderOrder = 3;

    const particleSeeds: FlowParticleSeed[] = [];
    for (let i = 0; i < FLOW_PARTICLE_COUNT; i++) {
      particleSeeds.push({
        t: hashSeed(i * 3.1 + 1),
        lateralNorm: (hashSeed(i * 7.3 + 2) - 0.5) * 2.0,
        speedMul: 0.72 + hashSeed(i * 11.7 + 3) * 0.65,
        lengthScale: 0.65 + hashSeed(i * 17.9 + 4) * 0.85,
        phase: hashSeed(i * 23.1 + 5) * Math.PI * 2,
      });
    }
    scene.add(flowParticlesMesh);

    // 7. Volumetric 360-Degree Cumulus Cloud Deck (soft billowing billboards visible across every horizon)
    const cloudsGroup = new THREE.Group();
    const volumetricClouds: VolumetricCloudPuff[] = [];
    for (let c = 0; c < CLOUD_CLUSTER_COUNT; c++) {
      // Distribute clouds around a full 360-degree panoramic ring + mid-sky canopy
      const angle = (c / CLOUD_CLUSTER_COUNT) * Math.PI * 2 + hashSeed(c * 3.7) * 0.28;
      const dist = c < 16 ? 34 + hashSeed(c * 11.3 + 1.1) * 26 : 10 + hashSeed(c * 5.3 + 3.7) * 18;
      const baseX = Math.cos(angle) * dist;
      const baseZ = Math.sin(angle) * dist;
      const baseY = c < 16 ? 8.6 + hashSeed(c * 7.1 + 2.3) * 5.2 : 14.5 + hashSeed(c * 7.1 + 2.3) * 3.2;
      const speed = 0.22 + hashSeed(c * 13.9 + 4.1) * 0.34;

      for (let p = 0; p < PUFFS_PER_CLOUD; p++) {
        const sIdx = c * PUFFS_PER_CLOUD + p;
        const isShadowBase = p === 0;
        const mat = new THREE.SpriteMaterial({
          map: textures.cloudPuffSoft,
          color: isShadowBase ? _cloudDayBase.clone() : _cloudDayCrown.clone(),
          transparent: true,
          opacity: isShadowBase ? 0.74 : 0.88,
          depthWrite: false,
          fog: false,
        });
        const sprite = new THREE.Sprite(mat);
        const ox = isShadowBase ? 0 : (hashSeed(sIdx * 3.7 + 1) - 0.5) * 6.4;
        const oy = isShadowBase ? -0.75 : 0.2 + hashSeed(sIdx * 5.9 + 2) * 1.35;
        const oz = (hashSeed(sIdx * 8.3 + 3) - 0.5) * 3.4;
        const baseScaleW = isShadowBase
          ? 14.5 + hashSeed(sIdx * 2.1 + 4) * 5.5
          : 10.5 + hashSeed(sIdx * 2.1 + 4) * 5.8;
        const baseScaleH = baseScaleW * (0.44 + hashSeed(sIdx * 4.7 + 5) * 0.14);

        sprite.position.set(baseX + ox, baseY + oy, baseZ + oz);
        sprite.scale.set(baseScaleW, baseScaleH, 1);
        cloudsGroup.add(sprite);

        volumetricClouds.push({
          sprite,
          mat,
          baseX,
          baseY,
          baseZ,
          ox,
          oy,
          oz,
          baseScaleW,
          baseScaleH,
          speed,
          isShadowBase,
          phase: hashSeed(sIdx * 9.7) * Math.PI * 2,
        });
      }
    }
    scene.add(cloudsGroup);

    // 8. Camera-Centered High-Density Wind-Slanted Tropical Rain Curtain + Splash Ripples
    const rainGeo = new THREE.CylinderGeometry(0.007, 0.004, 0.72, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
    rainMesh.frustumCulled = false;
    rainMesh.renderOrder = 4;

    const rainSeeds: RainDropSeed[] = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainSeeds.push({
        // Local offsets within a 28x16x28 box centered around the active viewport focus
        x: (hashSeed(i * 4.1 + 0.5) - 0.5) * 28,
        y: hashSeed(i * 7.9 + 1.2) * 16,
        z: (hashSeed(i * 11.3 + 2.3) - 0.5) * 28,
        speed: 15.5 + hashSeed(i * 3.7 + 4.1) * 8.5,
        scale: 0.7 + hashSeed(i * 9.3 + 5.7) * 0.8,
      });
    }
    scene.add(rainMesh);

    const splashGeo = new THREE.RingGeometry(0.04, 0.07, 14);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
    splashMesh.frustumCulled = false;
    splashMesh.renderOrder = 3;
    const splashSeeds: SplashRingSeed[] = [];
    for (let i = 0; i < SPLASH_COUNT; i++) {
      splashSeeds.push({
        x: (hashSeed(i * 14.3 + 1.7) - 0.5) * WORLD_WIDTH * 0.92,
        z: (hashSeed(i * 19.1 + 3.4) - 0.5) * WORLD_DEPTH * 0.92,
        phase: hashSeed(i * 6.7 + 2.9),
        speed: 1.7 + hashSeed(i * 8.1 + 4.2) * 1.3,
      });
    }
    scene.add(splashMesh);

    // 8b. 3D Jagged Forked Storm Lightning Bolt (coupled directly to INAMHI alert tiers & audio thunder)
    const LIGHTNING_SEGMENTS = 18;
    const lightningPositions = new Float32Array(LIGHTNING_SEGMENTS * 2 * 3);
    const lightningGeo = new THREE.BufferGeometry();
    lightningGeo.setAttribute('position', new THREE.BufferAttribute(lightningPositions, 3));
    const lightningMat = new THREE.LineBasicMaterial({
      color: 0xeef6ff,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const lightningBoltMesh = new THREE.LineSegments(lightningGeo, lightningMat);
    lightningBoltMesh.frustumCulled = false;
    lightningBoltMesh.visible = false;
    scene.add(lightningBoltMesh);

    let nextLightningTimeSec = 2.6;
    let activeLightningStartSec = -10;
    let activeLightningIntensity = 0;

    const rebuildLightningBolt = (seed: number) => {
      const posAttr = lightningGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      // Place bolt high in the dramatic storm sky across the horizon so it's visible from panoramic & bridge views
      const baseX = (hashSeed(seed * 7.3) - 0.5) * 34;
      const baseZ = -18 - hashSeed(seed * 11.1) * 18;
      let curX = baseX;
      let curY = 17.5;
      let curZ = baseZ;
      let segIdx = 0;
      const mainSteps = 12;

      for (let i = 0; i < mainSteps && segIdx < LIGHTNING_SEGMENTS; i++) {
        const nextX = curX + (hashSeed(seed * 19.3 + i * 3.7) - 0.5) * 2.4;
        const nextY = curY - 1.25 - hashSeed(seed * 5.9 + i * 2.1) * 0.35;
        const nextZ = curZ + (hashSeed(seed * 13.7 + i * 4.3) - 0.5) * 1.4;
        const o = segIdx * 6;
        arr[o] = curX;
        arr[o + 1] = curY;
        arr[o + 2] = curZ;
        arr[o + 3] = nextX;
        arr[o + 4] = nextY;
        arr[o + 5] = nextZ;
        segIdx++;

        // Add 2 jagged secondary branch forks off upper-mid joints
        if ((i === 3 || i === 6) && segIdx + 2 < LIGHTNING_SEGMENTS) {
          let bx = nextX;
          let by = nextY;
          let bz = nextZ;
          const bDir = i === 3 ? 1 : -1;
          for (let k = 0; k < 3 && segIdx < LIGHTNING_SEGMENTS; k++) {
            const nbx = bx + bDir * (0.9 + hashSeed(seed * 31 + i + k) * 0.9);
            const nby = by - 0.95 - hashSeed(seed * 23 + k) * 0.45;
            const nbz = bz + (hashSeed(seed * 17 + k) - 0.5) * 0.8;
            const bo = segIdx * 6;
            arr[bo] = bx;
            arr[bo + 1] = by;
            arr[bo + 2] = bz;
            arr[bo + 3] = nbx;
            arr[bo + 4] = nby;
            arr[bo + 5] = nbz;
            bx = nbx;
            by = nby;
            bz = nbz;
            segIdx++;
          }
        }
        curX = nextX;
        curY = nextY;
        curZ = nextZ;
      }
      posAttr.needsUpdate = true;
    };

    // 9. Articulated Multi-Part 3D Pedestrians with Swinging Limbs & Rain Umbrellas
    const buildCurveFromSpec = (spec: MovingRouteSpec) => {
      const pts = spec.points.map(([lat, lon]) => {
        const p = sampleTerrainAt(lat, lon);
        return new THREE.Vector3(p.x, p.y, p.z);
      });
      return new THREE.CatmullRomCurve3(pts, Boolean(spec.closed));
    };

    const pedCurves = PEDESTRIAN_WALK_PATHS.map(buildCurveFromSpec);
    const vehCurves = VEHICLE_TRAFFIC_ROUTES.map(buildCurveFromSpec);

    const pedestriansGroup = new THREE.Group();
    const SHIRT_COLORS = [0x2563eb, 0xdc2626, 0x059669, 0xf59e0b, 0xf8fafc, 0x7c3aed, 0x0284c7, 0xea580c];
    const PANTS_COLORS = [0x1e293b, 0x334155, 0x1e3a5f, 0x44403c];
    const SKIN_COLORS = [0xd9a077, 0xc6865c, 0xe4b48c, 0xa86f4c];
    const UMBRELLA_COLORS = [0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed, 0x0f172a];

    const pedestrians: PedestrianAgent[] = [];
    for (let i = 0; i < PEDESTRIAN_COUNT; i++) {
      // Keep roughly half of pedestrians strolling lively inside Parque Zaracay & under its pergola
      const curveIdx = i < 24 ? i % 3 : 3 + ((i - 24) % Math.max(1, pedCurves.length - 3));
      const spec = PEDESTRIAN_WALK_PATHS[curveIdx];
      const isBridge = Boolean(spec.isBridgeCorridor);
      const isPark = curveIdx < 3;
      const lateralOffset = isBridge
        ? i % 2 === 0
          ? 0.55
          : -0.55
        : isPark
          ? ((i % 3) - 1) * 0.08
          : i % 2 === 0
            ? 0.44
            : -0.44;

      const rig = createRealisticPedestrianRig({
        shirtHex: SHIRT_COLORS[i % SHIRT_COLORS.length],
        pantsHex: PANTS_COLORS[i % PANTS_COLORS.length],
        skinHex: SKIN_COLORS[i % SKIN_COLORS.length],
        umbrellaHex: UMBRELLA_COLORS[i % UMBRELLA_COLORS.length],
        hasBackpack: i % 3 === 0,
        faceTexture: textures.npcFaces[i % textures.npcFaces.length],
        hairStyle: (i % 4) as 0 | 1 | 2 | 3,
      });
      pedestriansGroup.add(rig.group);

      pedestrians.push({
        curveIdx,
        t: hashSeed(i * 4.3 + 0.7),
        dir: i % 2 === 0 ? 1 : -1,
        speed: (isPark ? 0.02 : 0.015) + hashSeed(i * 7.7 + 1.5) * 0.01,
        lateralOffset,
        phase: hashSeed(i * 12.1 + 3.3) * Math.PI * 2,
        scale: PED_MIN_SCALE + hashSeed(i * 15.3) * (PED_MAX_SCALE - PED_MIN_SCALE),
        closed: Boolean(spec.closed),
        isBridge,
        rig,
      });
    }
    scene.add(pedestriansGroup);

    // 9b. Street Vendors (Vendedores Ambulantes) & Seated Urban Park-Bench Characters
    const streetCharactersGroup = new THREE.Group();

    const vendorSpecs: Array<{
      x: number;
      z: number;
      yaw: number;
      variant: 'helados' | 'frutas' | 'snacks';
      isPlaza: boolean;
      faceIdx: number;
    }> = [
      // Rainbow-parasol vendor right beside Parque Zaracay's white curved pergola (exact match to photo!)
      { x: plazaPos.x - 0.54, z: plazaPos.z + 0.34, yaw: 0.32, variant: 'helados', isPlaza: true, faceIdx: 1 },
      // East radial plaza walkway fruit cart
      { x: plazaPos.x + 0.9, z: plazaPos.z - 0.08, yaw: -1.45, variant: 'frutas', isPlaza: true, faceIdx: 0 },
      // North-East park walkway snacks cart (generous clearance from benches & flowerbeds)
      { x: plazaPos.x + 0.36, z: plazaPos.z - 0.58, yaw: 0.85, variant: 'snacks', isPlaza: true, faceIdx: 2 },
      // Wide concrete sidewalk corner directly in front of Banco Pichincha (completely off Av. Quito asphalt!)
      { x: plazaPos.x - 1.38, z: plazaPos.z + 1.06, yaw: 0.65, variant: 'frutas', isPlaza: true, faceIdx: 3 },
      // Av. Quito outer commercial sidewalk well clear of asphalt carriageway
      (() => {
        const pt = sampleTerrainAt(-0.25445, -79.16765);
        return { x: pt.x, z: pt.z, yaw: -0.58, variant: 'helados' as const, isPlaza: false, faceIdx: 0 };
      })(),
    ];

    for (const vs of vendorSpecs) {
      const checked = vs.isPlaza
        ? { x: vs.x, z: vs.z }
        : resolveNonCollidingPosition(vs.x, vs.z, 0.16, buildingAndLandmarkObstacles);
      const groundY = vs.isPlaza ? plazaPos.y + 0.036 : sampleGroundYAtWorld(checked.x, checked.z) + 0.042;
      const vendorGrp = buildStreetVendorGroup({
        variant: vs.variant,
        faceTexture: textures.npcFaces[vs.faceIdx % textures.npcFaces.length],
        parasolTexture: textures.vendorParasolStriped,
      });
      vendorGrp.position.set(checked.x, groundY, checked.z);
      vendorGrp.rotation.y = vs.yaw;
      streetCharactersGroup.add(vendorGrp);
    }

    // 3 Iconic Parque Zaracay / Plaza Cívica Folding Canopy Tents + Granizados Shaved-Ice Carts
    const granizadoTentSpecs: Array<{
      ox: number;
      oz: number;
      yaw: number;
      tentHex: number;
      faceIdx: number;
    }> = [
      // Royal-blue granizados tent on open East-Central plaza promenade (clearly visible from Zaracay & Municipio!)
      { ox: 0.58, oz: 0.22, yaw: Math.PI * 0.55, tentHex: 0x1d4ed8, faceIdx: 2 },
      // Crisp white folding granizados tent on North-East Plaza Cívica promenade facing Edificio Municipal
      { ox: 0.96, oz: -0.26, yaw: -Math.PI * 0.55, tentHex: 0xf8fafc, faceIdx: 0 },
      // Vibrant red granizados tent on open South-West plaza walkway near Banco Pichincha
      { ox: -0.42, oz: 0.58, yaw: Math.PI * 0.72, tentHex: 0xdc2626, faceIdx: 1 },
    ];
    for (const gt of granizadoTentSpecs) {
      const tentGrp = buildGranizadoTentStandGroup({
        tentHex: gt.tentHex,
        faceTexture: textures.npcFaces[gt.faceIdx % textures.npcFaces.length],
        bannerTexture: textures.granizadosBanner,
      });
      tentGrp.position.set(plazaPos.x + gt.ox, plazaPos.y + 0.036, plazaPos.z + gt.oz);
      tentGrp.rotation.y = gt.yaw;
      streetCharactersGroup.add(tentGrp);
    }

    // 6 Seated/Resting Urban Characters cleanly positioned on Parque Zaracay's 6 concrete benches
    const seatedBenchSpecs: Array<{
      ox: number;
      oz: number;
      yaw: number;
      hoodieHex: number;
      pantsHex: number;
      skinHex: number;
      faceIdx: number;
      hasBundle: boolean;
    }> = [
      { ox: 0.72, oz: -0.48, yaw: 0.52, hoodieHex: 0x374151, pantsHex: 0x1f2937, skinHex: 0xc6865c, faceIdx: 1, hasBundle: true },
      { ox: 0.72, oz: 0.48, yaw: Math.PI - 0.52, hoodieHex: 0x44403c, pantsHex: 0x18181b, skinHex: 0xa86f4c, faceIdx: 3, hasBundle: true },
      { ox: -0.26, oz: -0.68, yaw: 0.1, hoodieHex: 0x27272a, pantsHex: 0x334155, skinHex: 0xd9a077, faceIdx: 0, hasBundle: true },
      { ox: -0.26, oz: 0.68, yaw: Math.PI - 0.1, hoodieHex: 0x3f3f46, pantsHex: 0x1e293b, skinHex: 0xc6865c, faceIdx: 2, hasBundle: false },
      { ox: 0.12, oz: -0.96, yaw: 0.0, hoodieHex: 0x4b5563, pantsHex: 0x292524, skinHex: 0xa86f4c, faceIdx: 1, hasBundle: true },
      { ox: 0.12, oz: 0.96, yaw: Math.PI, hoodieHex: 0x292524, pantsHex: 0x18181b, skinHex: 0xd9a077, faceIdx: 3, hasBundle: true },
    ];

    for (const sc of seatedBenchSpecs) {
      const charGrp = buildSeatedUrbanCharacterGroup({
        hoodieHex: sc.hoodieHex,
        pantsHex: sc.pantsHex,
        skinHex: sc.skinHex,
        faceTexture: textures.npcFaces[sc.faceIdx % textures.npcFaces.length],
        hasBundle: sc.hasBundle,
      });
      // Align bottom of seated thighs directly onto concrete bench top (plazaPos.y - 0.03 + 0.065 + 0.046)
      charGrp.position.set(plazaPos.x + sc.ox, plazaPos.y + 0.048, plazaPos.z + sc.oz);
      charGrp.rotation.y = sc.yaw;
      streetCharactersGroup.add(charGrp);
    }
    scene.add(streetCharactersGroup);

    // 10. Collision-Free Realistic Multi-Part 3D Vehicles & Synchronized 3D Traffic Lights
    const trafficRoads: TrafficRoadPath[] = vehCurves.map((curve, idx) => ({
      id: VEHICLE_TRAFFIC_ROUTES[idx].id,
      length: curve.getLength(),
      isBridge: Boolean(VEHICLE_TRAFFIC_ROUTES[idx].isBridgeCorridor),
      axis: idx === 0 ? 'ew' : 'ns',
      sample: (t: number) => {
        curve.getPointAt(t, _curvePt);
        curve.getTangentAt(t, _curveTan);
        return { x: _curvePt.x, z: _curvePt.z, tx: _curveTan.x, tz: _curveTan.z };
      },
    }));

    // 4 real signalized Zaracay intersections with cantilever 3D traffic lights (EW & NS poles)
    const signalDefs = [
      { id: 'sig_zaracay_se', lat: -0.25496, lon: -79.16832, phaseOffsetSec: 0.0 },
      { id: 'sig_zaracay_sw', lat: -0.25506, lon: -79.16926, phaseOffsetSec: 2.5 },
      { id: 'sig_quito_toachi', lat: -0.25358, lon: -79.16602, phaseOffsetSec: 5.0 },
      { id: 'sig_toachi_valencia', lat: -0.25638, lon: -79.16490, phaseOffsetSec: 9.0 },
    ];
    const trafficSignals: TrafficSignalIntersection[] = [];
    const trafficLightPoles: TrafficLightPoleNode[] = [];
    const trafficLightsGroup = new THREE.Group();

    for (const sd of signalDefs) {
      const sp = sampleTerrainAt(sd.lat, sd.lon);
      trafficSignals.push({
        id: sd.id,
        x: sp.x,
        z: sp.z,
        phaseOffsetSec: sd.phaseOffsetSec,
      });

      // Pole A: faces East-West traffic (Av. Quito) from NE sidewalk corner
      const ewRig = buildTrafficLightGroup();
      const ewX = sp.x + 0.44;
      const ewZ = sp.z - 0.44;
      ewRig.group.position.set(ewX, sampleGroundYAtWorld(ewX, ewZ) + 0.03, ewZ);
      ewRig.group.rotation.y = Math.PI * 0.5;
      trafficLightsGroup.add(ewRig.group);
      trafficLightPoles.push({ rig: ewRig, axis: 'ew', phaseOffsetSec: sd.phaseOffsetSec });

      // Pole B: faces North-South traffic (Av. Tsáchilas / Av. Río Toachi) from SW sidewalk corner
      const nsRig = buildTrafficLightGroup();
      const nsX = sp.x - 0.44;
      const nsZ = sp.z + 0.44;
      nsRig.group.position.set(nsX, sampleGroundYAtWorld(nsX, nsZ) + 0.03, nsZ);
      nsRig.group.rotation.y = 0;
      trafficLightsGroup.add(nsRig.group);
      trafficLightPoles.push({ rig: nsRig, axis: 'ns', phaseOffsetSec: sd.phaseOffsetSec });
    }
    scene.add(trafficLightsGroup);

    const initConfigs: TrafficInitConfig[] = [
      // Av. Quito (road 0): 2 vehicles per lane (4 total)
      { id: 0, roadIdx: 0, dir: 1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: false },
      { id: 1, roadIdx: 0, dir: 1, slotIndexInLane: 1, totalInLane: 2, kind: 'bus', bodyHex: 0x0369a1, isBridge: false },
      { id: 2, roadIdx: 0, dir: -1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: false },
      { id: 3, roadIdx: 0, dir: -1, slotIndexInLane: 1, totalInLane: 2, kind: 'suv', bodyHex: 0xf8fafc, isBridge: false },
      // Av. Río Toachi & Puente Río Toachi (road 1): 2 vehicles per lane (4 total)
      { id: 4, roadIdx: 1, dir: 1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: true },
      { id: 5, roadIdx: 1, dir: 1, slotIndexInLane: 1, totalInLane: 2, kind: 'suv', bodyHex: 0x94a3b8, isBridge: true },
      { id: 6, roadIdx: 1, dir: -1, slotIndexInLane: 0, totalInLane: 2, kind: 'bus', bodyHex: 0x0369a1, isBridge: true },
      { id: 7, roadIdx: 1, dir: -1, slotIndexInLane: 1, totalInLane: 2, kind: 'sedan', bodyHex: 0x1d4ed8, isBridge: true },
      // Av. Abraham Calazacón & Puente Calazacón (road 2): 1-2 per lane (3 total)
      { id: 8, roadIdx: 2, dir: 1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: true },
      { id: 9, roadIdx: 2, dir: 1, slotIndexInLane: 1, totalInLane: 2, kind: 'sedan', bodyHex: 0xdc2626, isBridge: true },
      { id: 10, roadIdx: 2, dir: -1, slotIndexInLane: 0, totalInLane: 1, kind: 'suv', bodyHex: 0x334155, isBridge: true },
      // Av. de los Tsáchilas (road 3): 1 per lane + 1 taxi (3 total)
      { id: 11, roadIdx: 3, dir: 1, slotIndexInLane: 0, totalInLane: 2, kind: 'taxi', bodyHex: 0xfacc15, isBridge: false },
      { id: 12, roadIdx: 3, dir: 1, slotIndexInLane: 1, totalInLane: 2, kind: 'sedan', bodyHex: 0xf1f5f9, isBridge: false },
      { id: 13, roadIdx: 3, dir: -1, slotIndexInLane: 0, totalInLane: 1, kind: 'bus', bodyHex: 0x0369a1, isBridge: false },
    ];

    const vehicles = createTrafficVehicles(initConfigs, trafficRoads);
    const vehiclesGroup = new THREE.Group();
    const vehicleRigs: VehicleRig[] = vehicles.map((v) => {
      const rig = createRealisticVehicleRig(v.kind as VehicleKind, v.bodyHex, textures);
      rig.group.scale.setScalar(VEHICLE_SCALE);
      vehiclesGroup.add(rig.group);
      return rig;
    });
    scene.add(vehiclesGroup);

    // 11. Dynamic Groups: Shelters, User Pin & Safe Evacuation Route
    const sheltersGroup = new THREE.Group();
    scene.add(sheltersGroup);
    const userPinGroup = new THREE.Group();
    scene.add(userPinGroup);
    const routeGroup = new THREE.Group();
    scene.add(routeGroup);

    // Camera transition state & timing state
    let camAnimActive = false;
    const camGoalPos = new THREE.Vector3(...initialCam.pos);
    const camGoalTarget = new THREE.Vector3(...initialCam.target);
    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;
    let lastLabelSyncMs = 0;
    let lastAudioSyncMs = 0;
    let frameId = 0;
    let disposed = false;

    const projectLabels = () => {
      const w = renderer.domElement.clientWidth || 1200;
      const h = renderer.domElement.clientHeight || 720;
      const state = sceneStateRef.current;
      const candidates: Array<ProjectedLabel & { priority: number }> = [];

      const { row: ur, col: uc, label: uLabel } = state.selectedPoint;
      const uPos = gridToWorld(ur, uc, rows, cols);
      const uElev = state.terrain.elevations[ur * cols + uc];
      const uWater = state.flood.depths[ur * cols + uc];
      _projVec.set(uPos.x, elevToWorldY(uElev + uWater, minElevation) + 2.2, uPos.z).project(camera);
      const uScreenX = ((_projVec.x + 1) / 2) * w;
      const uScreenY = ((-_projVec.y + 1) / 2) * h;
      if (
        _projVec.z < 1 &&
        _projVec.z > -1 &&
        uScreenX >= 36 &&
        uScreenX <= w - 36 &&
        uScreenY >= 64 &&
        uScreenY <= h - 90
      ) {
        candidates.push({
          id: 'user-pin',
          text: uLabel,
          kind: 'user',
          x: uScreenX,
          y: uScreenY,
          visible: true,
          priority: 3,
        });
      }

      for (const s of state.shelters) {
        const sp = sampleTerrainAt(s.lat, s.lon);
        _projVec.set(sp.x, sp.y + 2.2, sp.z).project(camera);
        const sx = ((_projVec.x + 1) / 2) * w;
        const sy = ((-_projVec.y + 1) / 2) * h;
        const isTarget = state.route.targetShelter?.id === s.id;
        if (_projVec.z < 1 && _projVec.z > -1 && sx >= 48 && sx <= w - 48 && sy >= 64 && sy <= h - 90) {
          candidates.push({
            id: s.id,
            text: isTarget ? `${s.name} (Meta)` : s.name,
            kind: 'shelter',
            x: sx,
            y: sy,
            visible: true,
            priority: isTarget ? 2 : 1,
          });
        }
      }

      candidates.sort((a, b) => b.priority - a.priority);
      const placed: ProjectedLabel[] = [];
      for (const cand of candidates) {
        const overlaps = placed.some(
          (p) => Math.abs(p.x - cand.x) < 156 && Math.abs(p.y - cand.y) < 30,
        );
        if (!overlaps) {
          placed.push({
            id: cand.id,
            text: cand.text,
            kind: cand.kind,
            x: cand.x,
            y: cand.y,
            visible: true,
          });
        }
      }

      setLabels(placed);
    };

    const updateFlowParticles = (elapsedSec: number, dtSec: number) => {
      const { flood: curFlood, riverRiseM: curRise } = sceneStateRef.current;
      const flowParams = computeWaterFlowParams(curRise);
      const baseRate = 0.085 * flowParams.flowSpeed;
      const channelHalfWidth = 0.48 + flowParams.floodNorm * 1.65;
      const stretchZ = 0.85 + flowParams.floodNorm * 0.95;

      for (let i = 0; i < FLOW_PARTICLE_COUNT; i++) {
        const seed = particleSeeds[i];
        seed.t = (seed.t + dtSec * baseRate * seed.speedMul) % 1;

        riverCurve.getPointAt(seed.t, _curvePt);
        riverCurve.getTangentAt(seed.t, _curveTan);
        _lateralDir.set(-_curveTan.z, 0, _curveTan.x).normalize();

        const eddyOffset = Math.sin(elapsedSec * 2.1 + seed.phase) * 0.14;
        const wx = _curvePt.x + _lateralDir.x * (seed.lateralNorm * channelHalfWidth + eddyOffset);
        const wz = _curvePt.z + _lateralDir.z * (seed.lateralNorm * channelHalfWidth + eddyOffset);
        const { groundY, depthM } = sampleHeightAtWorld(wx, wz, curFlood.depths);
        const surfY =
          groundY +
          Math.max(0.14, depthM * ELEV_SCALE) +
          0.068 +
          Math.sin(elapsedSec * 4.4 + seed.phase) * 0.022 * flowParams.waveAmp;

        _dummy.position.set(wx, surfY, wz);
        _lookTarget.set(wx + _curveTan.x, surfY, wz + _curveTan.z);
        _dummy.lookAt(_lookTarget);
        const visibleScale = depthM > 0.02 || Math.abs(seed.lateralNorm) < 0.5 ? 1 : 0.001;
        _dummy.scale.set(
          visibleScale,
          visibleScale,
          visibleScale * seed.lengthScale * stretchZ,
        );
        _dummy.updateMatrix();
        flowParticlesMesh.setMatrixAt(i, _dummy.matrix);
      }
      flowParticlesMesh.instanceMatrix.needsUpdate = true;
    };

    const updateWeatherAnimations = (elapsedSec: number, dtSec: number) => {
      const { rain24hMm: curRain, flood: curFlood } = sceneStateRef.current;
      const atmo = computeAtmosphereParams(curRain);

      // Drift 360-degree volumetric cloud sprites gently across the Santo Domingo sky
      const scaleMul = 0.88 + atmo.cloudScale * 0.34;
      for (let i = 0; i < volumetricClouds.length; i++) {
        const cp = volumetricClouds[i];
        const driftX = Math.sin(elapsedSec * 0.025 * cp.speed + cp.phase) * 5.2;
        const driftZ = Math.cos(elapsedSec * 0.02 * cp.speed + cp.phase) * 3.0;
        const bob = Math.sin(elapsedSec * 0.35 + cp.phase) * 0.16;
        cp.sprite.position.set(
          cp.baseX + cp.ox * scaleMul + driftX,
          cp.baseY + cp.oy + bob,
          cp.baseZ + cp.oz + driftZ,
        );
        cp.sprite.scale.set(cp.baseScaleW * scaleMul, cp.baseScaleH * scaleMul, 1);
      }

      // Realistic Santo Domingo INAMHI-coupled electrical storm (3D forked lightning + synchronized thunder)
      const storm = computeInamhiStormParams(curRain);
      if (storm.lightningEnabled) {
        if (elapsedSec >= nextLightningTimeSec) {
          activeLightningStartSec = elapsedSec;
          activeLightningIntensity = storm.intensity;
          rebuildLightningBolt(Math.floor(elapsedSec * 13.7));
          const jitter = 0.72 + hashSeed(elapsedSec * 5.3) * 0.56;
          nextLightningTimeSec = elapsedSec + storm.intervalSec * jitter;
          // Speed-of-sound delay (~0.38s close intense storm to ~1.05s distant storm)
          const thunderDelaySec = 0.38 + (1 - storm.intensity) * 0.65 + hashSeed(elapsedSec * 9.1) * 0.25;
          onThunderStrikeRef.current?.(storm.intensity, thunderDelaySec);
        }
        const dtStrike = elapsedSec - activeLightningStartSec;
        if (dtStrike >= 0 && dtStrike < 0.36) {
          // Authentic double-stroke lightning flicker (bright strike -> brief dip -> secondary re-strike)
          const strokeA = dtStrike < 0.11 ? Math.sin((dtStrike / 0.11) * Math.PI) : 0;
          const strokeB =
            dtStrike > 0.14 && dtStrike < 0.34
              ? Math.sin(((dtStrike - 0.14) / 0.2) * Math.PI) * 0.78
              : 0;
          const flashNorm = Math.max(strokeA, strokeB) * activeLightningIntensity;
          lightningBoltMesh.visible = flashNorm > 0.08;
          lightningMat.opacity = Math.min(1, flashNorm * 1.35);
          skyUniforms.uFlash.value = flashNorm * 0.42;
          hemiLight.intensity = atmo.ambientIntensity + flashNorm * 2.1;
        } else {
          lightningBoltMesh.visible = false;
          lightningMat.opacity = 0;
          skyUniforms.uFlash.value = 0;
          hemiLight.intensity = atmo.ambientIntensity;
        }
      } else {
        lightningBoltMesh.visible = false;
        lightningMat.opacity = 0;
        skyUniforms.uFlash.value = 0;
        hemiLight.intensity = atmo.ambientIntensity;
        nextLightningTimeSec = elapsedSec + 1.8;
      }

      if (atmo.rainIntensity <= 0.015) {
        rainMesh.visible = false;
        splashMesh.visible = false;
      } else {
        rainMesh.visible = true;
        splashMesh.visible = true;
        const activeCount = Math.max(260, Math.round(RAIN_COUNT * atmo.rainIntensity));
        rainMat.opacity = 0.34 + atmo.rainIntensity * 0.34;

        // Center rain volume cleanly between camera and look-at target so every view gets a lush rain curtain
        const rainCenterX = (camera.position.x + controls.target.x) * 0.5;
        const rainCenterZ = (camera.position.z + controls.target.z) * 0.5;
        const rainBaseY = Math.max(0.2, controls.target.y - 2.2);

        for (let i = 0; i < RAIN_COUNT; i++) {
          if (i >= activeCount) {
            _dummy.position.set(0, -50, 0);
            _dummy.scale.setScalar(0.001);
            _dummy.updateMatrix();
            rainMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const r = rainSeeds[i];
          r.y -= r.speed * dtSec * (0.7 + atmo.rainIntensity * 0.55);
          r.x -= r.speed * 0.18 * dtSec;
          if (r.y < 0) {
            r.y = 15.6 + (i % 7) * 0.3;
            r.x = (hashSeed(i * 4.1 + 0.5) - 0.5) * 28;
          }
          if (r.x < -14) r.x += 28;
          _dummy.position.set(rainCenterX + r.x, rainBaseY + r.y, rainCenterZ + r.z);
          _dummy.rotation.set(0, 0, -0.18);
          _dummy.scale.set(1, r.scale * (0.8 + atmo.rainIntensity * 0.6), 1);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;

        const activeSplashes = Math.max(18, Math.round(SPLASH_COUNT * atmo.rainIntensity));
        splashMat.opacity = 0.18 + atmo.rainIntensity * 0.34;
        for (let i = 0; i < SPLASH_COUNT; i++) {
          if (i >= activeSplashes) {
            _dummy.position.set(0, -50, 0);
            _dummy.scale.setScalar(0.001);
            _dummy.updateMatrix();
            splashMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const sp = splashSeeds[i];
          const cyc = (elapsedSec * sp.speed + sp.phase) % 1;
          const { groundY, depthM } = sampleHeightAtWorld(sp.x, sp.z, curFlood.depths);
          const surfY = groundY + (depthM > 0.02 ? depthM * ELEV_SCALE : 0.02) + 0.05;
          const sc = 0.55 + cyc * 2.2;
          _dummy.position.set(sp.x, surfY, sp.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(sc, 1, sc);
          _dummy.updateMatrix();
          splashMesh.setMatrixAt(i, _dummy.matrix);
        }
        splashMesh.instanceMatrix.needsUpdate = true;
      }
    };

    const updateStreetLife = (elapsedSec: number, dtSec: number) => {
      const { flood: curFlood, rain24hMm: curRain } = sceneStateRef.current;
      const showUmbrellas = curRain > 12;

      // Articulated Multi-Part Pedestrians
      for (let i = 0; i < pedestrians.length; i++) {
        const p = pedestrians[i];
        p.t += p.dir * p.speed * dtSec;
        if (p.closed) {
          p.t = ((p.t % 1) + 1) % 1;
        } else {
          if (p.t > 1) {
            p.t = 1;
            p.dir = -1;
          } else if (p.t < 0) {
            p.t = 0;
            p.dir = 1;
          }
        }

        const curve = pedCurves[p.curveIdx];
        curve.getPointAt(p.t, _curvePt);
        curve.getTangentAt(p.t, _curveTan);
        _lateralDir.set(-_curveTan.z, 0, _curveTan.x).normalize();

        const rawX = _curvePt.x + _lateralDir.x * p.lateralOffset;
        const rawZ = _curvePt.z + _lateralDir.z * p.lateralOffset;
        const yaw = Math.atan2(_curveTan.x * p.dir, _curveTan.z * p.dir);
        const rawGroundY = sampleGroundYAtWorld(rawX, rawZ);
        const rawSurfY = resolveSurfaceYForMover(rawX, rawZ, p.isBridge);
        const isElevatedOnBridge = p.isBridge && rawSurfY > rawGroundY + 0.12;

        // Enforce strict zero-clipping against every building, landmark, fountain, and garden bed
        const resolved = isElevatedOnBridge
          ? { x: rawX, z: rawZ }
          : resolveNonCollidingPosition(rawX, rawZ, 0.065, solidObstacles);
        const wx = resolved.x;
        const wz = resolved.z;

        const { depthM } = sampleHeightAtWorld(wx, wz, curFlood.depths);
        const surfY = isElevatedOnBridge ? rawSurfY : sampleGroundYAtWorld(wx, wz);
        const isSubmerged = !isElevatedOnBridge && depthM > 0.42;

        p.rig.group.visible = !isSubmerged;
        if (isSubmerged) continue;

        const padLift = p.curveIdx < 3 ? 0.042 : isElevatedOnBridge ? 0.01 : 0.042;
        const stride = Math.sin(elapsedSec * 7.5 + p.phase);
        const bob = Math.abs(stride) * 0.008;

        p.rig.group.position.set(wx, surfY + padLift + bob, wz);
        p.rig.group.rotation.y = yaw;
        p.rig.group.scale.setScalar(p.scale);

        // Natural opposing arm & leg stride cycle
        const legAngle = stride * 0.58;
        p.rig.leftLeg.rotation.x = legAngle;
        p.rig.rightLeg.rotation.x = -legAngle;
        p.rig.leftArm.rotation.x = -legAngle * 0.65;
        p.rig.rightArm.rotation.x = showUmbrellas ? -0.85 : legAngle * 0.65;
        p.rig.umbrella.visible = showUmbrellas;
      }

      // Update all 3D Traffic Light LED states synchronously with traffic signal controller
      for (let i = 0; i < trafficLightPoles.length; i++) {
        const pole = trafficLightPoles[i];
        const sigState = evaluateSignalState(elapsedSec, pole.phaseOffsetSec);
        const color = pole.axis === 'ew' ? sigState.ew : sigState.ns;
        pole.rig.redMat.emissiveIntensity = color === 'red' ? 2.6 : 0.04;
        pole.rig.yellowMat.emissiveIntensity = color === 'yellow' ? 2.6 : 0.04;
        pole.rig.greenMat.emissiveIntensity = color === 'green' ? 2.6 : 0.04;
      }

      // Collision-Free Multi-Lane Traffic Solver with Red-Light Stop-Line Obedience
      stepTrafficVehicles(
        vehicles,
        trafficRoads,
        dtSec,
        (wx, wz) => {
          const fx = Math.max(0, Math.min(1, wx / WORLD_WIDTH + 0.5));
          const fz = Math.max(0, Math.min(1, wz / WORLD_DEPTH + 0.5));
          return bilinearSampleGrid(curFlood.depths, rows, cols, fx, fz);
        },
        trafficSignals,
        elapsedSec,
      );

      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const rig = vehicleRigs[i];
        const rawSurfY = resolveSurfaceYForMover(v.x, v.z, v.isBridge);
        const rawGroundY = sampleGroundYAtWorld(v.x, v.z);
        const onElevatedBridge = v.isBridge && rawSurfY > rawGroundY + 0.12;

        // Guarantee ZERO vehicles ever clip into any building or landmark footprint
        const safeVeh = onElevatedBridge
          ? { x: v.x, z: v.z }
          : resolveNonCollidingPosition(v.x, v.z, 0.15, buildingAndLandmarkObstacles);
        const surfY = onElevatedBridge ? rawSurfY : sampleGroundYAtWorld(safeVeh.x, safeVeh.z);

        rig.group.position.set(safeVeh.x, surfY + (onElevatedBridge ? 0.005 : 0.062), safeVeh.z);
        rig.group.rotation.y = v.yaw;

        // Spin all 4 wheels according to actual vehicle velocity
        for (let w = 0; w < rig.wheels.length; w++) {
          rig.wheels[w].rotation.x = v.wheelAngle;
        }
        // Brighten brake lights when waiting at a red light, yielding, or stopped by floodwater
        rig.brakeLightsMat.emissiveIntensity = v.braking || v.signalStopped ? 2.1 : 0.45;
      }
    };

    const enforceCameraGroundBounds = () => {
      const targetGroundY = sampleGroundYAtWorld(controls.target.x, controls.target.z);
      const clampedT = clampTargetToCorridor(
        controls.target.x,
        controls.target.y,
        controls.target.z,
        targetGroundY,
      );
      controls.target.set(clampedT.x, clampedT.y, clampedT.z);

      const camGroundY = sampleGroundYAtWorld(camera.position.x, camera.position.z);
      camera.position.y = clampCameraAboveGround(camera.position.y, camGroundY, 1.25);
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const elapsedSec = (now - startTimeMs) / 1000;
      const dt = Math.min(0.35, Math.max(0.001, (now - lastTimeMs) / 1000));
      lastTimeMs = now;

      if (camAnimActive) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalTarget.z, lambda, dt);
        if (
          camera.position.distanceToSquared(camGoalPos) < 0.02 &&
          controls.target.distanceToSquared(camGoalTarget) < 0.01
        ) {
          camera.position.copy(camGoalPos);
          controls.target.copy(camGoalTarget);
          camAnimActive = false;
        }
      }

      controls.update();
      enforceCameraGroundBounds();

      waterUniforms.uTime.value = elapsedSec;
      updateFlowParticles(elapsedSec, dt);
      updateWeatherAnimations(elapsedSec, dt);
      updateStreetLife(elapsedSec, dt);

      renderer.render(scene, camera);

      if (now - lastLabelSyncMs > 125) {
        lastLabelSyncMs = now;
        projectLabels();
      }

      if (now - lastAudioSyncMs > 250) {
        lastAudioSyncMs = now;
        onCameraZoneChangeRef.current?.({ x: controls.target.x, z: controls.target.z });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const updateDynamicScene = () => {
      const {
        flood: curFlood,
        riverRiseM: curRise,
        rain24hMm: curRain,
        shelters: curShelters,
        selectedPoint: curPoint,
        route: curRoute,
      } = sceneStateRef.current;

      const flowParams = computeWaterFlowParams(curRise);
      const atmo = computeAtmosphereParams(curRain);

      // Position radiant golden sun in the East-Northeast upper sky so it glows visibly over Santo Domingo
      const sunElev = Math.min(24, Math.max(14, atmo.sunElevationDeg * 0.62));
      const phi = THREE.MathUtils.degToRad(90 - sunElev);
      const theta = THREE.MathUtils.degToRad(104);
      _sunDir.setFromSphericalCoords(1, phi, theta);

      skyUniforms.uSunDir.value.copy(_sunDir);
      skyUniforms.uSunVis.value = atmo.sunVisibility;
      skyUniforms.uTopColor.value.setHex(0x1b63ba).lerp(_colorB.setHex(0x3a495c), atmo.cloudDarkness);
      skyUniforms.uMidColor.value.setHex(0x5ea6e8).lerp(_colorB.setHex(0x576779), atmo.cloudDarkness);
      skyUniforms.uHorizonColor.value.setHex(0xd7ecfc).lerp(_color.setHex(0x7c8b99), atmo.cloudDarkness);

      keyLight.position.copy(_sunDir).multiplyScalar(42);
      keyLight.intensity = atmo.sunLightIntensity;
      hemiLight.intensity = atmo.ambientIntensity;

      sunDiscMesh.position.copy(_sunDir).multiplyScalar(118);
      sunHaloSprite.position.copy(sunDiscMesh.position);
      sunDiscMat.opacity = atmo.sunVisibility;
      sunGlowMat.opacity = atmo.sunVisibility * 0.94;
      sunDiscMesh.visible = atmo.sunVisibility > 0.09;
      sunHaloSprite.visible = atmo.sunVisibility > 0.09;

      _color.copy(_fogDay).lerp(_fogRain, atmo.cloudDarkness);
      scene.background = _color.clone();
      sceneFog.color.copy(_color);
      sceneFog.density = atmo.fogDensity;

      // Dynamically tint volumetric cloud layers (bright sunlit cumulus -> dramatic storm overcast)
      for (let i = 0; i < volumetricClouds.length; i++) {
        const cp = volumetricClouds[i];
        if (cp.isShadowBase) {
          cp.mat.color.copy(_cloudDayBase).lerp(_cloudStormBase, atmo.cloudDarkness);
          cp.mat.opacity = 0.68 + atmo.cloudDarkness * 0.24;
        } else {
          cp.mat.color.copy(_cloudDayCrown).lerp(_cloudStormCrown, atmo.cloudDarkness);
          cp.mat.opacity = 0.78 + atmo.cloudDarkness * 0.16;
        }
      }

      // Dynamic glossy wet asphalt reflections when raining
      roadNetwork.setRainWetness(atmo.rainIntensity);

      waterUniforms.uFlowSpeed.value = flowParams.flowSpeed;
      waterUniforms.uWaveAmp.value = flowParams.waveAmp;
      waterUniforms.uFoamIntensity.value = flowParams.foamIntensity;
      waterUniforms.uSedimentMix.value = atmo.sedimentMix;
      waterUniforms.uSunVis.value = atmo.sunVisibility;

      _colorB.setHex(0xd6cbb8);
      _color.setHex(0xe2f1f2).lerp(_colorB, atmo.sedimentMix * 0.75);
      for (let i = 0; i < FLOW_PARTICLE_COUNT; i++) {
        flowParticlesMesh.setColorAt(i, _color);
      }
      if (flowParticlesMesh.instanceColor) flowParticlesMesh.instanceColor.needsUpdate = true;

      const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
      const wCols = WATER_SEGMENTS_X + 1;
      const wRows = WATER_SEGMENTS_Z + 1;
      for (let r = 0; r < wRows; r++) {
        const fz = r / (wRows - 1);
        for (let c = 0; c < wCols; c++) {
          const fx = c / (wCols - 1);
          const idx = r * wCols + c;
          const groundElev = bilinearSampleGrid(elevations, rows, cols, fx, fz);
          const groundY = elevToWorldY(groundElev, minElevation);
          const d = bilinearSampleGrid(curFlood.depths, rows, cols, fx, fz);
          const rm = bilinearSampleGrid(riverMask, rows, cols, fx, fz);
          if (d > 0.02 || rm > 0.2) {
            wPos.setY(idx, groundY + Math.max(0.12, d * ELEV_SCALE));
          } else {
            wPos.setY(idx, groundY - 0.02);
          }
        }
      }
      wPos.needsUpdate = true;
      waterGeo.computeVertexNormals();

      packWaterDepthTextureData(
        rows,
        cols,
        curFlood.depths,
        riverMask,
        flowParams.flowSpeed,
        waterDepthBytes,
      );
      waterDepthTex.needsUpdate = true;

      for (let i = 0; i < buildingMeta.length; i++) {
        const b = buildingMeta[i];
        const d = curFlood.depths[b.row * cols + b.col];
        if (d >= 0.2) {
          _color.setHex(0xe11d48);
        } else if (d > 0.04) {
          _color.setHex(0xf59e0b);
        } else {
          _color.setHex(b.roofHex);
        }
        roofsMesh.setColorAt(i, _color);
      }
      if (roofsMesh.instanceColor) roofsMesh.instanceColor.needsUpdate = true;

      while (sheltersGroup.children.length > 0) {
        sheltersGroup.remove(sheltersGroup.children.pop()!);
      }
      for (const s of curShelters) {
        const sp = sampleTerrainAt(s.lat, s.lon);
        const isDry = curFlood.depths[sp.row * cols + sp.col] < 0.15;
        const grp = buildShelterBeaconGroup(isDry, s.category);
        // Offset Parque Zaracay beacon outside the hero plaza frame on Av. 29 de Mayo corner
        const ox = s.id === 'parque_zaracay' ? 2.15 : 0;
        const oz = s.id === 'parque_zaracay' ? -3.15 : 0;
        grp.position.set(sp.x + ox, sp.y, sp.z + oz);
        if (curRoute.targetShelter?.id === s.id) {
          grp.scale.setScalar(1.15);
        }
        sheltersGroup.add(grp);
      }

      while (userPinGroup.children.length > 0) {
        userPinGroup.remove(userPinGroup.children.pop()!);
      }
      const { row: ur, col: uc } = curPoint;
      const uDepth = curFlood.depths[ur * cols + uc];
      const pinGrp = buildUserPinGroup(uDepth >= 0.15);
      const uPos = gridToWorld(ur, uc, rows, cols);
      const uY = elevToWorldY(elevations[ur * cols + uc] + uDepth, minElevation);
      pinGrp.position.set(uPos.x, uY, uPos.z);
      userPinGroup.add(pinGrp);

      while (routeGroup.children.length > 0) {
        const ch = routeGroup.children.pop() as THREE.Mesh;
        ch.geometry?.dispose();
        routeGroup.remove(ch);
      }
      if (curRoute.path.length >= 2) {
        const pts = curRoute.path.map((p) => {
          const { x, z } = gridToWorld(p.row, p.col, rows, cols);
          const y = elevToWorldY(elevations[p.row * cols + p.col] + p.depthM, minElevation) + 0.22;
          return new THREE.Vector3(x, y, z);
        });
        const curve = new THREE.CatmullRomCurve3(pts);
        const routeGeo = new THREE.TubeGeometry(curve, Math.max(24, pts.length * 3), 0.15, 8, false);
        const routeMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x059669,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.1,
        });
        routeGroup.add(new THREE.Mesh(routeGeo, routeMat));
      }

      lastLabelSyncMs = 0;
    };

    updateDynamicSceneRef.current = updateDynamicScene;
    animateCameraToRef.current = (preset: CameraPresetId) => {
      const cfg = CAMERA_PRESETS[preset];
      if (isSoftwareGl) {
        camera.position.set(...cfg.pos);
        controls.target.set(...cfg.target);
        controls.update();
        enforceCameraGroundBounds();
        lastLabelSyncMs = 0;
      } else {
        camGoalPos.set(...cfg.pos);
        camGoalTarget.set(...cfg.target);
        camAnimActive = true;
      }
    };

    const onControlStart = () => {
      camAnimActive = false;
    };
    const onControlChange = () => {
      enforceCameraGroundBounds();
      lastLabelSyncMs = 0;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(terrainMesh, false);
      if (hits.length > 0) {
        const hitPt = hits[0].point;
        const { row, col } = worldToGrid(hitPt.x, hitPt.z, rows, cols);
        onSelectCellRef.current(row, col);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 720;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      lastLabelSyncMs = 0;
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    updateDynamicScene();
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      roadNetwork.dispose();
      textures.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      valleyGeo.dispose();
      valleyMat.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      sunDiscGeo.dispose();
      sunDiscMat.dispose();
      sunGlowMat.dispose();
      orthoTexture?.dispose();
      wallGeo.dispose();
      wallCommMat.dispose();
      wallResMat.dispose();
      wallModMat.dispose();
      roofGeo.dispose();
      roofMat.dispose();
      trunkGeo.dispose();
      trunkMat.dispose();
      crownGeo.dispose();
      crownMat.dispose();
      boulderGeo.dispose();
      boulderMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      waterDepthTex.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      for (const cp of volumetricClouds) {
        cp.mat.dispose();
      }
      rainGeo.dispose();
      rainMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      lightningGeo.dispose();
      lightningMat.dispose();
      renderer.dispose();
    };
  }, [terrain]);

  useEffect(() => {
    updateDynamicSceneRef.current?.();
  }, [flood, riverRiseM, rain24hMm, selectedPoint, route, shelters]);

  useEffect(() => {
    if (cameraTrigger > 0) {
      animateCameraToRef.current?.(cameraPreset);
    }
  }, [cameraPreset, cameraTrigger]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-100 p-6 text-center">
        <div className="max-w-sm space-y-2">
          <p className="font-display font-semibold text-slate-900">Vista 3D no disponible</p>
          <p className="text-sm text-slate-600">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden"
      data-testid="terrain-3d-stage"
      data-ortho-loaded={orthoLoaded ? 'true' : 'false'}
    >
      {/* Dedicated empty Three.js canvas container */}
      <div ref={mountRef} className="w-full h-full cursor-crosshair" />

      {/* Projected DOM labels (non-interactive overlay, no backdrop-filter) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels
          .filter((l) => l.visible)
          .map((l) => (
            <div
              key={l.id}
              style={{
                transform: `translate(${Math.round(l.x)}px, ${Math.round(l.y)}px) translate(-50%, -100%)`,
              }}
              className={`absolute top-0 left-0 px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${
                l.kind === 'user'
                  ? 'bg-slate-900 text-white border-slate-700 z-20'
                  : 'bg-white/95 text-slate-800 border-slate-300 z-10'
              }`}
            >
              {l.text}
            </div>
          ))}
      </div>
    </div>
  );
}
