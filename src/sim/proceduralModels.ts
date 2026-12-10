import * as THREE from 'three';
import { BridgeDeckSpan } from './bridgeMath';
import { LandmarkStructureSpec } from './waterSceneMath';
import { VehicleKind } from './trafficSim';
import { ZaracayTextureBundle } from './proceduralTextures';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
  headlightBeam: THREE.Mesh;
}

export interface PedestrianRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  umbrella: THREE.Group;
}

export interface TrafficLightRig {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

/**
 * Builds a lush 5-blade arched 3D Chocó-Andino tropical grass tuft BufferGeometry pivoted at y=0,
 * with per-vertex root-to-tip ambient occlusion shading (dark damp soil roots -> sunlit emerald tips).
 */
export function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const blades = [
    { ang: 0.0, lean: 0.052, h: 0.145, w: 0.022, ox: 0.0, oz: 0.0 },
    { ang: 1.28, lean: 0.064, h: 0.132, w: 0.021, ox: 0.018, oz: 0.012 },
    { ang: 2.51, lean: 0.058, h: 0.155, w: 0.022, ox: -0.016, oz: 0.014 },
    { ang: 3.79, lean: 0.068, h: 0.125, w: 0.02, ox: -0.012, oz: -0.016 },
    { ang: 5.04, lean: 0.056, h: 0.138, w: 0.021, ox: 0.014, oz: -0.014 },
  ];

  for (const b of blades) {
    const dirX = Math.cos(b.ang);
    const dirZ = Math.sin(b.ang);
    const perpX = -dirZ;
    const perpZ = dirX;
    const hw0 = b.w * 0.5;
    const hw1 = b.w * 0.34;
    const midY = b.h * 0.54;
    const midLean = b.lean * 0.36;

    // 5 vertices per arched tapered grass blade: baseL, baseR, midL, midR, tip
    positions.push(
      b.ox - perpX * hw0, 0, b.oz - perpZ * hw0,
      b.ox + perpX * hw0, 0, b.oz + perpZ * hw0,
      b.ox + dirX * midLean - perpX * hw1, midY, b.oz + dirZ * midLean - perpZ * hw1,
      b.ox + dirX * midLean + perpX * hw1, midY, b.oz + dirZ * midLean + perpZ * hw1,
      b.ox + dirX * b.lean, b.h, b.oz + dirZ * b.lean,
    );

    // Upward-tilted normals for soft velvety backlit grass look
    for (let k = 0; k < 5; k++) {
      normals.push(dirX * 0.25, 0.96, dirZ * 0.25);
    }

    // Root-to-tip AO & chlorophyll color gradient (multiplied by per-instance tint)
    colors.push(
      0.34, 0.44, 0.26,
      0.34, 0.44, 0.26,
      0.74, 0.84, 0.56,
      0.74, 0.84, 0.56,
      1.0, 1.0, 0.78,
    );

    indices.push(
      vOffset, vOffset + 1, vOffset + 2,
      vOffset + 1, vOffset + 3, vOffset + 2,
      vOffset + 2, vOffset + 3, vOffset + 4,
    );
    vOffset += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a GTA V-style multi-card volumetric leafy foliage cluster BufferGeometry
 * (9 angled intersecting alpha-cutout leaf cards) for lush organic tropical tree crowns.
 */
export function createLeafyFoliageClusterGeometry(): THREE.BufferGeometry {
  const cards: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    w: number;
    h: number;
  }> = [
    // Core crossed vertical-angled cards
    { pos: [0, 0.02, 0], rot: [0.12, 0.0, 0.08], w: 0.44, h: 0.36 },
    { pos: [0, 0.02, 0], rot: [-0.14, Math.PI * 0.33, -0.06], w: 0.44, h: 0.36 },
    { pos: [0, 0.02, 0], rot: [0.1, Math.PI * 0.67, 0.09], w: 0.44, h: 0.36 },
    // Horizontal & cupped spreading canopy planes (critical for aerial/panoramic fullness!)
    { pos: [0, 0.06, 0], rot: [-Math.PI * 0.44, 0.25, 0.14], w: 0.48, h: 0.44 },
    { pos: [0.04, -0.02, -0.03], rot: [-Math.PI * 0.56, 1.4, -0.18], w: 0.46, h: 0.44 },
    // Asymmetric outer leafy boughs breaking up spherical silhouette
    { pos: [0.11, 0.01, 0.06], rot: [-0.55, 0.62, 0.35], w: 0.34, h: 0.3 },
    { pos: [-0.11, 0.03, 0.05], rot: [-0.52, -0.78, -0.32], w: 0.34, h: 0.3 },
    { pos: [0.02, 0.02, -0.11], rot: [0.58, 0.15, -0.25], w: 0.34, h: 0.3 },
    { pos: [0, 0.12, 0.01], rot: [-Math.PI * 0.48, 2.2, 0.12], w: 0.36, h: 0.34 },
  ];

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  let vertOffset = 0;
  for (const card of cards) {
    euler.set(card.rot[0], card.rot[1], card.rot[2]);
    quat.setFromEuler(euler);
    const hw = card.w * 0.5;
    const hh = card.h * 0.5;
    const corners: [number, number, number, number, number][] = [
      [-hw, -hh, 0, 0, 0],
      [hw, -hh, 0, 1, 0],
      [hw, hh, 0, 1, 1],
      [-hw, hh, 0, 0, 1],
    ];
    for (const [cx, cy, cz, u, tv] of corners) {
      v.set(cx, cy, cz).applyQuaternion(quat);
      v.x += card.pos[0];
      v.y += card.pos[1];
      v.z += card.pos[2];
      positions.push(v.x, v.y, v.z);

      // Soft outward spherical normal so sunlit top & shadowed underside look plush and volumetric!
      n.set(v.x, v.y + 0.16, v.z).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(u, tv);
    }
    indices.push(
      vertOffset,
      vertOffset + 1,
      vertOffset + 2,
      vertOffset,
      vertOffset + 2,
      vertOffset + 3,
    );
    vertOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Low tropical riverbank fern & shrub cluster geometry (6 splayed leafy cards).
 */
export function createTropicalBushClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  let offset = 0;
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + 0.2;
    const pitch = i % 2 === 0 ? -0.45 : -0.78;
    euler.set(pitch, yaw, 0);
    quat.setFromEuler(euler);
    const hw = 0.13;
    const h = 0.21;
    const corners: [number, number, number, number, number][] = [
      [-hw, 0, 0, 0, 0],
      [hw, 0, 0, 1, 0],
      [hw, h, 0, 1, 1],
      [-hw, h, 0, 0, 1],
    ];
    for (const [cx, cy, cz, u, tv] of corners) {
      v.set(cx, cy, cz).applyQuaternion(quat);
      positions.push(v.x, v.y, v.z);
      n.set(v.x, v.y + 0.14, v.z).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(u, tv);
    }
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    offset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds an authentic 3D Ecuadorian pitched gabled roof prism (triangular gable cross-section
 * with overhanging eaves spanning [-0.55..0.55] X/Z, eave y=0, ridge y=0.22 along Z) for
 * instanced Santo Domingo residential houses.
 */
export function createGabledRoofGeometry(): THREE.BufferGeometry {
  const hw = 0.55;
  const hd = 0.54;
  const h = 0.22;

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
  ) => {
    positions.push(...a, ...b, ...c);
    uvs.push(...ua, ...ub, ...uc);
  };

  // Left roof slope (-X eave -> ridge)
  const Lf: [number, number, number] = [-hw, 0, hd];
  const Lb: [number, number, number] = [-hw, 0, -hd];
  const Rf: [number, number, number] = [hw, 0, hd];
  const Rb: [number, number, number] = [hw, 0, -hd];
  const Tf: [number, number, number] = [0, h, hd];
  const Tb: [number, number, number] = [0, h, -hd];

  // Left pitched plane (outward normal -X, +Y)
  pushTri(Lb, Lf, Tf, [0, 0], [1, 0], [1, 1]);
  pushTri(Lb, Tf, Tb, [0, 0], [1, 1], [0, 1]);

  // Right pitched plane (outward normal +X, +Y)
  pushTri(Rf, Rb, Tb, [0, 0], [1, 0], [1, 1]);
  pushTri(Rf, Tb, Tf, [0, 0], [1, 1], [0, 1]);

  // Front gable triangle (+Z)
  pushTri(Lf, Rf, Tf, [0, 0], [1, 0], [0.5, 0.5]);
  // Back gable triangle (-Z)
  pushTri(Rb, Lb, Tb, [0, 0], [1, 0], [0.5, 0.5]);

  // Bottom soffit cap (-Y) so eaves look solid from street level
  pushTri(Lb, Rb, Rf, [0, 0], [1, 0], [1, 1]);
  pushTri(Lb, Rf, Lf, [0, 0], [1, 1], [0, 1]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organic multi-branch Chocó-Andino rainforest tree trunk BufferGeometry:
 * flared buttress root collar, gently leaning tapered main trunk, and 3 diverging upper boughs
 * merged into a single draw call for InstancedMesh forest rendering (eliminating straight-cylinder trees!).
 */
export function createOrganicTreeTrunkGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const appendTaperedTube = (
    pts: [number, number, number][],
    radii: number[],
    radialSegs: number,
  ) => {
    const baseVert = positions.length / 3;
    const up = new THREE.Vector3();
    const right = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    const ref = new THREE.Vector3();

    for (let r = 0; r < pts.length; r++) {
      const p = new THREE.Vector3(...pts[r]);
      const pPrev = new THREE.Vector3(...pts[Math.max(0, r - 1)]);
      const pNext = new THREE.Vector3(...pts[Math.min(pts.length - 1, r + 1)]);
      up.subVectors(pNext, pPrev).normalize();
      ref.set(Math.abs(up.y) > 0.9 ? 1 : 0, Math.abs(up.y) > 0.9 ? 0 : 1, 0);
      right.crossVectors(up, ref).normalize();
      fwd.crossVectors(right, up).normalize();

      const rad = radii[r];
      const vCoord = r / Math.max(1, pts.length - 1);
      for (let s = 0; s <= radialSegs; s++) {
        const a = (s / radialSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = right.x * ca + fwd.x * sa;
        const ny = right.y * ca + fwd.y * sa;
        const nz = right.z * ca + fwd.z * sa;
        positions.push(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad);
        normals.push(nx, ny, nz);
        uvs.push(s / radialSegs, vCoord);
      }
    }

    const stride = radialSegs + 1;
    for (let r = 0; r < pts.length - 1; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = baseVert + r * stride + s;
        const b = a + 1;
        const d = baseVert + (r + 1) * stride + s;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
  };

  // Flared root buttress + naturally curved main hardwood trunk (centered around y=0..0.38, offset -0.18 so local center matches prior cylinder)
  appendTaperedTube(
    [
      [0, -0.2, 0],
      [0.008, -0.08, 0.004],
      [0.014, 0.05, -0.006],
      [0.006, 0.19, -0.004],
    ],
    [0.068, 0.044, 0.032, 0.02],
    7,
  );

  // 3 diverging upper limbs supporting the canopy cards
  const limbAngles = [0.3, 2.38, 4.45];
  for (let i = 0; i < limbAngles.length; i++) {
    const a = limbAngles[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const reach = 0.13 + (i % 2) * 0.03;
    const hTop = 0.25 + (i % 2) * 0.03;
    appendTaperedTube(
      [
        [0.008, 0.09, -0.004],
        [ca * reach * 0.55, 0.18, sa * reach * 0.55],
        [ca * reach, hTop, sa * reach],
      ],
      [0.022, 0.015, 0.008],
      5,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a lightweight merged architectural cornice + mid-floor balcony ledge trim geometry
 * spanning a unit building box [-0.5..0.5] so urban houses gain crisp horizontal relief and
 * cast real architectural shadows instead of looking like flat Roblox boxes.
 */
export function createBuildingTrimGeometry(): THREE.BufferGeometry {
  const boxes: Array<{ w: number; h: number; d: number; y: number; z: number }> = [
    // Top roof cornice band wrapping all 4 walls
    { w: 1.07, h: 0.055, d: 1.07, y: 0.48, z: 0 },
    // Mid-height concrete floor slab belt course
    { w: 1.045, h: 0.04, d: 1.045, y: 0.0, z: 0 },
    // Front & back cantilevered balcony slab / awning ledges
    { w: 0.72, h: 0.038, d: 0.12, y: 0.03, z: 0.54 },
    { w: 0.72, h: 0.038, d: 0.12, y: 0.03, z: -0.54 },
  ];

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (const b of boxes) {
    const tmp = new THREE.BoxGeometry(b.w, b.h, b.d);
    const pos = tmp.attributes.position as THREE.BufferAttribute;
    const norm = tmp.attributes.normal as THREE.BufferAttribute;
    const idx = tmp.getIndex()!;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i) + b.y, pos.getZ(i) + b.z);
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    for (let i = 0; i < idx.count; i++) {
      indices.push(idx.getX(i) + vertOffset);
    }
    vertOffset += pos.count;
    tmp.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

const SHARED_LEAFY_CLUSTER_GEO = createLeafyFoliageClusterGeometry();

/**
 * Builds a realistic Santo Domingo 3D cantilever traffic light pole with overhanging mast arm,
 * matte-black hooded signal housing, and glowing Red / Yellow / Green LED lenses.
 */
export function buildTrafficLightGroup(): TrafficLightRig {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.25 });

  // Vertical galvanized pole + reinforced concrete base collar
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.07, 8), poleMat);
  base.position.y = 0.035;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.68, 8), poleMat);
  pole.position.y = 0.36;
  // Horizontal overhanging cantilever arm reaching out over the lane (+X)
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.36, 7), poleMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.17, 0.68, 0);
  group.add(base, pole, arm);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0x422006,
    emissive: 0xfacc15,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x052e16,
    emissive: 0x22c55e,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });

  // Double-sided signal head hanging from cantilever arm so both oncoming & camera views see bright LEDs
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.195, 0.068), housingMat);
  head.position.set(0.28, 0.63, 0);
  group.add(head);

  const lensGeo = new THREE.SphereGeometry(0.021, 10, 8);
  const visorGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.026, 10, 1, true, 0, Math.PI);
  visorGeo.rotateX(Math.PI / 2);

  const lenses: Array<[number, THREE.MeshStandardMaterial]> = [
    [0.688, redMat],
    [0.63, yellowMat],
    [0.572, greenMat],
  ];
  for (const [ly, mat] of lenses) {
    for (const zSign of [-1, 1]) {
      const lens = new THREE.Mesh(lensGeo, mat);
      lens.position.set(0.28, ly, zSign * 0.032);
      lens.scale.set(1, 1, 0.45);
      const visor = new THREE.Mesh(visorGeo, housingMat);
      visor.position.set(0.28, ly + 0.008, zSign * 0.044);
      group.add(lens, visor);
    }
  }

  // Secondary pedestrian-height auxiliary signal box on main pole
  const auxHead = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.145, 0.052), housingMat);
  auxHead.position.set(0, 0.42, 0.032);
  group.add(auxHead);
  for (const [ly, mat] of [
    [0.462, redMat],
    [0.42, yellowMat],
    [0.378, greenMat],
  ] as Array<[number, THREE.MeshStandardMaterial]>) {
    const auxLens = new THREE.Mesh(lensGeo, mat);
    auxLens.position.set(0, ly, 0.056);
    auxLens.scale.set(0.75, 0.75, 0.4);
    group.add(auxLens);
  }

  return { group, redMat, yellowMat, greenMat };
}

