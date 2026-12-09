import * as THREE from 'three';

export interface ZaracayTextureBundle {
  facadeCommercial: THREE.CanvasTexture;
  facadeResidential: THREE.CanvasTexture;
  facadeModernGlass: THREE.CanvasTexture;
  facadeChurch: THREE.CanvasTexture;
  churchStoneWall: THREE.CanvasTexture;
  churchTowerClock: THREE.CanvasTexture;
  churchReliefPanel: THREE.CanvasTexture;
  bancoPichinchaSign: THREE.CanvasTexture;
  bancoPichinchaFacade: THREE.CanvasTexture;
  municipioFacade: THREE.CanvasTexture;
  municipioCrest: THREE.CanvasTexture;
  flagEcuador: THREE.CanvasTexture;
  flagSantoDomingo: THREE.CanvasTexture;
  flagProvincia: THREE.CanvasTexture;
  facadeBump: THREE.CanvasTexture;
  roofZinc: THREE.CanvasTexture;
  roofTerracotta: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  bridgeAsphalt: THREE.CanvasTexture;
  streetAsphaltAvenida: THREE.CanvasTexture;
  streetAsphaltCalle: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  zebraCrosswalk: THREE.CanvasTexture;
  plazaPaver: THREE.CanvasTexture;
  busLivery: THREE.CanvasTexture;
  busEjecutransSide: THREE.CanvasTexture;
  busEjecutransFront: THREE.CanvasTexture;
  busEjecutransRoof: THREE.CanvasTexture;
  foliageCanopyAlpha: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkBump: THREE.CanvasTexture;
  concreteWeathered: THREE.CanvasTexture;
  riverbedStone: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  cloudPuffSoft: THREE.CanvasTexture;
  valleyGround: THREE.CanvasTexture;
  fallbackGround: THREE.CanvasTexture;
  vendorParasolStriped: THREE.CanvasTexture;
  tutiFacade: THREE.CanvasTexture;
  bancoPacificoFacade: THREE.CanvasTexture;
  boticaFacade: THREE.CanvasTexture;
  bancoGuayaquilFacade: THREE.CanvasTexture;
  granizadosBanner: THREE.CanvasTexture;
  woodBoardwalk: THREE.CanvasTexture;
  curbYellowBlack: THREE.CanvasTexture;
  npcFaces: THREE.CanvasTexture[];
  dispose: () => void;
}

function hashSeed(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  wrapTRepeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = wrapTRepeat || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}

/**
 * Facade 1: Authentic Santo Domingo centro commercial buildings (Av. Quito & Parque Zaracay)
 */
function createCommercialFacade(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#ece7dc';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(hashSeed(i * 3.1) * 512, hashSeed(i * 7.7) * 512, 6, 4);
  }

  const floors = 3;
  const fh = 512 / floors;
  const awningColors = ['#1d4ed8', '#b91c1c', '#0f766e', '#d97706'];

  for (let f = 0; f < floors; f++) {
    const y0 = Math.round(f * fh);
    ctx.fillStyle = '#cfc9bc';
    ctx.fillRect(0, y0, 512, 12);
    ctx.fillStyle = '#f8f5ef';
    ctx.fillRect(0, y0 + 12, 512, 4);

    if (f < 2) {
      for (let w = 0; w < 4; w++) {
        const wx = 26 + w * 122;
        const wy = y0 + 30;
        const ww = 76;
        const wh = 88;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx, wy, ww, wh);
        const grad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        grad.addColorStop(0, '#5b7a99');
        grad.addColorStop(0.48, '#334c66');
        grad.addColorStop(1, '#1e293b');
        ctx.fillStyle = grad;
        ctx.fillRect(wx + 5, wy + 5, ww - 10, wh - 10);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(wx + ww / 2 - 2, wy + 4, 4, wh - 8);
        ctx.fillRect(wx + 4, wy + wh * 0.45, ww - 8, 3);
        ctx.fillStyle = '#334155';
        ctx.fillRect(wx - 4, wy + wh - 24, ww + 8, 4);
        for (let bx = wx; bx <= wx + ww; bx += 11) {
          ctx.fillRect(bx, wy + wh - 24, 2, 24);
        }
        ctx.fillStyle = '#e5e0d5';
        ctx.fillRect(wx - 6, wy + wh, ww + 12, 7);
      }
    } else {
      for (let s = 0; s < 4; s++) {
        const sx = 18 + s * 124;
        const sy = y0 + 24;
        const sw = 104;
        const sh = 136;
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(sx, sy + 24, sw, sh - 24);
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx + 6, sy + 32, sw - 12, sh - 44);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
        ctx.fillRect(sx + 10, sy + 38, sw - 20, 48);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(sx, sy - 6, sw, 18);
        ctx.fillStyle = awningColors[s % awningColors.length];
        ctx.fillRect(sx + 6, sy - 2, sw - 12, 10);
        ctx.fillStyle = awningColors[s % awningColors.length];
        ctx.fillRect(sx - 2, sy + 14, sw + 4, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        for (let st = 0; st < sw; st += 18) {
          ctx.fillRect(sx + st, sy + 14, 7, 18);
        }
      }
    }
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Facade 2: Residential Barrio Zaracay concrete/stucco houses
 */
