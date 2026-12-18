import * as THREE from 'three';
import type { BarricadeSkinId } from './protocol.ts';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  grassDetail: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  stuccoWall: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  concreteFloor: THREE.CanvasTexture;
  roofTiles: THREE.CanvasTexture;
  metalCorrugated: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  barricades: Record<BarricadeSkinId, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Weathered Sunlit Asphalt Road with tire wear tracks, shoulders & dashed markings
  const [asphC, asphCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#4a525e';
  asphCtx.fillRect(0, 0, 512, 512);
  // Subtle tire tracks
  asphCtx.fillStyle = 'rgba(30,36,44,0.22)';
  asphCtx.fillRect(105, 0, 56, 512);
  asphCtx.fillRect(185, 0, 56, 512);
  asphCtx.fillRect(272, 0, 56, 512);
  asphCtx.fillRect(352, 0, 56, 512);
  // Mineral aggregate grit
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 58 + Math.floor(Math.random() * 48);
    asphCtx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
    asphCtx.fillRect(x, y, 2, 2);
  }
  // Concrete road shoulders & white edge lines
  asphCtx.fillStyle = '#7c8591';
  asphCtx.fillRect(0, 0, 18, 512);
  asphCtx.fillRect(494, 0, 18, 512);
  asphCtx.fillStyle = '#e2e8f0';
  asphCtx.fillRect(28, 0, 8, 512);
  asphCtx.fillRect(476, 0, 8, 512);
  // Dashed yellow centerline
  asphCtx.fillStyle = '#facc15';
  for (let y = 18; y < 512; y += 96) {
    asphCtx.fillRect(251, y, 10, 52);
  }
  const asphalt = finalizeTexture(asphC, maxAnisotropy, 1, 18, true);

  // 2. Lifelike Ground / Turf + Soil Variation Texture & Matching Bump Map
  const [grassC, grassCtx] = makeCanvas(512, 512);
  const [bumpC, bumpCtx] = makeCanvas(512, 512);
  grassCtx.fillStyle = '#d4d6cc';
  grassCtx.fillRect(0, 0, 512, 512);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 512, 512);

  // Organic soil patches
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 12 + Math.random() * 28;
    const g = grassCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(165, 148, 118, 0.24)');
    g.addColorStop(1, 'rgba(165, 148, 118, 0)');
    grassCtx.fillStyle = g;
    grassCtx.beginPath();
    grassCtx.arc(x, y, r, 0, Math.PI * 2);
    grassCtx.fill();
  }
  // Grass blades & pebbles
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 165 + Math.floor(Math.random() * 75);
    grassCtx.fillStyle = `rgb(${shade - 6},${Math.min(255, shade + 12)},${shade - 16})`;
    grassCtx.fillRect(x, y, 2, 4);

    const bv = 90 + Math.floor(Math.random() * 130);
    bumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bumpCtx.fillRect(x, y, 2, 3);
  }
  const grassDetail = finalizeTexture(grassC, maxAnisotropy, 56, 56, true);
  const terrainBump = finalizeTexture(bumpC, maxAnisotropy, 56, 56, false);

  // 3. Real-Life Weathered Stucco & Masonry Plaster + Wall Bump
  const [wallC, wallCtx] = makeCanvas(512, 512);
  const [wbC, wbCtx] = makeCanvas(512, 512);
  wallCtx.fillStyle = '#ece6db';
  wallCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);

  // Base weathering near bottom
  const wGrad = wallCtx.createLinearGradient(0, 0, 0, 512);
  wGrad.addColorStop(0, 'rgba(255,255,255,0.05)');
  wGrad.addColorStop(0.78, 'rgba(0,0,0,0)');
  wGrad.addColorStop(1, 'rgba(55,48,38,0.22)');
  wallCtx.fillStyle = wGrad;
  wallCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 205 + Math.floor(Math.random() * 42);
    wallCtx.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
    wallCtx.fillRect(x, y, 3, 2);

    const bv = 105 + Math.floor(Math.random() * 80);
    wbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    wbCtx.fillRect(x, y, 3, 2);
  }
  wallCtx.fillStyle = 'rgba(0,0,0,0.045)';
  wbCtx.fillStyle = '#555555';
  for (let y = 0; y < 512; y += 64) {
    wallCtx.fillRect(0, y, 512, 2);
    wbCtx.fillRect(0, y, 512, 2);
  }
  const stuccoWall = finalizeTexture(wallC, maxAnisotropy, 2, 1, true);
  const wallBump = finalizeTexture(wbC, maxAnisotropy, 2, 1, false);

  // 4. Hardwood Interior Floor Planks with wood grain
  const [woodC, woodCtx] = makeCanvas(512, 512);
  woodCtx.fillStyle = '#9e7350';
  woodCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 12; row++) {
    const y = Math.floor((row * 512) / 12);
    const h = Math.ceil(512 / 12);
    const tone = 136 + ((row * 19) % 36);
    woodCtx.fillStyle = `rgb(${tone + 26}, ${tone - 6}, ${tone - 36})`;
    woodCtx.fillRect(0, y + 1, 512, h - 2);
    // Fine grain streaks
    woodCtx.fillStyle = 'rgba(70, 42, 20, 0.14)';
    for (let g = 0; g < 6; g++) {
      woodCtx.fillRect(0, y + 5 + g * 6, 512, 1);
    }
    woodCtx.fillStyle = 'rgba(42, 24, 12, 0.35)';
    woodCtx.fillRect(0, y, 512, 2);
    const seamX = ((row * 137) % 420) + 40;
    woodCtx.fillRect(seamX, y, 2, h);
  }
  const woodFloor = finalizeTexture(woodC, maxAnisotropy, 4, 4, true);

  // 5. Industrial Concrete Slab Floor
  const [concC, concCtx] = makeCanvas(512, 512);
  concCtx.fillStyle = '#949ca6';
  concCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 128 + Math.floor(Math.random() * 44);
    concCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    concCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  concCtx.strokeStyle = 'rgba(0,0,0,0.18)';
  concCtx.lineWidth = 3;
  concCtx.strokeRect(2, 2, 252, 252);
  concCtx.strokeRect(258, 258, 252, 252);
  concCtx.strokeRect(258, 2, 252, 252);
  concCtx.strokeRect(2, 258, 252, 252);
  const concreteFloor = finalizeTexture(concC, maxAnisotropy, 4, 4, true);

  // 6. Terracotta / Slate Roof Tiles
  const [roofC, roofCtx] = makeCanvas(512, 512);
  roofCtx.fillStyle = '#f5f5f4';
  roofCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    roofCtx.fillStyle = 'rgba(0,0,0,0.22)';
    roofCtx.fillRect(0, y, 512, 4);
    for (let x = (y % 64 === 0 ? 0 : 24); x < 512; x += 48) {
      roofCtx.fillStyle = 'rgba(0,0,0,0.12)';
      roofCtx.fillRect(x, y, 3, 32);
    }
  }
  const roofTiles = finalizeTexture(roofC, maxAnisotropy, 4, 3, true);

  // 7. Corrugated Military Metal
  const [metC, metCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 16) {
    const grad = metCtx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#8d96a0');
    grad.addColorStop(0.5, '#dfe5ec');
    grad.addColorStop(1, '#717a85');
    metCtx.fillStyle = grad;
    metCtx.fillRect(x, 0, 16, 256);
  }
  const metalCorrugated = finalizeTexture(metC, maxAnisotropy, 3, 2, true);

  // 8. Realistic Tree Bark
  const [barkC, barkCtx] = makeCanvas(256, 256);
  barkCtx.fillStyle = '#7d5d43';
  barkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 2 + Math.random() * 4;
    const h = 18 + Math.random() * 44;
    const dark = Math.random() > 0.45;
    barkCtx.fillStyle = dark ? 'rgba(56, 38, 22, 0.42)' : 'rgba(148, 114, 84, 0.38)';
    barkCtx.fillRect(x, y, w, h);
  }
  const bark = finalizeTexture(barkC, maxAnisotropy, 2, 3, true);

  // 9. Natural Leaf Canopy Mottling
  const [folC, folCtx] = makeCanvas(256, 256);
  folCtx.fillStyle = '#dcecd0';
  folCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 3 + Math.random() * 6;
    const g = 160 + Math.floor(Math.random() * 90);
    folCtx.fillStyle = `rgba(${Math.floor(g * 0.72)}, ${g}, ${Math.floor(g * 0.62)}, 0.7)`;
    folCtx.beginPath();
    folCtx.arc(x, y, r, 0, Math.PI * 2);
    folCtx.fill();
  }
  const foliage = finalizeTexture(folC, maxAnisotropy, 2, 2, true);

  // 10. Tactical Helipad / Lobby Staging Platform Markings
  const [heliC, heliCtx] = makeCanvas(512, 512);
  heliCtx.fillStyle = '#56606e';
  heliCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 76 + Math.floor(Math.random() * 34);
    heliCtx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    heliCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Yellow octagonal danger ring & H emblem
  heliCtx.strokeStyle = '#eab308';
  heliCtx.lineWidth = 14;
  heliCtx.beginPath();
  heliCtx.arc(256, 256, 210, 0, Math.PI * 2);
  heliCtx.stroke();
  heliCtx.strokeStyle = 'rgba(255,255,255,0.72)';
  heliCtx.lineWidth = 8;
  heliCtx.beginPath();
  heliCtx.arc(256, 256, 178, 0, Math.PI * 2);
  heliCtx.stroke();
  // H letter
  heliCtx.fillStyle = '#facc15';
  heliCtx.fillRect(184, 152, 28, 208);
  heliCtx.fillRect(300, 152, 28, 208);
  heliCtx.fillRect(184, 240, 144, 30);
  const helipad = finalizeTexture(heliC, maxAnisotropy, 1, 1, true);
  helipad.wrapS = THREE.ClampToEdgeWrapping;
  helipad.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Soft Radial Contact Shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const rad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  rad.addColorStop(0, 'rgba(0,0,0,0.68)');
  rad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = rad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shadC, 1, 1, 1, true);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Gelo cristalino — redesenho 2026-12-11 (Gilberto achou feio).
  //     Problemas do desenho anterior: textura 512x256 (paisagem) esticada
  //     num painel alto (1,74 x 2,2 m) deformava tudo; facetas triangulares
  //     miúdas com contorno branco viravam um mosaico sujo em baixa
  //     resolução (Moto G9, Medium ~0,74 DPR); o selo escuro grande se
  //     repetia no centro E nas duas asas (3 logos) e parecia cartaz.
  //     Novo desenho, 100% por código (nenhuma arte de outro jogo):
  //     canvas 384x480 na proporção real do painel, poucos cristais GRANDES
  //     e alongados (legíveis de longe e com DPR baixo), gradiente limpo
  //     de geleira (branco-azulado no topo -> azul profundo na base),
  //     brilho diagonal forte, geada em samambaia nos cantos, moldura de
  //     cristal bem marcada para a silhueta ler contra grama/céu e selo
  //     TOPOX pequeno e discreto só no topo do painel central
  //     (as asas usam UV recortado em models.ts, sem selo). Gelo Mestre:
  //     obsidiana quase preta com veias de brasa vermelha brilhando.
  //     PRNG com seed fixa: a textura sai idêntica em toda abertura.
  //     Custo: desenhado 1x na abertura; por frame é só a mesma textura.
  const mulberry32 = (seed: number) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hexRgb = (hex: string): [number, number, number] => {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  };
  const rgba = (hex: string, a: number): string => {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };

  interface IcePalette {
    top: string;    // topo, quase branco
    upper: string;  // azul claro
    mid: string;    // cor principal
    deep: string;   // profundidade
    bottom: string; // base profunda
    accent: string; // moldura / brilhos
    dark: string;   // contorno externo / selo
    ember?: boolean; // Gelo Mestre: veias de brasa
    label?: string;  // texto pequeno sob o selo (só Mestre)
  }

  const makeBarricadeTexture = (pal: IcePalette): THREE.CanvasTexture => {
    const W = 384;
    const H = 480;
    const [bc, bctx] = makeCanvas(W, H);
    const rand = mulberry32(20261211);
    const ember = pal.ember === true;

    // --- Base: gradiente de geleira, limpo e com profundidade ---
    const grad = bctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(0.28, pal.upper);
    grad.addColorStop(0.55, pal.mid);
    grad.addColorStop(0.82, pal.deep);
    grad.addColorStop(1, pal.bottom);
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, W, H);

    // Luz vindo do canto superior esquerdo + sombra profunda na base.
    const glow = bctx.createRadialGradient(70, 40, 10, 70, 40, 340);
    glow.addColorStop(0, ember ? 'rgba(255,90,40,0.28)' : 'rgba(255,255,255,0.5)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    bctx.fillStyle = glow;
    bctx.fillRect(0, 0, W, H);
    const shade = bctx.createLinearGradient(0, H * 0.62, 0, H);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, rgba(pal.dark, 0.42));
    bctx.fillStyle = shade;
    bctx.fillRect(0, H * 0.62, W, H * 0.38);

    // --- Cristais grandes e alongados (a forma principal do gelo) ---
    // Cada cristal é um hexágono vertical inclinado: face esquerda clara,
    // face direita profunda — volume sem precisar de detalhe miúdo.
    const crystal = (
      cx: number, topY: number, botY: number, halfW: number, lean: number,
      lightA: number, deepA: number
    ) => {
      const tipY = topY - halfW * 0.9;
      const midY = (topY + botY) / 2;
      // Face clara (esquerda)
      bctx.fillStyle = rgba(ember ? '#7f1d1d' : '#ffffff', lightA);
      bctx.beginPath();
      bctx.moveTo(cx + lean, tipY);
      bctx.lineTo(cx - halfW, topY + (botY - topY) * 0.22);
      bctx.lineTo(cx - halfW * 0.82, botY);
      bctx.lineTo(cx, botY - halfW * 0.5);
      bctx.lineTo(cx, midY);
      bctx.closePath();
      bctx.fill();
      // Face profunda (direita)
      bctx.fillStyle = rgba(pal.dark, deepA);
      bctx.beginPath();
      bctx.moveTo(cx + lean, tipY);
      bctx.lineTo(cx + halfW, topY + (botY - topY) * 0.3);
      bctx.lineTo(cx + halfW * 0.8, botY);
      bctx.lineTo(cx, botY - halfW * 0.5);
      bctx.lineTo(cx, midY);
      bctx.closePath();
      bctx.fill();
      // Aresta central brilhante
      bctx.strokeStyle = rgba(ember ? '#ff8a5c' : '#ffffff', ember ? 0.5 : 0.55);
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(cx + lean, tipY);
      bctx.lineTo(cx, midY);
      bctx.lineTo(cx, botY - halfW * 0.5);
      bctx.stroke();
    };
    // Composição fixa: cristal central alto + laterais menores atrás.
    crystal(58, 150, 470, 52, -10, 0.16, 0.2);
    crystal(330, 170, 470, 56, 12, 0.14, 0.24);
    crystal(118, 110, 460, 44, -6, 0.2, 0.16);
    crystal(272, 96, 462, 46, 8, 0.22, 0.18);
    crystal(192, 64, 468, 62, 0, 0.3, 0.22);
    crystal(28, 250, 478, 34, -8, 0.12, 0.26);
    crystal(360, 260, 478, 34, 8, 0.12, 0.28);

    // Planos internos de fratura: faixas diagonais translúcidas.
    for (let i = 0; i < 6; i++) {
      const x = 30 + rand() * (W - 60);
      const y = 120 + rand() * 260;
      const len = 70 + rand() * 130;
      const ang = -0.9 + rand() * 0.5;
      bctx.strokeStyle = rgba(ember ? '#fca5a5' : '#ffffff', 0.1 + rand() * 0.12);
      bctx.lineWidth = 3 + rand() * 7;
      bctx.lineCap = 'round';
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      bctx.stroke();
    }

    // Bolhas de ar presas no gelo (poucas, só perto da base).
    for (let i = 0; i < 42; i++) {
      const x = 16 + rand() * (W - 32);
      const y = H * 0.45 + rand() * H * 0.52;
      const r = 1 + rand() * 2.4;
      bctx.fillStyle = `rgba(255,255,255,${0.1 + rand() * 0.22})`;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();
    }

    // --- Brilho diagonal (gloss) forte e limpo ---
    const gloss = (x0: number, wdt: number, alpha: number) => {
      const g = bctx.createLinearGradient(x0, 0, x0 + wdt, H);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.moveTo(x0, 0);
      bctx.lineTo(x0 + wdt, 0);
      bctx.lineTo(x0 + wdt - 90, H);
      bctx.lineTo(x0 - 90, H);
      bctx.closePath();
      bctx.fill();
    };
    gloss(96, 120, ember ? 0.1 : 0.3);
    gloss(268, 44, ember ? 0.06 : 0.18);

    // --- Rachaduras / veias ---
    const crack = (x0: number, y0: number, steps: number, spread: number) => {
      const pts: [number, number][] = [[x0, y0]];
      let x = x0;
      let y = y0;
      for (let sIdx = 0; sIdx < steps; sIdx++) {
        x += (rand() - 0.5) * spread;
        y += 26 + rand() * 34;
        pts.push([x, y]);
      }
      const path = () => {
        bctx.beginPath();
        bctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) bctx.lineTo(pts[i][0], pts[i][1]);
      };
      if (ember) {
        // Veia de brasa: halo vermelho largo + núcleo laranja claro.
        bctx.save();
        bctx.shadowColor = 'rgba(255,60,20,0.9)';
        bctx.shadowBlur = 12;
        bctx.strokeStyle = 'rgba(220,38,38,0.85)';
        bctx.lineWidth = 3.4;
        bctx.lineJoin = 'round';
        path();
        bctx.stroke();
        bctx.shadowBlur = 0;
        bctx.strokeStyle = 'rgba(255,180,90,0.95)';
        bctx.lineWidth = 1.4;
        path();
        bctx.stroke();
        bctx.restore();
      } else {
        bctx.strokeStyle = rgba(pal.dark, 0.35);
        bctx.lineWidth = 2.4;
        bctx.lineJoin = 'round';
        path();
        bctx.stroke();
        bctx.strokeStyle = 'rgba(255,255,255,0.75)';
        bctx.lineWidth = 1.3;
        path();
        bctx.stroke();
      }
      // Ramificação curta a partir do meio.
      const mid = pts[Math.floor(pts.length / 2)];
      bctx.strokeStyle = ember ? 'rgba(255,120,60,0.8)' : 'rgba(255,255,255,0.55)';
      bctx.lineWidth = 1.2;
      bctx.beginPath();
      bctx.moveTo(mid[0], mid[1]);
      bctx.lineTo(mid[0] + (rand() > 0.5 ? 1 : -1) * (26 + rand() * 30), mid[1] + 18 + rand() * 22);
      bctx.stroke();
    };
    if (ember) {
      crack(96, 96, 6, 54);
      crack(196, 70, 7, 62);
      crack(300, 110, 6, 50);
      crack(150, 250, 4, 46);
      crack(258, 270, 4, 46);
    } else {
      crack(104, 150, 5, 52);
      crack(286, 190, 5, 48);
      crack(196, 300, 4, 56);
    }

    // --- Geada: samambaias de gelo nos cantos + véu nas bordas ---
    const fern = (x: number, y: number, ang: number, len: number, depth: number) => {
      if (depth <= 0 || len < 4) return;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      bctx.strokeStyle = `rgba(255,255,255,${0.28 + depth * 0.14})`;
      bctx.lineWidth = Math.max(1, depth * 0.8);
      bctx.lineCap = 'round';
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x2, y2);
      bctx.stroke();
      fern(x2, y2, ang - 0.55, len * 0.68, depth - 1);
      fern(x2, y2, ang + 0.55, len * 0.68, depth - 1);
      fern(x2, y2, ang, len * 0.78, depth - 1);
    };
    if (!ember) {
      fern(6, H - 4, -1.15, 38, 4);
      fern(W - 6, H - 4, -1.99, 38, 4);
      fern(4, 120, 0.5, 30, 3);
      fern(W - 4, 120, Math.PI - 0.5, 30, 3);
    }
    // Véu de geada: topo e base esbranquiçados (no Mestre, cinza quente).
    const frostTop = bctx.createLinearGradient(0, 0, 0, 44);
    frostTop.addColorStop(0, ember ? 'rgba(255,120,70,0.16)' : 'rgba(255,255,255,0.55)');
    frostTop.addColorStop(1, 'rgba(255,255,255,0)');
    bctx.fillStyle = frostTop;
    bctx.fillRect(0, 0, W, 44);
    const frostBot = bctx.createLinearGradient(0, H - 74, 0, H);
    frostBot.addColorStop(0, 'rgba(255,255,255,0)');
    frostBot.addColorStop(1, ember ? 'rgba(255,90,40,0.2)' : 'rgba(255,255,255,0.5)');
    bctx.fillStyle = frostBot;
    bctx.fillRect(0, H - 74, W, 74);

    // Brilhos (glints) de 4 pontas — poucos e maiores, leem no celular.
    for (let i = 0; i < 11; i++) {
      const x = 24 + rand() * (W - 48);
      const y = 70 + rand() * (H - 150);
      const s = 5 + rand() * 7;
      bctx.strokeStyle = rgba(ember ? '#ffb37a' : '#ffffff', 0.55 + rand() * 0.4);
      bctx.lineWidth = 1.8;
      bctx.lineCap = 'round';
      bctx.beginPath();
      bctx.moveTo(x - s, y);
      bctx.lineTo(x + s, y);
      bctx.moveTo(x, y - s);
      bctx.lineTo(x, y + s);
      bctx.stroke();
      bctx.fillStyle = 'rgba(255,255,255,0.95)';
      bctx.beginPath();
      bctx.arc(x, y, 1.7, 0, Math.PI * 2);
      bctx.fill();
    }

    // --- Moldura de cristal: silhueta legível de longe ---
    bctx.strokeStyle = rgba(pal.dark, 0.6);
    bctx.lineWidth = 7;
    bctx.strokeRect(3.5, 3.5, W - 7, H - 7);
    bctx.strokeStyle = rgba(pal.accent, 0.95);
    bctx.lineWidth = 3;
    bctx.strokeRect(10, 10, W - 20, H - 20);
    // Cantoneiras reforçadas
    bctx.strokeStyle = rgba(ember ? '#ff7847' : '#ffffff', 0.95);
    bctx.lineWidth = 5;
    bctx.lineCap = 'round';
    const corner = (x: number, y: number, dx: number, dy: number) => {
      bctx.beginPath();
      bctx.moveTo(x + dx * 36, y);
      bctx.lineTo(x, y);
      bctx.lineTo(x, y + dy * 36);
      bctx.stroke();
    };
    corner(13, 13, 1, 1);
    corner(W - 13, 13, -1, 1);
    corner(13, H - 13, 1, -1);
    corner(W - 13, H - 13, -1, -1);

    // --- Selo TOPOX: pequeno, discreto, só no painel central ---
    const pillW = 216;
    const pillH = 36;
    const px = (W - pillW) / 2;
    const py = 24;
    bctx.fillStyle = rgba(pal.dark, ember ? 0.78 : 0.6);
    bctx.strokeStyle = 'rgba(255,255,255,0.45)';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.roundRect(px, py, pillW, pillH, 18);
    bctx.fill();
    bctx.stroke();
    // Losango de cristal com o "A"
    const dcx = px + 26;
    const dcy = py + pillH / 2;
    const dia = bctx.createLinearGradient(dcx, dcy - 12, dcx, dcy + 12);
    dia.addColorStop(0, '#ffffff');
    dia.addColorStop(1, pal.accent);
    bctx.fillStyle = dia;
    bctx.beginPath();
    bctx.moveTo(dcx, dcy - 12);
    bctx.lineTo(dcx + 9, dcy);
    bctx.lineTo(dcx, dcy + 12);
    bctx.lineTo(dcx - 9, dcy);
    bctx.closePath();
    bctx.fill();
    bctx.fillStyle = pal.dark;
    bctx.font = '900 13px "Chakra Petch", "Arial Black", sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('A', dcx, dcy + 1);
    bctx.textAlign = 'left';
    bctx.font = '900 19px "Chakra Petch", "Arial Black", sans-serif';
    bctx.fillStyle = 'rgba(0,0,0,0.35)';
    bctx.fillText('TOPOX', px + 45, dcy + 2);
    bctx.fillStyle = '#ffffff';
    bctx.fillText('TOPOX', px + 44, dcy + 1);
    if (pal.label) {
      bctx.textAlign = 'center';
      bctx.font = '800 13px "Chakra Petch", sans-serif';
      bctx.fillStyle = pal.accent;
      bctx.fillText(pal.label, W / 2, py + pillH + 16);
    }

    const tex = finalizeTexture(bc, maxAnisotropy, 1, 1, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const barricades: Record<BarricadeSkinId, THREE.CanvasTexture> = {
    apex_ice: makeBarricadeTexture({
      top: '#dcf4ff', upper: '#7fd4ff', mid: '#1ea7ec', deep: '#1473c4',
      bottom: '#0a3f7d', accent: '#bfeaff', dark: '#06325e',
    }),
    crystal_ice: makeBarricadeTexture({
      top: '#ecfeff', upper: '#a5f3fc', mid: '#22c8e5', deep: '#0891b2',
      bottom: '#155e75', accent: '#cffafe', dark: '#083344',
    }),
    ruby_ice: makeBarricadeTexture({
      top: '#fff1f2', upper: '#fda4af', mid: '#f43f5e', deep: '#be123c',
      bottom: '#4c0519', accent: '#ffe4e6', dark: '#500f24',
    }),
    gold_ice: makeBarricadeTexture({
      top: '#fffbeb', upper: '#fde68a', mid: '#f5a623', deep: '#b45309',
      bottom: '#451a03', accent: '#fef3c7', dark: '#451a03',
    }),
    obsidian_ice: makeBarricadeTexture({
      top: '#f5f3ff', upper: '#c4b5fd', mid: '#7c3aed', deep: '#3b1470',
      bottom: '#150826', accent: '#ede9fe', dark: '#1e0a3c',
    }),
    ruptura_ice: makeBarricadeTexture({
      top: '#fdf4ff', upper: '#f0abfc', mid: '#c026d3', deep: '#701a75',
      bottom: '#1e0529', accent: '#fae8ff', dark: '#2b0636',
    }),
    // Gelo Mestre (Passe Ruptura nível 15): obsidiana preta com brasa
    // vermelha — identidade preto/vermelho mantida, sem virar gelo azul.
    mestre_ice: makeBarricadeTexture({
      top: '#4a1010', upper: '#2a0707', mid: '#180404', deep: '#0d0202',
      bottom: '#050101', accent: '#ff9a66', dark: '#000000',
      ember: true, label: 'GELO MESTRE',
    }),
  };

  // A imagem /apex-drop-ice.jpg NÃO é colada na barricada (foto chapada,
  // cara de cartaz). O gelo é o cristal desenhado acima; o arquivo segue
  // no public/ como miniatura do mapa no lobby.

  return {
    asphalt,
    grassDetail,
    terrainBump,
    stuccoWall,
    wallBump,
    woodFloor,
    concreteFloor,
    roofTiles,
    metalCorrugated,
    bark,
    foliage,
    helipad,
    contactShadow,
    barricades,
    dispose: () => {
      asphalt.dispose();
      grassDetail.dispose();
      terrainBump.dispose();
      stuccoWall.dispose();
      wallBump.dispose();
      woodFloor.dispose();
      concreteFloor.dispose();
      roofTiles.dispose();
      metalCorrugated.dispose();
      bark.dispose();
      foliage.dispose();
      helipad.dispose();
      contactShadow.dispose();
      Object.values(barricades).forEach((t) => t.dispose());
    },
  };
}