/**
 * Shared low-poly beveled sedan/SUV side silhouette built via ExtrudeGeometry
 * so cars have authentic sloped windshields, hoods, trunks, and wheel wells.
 */
function createCarBodyGeometry(kind: Exclude<VehicleKind, 'bus'>): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (kind === 'suv') {
    shape.moveTo(-0.24, 0.03);
    shape.lineTo(0.24, 0.03);
    shape.lineTo(0.24, 0.11);
    shape.lineTo(0.14, 0.125);
    shape.lineTo(0.08, 0.2);
    shape.lineTo(-0.19, 0.2);
    shape.lineTo(-0.23, 0.125);
    shape.lineTo(-0.24, 0.03);
  } else {
    shape.moveTo(-0.22, 0.03);
    shape.lineTo(0.22, 0.03);
    shape.lineTo(0.22, 0.095);
    shape.lineTo(0.12, 0.11);
    shape.lineTo(0.055, 0.175);
    shape.lineTo(-0.11, 0.175);
    shape.lineTo(-0.165, 0.115);
    shape.lineTo(-0.22, 0.105);
    shape.lineTo(-0.22, 0.03);
  }

  const width = kind === 'suv' ? 0.2 : 0.185;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const SHARED_SEDAN_GEO = createCarBodyGeometry('taxi');
const SHARED_SUV_GEO = createCarBodyGeometry('suv');
const SHARED_TIRE_GEO = new THREE.CylinderGeometry(0.042, 0.042, 0.034, 12);
SHARED_TIRE_GEO.rotateZ(Math.PI / 2);
const SHARED_RIM_GEO = new THREE.CylinderGeometry(0.024, 0.024, 0.038, 10);
SHARED_RIM_GEO.rotateZ(Math.PI / 2);

const TIRE_MAT = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.05 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.24, metalness: 0.84 });
const GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x0b1522,
  roughness: 0.08,
  metalness: 0.14,
  clearcoat: 0.9,
  clearcoatRoughness: 0.1,
  envMapIntensity: 1.05,
});
const CHROME_MAT = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.42,
  metalness: 0.62,
  envMapIntensity: 0.65,
});
const HEADLIGHT_MAT = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  emissive: 0xfef08a,
  emissiveIntensity: 1.45,
  roughness: 0.18,
});
const CONTACT_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x0b121c,
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
});

const SHARED_HEADLIGHT_BEAM_GEO = new THREE.PlaneGeometry(0.46, 0.92);
SHARED_HEADLIGHT_BEAM_GEO.rotateX(-Math.PI / 2);

function createWheelAssembly(x: number, y: number, z: number): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(SHARED_TIRE_GEO, TIRE_MAT);
  const rim = new THREE.Mesh(SHARED_RIM_GEO, RIM_MAT);
  wheel.add(tire, rim);
  wheel.position.set(x, y, z);
  return wheel;
}

/**
 * Multi-part 3D vehicles (Santo Domingo yellow taxi, urban transit bus, SUV, sedan)
 */
export function createRealisticVehicleRig(
  kind: VehicleKind,
  bodyHex: number,
  textures: ZaracayTextureBundle,
): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  const headlightBeamMat = new THREE.MeshBasicMaterial({
    map: textures.sunGlow,
    color: 0xfff2c2,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const headlightBeam = new THREE.Mesh(SHARED_HEADLIGHT_BEAM_GEO, headlightBeamMat);
  headlightBeam.position.set(0, 0.025, kind === 'bus' ? 0.86 : 0.68);
  headlightBeam.scale.set(kind === 'bus' ? 1.25 : 0.95, 1, kind === 'bus' ? 1.25 : 0.95);
  headlightBeam.visible = false;
  group.add(headlightBeam);

  if (kind === 'bus') {
    // Authentic Santo Domingo urban bus: CIA. EJECUTRANS S.A. (Hino 500 body with natural automotive lacquer)
    const busSideMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.busEjecutransSide,
      roughness: 0.36,
      metalness: 0.16,
      clearcoat: 0.55,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.72,
    });
    const busRoofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.busEjecutransRoof,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.35,
    });
    const busFrontMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.busEjecutransFront,
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.68,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.85,
    });
    const busRearMat = new THREE.MeshPhysicalMaterial({
      color: 0xf24c1e,
      roughness: 0.42,
      metalness: 0.16,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.6,
    });
    const busUnderMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.2,
    });
    const mirrorHousingMat = new THREE.MeshStandardMaterial({
      color: 0xea3c19,
      roughness: 0.35,
      metalness: 0.25,
    });
    const mirrorArmMat = new THREE.MeshStandardMaterial({
      color: 0x1a2d6d,
      roughness: 0.4,
      metalness: 0.35,
    });
    const amberMarkerMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });

    // Main sculpted bus chassis hull (BoxGeometry face order: +X, -X, +Y, -Y, +Z front, -Z rear)
    const busBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.255, 0.265, 0.78),
      [busSideMat, busSideMat, busRoofMat, busUnderMat, busFrontMat, busRearMat],
    );
    busBody.position.y = 0.185;
    group.add(busBody);

    // Sleek dark aerodynamic upper front brow + 4 glowing amber roof clearance lights (photo #3)
    const frontBrow = new THREE.Mesh(
      new THREE.BoxGeometry(0.245, 0.032, 0.085),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.42 }),
    );
    frontBrow.position.set(0, 0.326, 0.335);
    frontBrow.rotation.x = 0.2;
    group.add(frontBrow);

    const markerGeo = new THREE.BoxGeometry(0.018, 0.012, 0.014);
    for (const mx of [-0.075, -0.025, 0.025, 0.075]) {
      const m = new THREE.Mesh(markerGeo, amberMarkerMat);
      m.position.set(mx, 0.344, 0.365);
      group.add(m);
    }

    // Iconic tall forward-arching twin side mirrors (orange/red pods on dark navy arms!)
    for (const side of [-1, 1]) {
      const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.065), mirrorArmMat);
      armTop.position.set(side * 0.132, 0.295, 0.395);
      const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.028), mirrorHousingMat);
      mirrorPod.position.set(side * 0.144, 0.255, 0.422);
      group.add(armTop, mirrorPod);
    }

    // Rear tinted window & roof A/C unit + emergency ventilation hatch
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.09, 0.014), GLASS_MAT);
    rearGlass.position.set(0, 0.242, -0.392);
    const acPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.028, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.2 }),
    );
    acPod.position.set(0, 0.328, -0.05);
    const rearStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.045, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x1a2d6d, roughness: 0.4 }),
    );
    rearStripe.position.set(0, 0.165, -0.392);
    group.add(rearGlass, acPod, rearStripe);

    // Lower silver-chrome front skirt bumper & dual bright LED headlights / brake taillights
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.036, 0.026),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.62 }),
    );
    bumper.position.set(0, 0.072, 0.392);
    group.add(bumper);

    const lightGeo = new THREE.BoxGeometry(0.048, 0.022, 0.014);
    for (const sx of [-0.088, 0.088]) {
      const hl = new THREE.Mesh(lightGeo, HEADLIGHT_MAT);
      hl.position.set(sx, 0.105, 0.392);
      const tl = new THREE.Mesh(lightGeo, brakeLightsMat);
      tl.position.set(sx, 0.115, -0.394);
      group.add(hl, tl);
    }

    // Heavy-duty Hino 500 bus tires with silver alloy hubs
    for (const [wx, wz] of [
      [-0.124, 0.235],
      [0.124, 0.235],
      [-0.124, -0.225],
      [0.124, -0.225],
    ]) {
      const w = createWheelAssembly(wx, 0.046, wz);
      w.scale.set(1.15, 1.2, 1.2);
      wheels.push(w);
      group.add(w);
    }

    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowSoft,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.96), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.008;
    group.add(shadow);
  } else {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: bodyHex,
      roughness: 0.3,
      metalness: 0.28,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.85,
    });
    const hull = new THREE.Mesh(kind === 'suv' ? SHARED_SUV_GEO : SHARED_SEDAN_GEO, bodyMat);
    group.add(hull);

    const isSuv = kind === 'suv';
    const glassBox = new THREE.Mesh(
      new THREE.BoxGeometry(isSuv ? 0.185 : 0.172, isSuv ? 0.068 : 0.056, isSuv ? 0.25 : 0.18),
      GLASS_MAT,
    );
    glassBox.position.set(0, isSuv ? 0.155 : 0.136, isSuv ? -0.04 : -0.022);
    group.add(glassBox);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.032, 0.025), CHROME_MAT);
    frontBumper.position.set(0, 0.056, isSuv ? 0.245 : 0.225);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.032, 0.025), CHROME_MAT);
    rearBumper.position.set(0, 0.056, isSuv ? -0.245 : -0.225);
    group.add(frontBumper, rearBumper);

    const mirrorGeo = new THREE.BoxGeometry(0.026, 0.018, 0.02);
    const mL = new THREE.Mesh(mirrorGeo, bodyMat);
    mL.position.set(-0.112, 0.125, 0.06);
    const mR = new THREE.Mesh(mirrorGeo, bodyMat);
    mR.position.set(0.112, 0.125, 0.06);
    group.add(mL, mR);

    const hlGeo = new THREE.BoxGeometry(0.04, 0.022, 0.014);
    const fz = isSuv ? 0.248 : 0.228;
    const rz = isSuv ? -0.248 : -0.228;
    for (const sx of [-0.068, 0.068]) {
      const hl = new THREE.Mesh(hlGeo, HEADLIGHT_MAT);
      hl.position.set(sx, 0.088, fz);
      const tl = new THREE.Mesh(hlGeo, brakeLightsMat);
      tl.position.set(sx, 0.09, rz);
      group.add(hl, tl);
    }

    if (kind === 'taxi') {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.028, 0.032),
        new THREE.MeshStandardMaterial({
          color: 0xfffbeb,
          emissive: 0xfde047,
          emissiveIntensity: 0.75,
          roughness: 0.25,
        }),
      );
      taxiSign.position.set(0, 0.194, -0.01);
      const taxiBand = new THREE.Mesh(
        new THREE.BoxGeometry(0.212, 0.014, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 }),
      );
      taxiBand.position.set(0, 0.082, 0);
      group.add(taxiSign, taxiBand);
    }

    const wxOff = isSuv ? 0.104 : 0.098;
    const wzF = isSuv ? 0.145 : 0.135;
    const wzR = isSuv ? -0.145 : -0.135;
    for (const [wx, wz] of [
      [-wxOff, wzF],
      [wxOff, wzF],
      [-wxOff, wzR],
      [wxOff, wzR],
    ]) {
      const w = createWheelAssembly(wx, 0.042, wz);
      wheels.push(w);
      group.add(w);
    }

    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowSoft,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.62), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.008;
    group.add(shadow);
  }

  return { group, wheels, brakeLightsMat, headlightBeamMat, headlightBeam };
}

// Realistic 7.5-head natural human anatomical proportions (no blocky/chibi cartoon silhouette)
const PED_HEAD_GEO = new THREE.SphereGeometry(0.025, 16, 12);
const PED_NECK_GEO = new THREE.CylinderGeometry(0.01, 0.012, 0.018, 8);
const PED_NOSE_GEO = new THREE.ConeGeometry(0.0042, 0.009, 6);
PED_NOSE_GEO.rotateX(Math.PI / 2);
const PED_EAR_GEO = new THREE.SphereGeometry(0.0052, 6, 6);
const PED_HAIR_SHORT_GEO = new THREE.SphereGeometry(0.0268, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
const PED_HAIR_BOB_GEO = new THREE.SphereGeometry(0.0285, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72);
const PED_HAIR_LONG_BACK_GEO = new THREE.CylinderGeometry(0.025, 0.021, 0.068, 10);
const PED_PONYTAIL_GEO = new THREE.ConeGeometry(0.012, 0.048, 8);
const PED_CAP_VISOR_GEO = new THREE.BoxGeometry(0.036, 0.0048, 0.026);

// Broad shoulders tapering cleanly to waist + distinct hips/pelvis
const PED_TORSO_GEO = new THREE.CylinderGeometry(0.042, 0.033, 0.105, 12);
const PED_HIPS_GEO = new THREE.CylinderGeometry(0.034, 0.036, 0.034, 10);
const PED_SHOULDER_CAP_GEO = new THREE.SphereGeometry(0.016, 8, 8);
const PED_COLLAR_GEO = new THREE.TorusGeometry(0.016, 0.004, 6, 12);
PED_COLLAR_GEO.rotateX(Math.PI / 2);
const PED_BELT_GEO = new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10);

// Sculpted tapered thigh + lower leg trousers + realistic sneakers with rubber soles
const PED_THIGH_GEO = new THREE.CylinderGeometry(0.0165, 0.0135, 0.066, 8);
const PED_SHIN_GEO = new THREE.CylinderGeometry(0.013, 0.0105, 0.064, 8);
const PED_SHOE_GEO = new THREE.BoxGeometry(0.021, 0.013, 0.042);
const PED_SHOE_SOLE_GEO = new THREE.BoxGeometry(0.022, 0.0045, 0.044);