function createResidentialFacade(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#eae4d8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(80,70,55,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(hashSeed(i * 4.3) * 512, hashSeed(i * 6.9) * 512, 10, 5);
  }

  const rows = 2;
  const fh = 512 / rows;
  for (let f = 0; f < rows; f++) {
    const y0 = f * fh;
    ctx.fillStyle = '#d4cec2';
    ctx.fillRect(0, y0, 512, 14);
    for (let w = 0; w < 3; w++) {
      const wx = 38 + w * 158;
      const wy = y0 + 54;
      const ww = 104;
      const wh = f === 1 && w === 1 ? 168 : 112;
      ctx.fillStyle = '#293548';
      ctx.fillRect(wx, wy, ww, wh);
      if (f === 1 && w === 1) {
        ctx.fillStyle = '#6b442a';
        ctx.fillRect(wx + 8, wy + 8, ww - 16, wh - 8);
        ctx.fillStyle = '#4a2e1b';
        ctx.fillRect(wx + 18, wy + 22, ww - 36, 56);
      } else {
        ctx.fillStyle = '#4e6985';
        ctx.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(wx + ww / 2 - 2, wy + 4, 4, wh - 8);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(wx + 4, wy + wh * 0.5, ww - 8, 3);
      }
      ctx.strokeStyle = '#f8f6f2';
      ctx.lineWidth = 6;
      ctx.strokeRect(wx - 3, wy - 3, ww + 6, wh + 6);
    }
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Facade 3: Modern Hotel / Municipal / Office glass curtain facade
 */
function createModernGlassFacade(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#dfe4e8';
  ctx.fillRect(0, 0, 512, 512);

  const floors = 4;
  const fh = 512 / floors;
  for (let f = 0; f < floors; f++) {
    const y0 = f * fh;
    ctx.fillStyle = '#cbd2d9';
    ctx.fillRect(0, y0, 512, 34);
    ctx.fillStyle = '#eef2f5';
    ctx.fillRect(0, y0 + 28, 512, 6);

    const grad = ctx.createLinearGradient(0, y0 + 34, 0, y0 + fh);
    grad.addColorStop(0, '#1e3a5f');
    grad.addColorStop(0.45, '#3b6b94');
    grad.addColorStop(1, '#1b314d');
    ctx.fillStyle = grad;
    ctx.fillRect(14, y0 + 34, 484, fh - 38);

    ctx.fillStyle = '#cbd5e1';
    for (let x = 14; x <= 498; x += 60) {
      ctx.fillRect(x, y0 + 34, 5, fh - 38);
    }
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Authentic Iglesia Matriz de Santo Domingo (La Ascensión del Señor) light-grey/warm-stone concrete texture
 * matching real Parque Zaracay photography (subtle weathered concrete panels & warm travertine mottling).
 */
function createChurchStoneWallTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d8d5cf';
  ctx.fillRect(0, 0, 512, 512);

  // Weathered vertical tropical rain patina & subtle warm stone mottling
  for (let i = 0; i < 900; i++) {
    const x = hashSeed(i * 3.7) * 512;
    const y = hashSeed(i * 8.3) * 512;
    const w = 10 + hashSeed(i * 5.1) * 28;
    const h = 14 + hashSeed(i * 9.7) * 44;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(128, 114, 102, 0.065)'
        : i % 3 === 1
          ? 'rgba(255, 252, 246, 0.08)'
          : 'rgba(92, 86, 82, 0.05)';
    ctx.fillRect(x, y, w, h);
  }

  // Subtle horizontal concrete formwork seams
  ctx.strokeStyle = 'rgba(110, 104, 96, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 512; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Side nave facade for Iglesia Matriz (cream stone & vertical recessed windows)
 */
function createChurchFacade(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#ddd8ce';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(120, 110, 96, 0.18)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#bfb7a8';
  ctx.fillRect(0, 14, 512, 18);
  ctx.fillRect(0, 248, 512, 14);

  for (let i = 0; i < 4; i++) {
    const cx = 64 + i * 128;
    for (const cy of [130, 370]) {
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(cx - 24, cy - 42, 48, 86);
      ctx.fillStyle = '#5c6b7a';
      ctx.fillRect(cx - 18, cy - 36, 36, 74);
      ctx.strokeStyle = '#efeae0';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 24, cy - 42, 48, 86);
    }
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Iconic circular black-and-white tower clock on the Iglesia Matriz central bell tower
 */
function createChurchTowerClockTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Dark metallic outer bezel
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  // Crisp off-white clock dial
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.fill();

  // Inner dial ring
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  // 12 hour markers
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = h % 3 === 0;
    const r0 = isCardinal ? 70 : 78;
    const r1 = 94;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isCardinal ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Classic clock hands (~10:10 iconic pose)
  ctx.strokeStyle = '#0f172a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 - 46, 128 - 26);
  ctx.stroke();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 58, 128 - 34);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Framed golden-ochre sacred Ascension relief / mural panel below the clock on Iglesia Matriz
 */
function createChurchReliefPanelTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 320);
  // Dark stone outer frame
  ctx.fillStyle = '#786e63';
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#b49a6c';
  ctx.fillRect(14, 14, 228, 292);

  // Warm celestial gold-ochre background
  const grad = ctx.createLinearGradient(0, 20, 0, 300);
  grad.addColorStop(0, '#d9b56a');
  grad.addColorStop(0.55, '#c48f47');
  grad.addColorStop(1, '#7a4b2a');
  ctx.fillStyle = grad;
  ctx.fillRect(22, 22, 212, 276);

  // Radiant halo sunbeams at top
  ctx.fillStyle = 'rgba(255, 245, 200, 0.55)';
  ctx.beginPath();
  ctx.arc(128, 108, 56, 0, Math.PI * 2);
  ctx.fill();

  // Stylized sacred Ascension central figure & robed crimson/white drapery
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(128, 92);
  ctx.lineTo(176, 260);
  ctx.lineTo(80, 260);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(128, 96);
  ctx.lineTo(156, 255);
  ctx.lineTo(100, 255);
  ctx.closePath();
  ctx.fill();

  // Head + outstretched arms silhouette
  ctx.fillStyle = '#e5b892';
  ctx.beginPath();
  ctx.arc(128, 86, 16, 0, Math.PI * 2);
  ctx.fill();

  // Flanking angels/clouds at lower corners
  ctx.fillStyle = 'rgba(245, 232, 204, 0.72)';
  ctx.beginPath();
  ctx.arc(62, 236, 26, 0, Math.PI * 2);
  ctx.arc(194, 236, 26, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Iconic bright yellow "BANCO PICHINCHA" fascia sign seen immediately left of Iglesia Matriz in Parque Zaracay
 */
function createBancoPichinchaSignTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 512, 96);

  // Subtle top/bottom trim edges
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 512, 7);
  ctx.fillRect(0, 89, 512, 7);

  // Iconic Banco Pichincha navy-blue geometric emblem + crisp bold typography
  ctx.fillStyle = '#0f2952';
  ctx.fillRect(46, 24, 34, 48);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(54, 32, 18, 22);

  ctx.fillStyle = '#0f2952';
  ctx.font = 'bold 42px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BANCO PICHINCHA', 94, 51);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Crisp white horizontal concrete & dark continuous glass ribbon facade matching Banco Pichincha Parque Zaracay
 */
function createBancoPichinchaFacadeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#f5f6f7';
  ctx.fillRect(0, 0, 512, 512);

  const floors = 4;
  const fh = 512 / floors;
  for (let f = 0; f < floors; f++) {
    const y0 = f * fh;
    // Bright white concrete horizontal spandrel slab
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, y0, 512, 46);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(0, y0 + 44, 512, 5);

    // Deep dark reflective office glass ribbon
    const grad = ctx.createLinearGradient(0, y0 + 49, 0, y0 + fh);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#0b1220');
    ctx.fillStyle = grad;
    ctx.fillRect(14, y0 + 49, 484, fh - 51);

    // Subtle white vertical concrete columns dividing the window band
    ctx.fillStyle = '#eef2f6';
    for (let x = 14; x <= 498; x += 96) {
      ctx.fillRect(x, y0 + 46, 8, fh - 46);
    }
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Exact front facade of the Edificio Municipal / GAD Municipal de Santo Domingo
 * matching the user's photo: white modernist slabs, two dark tinted ribbon windows,
 * vibrant geometric origami Colibrí Tsáchila mural, and navy "Municipio SANTO DOMINGO" lettering.
 */
function createMunicipioFacadeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  // Crisp off-white tropical concrete wall with subtle weathering
  ctx.fillStyle = '#f2f3f5';
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(90,98,110,0.03)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(hashSeed(i * 4.1) * 1024, hashSeed(i * 7.3) * 512, 16, 12);
  }

  // Two continuous dark-tinted horizontal glass ribbon windows (2nd and 3rd floors)
  const drawRibbon = (y: number, h: number) => {
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#131b26');
    grad.addColorStop(0.55, '#243242');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(16, y, 992, h);
    // Subtle dark aluminum mullions
    ctx.fillStyle = '#334155';
    for (let x = 16; x <= 1008; x += 76) {
      ctx.fillRect(x, y, 4, h);
    }
    // Crisp white concrete sill edge
    ctx.fillStyle = '#d8dde3';
    ctx.fillRect(16, y + h, 992, 6);
  };
  drawRibbon(76, 98);
  drawRibbon(262, 98);

  // Iconic Colorful Origami / Geometric Colibrí Tsáchila spanning center-right facade (exact match to photo!)
  const poly = (pts: [number, number][], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  };
  // Upper red-orange head crest & beak pointing left
  poly([[500, 82], [608, 12], [604, 82]], '#dc2626');
  poly([[608, 12], [680, 26], [648, 82], [604, 82]], '#f59e0b');
  poly([[680, 26], [718, 82], [648, 82]], '#0ea5e9');
  // Long emerald-teal sweeping upper wing stretching right above upper ribbon
  poly([[718, 82], [966, 62], [758, 96]], '#0d9488');
  // Mid-section geometric blue/cyan/violet chest between the two window ribbons
  poly([[624, 174], [818, 174], [790, 224], [690, 210]], '#1d4ed8');
  poly([[624, 174], [790, 224], [748, 264]], '#0284c7');
  poly([[748, 264], [790, 224], [786, 294]], '#0ea5e9');
  // Lower colorful tail feather below lower ribbon
  poly([[760, 360], [824, 360], [858, 492], [796, 434]], '#ef4444');
  poly([[760, 360], [802, 360], [822, 444], [776, 412]], '#facc15');
  poly([[802, 360], [824, 360], [842, 424]], '#16a34a');

  // Crisp Navy-Blue Typography on lower white spandrel above open pedestrian gallery
  ctx.fillStyle = '#1e3a5f';
  ctx.font = '600 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Municipio', 112, 414);

  ctx.fillStyle = '#0f2952';
  ctx.font = '800 72px Inter, Arial, sans-serif';
  ctx.fillText('SANTO DOMINGO', 106, 476);

  ctx.fillStyle = '#334155';
  ctx.font = '600 26px Inter, Arial, sans-serif';
  ctx.fillText('de los Tsáchilas', 492, 502);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Escudo de Santo Domingo de los Tsáchilas shield emblem mounted on the Municipal corner pylon.
 */
function createMunicipioCrestTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Red flame / laurel crest at top
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.ellipse(128, 34, 32, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer curved triangular shield border (green & red ribbon)
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.moveTo(46, 56);
  ctx.lineTo(210, 56);
  ctx.quadraticCurveTo(214, 178, 128, 232);
  ctx.quadraticCurveTo(42, 178, 46, 56);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Inner golden shield field
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(62, 70);
  ctx.lineTo(194, 70);
  ctx.quadraticCurveTo(196, 168, 128, 212);
  ctx.quadraticCurveTo(60, 168, 62, 70);
  ctx.closePath();
  ctx.fill();

  // Lower sky-blue water/horizon band & green hills
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.moveTo(82, 152);
  ctx.lineTo(174, 152);
  ctx.quadraticCurveTo(156, 188, 128, 204);
  ctx.quadraticCurveTo(100, 188, 82, 152);
  ctx.closePath();
  ctx.fill();

  // Stylized Tsáchila figure silhouette with iconic red achiote crown
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(128, 108, 22, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#d99a6c';
  ctx.beginPath();
  ctx.arc(128, 118, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(108, 134, 40, 24);

  // Banner ribbon "SANTO DOMINGO"
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(54, 52, 148, 20);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SANTO DOMINGO', 128, 62);

  return finalizeTexture(c, maxAniso, true);
}

function createFlagTexture(
  kind: 'ecuador' | 'santodomingo' | 'provincia',
  maxAniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 160);
  if (kind === 'ecuador') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 80);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 80, 256, 40);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 120, 256, 40);
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(128, 82, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'santodomingo') {
    // Green & red diagonal Santo Domingo cantonal flag with white stripe
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, 160);
    ctx.lineTo(256, 0);
    ctx.stroke();
  } else {
    // Red & green provincial flag with central golden emblem
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 80);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 80, 256, 80);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128, 80, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Generates an ultra-crisp, high-contrast road-surface street name banner painted directly onto 3D asphalt.
 */