// Two-part arm: sleeve upper arm + bare skin forearm (or jacket cuff) + hand
const PED_UPPER_ARM_GEO = new THREE.CylinderGeometry(0.0125, 0.0108, 0.048, 8);
const PED_FOREARM_GEO = new THREE.CylinderGeometry(0.0102, 0.0085, 0.048, 8);
const PED_HAND_GEO = new THREE.SphereGeometry(0.0092, 6, 6);

const PED_BACKPACK_GEO = new THREE.BoxGeometry(0.056, 0.074, 0.03);
const UMBRELLA_CANOPY_GEO = new THREE.ConeGeometry(0.125, 0.046, 10);
const UMBRELLA_STICK_GEO = new THREE.CylinderGeometry(0.0042, 0.0042, 0.17, 5);
const PED_SHADOW_GEO = new THREE.CircleGeometry(0.072, 12);
PED_SHADOW_GEO.rotateX(-Math.PI / 2);

const SHOE_MAT = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9, envMapIntensity: 0.2 });
const SHOE_SOLE_MAT = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.92, envMapIntensity: 0.15 });
const BELT_MAT = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.82, envMapIntensity: 0.2 });
const COLLAR_MAT = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9, envMapIntensity: 0.18 });
const HAIR_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.92, envMapIntensity: 0.18 });
const HAIR_CHESTNUT_MAT = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.9, envMapIntensity: 0.2 });
const CAP_BLUE_MAT = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.88, envMapIntensity: 0.2 });
const UMBRELLA_STICK_MAT = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.4 });

/**
 * Builds a naturally proportioned (~7.5 heads tall) articulated 3D Santo Domingo citizen
 * with broad shoulders, tapered torso/hips, sleeves + skin forearms, sculpted thighs/shins/sneakers,
 * oval head with facial features, varied hairstyles, and automatic rain umbrella.
 */
export function createRealisticPedestrianRig(opts: {
  shirtHex: number;
  pantsHex: number;
  skinHex: number;
  umbrellaHex: number;
  hasBackpack: boolean;
  faceTexture: THREE.CanvasTexture;
  hairStyle: 0 | 1 | 2 | 3;
}): PedestrianRig {
  const group = new THREE.Group();

  const shirtMat = new THREE.MeshStandardMaterial({
    color: opts.shirtHex,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: opts.pantsHex,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinHex,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: opts.faceTexture,
    roughness: 0.76,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  // Sculpted upper torso (wider shoulders -> tapered waist) + hips + collar + belt
  const torso = new THREE.Mesh(PED_TORSO_GEO, shirtMat);
  torso.position.y = 0.205;
  torso.scale.set(1.06, 1.0, 0.72);
  const hips = new THREE.Mesh(PED_HIPS_GEO, pantsMat);
  hips.position.y = 0.142;
  hips.scale.set(1.02, 1.0, 0.74);
  const shoulderL = new THREE.Mesh(PED_SHOULDER_CAP_GEO, shirtMat);
  shoulderL.position.set(-0.043, 0.244, 0);
  const shoulderR = new THREE.Mesh(PED_SHOULDER_CAP_GEO, shirtMat);
  shoulderR.position.set(0.043, 0.244, 0);
  const collar = new THREE.Mesh(PED_COLLAR_GEO, COLLAR_MAT);
  collar.position.y = 0.258;
  const belt = new THREE.Mesh(PED_BELT_GEO, BELT_MAT);
  belt.position.y = 0.155;
  belt.scale.set(1.03, 1.0, 0.74);
  group.add(torso, hips, shoulderL, shoulderR, collar, belt);

  // Naturally proportioned neck & oval head (rotated -PI/2 around Y so Canvas u=0.5 face points straight along +Z!)
  const neck = new THREE.Mesh(PED_NECK_GEO, skinMat);
  neck.position.y = 0.266;

  const head = new THREE.Mesh(PED_HEAD_GEO, faceMat);
  head.position.y = 0.296;
  head.scale.set(0.9, 1.12, 0.96);
  head.rotation.y = -Math.PI / 2;

  // Sculpted 3D nose & ears catching natural directional sunlight
  const nose = new THREE.Mesh(PED_NOSE_GEO, skinMat);
  nose.position.set(0, 0.294, 0.025);
  const earL = new THREE.Mesh(PED_EAR_GEO, skinMat);
  earL.position.set(-0.023, 0.295, 0);
  const earR = new THREE.Mesh(PED_EAR_GEO, skinMat);
  earR.position.set(0.023, 0.295, 0);
  group.add(neck, head, nose, earL, earR);

  // Varied realistic 3D hairstyles (short crop, flowing shoulder hair, high ponytail, cap)
  const hairMat = opts.hairStyle === 2 ? HAIR_CHESTNUT_MAT : HAIR_DARK_MAT;
  if (opts.hairStyle === 0) {
    const hair = new THREE.Mesh(PED_HAIR_SHORT_GEO, hairMat);
    hair.position.set(0, 0.301, -0.004);
    hair.scale.set(0.92, 1.08, 0.98);
    hair.rotation.x = -0.18;
    group.add(hair);
  } else if (opts.hairStyle === 1) {
    const hair = new THREE.Mesh(PED_HAIR_BOB_GEO, hairMat);
    hair.position.set(0, 0.299, -0.006);
    hair.scale.set(0.95, 1.08, 1.0);
    hair.rotation.x = -0.24;
    const longBack = new THREE.Mesh(PED_HAIR_LONG_BACK_GEO, hairMat);
    longBack.position.set(0, 0.266, -0.015);
    longBack.scale.set(0.95, 1.0, 0.55);
    group.add(hair, longBack);
  } else if (opts.hairStyle === 2) {
    const hair = new THREE.Mesh(PED_HAIR_SHORT_GEO, hairMat);
    hair.position.set(0, 0.301, -0.004);
    hair.scale.set(0.93, 1.08, 0.98);
    hair.rotation.x = -0.2;
    const pony = new THREE.Mesh(PED_PONYTAIL_GEO, hairMat);
    pony.position.set(0, 0.286, -0.032);
    pony.rotation.x = 0.55;
    group.add(hair, pony);
  } else {
    const capDome = new THREE.Mesh(PED_HAIR_SHORT_GEO, CAP_BLUE_MAT);
    capDome.position.set(0, 0.304, -0.002);
    capDome.scale.set(0.94, 1.05, 1.0);
    const visor = new THREE.Mesh(PED_CAP_VISOR_GEO, CAP_BLUE_MAT);
    visor.position.set(0, 0.309, 0.025);
    visor.rotation.x = 0.12;
    group.add(capDome, visor);
  }

  if (opts.hasBackpack) {
    const pack = new THREE.Mesh(
      PED_BACKPACK_GEO,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, envMapIntensity: 0.18 }),
    );
    pack.position.set(0, 0.208, -0.04);
    group.add(pack);
  }

  const makeLeg = (xOff: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.132, 0);
    const thigh = new THREE.Mesh(PED_THIGH_GEO, pantsMat);
    thigh.position.y = -0.034;
    const shin = new THREE.Mesh(PED_SHIN_GEO, pantsMat);
    shin.position.set(0, -0.095, -0.002);
    const shoe = new THREE.Mesh(PED_SHOE_GEO, SHOE_MAT);
    shoe.position.set(0, -0.125, 0.009);
    const sole = new THREE.Mesh(PED_SHOE_SOLE_GEO, SHOE_SOLE_MAT);
    sole.position.set(0, -0.131, 0.009);
    pivot.add(thigh, shin, shoe, sole);
    return pivot;
  };
  const leftLeg = makeLeg(-0.02);
  const rightLeg = makeLeg(0.02);
  group.add(leftLeg, rightLeg);

  const isLongSleeve = opts.hairStyle === 3 || opts.hasBackpack;
  const makeArm = (xOff: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.242, 0);
    const upperArm = new THREE.Mesh(PED_UPPER_ARM_GEO, shirtMat);
    upperArm.position.y = -0.025;
    const forearm = new THREE.Mesh(PED_FOREARM_GEO, isLongSleeve ? shirtMat : skinMat);
    forearm.position.set(0, -0.068, 0.003);
    const hand = new THREE.Mesh(PED_HAND_GEO, skinMat);
    hand.position.set(0, -0.096, 0.004);
    pivot.add(upperArm, forearm, hand);
    return pivot;
  };
  const leftArm = makeArm(-0.048);
  const rightArm = makeArm(0.048);
  group.add(leftArm, rightArm);

  const umbrella = new THREE.Group();
  umbrella.position.set(0.036, 0.305, 0.012);
  umbrella.rotation.z = -0.08;
  const stick = new THREE.Mesh(UMBRELLA_STICK_GEO, UMBRELLA_STICK_MAT);
  stick.position.y = 0.02;
  const canopy = new THREE.Mesh(
    UMBRELLA_CANOPY_GEO,
    new THREE.MeshStandardMaterial({
      color: opts.umbrellaHex,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.y = 0.105;
  umbrella.add(stick, canopy);
  umbrella.visible = false;
  group.add(umbrella);

  const shadow = new THREE.Mesh(PED_SHADOW_GEO, CONTACT_SHADOW_MAT);
  shadow.position.y = 0.005;
  group.add(shadow);

  return { group, leftLeg, rightLeg, leftArm, rightArm, umbrella };
}

/**
 * Builds a realistically scaled Ecuadorian street vendor (vendedor ambulante):
 * wheeled carretilla cart (helados, frutas, or snacks), colorful striped market parasol umbrella,
 * and an articulated vendor NPC wearing an apron, cap, and painted facial features.
 */
export function buildStreetVendorGroup(opts: {
  variant: 'helados' | 'frutas' | 'snacks';
  faceTexture: THREE.CanvasTexture;
  parasolTexture: THREE.CanvasTexture;
}): THREE.Group {
  const group = new THREE.Group();

  const cartBodyHex =
    opts.variant === 'helados' ? 0x0284c7 : opts.variant === 'frutas' ? 0x92400e : 0xdc2626;
  const cartTrimHex =
    opts.variant === 'helados' ? 0xf8fafc : opts.variant === 'frutas' ? 0xd97706 : 0xfacc15;
  const apronHex =
    opts.variant === 'helados' ? 0xf8fafc : opts.variant === 'frutas' ? 0x15803d : 0xf59e0b;

  const cartMat = new THREE.MeshStandardMaterial({ color: cartBodyHex, roughness: 0.55, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: cartTrimHex, roughness: 0.45, metalness: 0.1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const parasolMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: opts.parasolTexture,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });

  // Wheeled vendor cart (carretilla) proportioned to human scale (~0.11 tall)
  const cartGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.072, 0.095), cartMat);
  body.position.set(0, 0.068, 0);
  const topCounter = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.014, 0.106), trimMat);
  topCounter.position.set(0, 0.108, 0);
  cartGroup.add(body, topCounter);

  // Two wheels + metal kickstand + push handle bar
  const wheelGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.014, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wz of [-0.052, 0.052]) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(-0.028, 0.028, wz);
    cartGroup.add(wheel);
  }
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.042, 6), metalMat);
  leg.position.set(0.052, 0.021, 0);
  const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.007, 0.007), metalMat);
  handleL.position.set(0.095, 0.092, -0.036);
  const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.007, 0.007), metalMat);
  handleR.position.set(0.095, 0.092, 0.036);
  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.08), metalMat);
  handleBar.position.set(0.12, 0.092, 0);
  cartGroup.add(leg, handleL, handleR, handleBar);

  // Merchandise display atop the cart
  if (opts.variant === 'frutas') {
    const fruitColors = [0xfacc15, 0xf97316, 0x22c55e, 0xef4444];
    const fruitGeo = new THREE.SphereGeometry(0.014, 7, 6);
    for (let f = 0; f < 6; f++) {
      const fx = -0.045 + (f % 3) * 0.042;
      const fz = f < 3 ? -0.022 : 0.022;
      const fruit = new THREE.Mesh(
        fruitGeo,
        new THREE.MeshStandardMaterial({ color: fruitColors[f % fruitColors.length], roughness: 0.6 }),
      );
      fruit.position.set(fx, 0.126, fz);
      cartGroup.add(fruit);
    }
  } else if (opts.variant === 'helados') {
    const coolerLid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.075), trimMat);
    coolerLid.position.set(-0.01, 0.124, 0);
    cartGroup.add(coolerLid);
  } else {
    // Glass display case for street snacks/empanadas
    const glassCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.044, 0.075),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.15,
        transparent: true,
        opacity: 0.62,
      }),
    );
    glassCase.position.set(-0.01, 0.136, 0);
    cartGroup.add(glassCase);
  }

  // Tall umbrella pole + colorful striped market parasol canopy
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.24, 6), metalMat);
  pole.position.set(-0.015, 0.14, -0.025);
  const parasol = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.062, 12), parasolMat);
  parasol.position.set(-0.015, 0.245, -0.025);
  cartGroup.add(pole, parasol);

  // Soft contact shadow under cart
  const cartShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.13, 12),
    CONTACT_SHADOW_MAT,
  );
  cartShadow.rotation.x = -Math.PI / 2;
  cartShadow.position.set(0, 0.005, 0);
  cartGroup.add(cartShadow);

  group.add(cartGroup);

  // Articulated street vendor NPC standing beside push handles (scale 0.45 matching all citizens)
  const vendorRig = createRealisticPedestrianRig({
    shirtHex: opts.variant === 'helados' ? 0x0ea5e9 : opts.variant === 'frutas' ? 0xf59e0b : 0xef4444,
    pantsHex: 0x1e293b,
    skinHex: 0xc6865c,
    umbrellaHex: 0x0284c7,
    hasBackpack: false,
    faceTexture: opts.faceTexture,
    hairStyle: 3,
  });
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.074, 0.098, 0.012),
    new THREE.MeshStandardMaterial({ color: apronHex, roughness: 0.8 }),
  );
  apron.position.set(0, 0.135, 0.044);
  vendorRig.group.add(apron);
  vendorRig.rightArm.rotation.x = -0.45;
  vendorRig.leftArm.rotation.x = -0.42;
  vendorRig.group.scale.setScalar(0.45);
  vendorRig.group.position.set(0.155, 0, 0.01);
  vendorRig.group.rotation.y = -Math.PI * 0.42;
  group.add(vendorRig.group);

  return group;
}

/**
 * Builds an authentic Parque Zaracay / Plaza Cívica folding canvas canopy tent (carpa plegable)
 * in royal blue, white, or red with a metallic shaved-ice ("GRANIZADOS") cart, translucent ice block,
 * colorful syrup bottles, "GRANIZADOS" front valence banner, and an articulated vendor NPC.
 */
export function buildGranizadoTentStandGroup(opts: {
  tentHex: number;
  faceTexture: THREE.CanvasTexture;
  bannerTexture: THREE.CanvasTexture;
}): THREE.Group {
  const group = new THREE.Group();

  const tentMat = new THREE.MeshStandardMaterial({
    color: opts.tentHex,
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.7,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: opts.bannerTexture,
    roughness: 0.45,
  });
  const cartSteelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.68,
  });
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
  });

  // 4 slender folding-tent steel corner poles + foot plates (footprint ~0.34 x 0.30, height ~0.27)
  const halfW = 0.165;
  const halfD = 0.145;
  const eaveY = 0.215;
  const legGeo = new THREE.CylinderGeometry(0.0055, 0.006, eaveY, 6);
  for (const sx of [-halfW, halfW]) {
    for (const sz of [-halfD, halfD]) {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(sx, eaveY * 0.5, sz);
      group.add(leg);
    }
  }

  // Pyramidal canvas canopy roof (4-sided cone rotated 45 deg to align squarely with poles)
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.245, 0.092, 4), tentMat);
  canopy.rotation.y = Math.PI / 4;
  canopy.position.y = eaveY + 0.045;
  group.add(canopy);

  // Side canvas valence aprons + crisp "GRANIZADOS" banner along front (+Z) & back (-Z) eaves
  const valenceSideGeo = new THREE.BoxGeometry(0.006, 0.036, halfD * 2.04);
  for (const sx of [-halfW, halfW]) {
    const sideApron = new THREE.Mesh(valenceSideGeo, tentMat);
    sideApron.position.set(sx, eaveY - 0.015, 0);
    group.add(sideApron);
  }
  const frontBanner = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.04, 0.044, 0.008), bannerMat);
  frontBanner.position.set(0, eaveY - 0.016, halfD);
  const backApron = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.04, 0.036, 0.006), tentMat);
  backApron.position.set(0, eaveY - 0.015, -halfD);
  group.add(frontBanner, backApron);

  // Metallic Granizados wheeled cart centered under the tent
  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.092), cartSteelMat);
  cartBody.position.set(-0.02, 0.068, 0.03);
  const cartStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.164, 0.02, 0.095),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }),
  );
  cartStripe.position.set(-0.02, 0.068, 0.03);
  const cartGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.135, 0.048, 0.074),
    new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      roughness: 0.12,
      transparent: true,
      opacity: 0.58,
    }),
  );
  cartGlass.position.set(-0.02, 0.128, 0.03);
  // Translucent shaved-ice block inside glass vitrine
  const iceBlock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.034, 0.042), iceMat);
  iceBlock.position.set(-0.048, 0.122, 0.03);
  group.add(cartBody, cartStripe, cartGlass, iceBlock);

  // 4 vibrant Ecuadorian granizado syrup bottles (mora, menta, maracuyá, chicle) atop counter
  const syrupColors = [0xdc2626, 0x16a34a, 0xfacc15, 0x0ea5e9];
  const bottleGeo = new THREE.CylinderGeometry(0.007, 0.0085, 0.032, 7);
  for (let b = 0; b < syrupColors.length; b++) {
    const bottle = new THREE.Mesh(
      bottleGeo,
      new THREE.MeshStandardMaterial({ color: syrupColors[b], roughness: 0.25 }),
    );
    bottle.position.set(0.005 + b * 0.017, 0.122, 0.032);
    group.add(bottle);
  }

  // Two cart wheels
  const wheelGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.012, 10);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wz of [-0.018, 0.078]) {
    const wheel = new THREE.Mesh(wheelGeo, TIRE_MAT);
    wheel.position.set(-0.055, 0.026, wz);
    group.add(wheel);
  }

  // Articulated granizado vendor NPC standing behind the cart facing customers (+Z)
  const vendor = createRealisticPedestrianRig({
    shirtHex: 0xf8fafc,
    pantsHex: 0x1e293b,
    skinHex: 0xd9a077,
    umbrellaHex: 0x0284c7,
    hasBackpack: false,
    faceTexture: opts.faceTexture,
    hairStyle: 1,
  });
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.076, 0.1, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.78 }),
  );
  apron.position.set(0, 0.136, 0.044);
  vendor.group.add(apron);
  vendor.leftArm.rotation.x = -0.38;
  vendor.rightArm.rotation.x = -0.52;
  vendor.group.scale.setScalar(0.45);
  vendor.group.position.set(0.03, 0, -0.055);
  group.add(vendor.group);

  // Ground shadow under tent
  const tentShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.34), CONTACT_SHADOW_MAT);
  tentShadow.rotation.x = -Math.PI / 2;
  tentShadow.position.y = 0.006;
  group.add(tentShadow);

  return group;
}

/**
 * Builds a realistically scaled (0.45) seated/resting urban park-bench character
 * with painted facial features, hooded sweatshirt/jacket, slouched seated posture,
 * and optional worn backpack or folded bundle resting beside them.
 */
export function buildSeatedUrbanCharacterGroup(opts: {
  hoodieHex: number;
  pantsHex: number;
  skinHex: number;
  faceTexture: THREE.CanvasTexture;
  hasBundle: boolean;
}): THREE.Group {
  const group = new THREE.Group();
  const rigRoot = new THREE.Group();

  const hoodieMat = new THREE.MeshStandardMaterial({ color: opts.hoodieHex, roughness: 0.9 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsHex, roughness: 0.92 });
  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinHex, roughness: 0.72 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: opts.faceTexture,
    roughness: 0.68,
  });

  // Slightly hunched/slouched seated torso & hoodie hood collar
  const torso = new THREE.Mesh(PED_TORSO_GEO, hoodieMat);
  torso.position.set(0, 0.115, 0.008);
  torso.rotation.x = 0.24;

  const hoodCowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
    hoodieMat,
  );
  hoodCowl.position.set(0, 0.204, 0.016);
  hoodCowl.rotation.x = -0.35;

  const neck = new THREE.Mesh(PED_NECK_GEO, skinMat);
  neck.position.set(0, 0.174, 0.022);

  const head = new THREE.Mesh(PED_HEAD_GEO, faceMat);
  head.position.set(0, 0.206, 0.026);
  head.scale.set(0.95, 1.08, 0.96);
  head.rotation.y = -Math.PI / 2;
  head.rotation.z = 0.16; // head slightly tilted forward resting

  const nose = new THREE.Mesh(PED_NOSE_GEO, skinMat);
  nose.position.set(0, 0.201, 0.052);

  rigRoot.add(torso, hoodCowl, neck, head, nose);

  // Seated thighs extending forward + shins hanging down with shoes
  const thighGeo = new THREE.CapsuleGeometry(0.015, 0.058, 4, 6);
  const shinGeo = new THREE.CapsuleGeometry(0.013, 0.056, 4, 6);
  for (const xOff of [-0.024, 0.024]) {
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(xOff, 0.068, 0.044);

    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.set(xOff, 0.036, 0.082);

    const shoe = new THREE.Mesh(PED_SHOE_GEO, SHOE_MAT);
    shoe.position.set(xOff, 0.008, 0.094);

    rigRoot.add(thigh, shin, shoe);
  }

  // Arms resting forward onto knees (sleeved upper arm + forearm + hand)
  for (const xOff of [-0.044, 0.044]) {
    const upperArm = new THREE.Mesh(PED_UPPER_ARM_GEO, hoodieMat);
    upperArm.position.set(xOff, 0.132, 0.026);
    upperArm.rotation.x = -0.58;
    const forearm = new THREE.Mesh(PED_FOREARM_GEO, hoodieMat);
    forearm.position.set(xOff * 0.88, 0.102, 0.054);
    forearm.rotation.x = -0.95;
    const hand = new THREE.Mesh(PED_HAND_GEO, skinMat);
    hand.position.set(xOff * 0.8, 0.086, 0.072);
    rigRoot.add(upperArm, forearm, hand);
  }

  // Optional worn backpack & folded cardboard/blanket bundle resting beside feet
  if (opts.hasBundle) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.082, 0.048),
      new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.92 }),
    );
    bag.position.set(0.082, 0.041, 0.03);
    bag.rotation.y = 0.28;
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.095, 8),
      new THREE.MeshStandardMaterial({ color: 0x785a3c, roughness: 0.92 }),
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.set(-0.075, 0.018, 0.052);
    rigRoot.add(bag, roll);
  }

  rigRoot.scale.setScalar(0.45);
  group.add(rigRoot);
  return group;
}

/**
 * Realistic multi-frond Tropical Royal Palm Tree with gracefully arched drooping fronds
 */
export function buildTropicalPalmGroup(heightScale = 1.0): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7b6b5d, roughness: 0.92 });
  const crownshaftMat = new THREE.MeshStandardMaterial({ color: 0x2f5e34, roughness: 0.78 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x22543d,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });

  const segCount = 5;
  let curY = 0;
  let curX = 0;
  for (let i = 0; i < segCount; i++) {
    const h = 0.16 * heightScale;
    const rBot = (0.036 - i * 0.004) * heightScale;
    const rTop = (0.031 - i * 0.004) * heightScale;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 7), trunkMat);
    seg.position.set(curX, curY + h * 0.5, 0);
    seg.rotation.z = -0.025 * i;
    group.add(seg);
    curY += h * 0.95;
    curX += 0.006 * i * heightScale;
  }

  // Smooth green crownshaft at top of Royal Palm trunk
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022 * heightScale, 0.025 * heightScale, 0.11 * heightScale, 7),
    crownshaftMat,
  );
  shaft.position.set(curX, curY + 0.04 * heightScale, 0);
  group.add(shaft);
  curY += 0.08 * heightScale;

  // 11 gracefully arched multi-segment drooping palm fronds
  for (let f = 0; f < 11; f++) {
    const angle = (f / 11) * Math.PI * 2 + (f % 2) * 0.15;
    const lift = f % 2 === 0 ? 0.14 : -0.08;
    const frondPivot = new THREE.Group();
    frondPivot.position.set(curX, curY, 0);
    frondPivot.rotation.y = angle;

    // 3 curved segments per frond forming a natural tropical arch
    let sx = 0;
    let sy = 0;
    for (let s = 0; s < 3; s++) {
      const segLen = (0.14 - s * 0.015) * heightScale;
      const segW = (0.055 - s * 0.014) * heightScale;
      const pitch = lift - s * 0.48;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(segLen, 0.008 * heightScale, segW),
        frondMat,
      );
      blade.rotation.z = pitch;
      blade.position.set(
        sx + Math.cos(pitch) * segLen * 0.5,
        sy + Math.sin(pitch) * segLen * 0.5,
        0,
      );
      frondPivot.add(blade);
      sx += Math.cos(pitch) * segLen * 0.92;
      sy += Math.sin(pitch) * segLen * 0.92;
    }
    group.add(frondPivot);
  }
  return group;
}

/**
 * Organic multi-branch broad-canopy tropical shade tree matching Parque Zaracay photography
 * Built with fissured bark trunks/boughs + GTA V-style alpha-cutout leafy branch cards (zero smooth sphere blobs!)
 */
function buildBroadParkTree(
  scale = 1.0,
  darkVariant = false,
  textures?: ZaracayTextureBundle,
): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: textures ? 0xffffff : 0x4d382a,
    map: textures?.treeBark ?? null,
    bumpMap: textures?.treeBarkBump ?? null,
    bumpScale: 0.022,
    roughness: 0.92,
  });

  const makeLeafMat = (hex: number) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      map: textures?.foliageCanopyAlpha ?? null,
      alphaTest: textures ? 0.42 : 0,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.02,
    });

  const leafMatA = makeLeafMat(darkVariant ? 0x98bf92 : 0xb5d6a6);
  const leafMatB = makeLeafMat(darkVariant ? 0xb4d4a8 : 0xd2ebb8);
  const leafMatC = makeLeafMat(darkVariant ? 0xcce0b8 : 0xe5f5c6);

  // Main trunk with flared buttress root collar + 4 diverging upper limbs
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024 * scale, 0.048 * scale, 0.36 * scale, 7),
    trunkMat,
  );
  trunk.position.y = 0.18 * scale;
  tree.add(trunk);

  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + 0.35;
    const branch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011 * scale, 0.021 * scale, 0.25 * scale, 6),
      trunkMat,
    );
    branch.position.set(Math.cos(ba) * 0.08 * scale, 0.36 * scale, Math.sin(ba) * 0.08 * scale);
    branch.rotation.z = -Math.cos(ba) * 0.56;
    branch.rotation.x = Math.sin(ba) * 0.56;
    tree.add(branch);
  }

  // 11 layered multi-card leafy foliage clusters forming a natural airy tropical shade crown
  const clusters: Array<[number, number, number, number, number, number]> = [
    [0, 0.47, 0, 1.08, 0.82, 0],
    [-0.17, 0.43, 0.11, 0.88, 0.74, 1],
    [0.18, 0.44, -0.09, 0.92, 0.76, 1],
    [0.14, 0.41, 0.16, 0.84, 0.72, 0],
    [-0.15, 0.42, -0.15, 0.86, 0.72, 0],
    [-0.25, 0.39, -0.02, 0.74, 0.66, 2],
    [0.24, 0.4, 0.05, 0.74, 0.66, 2],
    [0.02, 0.41, 0.24, 0.76, 0.68, 1],
    [-0.03, 0.42, -0.23, 0.76, 0.68, 1],
    [0.08, 0.54, 0.05, 0.82, 0.72, 2],
    [-0.08, 0.56, -0.04, 0.78, 0.7, 2],
  ];
  const mats = [leafMatA, leafMatB, leafMatC];
  for (let i = 0; i < clusters.length; i++) {
    const [px, py, pz, rXZ, rY, mIdx] = clusters[i];
    const cluster = new THREE.Mesh(SHARED_LEAFY_CLUSTER_GEO, mats[mIdx]);
    cluster.position.set(px * scale, py * scale, pz * scale);
    cluster.rotation.set((i % 3) * 0.12 - 0.1, i * 1.15, (i % 2) * 0.1 - 0.05);
    cluster.scale.set(rXZ * scale, rY * scale, rXZ * scale * 0.96);
    tree.add(cluster);
  }
  return tree;
}