export function createStreetNameDecalTexture(
  label: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 112);
  ctx.clearRect(0, 0, 512, 112);

  // Clean high-contrast rounded dark asphalt plaque with thin bright street-sign outline
  const rx = 14;
  const ry = 14;
  const rw = 484;
  const rh = 84;
  const rad = 18;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, rad);
  ctx.fill();

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Subtle top cyan/blue municipal street accent strip
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(36, 22, 440, 4);

  const upper = label.toUpperCase();
  const fontSize = upper.length > 22 ? 32 : upper.length > 16 ? 38 : 44;
  ctx.font = `800 ${fontSize}px Inter, system-ui, -apple-system, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.fillText(upper, 258, 63);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(upper, 256, 61);

  return finalizeTexture(c, maxAniso, true);
}

function createFacadeBumpMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 256);
  const floors = 3;
  const fh = 256 / floors;
  for (let f = 0; f < floors; f++) {
    const y0 = Math.round(f * fh);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, y0, 256, 7);
    for (let w = 0; w < 4; w++) {
      ctx.fillStyle = '#383838';
      ctx.fillRect(13 + w * 61, y0 + 16, 38, 44);
      ctx.fillStyle = '#efefef';
      ctx.fillRect(11 + w * 61, y0 + 60, 42, 4);
    }
  }
  return finalizeTexture(c, maxAniso, false);
}

function createCorrugatedZincRoof(maxAniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#dde2e6';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.16)';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(x + 3, 0, 2, 256);

    bctx.fillStyle = '#404040';
    bctx.fillRect(x, 0, 4, 256);
    bctx.fillStyle = '#d8d8d8';
    bctx.fillRect(x + 4, 0, 4, 256);
  }
  ctx.fillStyle = 'rgba(100, 82, 68, 0.08)';
  ctx.fillRect(0, 126, 256, 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  return [finalizeTexture(c, maxAniso, true), finalizeTexture(b, maxAniso, false)];
}

function createTerracottaTileRoof(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#a44f35';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    for (let col = 0; col < 16; col++) {
      const x = col * 16 + (row % 2 === 0 ? 0 : 8);
      const tone = 0.88 + hashSeed(row * 17 + col * 31) * 0.22;
      ctx.fillStyle = `rgb(${Math.round(168 * tone)}, ${Math.round(80 * tone)}, ${Math.round(54 * tone)})`;
      ctx.fillRect(x - 6, y, 14, 14);
      ctx.fillStyle = 'rgba(40, 16, 10, 0.28)';
      ctx.fillRect(x - 6, y + 13, 14, 3);
    }
  }
  return finalizeTexture(c, maxAniso, true, 2, 2, true);
}

function createAsphaltRoadTexture(maxAniso: number, style: 'avenida' | 'calle' | 'bridge'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = style === 'calle' ? '#434b56' : '#383f49';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 2400; i++) {
    const shade = 44 + Math.floor(hashSeed(i * 11.7) * 32);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
    ctx.fillRect(hashSeed(i * 2.3) * 256, hashSeed(i * 5.1) * 512, 2, 2);
  }
  // Subtle tire track darkening in each lane
  ctx.fillStyle = 'rgba(20, 24, 30, 0.22)';
  ctx.fillRect(46, 0, 42, 512);
  ctx.fillRect(168, 0, 42, 512);

  if (style === 'avenida' || style === 'bridge') {
    // Double yellow center divider
    ctx.fillStyle = '#facc15';
    ctx.fillRect(121, 0, 5, 512);
    ctx.fillRect(130, 0, 5, 512);
    // Crisp white edge lines
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(12, 0, 6, 512);
    ctx.fillRect(238, 0, 6, 512);
  } else {
    // Neighborhood street: dashed white centerline + soft curb shadow edges
    ctx.fillStyle = '#f1f5f9';
    for (let y = 18; y < 512; y += 96) {
      ctx.fillRect(124, y, 8, 52);
    }
    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.fillRect(10, 0, 5, 512);
    ctx.fillRect(241, 0, 5, 512);
  }

  return finalizeTexture(c, maxAniso, true, 1, style === 'bridge' ? 2 : 1, true);
}

function createSidewalkTileTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#cfd4d8';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle concrete aggregate
  for (let i = 0; i < 650; i++) {
    const v = 185 + Math.floor(hashSeed(i * 6.3) * 38);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    ctx.fillRect(hashSeed(i * 3.1) * 256, hashSeed(i * 9.3) * 256, 3, 3);
  }

  // Concrete paver expansion joints
  ctx.strokeStyle = 'rgba(100, 110, 120, 0.35)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Outer painted grey/white curb border edges
  ctx.fillStyle = '#aeb6bf';
  ctx.fillRect(0, 0, 12, 256);
  ctx.fillRect(244, 0, 12, 256);

  return finalizeTexture(c, maxAniso, true, 1, 1, true);
}

function createZebraCrosswalkTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = '#f8fafc';
  for (let x = 14; x < 246; x += 38) {
    ctx.fillRect(x, 14, 22, 100);
  }
  return finalizeTexture(c, maxAniso, true);
}

function createPlazaPaverTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c8c9c7';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle light-grey concrete plaza stone grain matching Parque Zaracay photo
  for (let i = 0; i < 1600; i++) {
    const shade = 186 + Math.floor(hashSeed(i * 5.7) * 30);
    ctx.fillStyle = `rgb(${shade},${shade},${shade - 2})`;
    ctx.fillRect(hashSeed(i * 2.1) * 512, hashSeed(i * 8.9) * 512, 4, 4);
  }

  // Subtle square tile joint lines
  ctx.strokeStyle = 'rgba(115, 118, 120, 0.22)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  return finalizeTexture(c, maxAniso, true, 2, 2, true);
}

function createBusLiveryTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, 82, 256, 46);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 72, 256, 10);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 66, 256, 6);

  for (let i = 0; i < 6; i++) {
    const wx = 12 + i * 39;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx, 18, 33, 42);
    ctx.fillStyle = '#475569';
    ctx.fillRect(wx + 3, 21, 27, 16);
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Generates 4 distinct crisp NPC facial textures mapped onto SphereGeometry (face centered at u=0.5,
 * rotated -PI/2 around Y on the mesh so eyes, brows, nose & smile face +Z forward!).
 */
function createNpcFaceTextures(maxAniso: number): THREE.CanvasTexture[] {
  const presets = [
    { skin: '#e6b894', cheek: '#d98f76', hair: '#1c1917', lips: '#a95550', mustache: false, glasses: false },
    { skin: '#cf956c', cheek: '#b87656', hair: '#181412', lips: '#8f473e', mustache: true, glasses: false },
    { skin: '#ecc6a4', cheek: '#df9988', hair: '#3b2416', lips: '#b85458', mustache: false, glasses: false },
    { skin: '#be835a', cheek: '#a66948', hair: '#111827', lips: '#824039', mustache: false, glasses: true },
  ];

  return presets.map((p) => {
    const [c, ctx] = makeCanvas(256, 256);

    // Base skin tone across entire head
    ctx.fillStyle = p.skin;
    ctx.fillRect(0, 0, 256, 256);

    // Hair coverage on top & back of sphere (so zero bald gaps behind 3D hair cap)
    ctx.fillStyle = p.hair;
    ctx.fillRect(0, 0, 256, 86);
    ctx.fillRect(0, 0, 68, 178);
    ctx.fillRect(188, 0, 68, 178);

    // Rounded hairline curve across forehead
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.ellipse(128, 118, 62, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft sideburns framing cheeks
    ctx.fillStyle = p.hair;
    ctx.fillRect(66, 92, 10, 42);
    ctx.fillRect(180, 92, 10, 42);

    // Subtle warm cheek blush
    ctx.fillStyle = p.cheek;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(98, 146, 12, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(158, 146, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Eyebrows
    ctx.strokeStyle = p.hair;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 108);
    ctx.quadraticCurveTo(108, 103, 120, 108);
    ctx.moveTo(136, 108);
    ctx.quadraticCurveTo(148, 103, 160, 108);
    ctx.stroke();

    // Eyes (white sclera + dark brown iris + pupil + bright specular catchlight + upper eyelid)
    for (const ex of [108, 148]) {
      // Sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, 122, 10.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iris
      ctx.fillStyle = '#3b2314';
      ctx.beginPath();
      ctx.arc(ex, 122, 5.2, 0, Math.PI * 2);
      ctx.fill();
      // Pupil
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, 122, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Catchlight glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.8, 120, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Upper lash line
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(ex, 121.5, 11, 6.5, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }

    // Optional stylish frames
    if (p.glasses) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.strokeRect(94, 113, 28, 18);
      ctx.strokeRect(134, 113, 28, 18);
      ctx.beginPath();
      ctx.moveTo(122, 121);
      ctx.lineTo(134, 121);
      ctx.stroke();
    }

    // Subtle shaded nose bridge & nostrils
    ctx.strokeStyle = 'rgba(90, 52, 32, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(128, 122);
    ctx.lineTo(126, 140);
    ctx.quadraticCurveTo(128, 143, 132, 140);
    ctx.stroke();

    // Optional neat mustache
    if (p.mustache) {
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.moveTo(111, 151);
      ctx.quadraticCurveTo(128, 144, 145, 151);
      ctx.quadraticCurveTo(128, 154, 111, 151);
      ctx.fill();
    }

    // Warm friendly lips / smile
    ctx.strokeStyle = p.lips;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(114, 159);
    ctx.quadraticCurveTo(128, 168, 142, 159);
    ctx.stroke();

    // Subtle white teeth hint inside smile
    ctx.fillStyle = '#fffaf5';
    ctx.beginPath();
    ctx.ellipse(128, 161, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    return finalizeTexture(c, maxAniso, true);
  });
}

function createSunGlowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  // Soft layered atmospheric Mie solar corona + warm golden lens flare rays
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 254, 240, 1)');
  grad.addColorStop(0.14, 'rgba(255, 247, 200, 0.95)');
  grad.addColorStop(0.32, 'rgba(254, 230, 138, 0.58)');
  grad.addColorStop(0.62, 'rgba(253, 214, 110, 0.18)');
  grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate sunbeam starburst rays
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    const rayGrad = ctx.createLinearGradient(0, 0, 118, 0);
    rayGrad.addColorStop(0, 'rgba(255, 252, 225, 0.32)');
    rayGrad.addColorStop(0.6, 'rgba(254, 240, 168, 0.08)');
    rayGrad.addColorStop(1, 'rgba(254, 240, 168, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(118, 0);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft, organic, volumetric cumulus cloud billboard texture with bright sunlit top rim,
 * soft feathered edges, and subtle shaded underbelly (replaces solid sphere clouds!).
 */
function createCloudPuffSoftTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Layered soft billowing lobes forming an authentic fluffy tropical cumulus puff
  const lobes: Array<[number, number, number, number, string, string]> = [
    [128, 146, 94, 0.45, 'rgba(205, 218, 232, 0.68)', 'rgba(180, 196, 214, 0)'],
    [82, 134, 68, 0.65, 'rgba(232, 240, 248, 0.85)', 'rgba(220, 230, 242, 0)'],
    [174, 136, 70, 0.65, 'rgba(232, 240, 248, 0.85)', 'rgba(220, 230, 242, 0)'],
    [126, 108, 76, 0.85, 'rgba(255, 255, 255, 0.96)', 'rgba(245, 250, 255, 0)'],
    [98, 102, 56, 0.78, 'rgba(255, 255, 255, 0.92)', 'rgba(248, 250, 255, 0)'],
    [156, 106, 58, 0.78, 'rgba(255, 255, 255, 0.92)', 'rgba(248, 250, 255, 0)'],
    [128, 86, 48, 0.7, 'rgba(255, 254, 248, 0.95)', 'rgba(255, 254, 248, 0)'],
  ];

  for (const [cx, cy, r, alpha, inner, outer] of lobes) {
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(cx, cy - r * 0.14, r * 0.1, cx, cy, r);
    g.addColorStop(0, inner);
    g.addColorStop(0.58, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createValleyGroundTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Deep Chocó-Andino humid tropical forest base
  ctx.fillStyle = '#2d4728';
  ctx.fillRect(0, 0, 512, 512);

  // Layered organic mossy soil & shadowed canopy depressions
  for (let i = 0; i < 620; i++) {
    const x = hashSeed(i * 3.3 + 1.1) * 512;
    const y = hashSeed(i * 7.1 + 2.2) * 512;
    const r = 8 + hashSeed(i * 5.9 + 3.3) * 24;
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(22, 42, 20, 0.42)'
        : i % 3 === 0
          ? 'rgba(62, 96, 46, 0.34)'
          : 'rgba(84, 118, 56, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit tree-crown foliage clusters & subtle hillside texture grain
  for (let i = 0; i < 480; i++) {
    const x = hashSeed(i * 11.7 + 4.4) * 512;
    const y = hashSeed(i * 13.3 + 5.5) * 512;
    const r = 3 + hashSeed(i * 17.1 + 6.6) * 8;
    ctx.fillStyle =
      i % 9 === 0
        ? 'rgba(132, 158, 72, 0.32)'
        : i % 4 === 0
          ? 'rgba(34, 68, 32, 0.4)'
          : 'rgba(96, 134, 64, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, maxAniso, true, 16, 14, true);
}

/**
 * Authentic Santo Domingo urban transit bus side livery: CIA. EJECUTRANS S.A. (units #58 / #84)
 * Matching attached photos: metallic silver-grey hull, bold sweeping vibrant orange (#f24c1e)
 * lower wave, deep navy blue (#1a2d6d) sweeping curve, tinted window band with silhouettes,
 * "ENTRADA" & "SALIDA" doors, "CIA. EJECUTRANS" lettering, and tricolor rear corner stripe.
 */
function createBusEjecutransSideTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);

  // Metallic silver-grey body base
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0, '#eef2f6');
  bodyGrad.addColorStop(0.5, '#cfd6df');
  bodyGrad.addColorStop(1, '#adb7c4');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp white upper roof edge & Ecuador/SD tricolor rear stripe (left = rear, right = front)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(10, 14, 34, 14);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(44, 14, 34, 14);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(78, 14, 34, 14);

  // Bold sweeping vibrant orange lower wave across rear & middle body
  ctx.fillStyle = '#f24c1e';
  ctx.beginPath();
  ctx.moveTo(0, 142);
  ctx.quadraticCurveTo(135, 138, 224, 198);
  ctx.quadraticCurveTo(310, 242, 412, 212);
  ctx.lineTo(412, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Deep navy blue (#1a2d6d) sweeping curve soaring from mid-body toward front door
  ctx.fillStyle = '#1a2d6d';
  ctx.beginPath();
  ctx.moveTo(156, 142);
  ctx.quadraticCurveTo(265, 148, 434, 174);
  ctx.lineTo(434, 214);
  ctx.quadraticCurveTo(322, 188, 268, 232);
  ctx.quadraticCurveTo(212, 198, 156, 142);
  ctx.closePath();
  ctx.fill();

  // Dynamic silver-white swoop accent slicing through the navy & orange wave
  ctx.fillStyle = '#d8dee8';
  ctx.beginPath();
  ctx.moveTo(186, 152);
  ctx.quadraticCurveTo(254, 194, 304, 214);
  ctx.quadraticCurveTo(260, 238, 218, 216);
  ctx.closePath();
  ctx.fill();

  // Narrow orange upper pinstripe along window beltline
  ctx.fillStyle = '#f24c1e';
  ctx.fillRect(0, 134, 464, 7);

  // Continuous dark tinted panoramic passenger window ribbon
  const winGrad = ctx.createLinearGradient(0, 28, 0, 132);
  winGrad.addColorStop(0, '#090d14');
  winGrad.addColorStop(0.45, '#1e293b');
  winGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = winGrad;
  ctx.fillRect(8, 30, 496, 102);

  // Subtle seated passenger silhouettes & bright sky glare reflections inside windows
  for (let w = 0; w < 8; w++) {
    const wx = 18 + w * 60;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillRect(wx + 4, 36, 48, 26);
    if (w > 0 && w < 7) {
      ctx.fillStyle = w % 2 === 0 ? 'rgba(56, 189, 248, 0.24)' : 'rgba(248, 250, 252, 0.2)';
      ctx.beginPath();
      ctx.arc(wx + 24, 92, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(wx + 13, 102, 22, 24);
    }
    // Vertical black window mullions
    ctx.fillStyle = '#090d14';
    ctx.fillRect(wx - 4, 30, 5, 102);
  }

  // Front "ENTRADA" & Rear "SALIDA" folding transit doors + glowing red header decals
  ctx.fillStyle = '#111827';
  ctx.fillRect(452, 34, 48, 206);
  ctx.fillRect(68, 38, 48, 198);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(454, 54, 44, 182);
  ctx.strokeRect(70, 56, 44, 176);

  ctx.fillStyle = '#f97316';
  ctx.font = '900 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTRADA', 476, 46);
  ctx.fillText('SALIDA', 92, 50);

  // Crisp "CIA. EJECUTRANS" lettering + unit number "58" in orange/white on navy band
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 22px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CIA. EJECUTRANS', 240, 180);
  ctx.fillStyle = '#f97316';
  ctx.font = '900 18px Arial, sans-serif';
  ctx.fillText('58', 422, 180);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10px Arial, sans-serif';
  ctx.fillText('SANTO DOMINGO', 244, 196);

  // Dark semicircular wheel-arch cutouts
  ctx.fillStyle = '#18181b';
  for (const wx of [146, 396]) {
    ctx.beginPath();
    ctx.arc(wx, 256, 36, Math.PI, 0);
    ctx.fill();
  }

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Authentic front facade of CIA. EJECUTRANS S.A. Hino 500 Santo Domingo urban bus:
 * Blue/orange windshield brow ("CIA. EJECUTRANS S.A."), route placard ("16 SHOPPING / CENTRO PARQUE"),
 * twin wipers, silver nose with blue/orange curved smile, chrome Hino emblem, and LED headlights.
 */
function createBusEjecutransFrontTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Metallic silver nose body
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#eef2f6');
  grad.addColorStop(0.55, '#cbd5e1');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Sleek dark upper roof brow + orange accent line
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillStyle = '#f24c1e';
  ctx.fillRect(10, 20, 236, 6);

  // Large wraparound dark tinted front windshield
  const wGrad = ctx.createLinearGradient(0, 32, 0, 152);
  wGrad.addColorStop(0, '#10203a');
  wGrad.addColorStop(0.45, '#1e334d');
  wGrad.addColorStop(1, '#0b1322');
  ctx.fillStyle = wGrad;
  ctx.beginPath();
  ctx.roundRect(14, 32, 228, 122, 10);
  ctx.fill();

  // Blue top windshield banner: "CIA. EJECUTRANS S.A." in bold orange/white
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(18, 34, 220, 22);
  ctx.fillStyle = '#f97316';
  ctx.font = '900 15px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CIA. EJECUTRANS S.A.', 128, 46);

  // Authentic white route placard behind windshield ("16 SHOPPING / CENTRO PARQUE")
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.fillRect(42, 114, 114, 34);
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('16', 46, 125);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 9px Arial, sans-serif';
  ctx.fillText('SHOPPING', 66, 124);
  ctx.fillText('CENTRO PARQUE', 46, 136);
  ctx.fillText('AV. 29 MAYO', 46, 145);

  // Twin windshield wipers
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(108, 156);
  ctx.lineTo(132, 92);
  ctx.moveTo(164, 156);
  ctx.lineTo(148, 92);
  ctx.stroke();

  // Iconic Hino 500 curved navy-blue & vibrant orange nose smile graphics
  ctx.fillStyle = '#1a2d6d';
  ctx.beginPath();
  ctx.moveTo(16, 162);
  ctx.quadraticCurveTo(128, 186, 240, 162);
  ctx.lineTo(222, 194);
  ctx.quadraticCurveTo(128, 212, 34, 194);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f24c1e';
  ctx.beginPath();
  ctx.moveTo(122, 192);
  ctx.quadraticCurveTo(192, 190, 244, 166);
  ctx.lineTo(234, 192);
  ctx.quadraticCurveTo(186, 210, 122, 206);
  ctx.closePath();
  ctx.fill();

  // Chrome Hino H-emblem centered on nose
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(128, 190, 16, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(118, 187, 20, 4);

  // Swept bright LED headlights + lower chrome intake grille + license plate
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.moveTo(12, 196);
  ctx.lineTo(66, 210);
  ctx.lineTo(54, 224);
  ctx.lineTo(10, 214);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(244, 196);
  ctx.lineTo(190, 210);
  ctx.lineTo(202, 224);
  ctx.lineTo(246, 214);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(78, 214, 100, 22);
  ctx.fillStyle = '#cbd5e1';
  for (let gy = 218; gy <= 230; gy += 6) {
    ctx.fillRect(82, gy, 92, 2);
  }
  // Ecuadorian plate "PUE-152"
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(98, 239, 60, 14);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(98, 239, 60, 4);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 9px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PUE-152', 128, 249);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * White roof texture for Ejecutrans bus with authentic "PUE-152" roof identification code & panel seams.
 */
function createBusEjecutransRoofTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle roof metal panel seams
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 3;
  for (let y = 48; y < 512; y += 72) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(244, y);
    ctx.stroke();
  }
  // Silver front aerodynamic brow & emergency roof hatch
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 46);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 344, 112, 84);

  // Authentic roof registration code "PUE-152" visible from elevated / panoramic views!
  ctx.save();
  ctx.translate(128, 228);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#334155';
  ctx.font = '800 44px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PUE-152', 0, 0);
  ctx.restore();

  return finalizeTexture(c, maxAniso, true);
}

/**
 * GTA V-style high-density alpha-cutout tropical foliage branch/leaf cluster texture.
 * Transparent background with dozens of layered pointed Chocó-Andino leaves, midribs,
 * shadowed interior foliage, and warm sunlit tips (used with alphaTest: 0.42 & DoubleSide).
 */
function createFoliageCanopyAlphaTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Radiating dark woody twigs anchoring the branch cluster
  ctx.strokeStyle = '#3e2c1e';
  ctx.lineCap = 'round';
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2 + 0.3;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 132);
    ctx.quadraticCurveTo(
      128 + Math.cos(a + 0.25) * 44,
      132 + Math.sin(a + 0.25) * 44,
      128 + Math.cos(a) * 92,
      132 + Math.sin(a) * 92,
    );
    ctx.stroke();
  }

  // Draw 95 overlapping individual pointed tropical leaflets from dark inner shadow to sunlit outer rim
  const leafColors = [
    '#143318',
    '#1b4620',
    '#235a26',
    '#2d6f2c',
    '#398332',
    '#4c9838',
    '#66ab3e',
  ];

  for (let i = 0; i < 98; i++) {
    const radial = Math.sqrt(hashSeed(i * 4.7 + 0.2)) * 96;
    const angle = hashSeed(i * 9.3 + 1.4) * Math.PI * 2;
    const lx = 128 + Math.cos(angle) * radial;
    const ly = 128 + Math.sin(angle) * radial;
    const leafLen = 18 + hashSeed(i * 6.1 + 2.7) * 20;
    const leafWid = 7 + hashSeed(i * 8.9 + 3.1) * 7;
    const rot = angle + (hashSeed(i * 11.3) - 0.5) * 1.1;

    // Brighter sunlit leaves toward top/outer edges, deeper shadow leaves toward core
    const depthFrac = Math.min(1, Math.max(0, radial / 102 + (128 - ly) / 280 + 0.15));
    const colIdx = Math.min(
      leafColors.length - 1,
      Math.max(0, Math.floor(depthFrac * (leafColors.length - 1) + hashSeed(i * 3.1) * 1.2)),
    );

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = leafColors[colIdx];
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.45, 0);
    ctx.quadraticCurveTo(0, -leafWid, leafLen * 0.55, 0);
    ctx.quadraticCurveTo(0, leafWid, -leafLen * 0.45, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit leaf midrib vein for micro-detail
    ctx.strokeStyle = 'rgba(180, 224, 128, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.35, 0);
    ctx.lineTo(leafLen * 0.42, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deeply fissured humid tropical hardwood bark + matching linear bump map.
 */
function createTreeBarkTextures(maxAniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#4c382a';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Vertical bark ridges, dark fissures & tropical lichen/moss flecks
  for (let i = 0; i < 240; i++) {
    const x = hashSeed(i * 5.3) * 256;
    const y = hashSeed(i * 9.7) * 256;
    const w = 2 + hashSeed(i * 3.1) * 7;
    const h = 24 + hashSeed(i * 7.9) * 84;
    const isDark = i % 2 === 0;
    ctx.fillStyle = isDark ? 'rgba(28, 18, 12, 0.55)' : 'rgba(116, 94, 72, 0.35)';
    ctx.fillRect(x, y, w, h);

    bctx.fillStyle = isDark ? '#303030' : '#d2d2d2';
    bctx.fillRect(x, y, w, h);
  }
  for (let m = 0; m < 65; m++) {
    const mx = hashSeed(m * 13.7 + 2) * 256;
    const my = hashSeed(m * 19.1 + 4) * 256;
    ctx.fillStyle = 'rgba(66, 98, 48, 0.34)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 4 + hashSeed(m * 4.3) * 7, 3 + hashSeed(m * 6.7) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return [
    finalizeTexture(c, maxAniso, true, 1, 2, true),
    finalizeTexture(b, maxAniso, false, 1, 2, true),
  ];
}

/**
 * Weathered tropical poured concrete texture (bridges, retaining walls, municipal plinths).
 */
function createWeatheredConcreteTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c8cdd3';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1100; i++) {
    const shade = 158 + Math.floor(hashSeed(i * 4.7) * 62);
    ctx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade + 3}, 0.32)`;
    ctx.fillRect(hashSeed(i * 2.9) * 256, hashSeed(i * 6.3) * 256, 3 + hashSeed(i) * 5, 3 + hashSeed(i * 8.1) * 5);
  }
  // Subtle humid rain-runoff streaks & formwork seams
  for (let s = 0; s < 24; s++) {
    const sx = hashSeed(s * 17.3) * 256;
    const g = ctx.createLinearGradient(sx, 0, sx, 160);
    g.addColorStop(0, 'rgba(64, 72, 78, 0.22)');
    g.addColorStop(1, 'rgba(64, 72, 78, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, 4 + hashSeed(s * 3.7) * 6, 160);
  }
  ctx.strokeStyle = 'rgba(82, 90, 98, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 126);
  ctx.strokeRect(1, 128, 254, 126);

  return finalizeTexture(c, maxAniso, true, 2, 2, true);
}