/**
 * High-fidelity Santo Domingo Río Pove vehicular bridges matching real architectural specs:
 * - 'toachi' (Puente Av. Río Toachi): single clear span on post-tensioned longitudinal concrete girders
 *   (ZERO mid-channel piers blocking flood flow!), reinforced concrete abutments + grey stone gabion wing walls,
 *   yellow-and-black painted safety curbs, GAD Municipal yellow & lead-grey double tubular metal railings,
 *   and galvanized LED streetlamps along both sidewalks.
 * - 'calazacon' (Puente Av. Abraham Calazacón): wider 4-lane arterial box-girder viaduct with raised central
 *   median (parterre) + double-arm central LED lighting masts, yellow-and-black curbs, yellow/lead-grey rails,
 *   and heavy concrete wing abutments.
 */
export function buildDetailedBridgeGroup(
  span: BridgeDeckSpan,
  textures: ZaracayTextureBundle,
  variant: 'toachi' | 'calazacon' = 'toachi',
): THREE.Group {
  const group = new THREE.Group();
  const isCalazacon = variant === 'calazacon';
  const roadW = span.roadHalfWidth * 2;
  const walkW = Math.max(0.16, span.totalHalfWidth - span.roadHalfWidth);
  const deckSlopedLen = span.slopedLength;
  const edgeX = roadW * 0.5 + walkW * 0.5;
  const railX = roadW * 0.5 + walkW - 0.032;
  const slopeTan = Math.tan(span.pitchRad);
  const deckYAtLocalZ = (lz: number) => -lz * slopeTan;

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.bridgeAsphalt,
    roughness: 0.84,
    metalness: 0.06,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaef,
    map: textures.concreteWeathered,
    roughness: 0.84,
    metalness: 0.04,
  });
  const concreteDarkMat = new THREE.MeshStandardMaterial({
    color: 0xb0b8c2,
    map: textures.concreteWeathered,
    roughness: 0.9,
    metalness: 0.04,
  });
  const jointSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.72,
  });
  const curbSafetyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curbYellowBlack,
    roughness: 0.72,
    metalness: 0.05,
  });
  // Authentic GAD Municipal Santo Domingo yellow + lead-grey tubular metal bridge railings
  const railYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.42,
  });
  const railLeadGreyMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.42,
    metalness: 0.62,
  });
  const galvPoleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.34,
    metalness: 0.72,
  });
  const gabionMat = new THREE.MeshStandardMaterial({
    color: 0xbec2c6,
    map: textures.riverbedStone,
    roughness: 0.94,
    metalness: 0.06,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Sub-group aligned precisely with the graded bridge slope (top of asphalt sits at local y = 0!)
  const deckGroup = new THREE.Group();
  deckGroup.rotation.x = span.pitchRad;
  group.add(deckGroup);

  // 1. Main asphalt roadway deck slab (top surface flush at y = 0, seamless with street elevation!)
  const deckThickness = 0.13;
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(roadW, deckThickness, deckSlopedLen + 0.04),
    deckMat,
  );
  deck.position.y = -deckThickness * 0.5;
  deck.receiveShadow = true;
  deckGroup.add(deck);

  // Metallic expansion joint plates (juntas de dilatación) at both abutment thresholds
  const jointGeo = new THREE.BoxGeometry(roadW + walkW * 1.9, 0.018, 0.055);
  for (const zSign of [-1, 1]) {
    const joint = new THREE.Mesh(jointGeo, jointSteelMat);
    joint.position.set(0, -0.002, zSign * (deckSlopedLen * 0.5));
    deckGroup.add(joint);
  }

  // 2. Post-tensioned longitudinal concrete box-girders underneath (single clear span — NO mid-channel piers!)
  const girderCount = isCalazacon ? 4 : 3;
  const girderGeo = new THREE.BoxGeometry(isCalazacon ? 0.15 : 0.12, 0.22, deckSlopedLen * 0.96);
  for (let g = 0; g < girderCount; g++) {
    const frac = g / (girderCount - 1) - 0.5;
    const girder = new THREE.Mesh(girderGeo, concreteDarkMat);
    girder.position.set(frac * (roadW * 0.74), -deckThickness - 0.1, 0);
    deckGroup.add(girder);
  }
  // Transverse concrete diaphragms stiffening the underside girders
  const diaphragmGeo = new THREE.BoxGeometry(roadW + walkW * 1.5, 0.15, 0.09);
  for (const dz of [-deckSlopedLen * 0.3, 0, deckSlopedLen * 0.3]) {
    const diag = new THREE.Mesh(diaphragmGeo, concreteDarkMat);
    diag.position.set(0, -deckThickness - 0.075, dz);
    deckGroup.add(diag);
  }

  // 3. Raised concrete pedestrian sidewalks + yellow-and-black painted safety inner curbs
  const walkGeo = new THREE.BoxGeometry(walkW, 0.175, deckSlopedLen + 0.02);
  const curbGeo = new THREE.BoxGeometry(0.048, 0.185, deckSlopedLen + 0.02);
  const plinthGeo = new THREE.BoxGeometry(0.058, 0.075, deckSlopedLen + 0.02);
  const tubeGeo = new THREE.CylinderGeometry(0.015, 0.015, deckSlopedLen, 8);
  tubeGeo.rotateX(Math.PI / 2);

  for (const sign of [-1, 1]) {
    const walk = new THREE.Mesh(walkGeo, concreteMat);
    walk.position.set(sign * edgeX, -0.032, 0);
    const curb = new THREE.Mesh(curbGeo, curbSafetyMat);
    curb.position.set(sign * (roadW * 0.5 + 0.022), -0.024, 0);
    const sx = sign * railX;
    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.set(sx, 0.085, 0);
    const topYellowTube = new THREE.Mesh(tubeGeo, railYellowMat);
    topYellowTube.position.set(sx, 0.245, 0);
    const midGreyTube = new THREE.Mesh(tubeGeo, railLeadGreyMat);
    midGreyTube.position.set(sx, 0.17, 0);
    deckGroup.add(walk, curb, plinth, topYellowTube, midGreyTube);
  }

  if (isCalazacon) {
    const median = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, deckSlopedLen), curbSafetyMat);
    median.position.set(0, 0.025, 0);
    deckGroup.add(median);
  }

  // 4. Plumb-vertical structural elements (railing posts, entrance bollards, LED streetlamps & grounded abutments)
  const postGeo = new THREE.BoxGeometry(0.038, 0.24, 0.038);
  const bollardGeo = new THREE.BoxGeometry(0.09, 0.28, 0.11);
  const postCount = 9;
  for (const sign of [-1, 1]) {
    const sx = sign * railX;
    for (let p = 0; p < postCount; p++) {
      const lz = (p / (postCount - 1) - 0.5) * (span.deckLength - 0.12);
      const yBase = deckYAtLocalZ(lz);
      const isEnd = p === 0 || p === postCount - 1;
      const post = new THREE.Mesh(
        isEnd ? bollardGeo : postGeo,
        isEnd ? concreteMat : p % 2 === 0 ? railLeadGreyMat : railYellowMat,
      );
      post.position.set(sx, yBase + (isEnd ? 0.14 : 0.145), lz);
      group.add(post);
    }
  }

  // 5. Plumb-vertical LED streetlamps matching Santo Domingo municipal viaducts
  if (isCalazacon) {
    for (const pz of [-span.deckLength * 0.26, span.deckLength * 0.26]) {
      const yBase = deckYAtLocalZ(pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.024, 0.72, 7), galvPoleMat);
      pole.position.set(0, yBase + 0.38, pz);
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.02), galvPoleMat);
      crossArm.position.set(0, yBase + 0.73, pz);
      for (const lx of [-0.14, 0.14]) {
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.034), lampGlowMat);
        bulb.position.set(lx, yBase + 0.715, pz);
        group.add(bulb);
      }
      group.add(pole, crossArm);
    }
  } else {
    for (const pz of [-span.deckLength * 0.3, 0, span.deckLength * 0.3]) {
      const yBase = deckYAtLocalZ(pz);
      for (const sign of [-1, 1]) {
        const sx = sign * (railX - 0.015);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.021, 0.62, 7), galvPoleMat);
        pole.position.set(sx, yBase + 0.36, pz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.018), galvPoleMat);
        arm.position.set(sx - sign * 0.07, yBase + 0.66, pz);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.02, 0.032), lampGlowMat);
        bulb.position.set(sx - sign * 0.14, yBase + 0.646, pz);
        group.add(pole, arm, bulb);
      }
    }
  }

  // 6. Deeply Grounded Reinforced Concrete End Abutments (estribos) & Neatly Recessed Bank Retaining Wing Walls
  // Buried deep below riverbank terrain so ZERO hollow gaps ever show beneath bridge approaches!
  const abutmentW = roadW + walkW * 2.04;
  const abutmentGeo = new THREE.BoxGeometry(abutmentW, 2.35, 0.44);
  const seatBeamGeo = new THREE.BoxGeometry(abutmentW + 0.08, 0.16, 0.52);
  const wingWallGeo = new THREE.BoxGeometry(0.16, 1.55, 0.72);
  const riprapGeo = new THREE.BoxGeometry(0.24, 0.85, 0.64);

  for (const zSign of [-1, 1]) {
    const az = zSign * (span.halfLength - 0.16);
    const yTop = deckYAtLocalZ(az);

    const seatBeam = new THREE.Mesh(seatBeamGeo, concreteMat);
    seatBeam.position.set(0, yTop - 0.18, az);
    const abutment = new THREE.Mesh(abutmentGeo, concreteDarkMat);
    abutment.position.set(0, yTop - 1.32, az);
    group.add(seatBeam, abutment);

    // Flared concrete wing retaining walls + embedded riverbank stone riprap cleanly below deck level
    for (const xSign of [-1, 1]) {
      const wing = new THREE.Mesh(wingWallGeo, concreteDarkMat);
      wing.position.set(
        xSign * (abutmentW * 0.5 + 0.04),
        yTop - 0.88,
        az + zSign * 0.24,
      );
      wing.rotation.y = xSign * zSign * 0.22;
      const riprap = new THREE.Mesh(riprapGeo, gabionMat);
      riprap.position.set(
        xSign * (abutmentW * 0.5 + 0.12),
        yTop - 0.92,
        az - zSign * 0.14,
      );
      group.add(wing, riprap);
    }
  }

  group.position.set(span.centerX, span.centerTopY, span.centerZ);
  group.rotation.y = span.yawRad;
  return group;
}

/**
 * Builds the "Caminería Ecológica Río Pove" elevated varnished wooden boardwalk ("madera barnizada")
 * running along the Barrio Zaracay riverbank on dark metal pilings, complete with wooden handrails,
 * steel posts, and low warm pedestrian bollard lamps.
 */
export function buildEcologicalBoardwalkGroup(
  points: Array<{ x: number; y: number; z: number }>,
  textures: ZaracayTextureBundle,
): THREE.Group {
  const group = new THREE.Group();
  if (points.length < 2) return group;

  const woodDeckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodBoardwalk,
    roughness: 0.68,
    metalness: 0.05,
  });
  const woodRailMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a21,
    roughness: 0.72,
    metalness: 0.04,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.65,
  });
  const bollardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const deckWidth = 0.24;
  const railHalfW = deckWidth * 0.46;

  // Smooth node heights gently so the wooden caminería has clean architectural grades with zero broken kinks
  const smoothPts = points.map((pt, idx) => {
    if (idx === 0 || idx === points.length - 1) return { ...pt };
    const prev = points[idx - 1];
    const next = points[idx + 1];
    return {
      x: pt.x,
      y: pt.y * 0.5 + (prev.y + next.y) * 0.25,
      z: pt.z,
    };
  });

  const pilingGeo = new THREE.CylinderGeometry(0.014, 0.017, 0.72, 6);
  const footingGeo = new THREE.CylinderGeometry(0.028, 0.034, 0.08, 6);
  const postGeo = new THREE.BoxGeometry(0.018, 0.145, 0.018);

  for (let i = 0; i < smoothPts.length - 1; i++) {
    const a = smoothPts[i];
    const b = smoothPts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.05) continue;

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5 + 0.14;
    const midZ = (a.z + b.z) * 0.5;
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(dy, segLen);
    const span3D = Math.hypot(segLen, dy);

    const segGroup = new THREE.Group();
    segGroup.position.set(midX, midY, midZ);
    segGroup.rotation.order = 'YXZ';
    segGroup.rotation.y = yaw;
    segGroup.rotation.x = pitch;

    // Varnished wooden plank walkway deck
    const plankDeck = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth, 0.032, span3D + 0.035),
      woodDeckMat,
    );
    segGroup.add(plankDeck);

    // Side dark steel longitudinal stringer beams & wooden handrails
    for (const sx of [-railHalfW, railHalfW]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, span3D + 0.025), steelMat);
      beam.position.set(sx, -0.03, 0);
      segGroup.add(beam);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.022, span3D + 0.025),
        woodRailMat,
      );
      topRail.position.set(sx, 0.138, 0);
      const midRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.014, span3D + 0.025),
        woodRailMat,
      );
      midRail.position.set(sx, 0.076, 0);
      segGroup.add(topRail, midRail);
    }

    // Low warm LED bollard lamp every other segment on riverside edge
    if (i % 2 === 0) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.11, 6), steelMat);
      bollard.position.set(railHalfW + 0.012, 0.07, 0);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.013, 0.024, 6),
        bollardGlowMat,
      );
      cap.position.set(railHalfW + 0.012, 0.13, 0);
      segGroup.add(bollard, cap);
    }

    group.add(segGroup);

    // Strictly plumb-vertical steel pilings & handrail posts grounded deep into riverbank
    const rightX = dz / segLen;
    const rightZ = -dx / segLen;
    for (const frac of i === 0 ? [0.05, 0.5, 0.95] : [0.5, 0.95]) {
      const px = a.x + dx * frac;
      const py = a.y + dy * frac + 0.14;
      const pz = a.z + dz * frac;
      for (const side of [-1, 1]) {
        const wx = px + rightX * side * railHalfW;
        const wz = pz + rightZ * side * railHalfW;
        const piling = new THREE.Mesh(pilingGeo, steelMat);
        piling.position.set(wx, py - 0.37, wz);
        const footing = new THREE.Mesh(footingGeo, steelMat);
        footing.position.set(wx, py - 0.18, wz);
        const post = new THREE.Mesh(postGeo, steelMat);
        post.position.set(wx, py + 0.072, wz);
        group.add(piling, footing, post);
      }
    }
  }

  return group;
}

/**
 * Helper to create a raised stone-curbed triangular/trapezoidal landscaped garden bed
 * with lush grass, lime-green trim hedges, and vivid magenta & yellow flowers (matching Parque Zaracay photo).
 */
function buildZaracayGardenBed(
  points2D: [number, number][],
  curbMat: THREE.Material,
  grassMat: THREE.Material,
  hedgeMat: THREE.Material,
  magentaMat: THREE.Material,
  yellowMat: THREE.Material,
): THREE.Group {
  const bed = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(points2D[0][0], points2D[0][1]);
  for (let i = 1; i < points2D.length; i++) {
    shape.lineTo(points2D[i][0], points2D[i][1]);
  }
  shape.closePath();

  // Extruded grey stone planter curb wall
  const curbGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  curbGeo.rotateX(Math.PI / 2);
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.y = 0.085;
  bed.add(curb);

  // Compute centroid to shrink inner grass/hedge/flower polygons cleanly inside the curb
  let cx = 0;
  let cz = 0;
  for (const [px, pz] of points2D) {
    cx += px;
    cz += pz;
  }
  cx /= points2D.length;
  cz /= points2D.length;

  const makeScaledShape = (shrink: number): THREE.Shape => {
    const s = new THREE.Shape();
    points2D.forEach(([px, pz], i) => {
      const ix = cx + (px - cx) * shrink;
      const iz = cz + (pz - cz) * shrink;
      if (i === 0) s.moveTo(ix, iz);
      else s.lineTo(ix, iz);
    });
    s.closePath();
    return s;
  };

  // Vibrant manicured green lawn fill (extruded thin slab so top face ALWAYS renders upward cleanly!)
  const lawnGeo = new THREE.ExtrudeGeometry(makeScaledShape(0.92), {
    depth: 0.022,
    bevelEnabled: false,
  });
  lawnGeo.rotateX(Math.PI / 2);
  const lawn = new THREE.Mesh(lawnGeo, grassMat);
  lawn.position.y = 0.108;
  bed.add(lawn);

  // Dense ornamental lime-green hedge + vivid magenta & yellow floral border along every bed edge
  const tuftGeo = new THREE.DodecahedronGeometry(0.028, 0);
  for (let i = 0; i < points2D.length; i++) {
    const [ax, az] = points2D[i];
    const [bx, bz] = points2D[(i + 1) % points2D.length];
    const iax = cx + (ax - cx) * 0.82;
    const iaz = cz + (az - cz) * 0.82;
    const ibx = cx + (bx - cx) * 0.82;
    const ibz = cz + (bz - cz) * 0.82;
    const segLen = Math.hypot(ibx - iax, ibz - iaz);
    const steps = Math.max(4, Math.floor(segLen / 0.055));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const fx = iax + (ibx - iax) * t;
      const fz = iaz + (ibz - iaz) * t;
      // Outer continuous lime-green trim hedge
      const hedge = new THREE.Mesh(tuftGeo, hedgeMat);
      hedge.position.set(fx, 0.122, fz);
      hedge.scale.set(1.25, 0.65, 1.25);
      bed.add(hedge);

      // Inner vivid magenta / yellow flower band right beside the hedge (matching photo!)
      const ifx = cx + (fx - cx) * 0.84;
      const ifz = cz + (fz - cz) * 0.84;
      const flower = new THREE.Mesh(tuftGeo, i % 2 === 0 || k % 3 !== 0 ? magentaMat : yellowMat);
      flower.position.set(ifx, 0.125, ifz);
      flower.scale.set(1.1, 0.6, 1.1);
      bed.add(flower);
    }
  }

  return bed;
}

/**
 * Builds high-fidelity Santo Domingo landmarks grounded directly in real Parque Zaracay photography:
 * - Iglesia Matriz / Catedral de la Ascensión del Señor (single tapered central clock tower, stepped crown, metal cross, sacred relief)
 * - Banco Pichincha (crisp white 4-story facade, bright yellow "BANCO PICHINCHA" sign, rooftop telecom mast)
 * - Parque Zaracay (tiered circular fountain/planter, twisted granite pedestal + Monumento a Joaquín Zaracay,
 *   iconic curved white translucent arched pergola tunnel, radial stone walkways, magenta/green garden beds, modern disc lamps)
 */