/**
 * Wet dark Andean volcanic basalt & mossy river-stone texture for Río Pove boulders & gabions.
 */
function createRiverbedStoneTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3f3d39';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 140; i++) {
    const x = hashSeed(i * 3.7 + 1) * 256;
    const y = hashSeed(i * 8.1 + 2) * 256;
    const rx = 8 + hashSeed(i * 5.3) * 18;
    const ry = 6 + hashSeed(i * 6.9) * 14;
    const shade = 58 + Math.floor(hashSeed(i * 11.7) * 64);
    ctx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 4})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, hashSeed(i * 2.1) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 22, 18, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Damp green riverbank moss patches
  for (let m = 0; m < 45; m++) {
    ctx.fillStyle = 'rgba(54, 88, 38, 0.34)';
    ctx.beginPath();
    ctx.arc(hashSeed(m * 14.3) * 256, hashSeed(m * 19.7) * 256, 5 + hashSeed(m * 5.1) * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, maxAniso, true, 2, 2, true);
}

function createFallbackGroundTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#5c7252';
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Colorful striped market/beach parasol texture matching the vendor umbrella beside Parque Zaracay's pergola.
 */
function createVendorParasolTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const stripes = ['#ef4444', '#facc15', '#0ea5e9', '#f8fafc', '#22c55e', '#f97316', '#3b82f6', '#facc15'];
  const sw = 256 / stripes.length;
  for (let i = 0; i < stripes.length; i++) {
    ctx.fillStyle = stripes[i];
    ctx.fillRect(i * sw, 0, sw + 1, 128);
  }
  // Subtle dark scalloped rim & seam lines between umbrella panels
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(0, 118, 256, 10);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < stripes.length; i++) {
    ctx.beginPath();
    ctx.moveTo(i * sw, 0);
    ctx.lineTo(i * sw, 128);
    ctx.stroke();
  }
  return finalizeTexture(c, maxAniso, true);
}