export function buildDetailedLandmarkGroup(
  spec: LandmarkStructureSpec,
  textures: ZaracayTextureBundle,
): THREE.Group {
  const group = new THREE.Group();

  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roofTerracotta,
    roughness: 0.62,
    metalness: 0.05,
  });
  const zincMat = new THREE.MeshStandardMaterial({
    color: spec.roofHex,
    map: textures.roofZinc,
    bumpMap: textures.roofBump,
    bumpScale: 0.015,
    roughness: 0.52,
    metalness: 0.16,
  });

  if (spec.kind === 'church') {
    // EXACT Iglesia Matriz de Santo Domingo (La Ascensión del Señor) facing +X toward Parque Zaracay
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xf4f1eb,
      map: textures.churchStoneWall,
      roughness: 0.84,
      metalness: 0.03,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      color: 0xd0cbc2,
      roughness: 0.82,
    });
    const darkRecessMat = new THREE.MeshStandardMaterial({
      color: 0x1f242b,
      roughness: 0.9,
    });
    const crossMetalMat = new THREE.MeshStandardMaterial({
      color: 0x2d333b,
      roughness: 0.42,
      metalness: 0.65,
    });
    const naveWallMat = new THREE.MeshStandardMaterial({
      color: 0xf2eee5,
      map: textures.facadeChurch,
      roughness: 0.82,
    });

    // 1. Main church nave behind the front facade
    const nave = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.92, spec.heightM * 0.84, spec.depthM * 0.92),
      naveWallMat,
    );
    nave.position.set(-spec.widthM * 0.08, spec.heightM * 0.42, 0);
    group.add(nave);

    // 2. Flanking left & right cream-stone front facade wings (lower than central tapered tower)
    const wingFrontX = spec.widthM * 0.36;
    for (const zSign of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 0.42), stoneMat);
      wing.position.set(wingFrontX - 0.04, 0.43, zSign * 0.47);
      const wingCap = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.06, 0.44), trimStoneMat);
      wingCap.position.set(wingFrontX - 0.04, 0.88, zSign * 0.47);
      // Decorative recessed arch/niche on each side wing
      const wingNiche = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.16), trimStoneMat);
      wingNiche.position.set(wingFrontX + 0.08, 0.72, zSign * 0.46);
      group.add(wing, wingCap, wingNiche);
    }

    // 3. Iconic Single Monumental Tapered Trapezoidal Central Bell Tower (exact match to photo!)
    const towerShape = new THREE.Shape();
    towerShape.moveTo(-0.34, 0);
    towerShape.lineTo(0.34, 0);
    towerShape.lineTo(0.21, 1.56);
    towerShape.lineTo(-0.21, 1.56);
    towerShape.closePath();

    const towerDepth = 0.44;
    const towerGeo = new THREE.ExtrudeGeometry(towerShape, {
      depth: towerDepth,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 1,
    });
    // Rotate so trapezoidal face faces +X (East into Parque Zaracay)
    towerGeo.translate(0, 0, -towerDepth / 2);
    towerGeo.rotateY(Math.PI / 2);
    const towerMesh = new THREE.Mesh(towerGeo, stoneMat);
    towerMesh.position.set(wingFrontX, 0, 0);
    group.add(towerMesh);

    // Subtle vertical projecting pilasters framing the tapered tower edges
    const frontFaceX = wingFrontX + towerDepth / 2 + 0.015;
    // 4. Stepped Concrete Crown at top of tapered tower
    const crown1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.36), trimStoneMat);
    crown1.position.set(wingFrontX, 1.63, 0);
    const crown2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.24), trimStoneMat);
    crown2.position.set(wingFrontX, 1.745, 0);
    group.add(crown1, crown2);

    // 5. Tall Slender Dark Metal Cross at the Summit
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.32, 0.022), crossMetalMat);
    crossV.position.set(wingFrontX, 1.94, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.16), crossMetalMat);
    crossH.position.set(wingFrontX, 2.0, 0);
    group.add(crossV, crossH);

    // 6. Small Dark Rectangular Belfry Opening near top of shaft
    const belfryFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.1), trimStoneMat);
    belfryFrame.position.set(frontFaceX - 0.01, 1.38, 0);
    const belfryHole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.075), darkRecessMat);
    belfryHole.position.set(frontFaceX, 1.38, 0);
    group.add(belfryFrame, belfryHole);

    // 7. Prominent Circular Black-and-White Tower Clock (centered below belfry)
    const clockBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.026, 20),
      crossMetalMat,
    );
    clockBezel.rotation.z = Math.PI / 2;
    clockBezel.position.set(frontFaceX, 1.09, 0);
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.088, 20),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.churchTowerClock,
        roughness: 0.35,
      }),
    );
    clockFace.rotation.y = Math.PI / 2;
    clockFace.position.set(frontFaceX + 0.015, 1.09, 0);
    group.add(clockBezel, clockFace);

    // 8. Framed Golden-Ochre Sacred Ascension Mural / Relief Panel (centered below clock)
    const muralFrame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.28, 0.22), trimStoneMat);
    muralFrame.position.set(frontFaceX - 0.005, 0.68, 0);
    const muralFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.185, 0.245),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.churchReliefPanel,
        roughness: 0.55,
      }),
    );
    muralFace.rotation.y = Math.PI / 2;
    muralFace.position.set(frontFaceX + 0.016, 0.68, 0);
    group.add(muralFrame, muralFace);

    // 9. Dark Recessed Main Entrance Portico below mural
    const portico = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.34), darkRecessMat);
    portico.position.set(frontFaceX - 0.02, 0.13, 0);
    group.add(portico);

    // 10. Iconic Tall Royal Palm rising behind the right (North/-Z) flank of the Church
    const churchPalm = buildTropicalPalmGroup(1.8);
    churchPalm.position.set(-0.28, 0, -0.94);
    group.add(churchPalm);

    // 11. Distant Santo Domingo centro skyline backdrop immediately behind Church & Banco Pichincha
    const bgCommMat = new THREE.MeshStandardMaterial({
      color: 0xe6e4dc,
      map: textures.facadeCommercial,
      roughness: 0.82,
    });
    const bgRoofMat = new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.85 });
    const bgCommMats = [bgCommMat, bgCommMat, bgRoofMat, bgRoofMat, bgCommMat, bgCommMat];
    const bgGreenMat = new THREE.MeshStandardMaterial({ color: 0x3b7a4a, roughness: 0.8 });
    const bgBlueMat = new THREE.MeshStandardMaterial({ color: 0x7a96ab, roughness: 0.75 });
    const skylineSpecs: Array<[number, number, number, number, number, THREE.Material | THREE.Material[]]> = [
      [-1.35, 1.85, 0.85, 0.72, 1.15, bgGreenMat],
      [-1.45, 2.85, 0.9, 0.82, 1.05, bgCommMats],
      [-1.55, -1.85, 0.85, 0.78, 1.25, bgCommMats],
      [-1.5, -2.95, 0.9, 0.92, 1.15, bgBlueMat],
      [-1.75, 0.45, 0.95, 0.76, 1.35, bgCommMats],
      [-1.75, -0.75, 0.95, 0.84, 1.15, bgCommMats],
    ];
    for (const [bx, bz, bw, bh, bd, bMat] of skylineSpecs) {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      bMesh.position.set(bx, bh * 0.5, bz);
      group.add(bMesh);
    }
  } else if (spec.kind === 'banco_pichincha') {
    // EXACT Banco Pichincha 4-story white building with bright yellow "BANCO PICHINCHA" sign & rooftop mast
    const facadeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bancoPichinchaFacade,
      roughness: 0.45,
      metalness: 0.12,
    });
    const whiteConcreteMat = new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.68,
    });
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bancoPichinchaSign,
      roughness: 0.35,
      metalness: 0.05,
    });
    const yellowBandMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.38,
    });
    const mastMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.4,
      metalness: 0.65,
    });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM),
      [facadeMat, facadeMat, whiteConcreteMat, whiteConcreteMat, facadeMat, facadeMat],
    );
    body.position.y = spec.heightM * 0.5;
    group.add(body);

    // Iconic Bright Yellow Top Fascia Band + "BANCO PICHINCHA" Banner facing +X (Parque Zaracay)
    const yellowTrim = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM + 0.02, 0.12, spec.depthM + 0.02),
      yellowBandMat,
    );
    yellowTrim.position.y = spec.heightM - 0.06;
    group.add(yellowTrim);

    const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(spec.depthM * 0.96, 0.125), signMat);
    signPlane.rotation.y = Math.PI / 2;
    signPlane.position.set(spec.widthM * 0.5 + 0.016, spec.heightM - 0.06, 0);
    group.add(signPlane);

    // White rooftop mechanical penthouse (seen on right-back of Banco Pichincha in photo)
    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.46), whiteConcreteMat);
    penthouse.position.set(-0.1, spec.heightM + 0.12, -0.26);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.5), whiteConcreteMat);
    parapet.position.set(-0.1, spec.heightM + 0.24, -0.26);
    group.add(penthouse, parapet);

    // Tall slender telecommunications antenna mast rising behind the roof (visible in photo!)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 1.35, 6), mastMat);
    mast.position.set(-0.22, spec.heightM + 0.68, 0.08);
    const mastSub = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.72, 6), mastMat);
    mastSub.position.set(0.05, spec.heightM + 0.36, -0.18);
    group.add(mast, mastSub);
  } else if (spec.kind === 'zaracay_commercial') {
    // Cream/beige 2-3 story commercial facades immediately right (North/-Z) of Iglesia Matriz matching photo
    const commMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe3,
      map: textures.facadeCommercial,
      roughness: 0.78,
    });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.8 });

    const blockA = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.9, spec.heightM * 0.85, spec.depthM * 0.55),
      commMat,
    );
    blockA.position.set(0, spec.heightM * 0.425, spec.depthM * 0.2);

    const blockB = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.95, spec.heightM * 1.12, spec.depthM * 0.48),
      commMat,
    );
    blockB.position.set(-0.04, spec.heightM * 0.56, -spec.depthM * 0.28);

    const parapetA = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.94, 0.06, spec.depthM * 0.58),
      creamMat,
    );
    parapetA.position.set(0, spec.heightM * 0.86, spec.depthM * 0.2);

    const parapetB = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.99, 0.06, spec.depthM * 0.52),
      creamMat,
    );
    parapetB.position.set(-0.04, spec.heightM * 1.13, -spec.depthM * 0.28);

    group.add(blockA, blockB, parapetA, parapetB);
  } else if (spec.kind === 'municipality') {
    // EXACT Edificio Municipal / GAD Municipal de Santo Domingo matching user's reference photo!
    // Front facade faces West (-X) directly across Av. de los Tsáchilas toward Parque Zaracay.
    const whiteWallMat = new THREE.MeshStandardMaterial({
      color: 0xf4f5f7,
      roughness: 0.72,
      metalness: 0.04,
    });
    const concreteColMat = new THREE.MeshStandardMaterial({
      color: 0xe2e5ea,
      roughness: 0.8,
    });
    const frontFacadeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.municipioFacade,
      roughness: 0.52,
      metalness: 0.08,
    });
    const sideGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bancoPichinchaFacade,
      roughness: 0.48,
      metalness: 0.14,
    });
    const darkInteriorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.9,
    });
    const steelPoleMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.72,
    });

    const w = spec.widthM;
    const d = spec.depthM;
    const mainUpperH = 0.82;
    const portalH = 0.42;

    // 1. Open ground-floor pedestrian gallery ("Pasaje") supported by sturdy concrete columns
    const colGeo = new THREE.BoxGeometry(0.18, portalH, 0.22);
    for (const cx of [-w * 0.34, w * 0.34]) {
      for (const cz of [-d * 0.42, d * 0.18]) {
        const col = new THREE.Mesh(colGeo, concreteColMat);
        col.position.set(cx, portalH * 0.5, cz);
        group.add(col);
      }
    }
    // Paved civic pedestrian gallery floor underneath the overhanging building
    const galleryPad = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.38, 0.055, d + 0.26),
      new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.86 }),
    );
    galleryPad.position.set(-0.08, 0.028, 0.05);
    group.add(galleryPad);

    // Subtle shaded interior ceiling beneath the elevated municipal bridge span
    const soffit = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.94, 0.04, d * 0.68),
      darkInteriorMat,
    );
    soffit.position.set(0, portalH, -d * 0.12);
    group.add(soffit);

    // 2. Main Elevated White Modernist 2-Story Cantilever Block (with Colibrí Tsáchila + "Municipio SANTO DOMINGO")
    const mainBodyD = d * 0.72;
    const mainBodyZ = -d * 0.14;
    const mainBody = new THREE.Mesh(
      new THREE.BoxGeometry(w, mainUpperH, mainBodyD),
      [sideGlassMat, frontFacadeMat, whiteWallMat, concreteColMat, sideGlassMat, sideGlassMat],
    );
    mainBody.position.set(0, portalH + mainUpperH * 0.5, mainBodyZ);
    group.add(mainBody);

    // 3. Setback White Rooftop Penthouse Floor (left/north top of main building as seen in photo!)
    const pentW = w * 0.68;
    const pentD = mainBodyD * 0.54;
    const pentH = 0.28;
    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(pentW, pentH, pentD),
      [sideGlassMat, sideGlassMat, whiteWallMat, whiteWallMat, sideGlassMat, sideGlassMat],
    );
    penthouse.position.set(0.06, portalH + mainUpperH + pentH * 0.5, mainBodyZ - mainBodyD * 0.16);
    const pentParapet = new THREE.Mesh(
      new THREE.BoxGeometry(pentW + 0.05, 0.08, pentD + 0.05),
      whiteWallMat,
    );
    pentParapet.position.set(0.06, portalH + mainUpperH + pentH + 0.04, mainBodyZ - mainBodyD * 0.16);
    group.add(penthouse, pentParapet);

    // 4. Iconic Right-Corner (South/+Z) Tall White Concrete Pylon Tower with Circular Porthole & Escudo!
    const pylonW = w * 0.88;
    const pylonD = d * 0.26;
    const pylonH = portalH + mainUpperH + 0.24;
    const pylonZ = d * 0.35;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(pylonW, pylonH, pylonD), whiteWallMat);
    pylon.position.set(-0.04, pylonH * 0.5, pylonZ);
    group.add(pylon);

    // Circular architectural porthole near the top of the pylon facing West (-X)
    const portholeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.012, 8, 18),
      concreteColMat,
    );
    portholeRing.rotation.y = Math.PI / 2;
    portholeRing.position.set(-0.04 - pylonW * 0.5 - 0.008, pylonH - 0.14, pylonZ + 0.05);
    const portholeCut = new THREE.Mesh(
      new THREE.CircleGeometry(0.062, 16),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd }),
    );
    portholeCut.rotation.y = -Math.PI / 2;
    portholeCut.position.set(-0.04 - pylonW * 0.5 - 0.009, pylonH - 0.14, pylonZ + 0.05);
    group.add(portholeRing, portholeCut);

    // Prominent Escudo de Santo Domingo de los Tsáchilas shield crest on the pylon front (-X)
    const crestPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.municipioCrest,
        transparent: true,
        roughness: 0.42,
      }),
    );
    crestPlane.rotation.y = -Math.PI / 2;
    crestPlane.position.set(-0.04 - pylonW * 0.5 - 0.012, pylonH - 0.42, pylonZ);
    group.add(crestPlane);

    // 5. Three Rooftop Flagpoles on the Municipal Pylon (Santo Domingo, Ecuador center tallest, Provincia)
    const rooftopFlags: Array<[number, number, THREE.CanvasTexture]> = [
      [-0.14, 0.46, textures.flagSantoDomingo],
      [0.0, 0.54, textures.flagEcuador],
      [0.14, 0.46, textures.flagProvincia],
    ];
    for (const [fz, poleH, fTex] of rooftopFlags) {
      const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, poleH, 6), steelPoleMat);
      fPole.position.set(-0.08, pylonH + poleH * 0.5, pylonZ + fz);
      const flagPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 0.115),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: fTex,
          roughness: 0.6,
          side: THREE.DoubleSide,
        }),
      );
      flagPlane.position.set(-0.08 + 0.09, pylonH + poleH - 0.065, pylonZ + fz);
      flagPlane.rotation.y = 0.22;
      group.add(fPole, flagPlane);
    }

    // 6. Row of 6 Sleek Metallic Civic Flagpoles lining the front entrance walkway (-X)
    for (let p = 0; p < 6; p++) {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.72, 6), steelPoleMat);
      fp.position.set(-w * 0.5 - 0.16, 0.36, -0.42 + p * 0.14);
      group.add(fp);
    }

    // 7. Adjacent Bright Sky-Blue 4-Story Commercial Building immediately South (+Z) matching photo!
    const blueBodyMat = new THREE.MeshStandardMaterial({
      color: 0x29a3d8,
      map: textures.facadeCommercial,
      roughness: 0.62,
    });
    const blueRoofMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
    const blueBlock = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.78, 1.02, 0.58),
      [blueBodyMat, blueBodyMat, blueRoofMat, blueRoofMat, blueBodyMat, blueBodyMat],
    );
    blueBlock.position.set(0.08, 0.51, d * 0.5 + 0.26);
    group.add(blueBlock);
  } else if (spec.kind === 'plaza_monument') {
    // EXACT Parque Zaracay matching /public/assets/aistudio/image_de315c58.png:
    // Oriented so +X is East foreground, -X leads straight through the white curved pergola toward Iglesia Matriz!
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.plazaPaver,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const stoneCurbMat = new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.82 });
    const lightStoneMat = new THREE.MeshStandardMaterial({ color: 0xbec2c6, roughness: 0.78 });
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x439c25, roughness: 0.88 });
    const limeHedgeMat = new THREE.MeshStandardMaterial({ color: 0x76b82a, roughness: 0.82 });
    const magentaFlowerMat = new THREE.MeshStandardMaterial({ color: 0xc01d63, roughness: 0.72 });
    const yellowFlowerMat = new THREE.MeshStandardMaterial({ color: 0xdfb824, roughness: 0.74 });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x4b463f,
      roughness: 0.42,
      metalness: 0.62,
    });
    const pergolaSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdce2e8,
      roughness: 0.35,
      metalness: 0.52,
    });
    const pergolaGlassMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9fc,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const lampPoleMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.55,
    });
    const lampDiscMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });

    // 1. Full light-grey concrete paved plaza pad filling the city block cleanly
    const plazaPad = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, 0.065, spec.depthM),
      plazaMat,
    );
    plazaPad.position.y = 0.032;
    group.add(plazaPad);

    // 2. Central Circular Tiered Stone Planter / Fountain + Monumento a Joaquín Zaracay
    // Positioned slightly toward +X (0.18, 0) so foreground matches photo composition!
    const monX = 0.16;
    const monZ = 0.0;

    // Outer circular stone curb + manicured bright-green lawn ring
    const outerCurb = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.61, 0.06, 28), stoneCurbMat);
    outerCurb.position.set(monX, 0.075, monZ);
    const outerLawn = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.025, 28), lawnMat);
    outerLawn.position.set(monX, 0.102, monZ);
    group.add(outerCurb, outerLawn);

    // Lime-green low hedge & magenta/yellow flower border circling the outer planter
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 0.5;
      const tuft = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.036, 0),
        i % 5 === 0 ? magentaFlowerMat : i % 3 === 0 ? yellowFlowerMat : limeHedgeMat,
      );
      tuft.position.set(monX + Math.cos(a) * r, 0.125, monZ + Math.sin(a) * r);
      tuft.scale.set(1.25, 0.72, 1.25);
      group.add(tuft);
    }

    // Inner circular raised stone fountain basin + small sago palm (exact match to photo!)
    const innerBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.09, 24), lightStoneMat);
    innerBasin.position.set(monX - 0.02, 0.135, monZ + 0.06);
    const innerTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24),
      new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.75 }),
    );
    innerTop.position.set(monX - 0.02, 0.182, monZ + 0.06);
    group.add(innerBasin, innerTop);

    // Small ornamental sago palm inside the left side of the inner stone basin
    const sagoGroup = new THREE.Group();
    sagoGroup.position.set(monX + 0.08, 0.185, monZ + 0.18);
    for (let f = 0; f < 8; f++) {
      const ang = (f / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 4), new THREE.MeshStandardMaterial({ color: 0x1b4d25, roughness: 0.8 }));
      frond.rotation.z = -Math.PI * 0.36;
      frond.rotation.y = ang;
      frond.position.set(Math.cos(ang) * 0.055, 0.045, Math.sin(ang) * 0.055);
      sagoGroup.add(frond);
    }
    group.add(sagoGroup);

    // Stepped octagonal stone monument base
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.055, 8), stoneCurbMat);
    step1.position.set(monX - 0.02, 0.21, monZ - 0.02);
    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.055, 8), lightStoneMat);
    step2.position.set(monX - 0.02, 0.26, monZ - 0.02);
    group.add(step1, step2);

    // Iconic Twisted / Sculpted Granite Pedestal (stacked rotated stone tiers matching photo!)
    for (let t = 0; t < 6; t++) {
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(0.095 + t * 0.004, 0.048, 0.095 + t * 0.004),
        t % 2 === 0 ? stoneCurbMat : lightStoneMat,
      );
      tier.position.set(monX - 0.02, 0.31 + t * 0.044, monZ - 0.02);
      tier.rotation.y = t * 0.24;
      group.add(tier);
    }
    const pedestalCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), lightStoneMat);
    pedestalCap.position.set(monX - 0.02, 0.58, monZ - 0.02);
    group.add(pedestalCap);

    // Standing Dark Bronze Monumento a Joaquín Zaracay (proportioned full figure)
    const statX = monX - 0.02;
    const statZ = monZ - 0.02;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.15, 8), bronzeMat);
    legs.position.set(statX, 0.675, statZ);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.15, 10), bronzeMat);
    chest.position.set(statX, 0.81, statZ);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), bronzeMat);
    head.position.set(statX, 0.92, statZ);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.13, 6), bronzeMat);
    armL.position.set(statX + 0.015, 0.8, statZ + 0.048);
    armL.rotation.x = 0.22;
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.13, 6), bronzeMat);
    armR.position.set(statX + 0.015, 0.8, statZ - 0.048);
    armR.rotation.x = -0.22;
    group.add(legs, chest, head, armL, armR);

    // 3. Iconic Curved White Steel-and-Translucent-Glass Arched Pergola Tunnel
    // Spans the central walkway directly between the Monumento (x = -0.32) and the West edge facing Iglesia Matriz (x = -1.16)
    const pergolaStart = -0.34;
    const pergolaEnd = -1.14;
    const pergolaLen = pergolaStart - pergolaEnd;
    const pergolaMidX = (pergolaStart + pergolaEnd) * 0.5;
    const archRadius = 0.26;
    const archCenterY = 0.13;

    // Translucent curved white canopy vault
    const canopyGeo = new THREE.CylinderGeometry(
      archRadius,
      archRadius,
      pergolaLen,
      16,
      1,
      true,
      0,
      Math.PI,
    );
    // Align cylinder axis along X with arch opening upward (+Y)
    canopyGeo.rotateZ(Math.PI / 2);
    canopyGeo.rotateX(-Math.PI / 2);
    const canopyMesh = new THREE.Mesh(canopyGeo, pergolaGlassMat);
    canopyMesh.position.set(pergolaMidX, archCenterY, 0);
    group.add(canopyMesh);

    // 9 Structural White Metal Arch Ribs + Support Posts
    const ribGeo = new THREE.TorusGeometry(archRadius + 0.008, 0.012, 6, 18, Math.PI);
    ribGeo.rotateY(Math.PI / 2);
    const postGeo = new THREE.CylinderGeometry(0.012, 0.014, archCenterY + 0.04, 6);
    for (let r = 0; r < 9; r++) {
      const rx = pergolaEnd + (r / 8) * pergolaLen;
      const rib = new THREE.Mesh(ribGeo, pergolaSteelMat);
      rib.position.set(rx, archCenterY, 0);
      group.add(rib);

      if (r % 2 === 0) {
        for (const zSign of [-1, 1]) {
          const post = new THREE.Mesh(postGeo, pergolaSteelMat);
          post.position.set(rx, archCenterY * 0.5 + 0.03, zSign * archRadius);
          group.add(post);
        }
      }
    }
    // Longitudinal metal purlins along the curved arch vault
    const purlinGeo = new THREE.CylinderGeometry(0.007, 0.007, pergolaLen + 0.02, 5);
    purlinGeo.rotateZ(Math.PI / 2);
    for (const ang of [0.22, 0.55, 0.9, 1.25, 1.57, 1.89, 2.24, 2.59, 2.92]) {
      const purlin = new THREE.Mesh(purlinGeo, pergolaSteelMat);
      purlin.position.set(
        pergolaMidX,
        archCenterY + Math.sin(ang) * (archRadius + 0.01),
        Math.cos(ang) * (archRadius + 0.01),
      );
      group.add(purlin);
    }

    // 4. Four Geometric Raised Manicured Green & Magenta-Flowered Garden Beds framing the radial walkways
    const bedPolygons: [number, number][][] = [
      // Foreground-Right (North-East quadrant)
      [
        [0.48, -0.58],
        [1.08, -0.28],
        [1.08, -1.16],
        [0.24, -1.16],
      ],
      // Foreground-Left (South-East quadrant)
      [
        [0.48, 0.58],
        [1.08, 0.28],
        [1.08, 1.16],
        [0.24, 1.16],
      ],
      // Mid-Right (North-West quadrant flanking right side of white pergola)
      [
        [-0.22, -0.44],
        [-1.08, -0.44],
        [-1.08, -1.16],
        [-0.08, -1.16],
      ],
      // Mid-Left (South-West quadrant flanking left side of white pergola)
      [
        [-0.22, 0.44],
        [-1.08, 0.44],
        [-1.08, 1.16],
        [-0.08, 1.16],
      ],
    ];
    for (const poly of bedPolygons) {
      group.add(
        buildZaracayGardenBed(
          poly,
          stoneCurbMat,
          lawnMat,
          limeHedgeMat,
          magentaFlowerMat,
          yellowFlowerMat,
        ),
      );
    }

    // 5. Modern Slender Grey Disc-Top Park Lamp Posts (exact style seen in Parque Zaracay photo!)
    const lampPositions: [number, number][] = [
      [0.82, -0.26],
      [0.82, 0.26],
      [0.22, -0.78],
      [0.22, 0.78],
      [-0.55, -0.72],
      [-0.55, 0.72],
    ];
    for (const [lx, lz] of lampPositions) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.46, 6), lampPoleMat);
      pole.position.set(lx, 0.28, lz);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.022, 12), lampDiscMat);
      disc.position.set(lx, 0.51, lz);
      group.add(pole, disc);
    }

    // 6. Concrete Park Benches along the walkways (with grounded legs)
    const benchPositions: [number, number, number][] = [
      [0.72, -0.48, 0.52],
      [0.72, 0.48, -0.52],
      [-0.26, -0.68, 0.1],
      [-0.26, 0.68, -0.1],
      [0.12, -0.96, 0.0],
      [0.12, 0.96, Math.PI],
    ];
    for (const [bx, bz, rot] of benchPositions) {
      const benchGrp = new THREE.Group();
      benchGrp.position.set(bx, 0.065, bz);
      benchGrp.rotation.y = rot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.065), lightStoneMat);
      seat.position.y = 0.036;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.056), stoneCurbMat);
      legL.position.set(-0.065, 0.017, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.056), stoneCurbMat);
      legR.position.set(0.065, 0.017, 0);
      benchGrp.add(seat, legL, legR);
      group.add(benchGrp);
    }

    // 7. Iconic Broad-Canopy Tropical Shade Trees framing the exact left & right sides of the photo
    // Positioned cleanly so Banco Pichincha, the curved white pergola & the radial beds remain crystal clear!
    const parkTrees: Array<[number, number, number, boolean]> = [
      [-0.64, 0.84, 1.02, false], // Lush spreading tree framing Banco Pichincha on left-mid
      [0.32, 1.14, 0.95, true], // Broad left-foreground framing tree
      [-0.76, -0.76, 0.96, true], // Dark dense tree flanking right wing of Iglesia Matriz
      [-0.38, -1.12, 0.92, false], // Right-mid park shade canopy
    ];
    for (const [tx, tz, sc, dark] of parkTrees) {
      const tree = buildBroadParkTree(sc, dark, textures);
      tree.position.set(tx, 0.07, tz);
      group.add(tree);
    }
  } else if (spec.kind === 'terracotta_wing') {
    const resMat = new THREE.MeshStandardMaterial({
      color: spec.wallHex,
      map: textures.facadeResidential,
      bumpMap: textures.facadeBump,
      bumpScale: 0.015,
      roughness: 0.8,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM), resMat);
    body.position.y = spec.heightM * 0.5;
    group.add(body);

    const pitchH = spec.heightM * 0.28;
    const panelGeo = new THREE.BoxGeometry(spec.widthM * 1.06, 0.06, spec.depthM * 0.56);
    const roofN = new THREE.Mesh(panelGeo, terracottaMat);
    roofN.position.set(0, spec.heightM + pitchH * 0.42, -spec.depthM * 0.25);
    roofN.rotation.x = 0.26;
    const roofS = new THREE.Mesh(panelGeo, terracottaMat);
    roofS.position.set(0, spec.heightM + pitchH * 0.42, spec.depthM * 0.25);
    roofS.rotation.x = -0.26;
    group.add(roofN, roofS);
  } else if (spec.kind === 'pitched') {
    const commMat = new THREE.MeshStandardMaterial({
      color: spec.wallHex,
      map: textures.facadeCommercial,
      bumpMap: textures.facadeBump,
      bumpScale: 0.02,
      roughness: 0.78,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM), commMat);
    body.position.y = spec.heightM * 0.5;
    group.add(body);

    const pitchH = spec.heightM * 0.26;
    const panelGeo = new THREE.BoxGeometry(spec.widthM * 1.06, 0.06, spec.depthM * 0.56);
    const roofN = new THREE.Mesh(panelGeo, zincMat);
    roofN.position.set(0, spec.heightM + pitchH * 0.42, -spec.depthM * 0.25);
    roofN.rotation.x = 0.22;
    const roofS = new THREE.Mesh(panelGeo, zincMat);
    roofS.position.set(0, spec.heightM + pitchH * 0.42, spec.depthM * 0.25);
    roofS.rotation.x = -0.22;
    group.add(roofN, roofS);
  } else if (spec.kind === 'tuti_store') {
    // Authentic Ecuadorian Supermercado TuTi (cobalt royal blue + yellow band + glass storefront + parking bay)
    const frontMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tutiFacade,
      roughness: 0.46,
      metalness: 0.12,
    });
    const sideBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0f4c9c,
      roughness: 0.56,
      metalness: 0.1,
    });
    const yellowTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.16,
      roughness: 0.35,
    });
    const whiteSideMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
    const parkingMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });

    // Main commercial store volume (front & back textured with crisp TuTi signage so visible from any angle!)
    const storeBody = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM),
      [frontMat, frontMat, whiteSideMat, whiteSideMat, frontMat, frontMat],
    );
    storeBody.position.y = spec.heightM * 0.5;
    group.add(storeBody);

    // Projecting royal-blue upper parapet fascia & bright yellow lower cornice band
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.04, 0.12, spec.depthM * 1.04),
      sideBlueMat,
    );
    fascia.position.y = spec.heightM + 0.04;
    const yellowBand = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.055, 0.032, spec.depthM * 1.055),
      yellowTrimMat,
    );
    yellowBand.position.y = spec.heightM - 0.02;
    group.add(fascia, yellowBand);

    // Rooftop commercial HVAC units + metal deck roof
    const roofDeck = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.96, 0.03, spec.depthM * 0.96),
      zincMat,
    );
    roofDeck.position.y = spec.heightM + 0.085;
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.07, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55 }),
    );
    hvac.position.set(-spec.widthM * 0.18, spec.heightM + 0.135, -spec.depthM * 0.1);
    group.add(roofDeck, hvac);

    // Compact front paved customer apron pad
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.08, 0.024, spec.depthM * 1.18),
      parkingMat,
    );
    apron.position.set(0, 0.012, 0.02);
    group.add(apron);
  } else if (spec.kind === 'banco_pacifico') {
    // Banco del Pacífico (Av. Quito 127): 3-story brushed silver-grey Alucobond + corporate blue panels
    const bpMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bancoPacificoFacade,
      roughness: 0.36,
      metalness: 0.32,
    });
    const alucoMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.34,
      metalness: 0.45,
    });
    const corpBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0056a4,
      roughness: 0.38,
      metalness: 0.25,
    });

    const mainBox = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM),
      [bpMat, alucoMat, alucoMat, alucoMat, bpMat, bpMat],
    );
    mainBox.position.y = spec.heightM * 0.5;
    // Corporate blue vertical architectural fin & roof cornice trim
    const blueFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, spec.heightM + 0.08, spec.depthM * 1.05),
      corpBlueMat,
    );
    blueFin.position.set(-spec.widthM * 0.46, spec.heightM * 0.5 + 0.04, 0);
    const roofParapet = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.04, 0.07, spec.depthM * 1.04),
      alucoMat,
    );
    roofParapet.position.y = spec.heightM + 0.035;
    const mechPenthouse = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.42, 0.14, spec.depthM * 0.44),
      alucoMat,
    );
    mechPenthouse.position.set(spec.widthM * 0.12, spec.heightM + 0.12, -spec.depthM * 0.08);
    group.add(mainBox, blueFin, roofParapet, mechPenthouse);
  } else if (spec.kind === 'botica_sto_domingo') {
    // Botica Santo Domingo (Esq. Av. Quito x Av. de los Tsáchilas): 3-story white & green corner pharmacy
    const boticaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.boticaFacade,
      roughness: 0.72,
      metalness: 0.04,
    });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.52 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM),
      [boticaMat, boticaMat, whiteMat, whiteMat, boticaMat, boticaMat],
    );
    body.position.y = spec.heightM * 0.5;
    // Projecting pharmacy-green corner awning above open ground-floor counter
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.08, 0.045, spec.depthM * 1.08),
      greenMat,
    );
    awning.position.y = spec.heightM * 0.34;
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.03, 0.06, spec.depthM * 1.03),
      greenMat,
    );
    roofCap.position.y = spec.heightM + 0.03;
    const waterTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }),
    );
    waterTank.position.set(-spec.widthM * 0.2, spec.heightM + 0.1, -spec.depthM * 0.14);
    group.add(body, awning, roofCap, waterTank);
  } else if (spec.kind === 'banco_guayaquil') {
    // Banco Guayaquil (Redondel Pío XII): modern 2-story corporate magenta & white building
    const bgMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bancoGuayaquilFacade,
      roughness: 0.38,
      metalness: 0.22,
    });
    const magentaMat = new THREE.MeshStandardMaterial({
      color: 0xd91b7a,
      roughness: 0.38,
      metalness: 0.18,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM),
      [bgMat, bgMat, whiteMat, whiteMat, bgMat, bgMat],
    );
    body.position.y = spec.heightM * 0.5;
    // Signature magenta corporate roof fascia wrap + corner pillar
    const topWrap = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.04, 0.11, spec.depthM * 1.04),
      magentaMat,
    );
    topWrap.position.y = spec.heightM + 0.04;
    const cornerPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, spec.heightM + 0.1, 0.11),
      magentaMat,
    );
    cornerPillar.position.set(-spec.widthM * 0.48, spec.heightM * 0.5 + 0.04, spec.depthM * 0.48);
    group.add(body, topWrap, cornerPillar);
  } else {
    const glassWallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeModernGlass,
      bumpMap: textures.facadeBump,
      bumpScale: 0.018,
      roughness: 0.46,
      metalness: 0.22,
    });
    const mainWing = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM, spec.heightM, spec.depthM),
      glassWallMat,
    );
    mainWing.position.y = spec.heightM * 0.5;
    const upperTier = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.72, spec.heightM * 0.44, spec.depthM * 0.65),
      glassWallMat,
    );
    upperTier.position.set(0, spec.heightM + spec.heightM * 0.22, -spec.depthM * 0.1);
    const roofA = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 1.04, 0.055, spec.depthM * 1.04),
      zincMat,
    );
    roofA.position.y = spec.heightM + 0.03;
    const roofB = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.76, 0.055, spec.depthM * 0.69),
      zincMat,
    );
    roofB.position.set(0, spec.heightM * 1.44 + 0.03, -spec.depthM * 0.1);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.55 }),
    );
    tank.position.set(spec.widthM * 0.18, spec.heightM * 1.44 + 0.11, -spec.depthM * 0.15);
    group.add(mainWing, upperTier, roofA, roofB, tank);
  }

  // Grounded concrete retaining plinth underneath non-plaza landmarks so zero corners float on slopes
  if (spec.kind !== 'plaza_monument') {
    const plinthDepth = 0.56;
    const plinthScale = spec.kind === 'municipality' ? 1.16 : 0.99;
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x7c8591,
      map: textures.concreteWeathered,
      roughness: 0.92,
      metalness: 0.04,
    });
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * plinthScale, plinthDepth, spec.depthM * plinthScale),
      plinthMat,
    );
    plinth.position.y = -plinthDepth * 0.5 + 0.015;
    group.add(plinth);
  }

  group.rotation.y = spec.yawRad;
  return group;
}