/**
 * Authentic Ecuadorian Supermercado TuTi storefront facade:
 * Royal cobalt blue (#0f4c9c) fascia + bold yellow (#facc15) band, crisp "TuTi" signage,
 * large glass entrance doors, roll-up shutter bay, and yellow promo posters.
 */
function createTutiFacadeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);
  // Lower clean light-grey/white concrete plinth & blue commercial siding
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 320);

  // Iconic deep royal-blue upper fascia band
  ctx.fillStyle = '#0f4c9c';
  ctx.fillRect(0, 0, 512, 124);

  // Iconic bright yellow accent divider stripe below blue fascia
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 118, 512, 18);

  // Subtle blue side columns framing the storefront
  ctx.fillStyle = '#0f4c9c';
  ctx.fillRect(0, 136, 36, 184);
  ctx.fillRect(476, 136, 36, 184);

  // Crisp bold "TuTi" illuminated logo mark centered on the fascia
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(148, 18, 216, 86, 16);
  ctx.fill();
  ctx.fillStyle = '#0f4c9c';
  ctx.beginPath();
  ctx.roundRect(156, 26, 200, 70, 12);
  ctx.fill();

  ctx.font = '900 58px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.fillText('Tu', 222, 64);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Ti', 292, 64);

  // Glass sliding entrance doors + interior bright grocery aisle glow
  const glassGrad = ctx.createLinearGradient(54, 152, 54, 308);
  glassGrad.addColorStop(0, '#1e3a5f');
  glassGrad.addColorStop(0.45, '#3b6ea5');
  glassGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(54, 154, 246, 158);
  // Aluminum mullions & sliding door frames
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(54, 154, 246, 158);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(136, 154, 6, 158);
  ctx.fillRect(218, 154, 6, 158);

  // Yellow-blue promotional poster windows on the right side
  ctx.fillStyle = '#0f4c9c';
  ctx.fillRect(320, 158, 136, 148);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(332, 172, 112, 48);
  ctx.fillStyle = '#0f4c9c';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('PRECIOS', 388, 198);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('BAJOS', 388, 244);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(338, 264, 100, 26);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Banco del Pacífico (Av. Quito 127) facade:
 * Silver-grey brushed Alucobond panels, corporate sky/navy blue bands, tinted glass windows,
 * crisp "BANCO DEL PACÍFICO" header signage, and ground-floor ATM alcove bays.
 */
function createBancoPacificoFacadeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Brushed silver-grey Alucobond cladding
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical & horizontal Alucobond panel joints
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Corporate Banco del Pacífico cobalt-cyan header band
  ctx.fillStyle = '#0056a4';
  ctx.fillRect(0, 18, 512, 64);
  ctx.fillStyle = '#00a1e4';
  ctx.fillRect(0, 74, 512, 10);

  // Stylized wave emblem + crisp white typography
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(48, 48, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 32px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BANCO DEL PACÍFICO', 80, 48);

  // 2 upper stories of modern tinted reflective office windows
  for (const wy of [118, 246]) {
    const g = ctx.createLinearGradient(0, wy, 0, wy + 84);
    g.addColorStop(0, '#0f2942');
    g.addColorStop(0.5, '#1d4b75');
    g.addColorStop(1, '#0c1f33');
    ctx.fillStyle = g;
    ctx.fillRect(28, wy, 456, 84);
    ctx.fillStyle = '#94a3b8';
    for (let mx = 28; mx <= 484; mx += 76) {
      ctx.fillRect(mx, wy, 6, 84);
    }
  }

  // Ground-floor glass lobby & blue ATM alcove frames
  ctx.fillStyle = '#0056a4';
  ctx.fillRect(24, 368, 464, 144);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(42, 384, 210, 128);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(274, 388, 88, 112);
  ctx.fillRect(380, 388, 88, 112);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(286, 408, 64, 48);
  ctx.fillRect(392, 408, 64, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAJEROS', 318, 400);
  ctx.fillText('CAJEROS', 424, 400);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Botica Santo Domingo (esquina Av. Quito x Av. de los Tsáchilas):
 * Classic 3-story white & pharmacy-green facade, horizontal red/white "BOTICA SANTO DOMINGO" banner,
 * upper residential/office windows, and open sidewalk pharmacy counter below.
 */
function createBoticaFacadeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Crisp white painted concrete stucco
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 512);

  // Classic pharmacy green horizontal cornice & pilaster accents
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 168, 512, 12);
  ctx.fillRect(0, 326, 512, 16);

  // Upper 2 floors traditional windows with light frames
  for (const wy of [46, 204]) {
    for (let i = 0; i < 4; i++) {
      const wx = 32 + i * 118;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx, wy, 82, 92);
      ctx.fillStyle = '#476885';
      ctx.fillRect(wx + 6, wy + 6, 70, 80);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(wx + 39, wy + 4, 4, 84);
      ctx.fillRect(wx + 4, wy + 44, 74, 4);
    }
  }

  // Prominent red & white horizontal "BOTICA SANTO DOMINGO" sign above ground floor
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(14, 342, 484, 54);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 346, 476, 46);

  // Green pharmacy cross icon
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, 352, 34, 34);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(42, 356, 10, 26);
  ctx.fillRect(34, 364, 26, 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOTICA SANTO DOMINGO', 76, 370);

  // Ground-floor open bright pharmacy counter & lit medicine shelving
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(22, 404, 468, 104);
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(34, 414, 444, 52);
  // Subtle pharmacy counter desk & green stripe
  ctx.fillStyle = '#15803d';
  ctx.fillRect(34, 466, 444, 42);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(34, 466, 444, 8);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Banco Guayaquil (Redondel Pío XII corner):
 * Modern 2-story corporate magenta/fuchsia (#d91b7a) & crisp white building with dark glass panes
 * and illuminated "BANCO GUAYAQUIL" signage.
 */
function createBancoGuayaquilFacadeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 384);
  // Crisp white architectural shell
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 384);

  // Bold iconic Banco Guayaquil magenta/fuchsia top & left corner wrap
  ctx.fillStyle = '#d91b7a';
  ctx.fillRect(0, 0, 512, 92);
  ctx.fillRect(0, 0, 74, 384);

  // Crisp white "BANCO GUAYAQUIL" header sign
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BANCO GUAYAQUIL', 94, 48);

  // Modern 2nd-floor panoramic glass band
  const g1 = ctx.createLinearGradient(0, 114, 0, 214);
  g1.addColorStop(0, '#0f172a');
  g1.addColorStop(0.55, '#273b54');
  g1.addColorStop(1, '#111827');
  ctx.fillStyle = g1;
  ctx.fillRect(94, 114, 394, 100);
  ctx.fillStyle = '#cbd5e1';
  for (let mx = 94; mx <= 488; mx += 98) {
    ctx.fillRect(mx, 114, 5, 100);
  }

  // Ground-floor double glass lobby & magenta ATM portal
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(94, 240, 260, 140);
  ctx.fillStyle = '#d91b7a';
  ctx.fillRect(374, 240, 114, 140);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(392, 264, 78, 54);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(402, 274, 58, 34);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Colorful Parque Zaracay shaved-ice ("GRANIZADOS") folding tent valence banner texture
 */
function createGranizadosBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 86, 512, 10);

  // Cute stylized colorful granizado cups flanking the text
  for (const cx of [54, 458]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 14, 52);
    ctx.lineTo(cx + 14, 52);
    ctx.lineTo(cx + 9, 80);
    ctx.lineTo(cx - 9, 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cx - 6, 48, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(cx + 6, 48, 10, Math.PI, 0);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GRANIZADOS', 256, 50);

  return finalizeTexture(c, maxAniso, true);
}

/**
 * Varnished tropical timber planks ("madera barnizada") for the Caminería Ecológica Río Pove
 */
function createWoodBoardwalkTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 24;
  for (let row = 0; row < 12; row++) {
    const y = row * plankH;
    const tone = 0.86 + hashSeed(row * 17.3) * 0.28;
    ctx.fillStyle = `rgb(${Math.round(145 * tone)}, ${Math.round(92 * tone)}, ${Math.round(48 * tone)})`;
    ctx.fillRect(0, y, 256, plankH - 3);
    // Subtle wood grain streaks
    ctx.fillStyle = 'rgba(58, 32, 12, 0.22)';
    for (let g = 0; g < 4; g++) {
      ctx.fillRect(0, y + 3 + g * 5, 256, 1.5);
    }
    // Dark gap seam between wooden planks
    ctx.fillStyle = '#3b2314';
    ctx.fillRect(0, y + plankH - 3, 256, 3);
  }
  return finalizeTexture(c, maxAniso, true, 1, 8, true);
}

/**
 * Alternating yellow-and-black painted Ecuadorian municipal bridge & roundabout safety curb
 */
function createCurbYellowBlackTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  const stripeW = 32;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#1e293b';
    ctx.fillRect(i * stripeW, 0, stripeW, 64);
  }
  // Subtle concrete wear along top/bottom edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, 0, 256, 6);
  return finalizeTexture(c, maxAniso, true, 4, 1, true);
}

export function createZaracayTextureBundle(maxAnisotropy: number): ZaracayTextureBundle {
  const facadeCommercial = createCommercialFacade(maxAnisotropy);
  const facadeResidential = createResidentialFacade(maxAnisotropy);
  const facadeModernGlass = createModernGlassFacade(maxAnisotropy);
  const facadeChurch = createChurchFacade(maxAnisotropy);
  const churchStoneWall = createChurchStoneWallTexture(maxAnisotropy);
  const churchTowerClock = createChurchTowerClockTexture(maxAnisotropy);
  const churchReliefPanel = createChurchReliefPanelTexture(maxAnisotropy);
  const bancoPichinchaSign = createBancoPichinchaSignTexture(maxAnisotropy);
  const bancoPichinchaFacade = createBancoPichinchaFacadeTexture(maxAnisotropy);
  const municipioFacade = createMunicipioFacadeTexture(maxAnisotropy);
  const municipioCrest = createMunicipioCrestTexture(maxAnisotropy);
  const flagEcuador = createFlagTexture('ecuador', maxAnisotropy);
  const flagSantoDomingo = createFlagTexture('santodomingo', maxAnisotropy);
  const flagProvincia = createFlagTexture('provincia', maxAnisotropy);
  const facadeBump = createFacadeBumpMap(maxAnisotropy);
  const [roofZinc, roofBump] = createCorrugatedZincRoof(maxAnisotropy);
  const roofTerracotta = createTerracottaTileRoof(maxAnisotropy);
  const bridgeAsphalt = createAsphaltRoadTexture(maxAnisotropy, 'bridge');
  const streetAsphaltAvenida = createAsphaltRoadTexture(maxAnisotropy, 'avenida');
  const streetAsphaltCalle = createAsphaltRoadTexture(maxAnisotropy, 'calle');
  const sidewalkTile = createSidewalkTileTexture(maxAnisotropy);
  const zebraCrosswalk = createZebraCrosswalkTexture(maxAnisotropy);
  const plazaPaver = createPlazaPaverTexture(maxAnisotropy);
  const busLivery = createBusLiveryTexture(maxAnisotropy);
  const busEjecutransSide = createBusEjecutransSideTexture(maxAnisotropy);
  const busEjecutransFront = createBusEjecutransFrontTexture(maxAnisotropy);
  const busEjecutransRoof = createBusEjecutransRoofTexture(maxAnisotropy);
  const foliageCanopyAlpha = createFoliageCanopyAlphaTexture(maxAnisotropy);
  const [treeBark, treeBarkBump] = createTreeBarkTextures(maxAnisotropy);
  const concreteWeathered = createWeatheredConcreteTexture(maxAnisotropy);
  const riverbedStone = createRiverbedStoneTexture(maxAnisotropy);
  const sunGlow = createSunGlowTexture();
  const cloudPuffSoft = createCloudPuffSoftTexture();
  const valleyGround = createValleyGroundTexture(maxAnisotropy);
  const fallbackGround = createFallbackGroundTexture();
  const vendorParasolStriped = createVendorParasolTexture(maxAnisotropy);
  const tutiFacade = createTutiFacadeTexture(maxAnisotropy);
  const bancoPacificoFacade = createBancoPacificoFacadeTexture(maxAnisotropy);
  const boticaFacade = createBoticaFacadeTexture(maxAnisotropy);
  const bancoGuayaquilFacade = createBancoGuayaquilFacadeTexture(maxAnisotropy);
  const granizadosBanner = createGranizadosBannerTexture(maxAnisotropy);
  const woodBoardwalk = createWoodBoardwalkTexture(maxAnisotropy);
  const curbYellowBlack = createCurbYellowBlackTexture(maxAnisotropy);
  const npcFaces = createNpcFaceTextures(maxAnisotropy);

  const all: THREE.Texture[] = [
    facadeCommercial,
    facadeResidential,
    facadeModernGlass,
    facadeChurch,
    churchStoneWall,
    churchTowerClock,
    churchReliefPanel,
    bancoPichinchaSign,
    bancoPichinchaFacade,
    municipioFacade,
    municipioCrest,
    flagEcuador,
    flagSantoDomingo,
    flagProvincia,
    facadeBump,
    roofZinc,
    roofTerracotta,
    roofBump,
    bridgeAsphalt,
    streetAsphaltAvenida,
    streetAsphaltCalle,
    sidewalkTile,
    zebraCrosswalk,
    plazaPaver,
    busLivery,
    busEjecutransSide,
    busEjecutransFront,
    busEjecutransRoof,
    foliageCanopyAlpha,
    treeBark,
    treeBarkBump,
    concreteWeathered,
    riverbedStone,
    sunGlow,
    cloudPuffSoft,
    valleyGround,
    fallbackGround,
    vendorParasolStriped,
    tutiFacade,
    bancoPacificoFacade,
    boticaFacade,
    bancoGuayaquilFacade,
    granizadosBanner,
    woodBoardwalk,
    curbYellowBlack,
    ...npcFaces,
  ];

  return {
    facadeCommercial,
    facadeResidential,
    facadeModernGlass,
    facadeChurch,
    churchStoneWall,
    churchTowerClock,
    churchReliefPanel,
    bancoPichinchaSign,
    bancoPichinchaFacade,
    municipioFacade,
    municipioCrest,
    flagEcuador,
    flagSantoDomingo,
    flagProvincia,
    facadeBump,
    roofZinc,
    roofTerracotta,
    roofBump,
    bridgeAsphalt,
    streetAsphaltAvenida,
    streetAsphaltCalle,
    sidewalkTile,
    zebraCrosswalk,
    plazaPaver,
    busLivery,
    busEjecutransSide,
    busEjecutransFront,
    busEjecutransRoof,
    foliageCanopyAlpha,
    treeBark,
    treeBarkBump,
    concreteWeathered,
    riverbedStone,
    sunGlow,
    cloudPuffSoft,
    valleyGround,
    fallbackGround,
    vendorParasolStriped,
    tutiFacade,
    bancoPacificoFacade,
    boticaFacade,
    bancoGuayaquilFacade,
    granizadosBanner,
    woodBoardwalk,
    curbYellowBlack,
    npcFaces,
    dispose: () => {
      for (const tex of all) {
        tex.dispose();
      }
    },
  };
}
