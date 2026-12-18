import * as THREE from 'three';
import type { MapId } from './protocol.ts';
import { groundHeightAt, type HouseDef } from './worldData.ts';
import { AIRFIELD_GLB_SCALE, cloneAirfieldGlb, loadAirfieldGlb, mergeStaticGlbByMaterial } from './models.ts';
import type { ProceduralTextureSet } from './textures.ts';
import { addBreakablesAndCover, applySilhouette } from './apexUpgrade.ts';

/**
 * Modular Procedural 3D Architectural Building Generator
 * Architecture patterns adapted from open-source Three.js procedural building
 * approaches (modular facade segmentation, gable extrusions, parapet battlements,
 * steel truss hangars, rooftop mechanical kits & PBR roughness contrast).
 *
 * Guarantees 100% alignment with HouseDef collision, bullet wall occlusion,
 * doorway walk-in clearances, and Red Zone indoor roof shelter bounds.
 */

type Archetype = 'modern_villa' | 'timber_outpost' | 'steel_hangar' | 'watch_compound';

interface ArchTexCache {
  brick: THREE.CanvasTexture;
  solar: THREE.CanvasTexture;
  hazard: THREE.CanvasTexture;
  woodSlats: THREE.CanvasTexture;
}

let cachedArchTex: ArchTexCache | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function getArchTextures(): ArchTexCache {
  if (cachedArchTex) return cachedArchTex;

  // 1. Running-bond masonry brick / stone pilaster texture
  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#c8c0b4'; // mortar
  bctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 148 + ((r * 37 + c * 53) & 23);
      bctx.fillStyle = `rgb(${shade + 22}, ${shade - 8}, ${shade - 20})`;
      bctx.fillRect(c * cw + shift + 2, r * rh + 2, cw - 4, rh - 4);
      bctx.fillStyle = 'rgba(255,255,255,0.08)';
      bctx.fillRect(c * cw + shift + 2, r * rh + 2, cw - 4, 3);
    }
  }
  const brick = new THREE.CanvasTexture(bc);
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(1, 2);
  brick.colorSpace = THREE.SRGBColorSpace;

  // 2. Photovoltaic solar panel cell grid
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#0f2544';
  sctx.fillRect(0, 0, 256, 256);
  const grad = sctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(56,189,248,0.22)');
  grad.addColorStop(0.5, 'rgba(15,37,68,0.05)');
  grad.addColorStop(1, 'rgba(125,211,252,0.18)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);
  sctx.strokeStyle = '#94a3b8';
  sctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    sctx.beginPath();
    sctx.moveTo(i * 64, 0);
    sctx.lineTo(i * 64, 256);
    sctx.stroke();
  }
  for (let j = 0; j <= 6; j++) {
    const y = (j * 256) / 6;
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(256, y);
    sctx.stroke();
  }
  sctx.strokeStyle = 'rgba(203,213,225,0.28)';
  sctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    sctx.beginPath();
    sctx.moveTo(i * 64 + 32, 0);
    sctx.lineTo(i * 64 + 32, 256);
    sctx.stroke();
  }
  const solar = new THREE.CanvasTexture(sc);
  solar.colorSpace = THREE.SRGBColorSpace;

  // 3. Industrial amber/charcoal chevron safety stripe
  const [hc, hctx] = makeCanvas(256, 64);
  hctx.fillStyle = '#f59e0b';
  hctx.fillRect(0, 0, 256, 64);
  hctx.fillStyle = '#1e293b';
  for (let x = -64; x < 320; x += 32) {
    hctx.beginPath();
    hctx.moveTo(x, 64);
    hctx.lineTo(x + 16, 64);
    hctx.lineTo(x + 36, 0);
    hctx.lineTo(x + 20, 0);
    hctx.closePath();
    hctx.fill();
  }
  const hazard = new THREE.CanvasTexture(hc);
  hazard.wrapS = hazard.wrapT = THREE.RepeatWrapping;
  hazard.repeat.set(4, 1);
  hazard.colorSpace = THREE.SRGBColorSpace;

  // 4. Architectural vertical cedar wood slats
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#3b2416';
  wctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const v = 132 + ((x * 19) % 24);
    wctx.fillStyle = `rgb(${v + 18}, ${v - 26}, ${v - 62})`;
    wctx.fillRect(x + 2, 0, 12, 256);
    wctx.fillStyle = 'rgba(255,240,220,0.08)';
    wctx.fillRect(x + 2, 0, 3, 256);
  }
  const woodSlats = new THREE.CanvasTexture(wc);
  woodSlats.wrapS = woodSlats.wrapT = THREE.RepeatWrapping;
  woodSlats.repeat.set(2, 1);
  woodSlats.colorSpace = THREE.SRGBColorSpace;

  cachedArchTex = { brick, solar, hazard, woodSlats };
  return cachedArchTex;
}

function resolveArchetype(h: HouseDef, variantIdx: number): Archetype {
  // Novos estilos (2026-12-09): torre = composto de vigia, loja = vila moderna,
  // posto = hangar de aço — reutilizam os arquétipos existentes (sem textura nova).
  if (h.style === 'tower') return 'watch_compound';
  if (h.style === 'shop') return 'modern_villa';
  if (h.style === 'station') return 'steel_hangar';
  if (h.style === 'warehouse') return 'steel_hangar';
  if (h.style === 'barracks') return 'watch_compound';
  // Estilos novos (2026-12-09): farmácia = vila moderna, bombeiros =
  // hangar de aço, igreja = vila moderna, rádio = composto de vigia.
  if (h.style === 'farmacia') return 'modern_villa';
  if (h.style === 'bombeiros') return 'steel_hangar';
  if (h.style === 'igreja') return 'modern_villa';
  if (h.style === 'radio') return 'watch_compound';
  if (h.style === 'airfield') return 'steel_hangar'; // nunca usado (o ramo 'airfield' retorna antes), só para não cair no default
  if (h.style === 'cabin') return variantIdx % 3 === 0 ? 'modern_villa' : 'timber_outpost';
  // Villa rotates between sleek modern villas and warm timber-brick outposts for skyline richness
  return variantIdx % 3 === 2 ? 'timber_outpost' : 'modern_villa';
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/** Builds a detailed AC condenser mechanical box (rooftop / exterior kit) */
function addAcUnit(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  metalMat: THREE.Material,
  darkMat: THREE.Material,
  rotY = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addBox(g, 1.05, 0.68, 0.56, metalMat, 0, 0.34, 0, true, true);
  addBox(g, 1.12, 0.06, 0.62, darkMat, 0, 0.7, 0, false, true);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12), darkMat);
  fan.rotation.x = Math.PI / 2;
  fan.position.set(-0.18, 0.34, 0.28);
  g.add(fan);
  // Louver vents on right side
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.28, 0.035, 0.04, darkMat, 0.28, 0.18 + i * 0.11, 0.28, false, false);
  }
  parent.add(g);
}

/** Builds a tilted photovoltaic solar panel array on aluminum tilt racks */
function addSolarArray(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  count: number,
  solarMat: THREE.Material,
  frameMat: THREE.Material
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const panelW = 1.45;
  const panelD = 1.05;
  const gap = 0.16;
  const totalW = count * panelW + (count - 1) * gap;
  for (let i = 0; i < count; i++) {
    const px = -totalW * 0.5 + panelW * 0.5 + i * (panelW + gap);
    // Support legs
    addBox(g, 0.07, 0.44, 0.07, frameMat, px - 0.52, 0.22, -0.32, false, true);
    addBox(g, 0.07, 0.44, 0.07, frameMat, px + 0.52, 0.22, -0.32, false, true);
    addBox(g, 0.07, 0.16, 0.07, frameMat, px - 0.52, 0.08, 0.34, false, true);
    addBox(g, 0.07, 0.16, 0.07, frameMat, px + 0.52, 0.08, 0.34, false, true);
    // Tilted frame + solar glass
    const holder = new THREE.Group();
    holder.position.set(px, 0.31, 0);
    holder.rotation.x = 0.36;
    addBox(holder, panelW + 0.08, 0.05, panelD + 0.08, frameMat, 0, 0, 0, true, true);
    addBox(holder, panelW, 0.02, panelD, solarMat, 0, 0.03, 0, false, true);
    g.add(holder);
  }
  parent.add(g);
}

/** Builds a rooftop parabolic comms dish & aviation beacon radio mast */
function addCommsRig(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  steelMat: THREE.Material,
  dishMat: THREE.Material,
  beaconMat: THREE.Material,
  skipFineDetail: boolean
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Concrete pedestal
  addBox(g, 0.9, 0.22, 0.9, steelMat, 0, 0.11, 0, false, true);
  // Tall tapered mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 3.6, 8), steelMat);
  mast.position.set(0, 1.9, 0);
  mast.castShadow = !skipFineDetail;
  g.add(mast);
  // Crossbar dipoles
  addBox(g, 1.15, 0.04, 0.04, steelMat, 0, 2.75, 0, false, false);
  addBox(g, 0.04, 0.04, 0.85, steelMat, 0, 3.15, 0, false, false);
  // Red aviation beacon light tip
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), beaconMat);
  beacon.position.set(0, 3.74, 0);
  g.add(beacon);

  if (!skipFineDetail) {
    // Parabolic dish assembly aimed gently upward
    const dishPivot = new THREE.Group();
    dishPivot.position.set(0.32, 1.45, 0.15);
    dishPivot.rotation.set(-0.55, 0.65, 0);
    const dishGeo = new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.36);
    const dish = new THREE.Mesh(dishGeo, dishMat);
    dish.rotation.x = Math.PI;
    dish.scale.y = 0.55;
    dishPivot.add(dish);
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 6), steelMat);
    feed.position.set(0, -0.05, 0);
    dishPivot.add(feed);
    const horn = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), steelMat);
    horn.position.set(0, 0.18, 0);
    dishPivot.add(horn);
    g.add(dishPivot);
  }

  parent.add(g);
}

/** Builds a spinning-style fluted rooftop turbine vent */
function addVentTurbine(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  metalMat: THREE.Material,
  darkMat: THREE.Material
): void {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.35, 10), darkMat);
  base.position.set(x, y + 0.17, z);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), metalMat);
  head.scale.y = 0.72;
  head.position.set(x, y + 0.52, z);
  head.castShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.08, 10), darkMat);
  cap.position.set(x, y + 0.78, z);
  parent.add(base, head, cap);
}

/** True gable roof built with beveled triangular front/back pediments + pitched overhanging slabs */
function buildGableRoof(
  group: THREE.Group,
  h: HouseDef,
  roofMat: THREE.Material,
  gableWallMat: THREE.Material,
  timberMat: THREE.Material,
  metalCapMat: THREE.Material,
  isSoftwareGl: boolean
): void {
  const alongX = h.width >= h.depth;
  const span = alongX ? h.depth : h.width; // distance across the gable triangle
  const ridgeLen = alongX ? h.width : h.depth; // length along the ridge
  const overhang = 0.85;
  const peakH = Math.min(2.65, Math.max(1.85, span * 0.22));
  const halfSpan = span * 0.5;
  const slopeRun = halfSpan + overhang;
  const slopeLen = Math.hypot(slopeRun, peakH);
  const slopeAngle = Math.atan2(peakH, slopeRun);

  const roofRoot = new THREE.Group();
  roofRoot.position.y = h.wallHeight;
  if (!alongX) roofRoot.rotation.y = Math.PI / 2;

  // Clean interior ceiling soffit slab
  addBox(roofRoot, ridgeLen + 0.65, 0.18, span + 0.65, timberMat, 0, 0.04, 0, false, true);

  // Triangular gable end walls (ExtrudeGeometry)
  const tri = new THREE.Shape();
  tri.moveTo(-halfSpan - 0.05, 0);
  tri.lineTo(halfSpan + 0.05, 0);
  tri.lineTo(0, peakH);
  tri.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(tri, {
    depth: 0.34,
    bevelEnabled: false,
  });
  for (const s of [-1, 1]) {
    const endWall = new THREE.Mesh(gableGeo, gableWallMat);
    endWall.rotation.y = Math.PI / 2;
    endWall.position.set(s * (ridgeLen * 0.5 - 0.17) - (s > 0 ? 0.17 : -0.17), 0.06, 0);
    // Align X flush with outer wall face
    endWall.position.x = s * (ridgeLen * 0.5) - (s > 0 ? 0.34 : 0);
    endWall.castShadow = true;
    endWall.receiveShadow = true;
    roofRoot.add(endWall);

    // Gable attic louver vent triangle badge
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), timberMat);
    vent.rotation.z = Math.PI / 2;
    vent.position.set(s * (ridgeLen * 0.5 + 0.04), peakH * 0.48, 0);
    roofRoot.add(vent);
  }

  // Left & Right sloped overhanging roof decks + fascia bargeboards
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeLen + overhang * 2, 0.22, slopeLen + 0.16),
      roofMat
    );
    const midZ = side * (slopeRun * 0.5);
    const midY = peakH * 0.5 + 0.14;
    slab.position.set(0, midY, midZ);
    slab.rotation.x = side * slopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    roofRoot.add(slab);

    // Timber gutter / eave fascia along lower edge
    addBox(
      roofRoot,
      ridgeLen + overhang * 2 + 0.08,
      0.22,
      0.1,
      timberMat,
      0,
      0.06,
      side * (slopeRun + 0.03),
      false,
      true
    );

    // Exposed wooden eave rafter tails beneath the overhang
    if (!isSoftwareGl) {
      const rafterCount = Math.max(4, Math.floor(ridgeLen / 2.2));
      for (let i = 0; i <= rafterCount; i++) {
        const rx = -ridgeLen * 0.5 + (i / rafterCount) * ridgeLen;
        addBox(
          roofRoot,
          0.11,
          0.13,
          overhang * 0.85,
          timberMat,
          rx,
          -0.06,
          side * (halfSpan + overhang * 0.42),
          false,
          true
        );
      }
    }
  }

  // Metal ridge cap beam crowning the apex
  addBox(
    roofRoot,
    ridgeLen + overhang * 2 + 0.12,
    0.18,
    0.34,
    metalCapMat,
    0,
    peakH + 0.25,
    0,
    true,
    true
  );

  group.add(roofRoot);
}

/** Creates an upgraded, high-detail modular enterable 3D structure aligned with HouseDef */
export function createModularBuilding(
  h: HouseDef,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
  mapId: MapId = 'ilha_aurora',
  variantIdx = 0
): THREE.Group {
  const group = new THREE.Group();
  const baseY = groundHeightAt(h.x, h.z, mapId);
  group.position.set(h.x, baseY, h.z);

  // BASE AÉREA (2026-12-10, GLB military-airfield.glb, vinish.dev CC BY 4.0):
  // pátio ABERTO — NÃO é uma casa procedural (sem paredes/telhado). O visual
  // vem do GLB (pista, 2 hangares, torre de controle, 5 jatos, avião de
  // carga, abrigos, tanques); enquanto ele carrega (ou se faltar no
  // GitHub), fica o pátio procedural (laje + pista com faixas), para o
  // marco não sumir. O GLB entra em escala 0,45, com o topo da laje dele
  // rente ao pátio (o grupo está em baseY; a laje do GLB tem o topo a
  // +0,09 local, por isso o filho fica a y -0,09).
  if (h.style === 'airfield') {
    const placeholder = new THREE.Group();
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x6b7280, map: textures.concreteFloor, roughness: 0.95, metalness: 0.02,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(h.width, 0.12, h.depth), slabMat);
    slab.receiveShadow = true;
    placeholder.add(slab);
    // Pista (faixa escura ao longo de X, no lado norte do pátio — no GLB a
    // pista fica em z local -76..-44, ou seja, z -34..-20 em escala 0,45).
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9, metalness: 0.05 });
    const runway = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.96, 0.05, 14), runwayMat);
    runway.position.set(0, 0.07, -27);
    runway.receiveShadow = true;
    placeholder.add(runway);
    // Faixas centrais da pista (tracejado branco).
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
    for (let i = -5; i <= 5; i++) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(4, 0.02, 0.8), dashMat);
      dash.position.set(i * 7.5, 0.1, -27);
      placeholder.add(dash);
    }
    group.add(placeholder);
    // GLB de verdade: carrega em segundo plano e entra quando pronto.
    loadAirfieldGlb().then(() => {
      if (!group.parent) return; // o mapa já trocou — não anexa no grupo velho
      const glb = cloneAirfieldGlb();
      if (!glb) return;
      glb.scale.setScalar(AIRFIELD_GLB_SCALE);
      glb.position.y = -0.09;
      group.add(glb);
      placeholder.visible = false;
    });
    return group;
  }

  const arch = resolveArchetype(h, variantIdx);
  const isCanyon = mapId === 'canyon_rubro';
  const archTex = getArchTextures();
  const hw = h.width * 0.5;
  const hd = h.depth * 0.5;
  const wallT = 0.42; // exact collision wall thickness

  // --- Curated PBR Material Palettes (enforcing >= 0.25 roughness contrast!) ---
  const wallTint = new THREE.Color(h.wallColor);
  if (arch === 'modern_villa') {
    wallTint.lerp(new THREE.Color(isCanyon ? 0xf2e4cf : 0xf1f3f0), 0.52);
  } else if (arch === 'timber_outpost') {
    wallTint.lerp(new THREE.Color(isCanyon ? 0xe8cfb0 : 0xebe0cc), 0.45);
  } else if (arch === 'steel_hangar') {
    wallTint.lerp(new THREE.Color(isCanyon ? 0x8b95a0 : 0x6c7a89), 0.45);
  } else {
    wallTint.lerp(new THREE.Color(isCanyon ? 0xc29368 : 0x747e71), 0.52);
  }

  const isMetalMain = arch === 'steel_hangar';
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallTint,
    map: isMetalMain ? textures.metalCorrugated : textures.stuccoWall,
    bumpMap: isMetalMain ? undefined : textures.wallBump,
    bumpScale: isMetalMain ? 0 : 0.055,
    roughness: isMetalMain ? 0.44 : 0.9,
    metalness: isMetalMain ? 0.54 : 0.03,
  });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: isCanyon ? 0x6b5848 : 0x47505c,
    map: textures.concreteFloor,
    roughness: 0.94,
    metalness: 0.02,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    color: arch === 'modern_villa' ? 0xf8f5ef : 0xffffff,
    map:
      arch === 'steel_hangar' || arch === 'watch_compound'
        ? textures.concreteFloor
        : textures.woodFloor,
    roughness: arch === 'modern_villa' ? 0.58 : 0.8,
    metalness: 0.04,
  });

  const roofTint = new THREE.Color(h.roofColor);
  if (arch === 'modern_villa') {
    roofTint.setHex(isCanyon ? 0xd9cbb8 : 0xdde3e8);
  } else if (arch === 'timber_outpost') {
    roofTint.lerp(new THREE.Color(isCanyon ? 0x9c4527 : 0x7d3224), 0.55);
  } else if (arch === 'steel_hangar') {
    roofTint.setHex(isCanyon ? 0x475569 : 0x334155);
  } else {
    roofTint.setHex(isCanyon ? 0x8f6b4a : 0x3c443d);
  }

  const roofMat = new THREE.MeshStandardMaterial({
    color: roofTint,
    map:
      arch === 'timber_outpost'
        ? textures.roofTiles
        : arch === 'steel_hangar'
        ? textures.metalCorrugated
        : textures.concreteFloor,
    roughness: arch === 'steel_hangar' ? 0.38 : arch === 'timber_outpost' ? 0.72 : 0.86,
    metalness: arch === 'steel_hangar' ? 0.58 : 0.06,
  });

  // High-contrast satin/brushed dark metal trim (roughness delta >= 0.45 vs matte stucco!)
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: arch === 'watch_compound' && isCanyon ? 0x3d332a : 0x202731,
    roughness: 0.34,
    metalness: 0.72,
  });

  const brushedMetalMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cc,
    roughness: 0.3,
    metalness: 0.78,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: isCanyon ? 0x9c683d : 0x7c4f2b,
    map: archTex.woodSlats,
    roughness: 0.62,
    metalness: 0.04,
  });

  const brickMat = new THREE.MeshStandardMaterial({
    color: isCanyon ? 0xb86f46 : 0x9c5a44,
    map: archTex.brick,
    roughness: 0.91,
    metalness: 0.02,
  });

  const accentBandMat = new THREE.MeshStandardMaterial({
    color:
      arch === 'steel_hangar'
        ? 0xffffff
        : arch === 'modern_villa'
        ? 0x2b3340
        : arch === 'watch_compound'
        ? isCanyon
          ? 0xd97706
          : 0x4d5d47
        : 0x4e3c2e,
    map: arch === 'steel_hangar' ? archTex.hazard : undefined,
    roughness: arch === 'steel_hangar' ? 0.52 : 0.6,
    metalness: arch === 'modern_villa' ? 0.42 : 0.12,
  });

  // Reflective architectural glazing (low roughness picks up live Sky PMREM!)
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.35,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const balustradeGlassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.09,
    metalness: 0.28,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });

  const solarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: archTex.solar,
    roughness: 0.14,
    metalness: 0.56,
    envMapIntensity: 1.35,
  });

  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: arch === 'steel_hangar' ? 0xe0f2fe : 0xfde047,
    emissiveIntensity: 1.65,
    roughness: 0.25,
  });

  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: 0xff4d4d,
    emissive: 0xef4444,
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });

  const trimMat =
    arch === 'timber_outpost'
      ? woodMat
      : arch === 'modern_villa' || arch === 'steel_hangar'
      ? darkMetalMat
      : darkMetalMat;

  // --- 1. Deep Grounded Foundation Plinth (eliminates floating edges on hills!) ---
  addBox(group, h.width + 0.92, 0.92, h.depth + 0.92, plinthMat, 0, -0.44, 0, false, true);
  // Subtle coping ledge right around ground level
  addBox(group, h.width + 0.62, 0.14, h.depth + 0.62, plinthMat, 0, 0.02, 0, false, true);

  // Interior floor (elevated to y=0.065 to eliminate Z-fighting with plinth)
  addBox(group, h.width - 0.08, 0.07, h.depth - 0.08, floorMat, 0, 0.065, 0, false, true);

  // --- 2. Segmented Exterior Walls with Exact Door/Window Openings + Architectural Framing ---
  const buildSegmentedWall = (
    side: 'N' | 'S' | 'E' | 'W',
    length: number,
    fixedPos: number,
    horizontal: boolean
  ) => {
    const outSign = side === 'S' || side === 'E' ? 1 : -1;
    const openings = [
      ...h.doors
        .filter((d) => d.side === side)
        .map((d) => ({
          offset: d.offset,
          width: d.width,
          sill: 0,
          height: d.height,
          isDoor: true,
        })),
      ...h.windows
        .filter((w) => w.side === side)
        .map((w) => ({
          offset: w.offset,
          width: w.width,
          sill: w.sillHeight,
          height: w.height,
          isDoor: false,
        })),
    ].sort((a, b) => a.offset - b.offset);

    const placePanel = (
      uStart: number,
      uEnd: number,
      yStart: number,
      yEnd: number,
      mat: THREE.Material = wallMat,
      thick = wallT,
      outOffset = 0,
      cast = true
    ) => {
      const segLen = uEnd - uStart;
      const segH = yEnd - yStart;
      if (segLen <= 0.02 || segH <= 0.02) return;
      const uMid = (uStart + uEnd) * 0.5;
      const yMid = (yStart + yEnd) * 0.5;
      const w = horizontal ? segLen : thick;
      const d = horizontal ? thick : segLen;
      const x = horizontal ? uMid : fixedPos + outSign * outOffset;
      const z = horizontal ? fixedPos + outSign * outOffset : uMid;
      addBox(group, w, segH, d, mat, x, yMid, z, cast, true);
    };

    let cursor = -length * 0.5;
    for (const op of openings) {
      const gStart = op.offset - op.width * 0.5;
      const gEnd = op.offset + op.width * 0.5;

      // Full-height solid wall bay before opening
      placePanel(cursor, gStart, 0, h.wallHeight);

      // Architectural lower wainscot / hazard band / wood slat accent on wide solid bays
      const bayLen = gStart - cursor;
      if (bayLen > 0.75) {
        if (arch === 'steel_hangar') {
          placePanel(cursor + 0.04, gStart - 0.04, 0.1, 0.44, accentBandMat, 0.05, wallT * 0.5 + 0.02, false);
        } else if (arch === 'modern_villa' && bayLen > 1.35) {
          // Vertical cedar accent cladding inset on modern villa
          const inset = Math.min(0.42, bayLen * 0.16);
          placePanel(cursor + inset, gStart - inset, 0.25, h.wallHeight - 0.35, woodMat, 0.06, wallT * 0.5 + 0.025, false);
        } else if (arch === 'timber_outpost') {
          placePanel(cursor + 0.02, gStart - 0.02, 0.08, 0.65, brickMat, 0.06, wallT * 0.5 + 0.025, false);
        } else if (arch === 'watch_compound') {
          placePanel(cursor + 0.02, gStart - 0.02, 0.08, 0.78, plinthMat, 0.1, wallT * 0.5 + 0.04, false);
        }
      }

      // Header lintel above opening
      placePanel(gStart, gEnd, op.sill + op.height, h.wallHeight);

      if (!op.isDoor && op.sill > 0) {
        // Wall panel beneath window
        placePanel(gStart, gEnd, 0, op.sill);
        if (arch === 'steel_hangar') {
          placePanel(gStart, gEnd, 0.1, 0.44, accentBandMat, 0.05, wallT * 0.5 + 0.02, false);
        } else if (arch === 'timber_outpost') {
          placePanel(gStart, gEnd, 0.08, Math.min(0.65, op.sill - 0.05), brickMat, 0.06, wallT * 0.5 + 0.025, false);
        }

        // Reflective recessed glass pane
        placePanel(gStart + 0.06, gEnd - 0.06, op.sill + 0.06, op.sill + op.height - 0.06, glassMat, 0.04, 0, false);

        // Deep surround window casing: sill, lintel header, left & right jambs
        placePanel(gStart - 0.12, gEnd + 0.12, op.sill - 0.05, op.sill + 0.07, trimMat, wallT + 0.22, 0.03, false);
        placePanel(gStart - 0.1, gEnd + 0.1, op.sill + op.height - 0.04, op.sill + op.height + 0.09, trimMat, wallT + 0.18, 0.02, false);
        placePanel(gStart - 0.04, gStart + 0.06, op.sill, op.sill + op.height, trimMat, wallT + 0.1, 0, false);
        placePanel(gEnd - 0.06, gEnd + 0.04, op.sill, op.sill + op.height, trimMat, wallT + 0.1, 0, false);

        // Mullion crossbars
        const winMid = op.offset;
        placePanel(winMid - 0.03, winMid + 0.03, op.sill + 0.04, op.sill + op.height - 0.04, trimMat, 0.1, 0, false);
        if (op.width >= 2.3) {
          const q = op.width * 0.26;
          placePanel(winMid - q - 0.022, winMid - q + 0.022, op.sill + 0.04, op.sill + op.height - 0.04, trimMat, 0.08, 0, false);
          placePanel(winMid + q - 0.022, winMid + q + 0.022, op.sill + 0.04, op.sill + op.height - 0.04, trimMat, 0.08, 0, false);
        }
        placePanel(gStart + 0.05, gEnd - 0.05, op.sill + op.height * 0.56, op.sill + op.height * 0.56 + 0.05, trimMat, 0.09, 0, false);

        // Archetype-specific window exterior accents
        if (arch === 'timber_outpost' && !isSoftwareGl) {
          // Decorative slatted wooden side shutters
          const shutW = 0.36;
          if (gStart - cursor > shutW + 0.15) {
            placePanel(gStart - shutW - 0.06, gStart - 0.06, op.sill + 0.04, op.sill + op.height - 0.04, accentBandMat, 0.06, wallT * 0.5 + 0.04, false);
          }
          if (length * 0.5 - gEnd > shutW + 0.15) {
            placePanel(gEnd + 0.06, gEnd + shutW + 0.06, op.sill + 0.04, op.sill + op.height - 0.04, accentBandMat, 0.06, wallT * 0.5 + 0.04, false);
          }
        } else if (arch === 'watch_compound' || arch === 'modern_villa') {
          // Cantilevered architectural sun-shade brow over window
          placePanel(
            gStart - 0.14,
            gEnd + 0.14,
            op.sill + op.height + 0.06,
            op.sill + op.height + 0.14,
            darkMetalMat,
            0.38,
            wallT * 0.5 + 0.18,
            !isSoftwareGl
          );
        }
      } else if (op.isDoor) {
        // Stepped entry landing pad (flush low step so walking in feels crisp)
        placePanel(gStart - 0.28, gEnd + 0.28, -0.02, 0.09, plinthMat, 0.85, wallT * 0.5 + 0.42, false);
        placePanel(gStart - 0.12, gEnd + 0.12, 0.02, 0.08, darkMetalMat, 0.16, 0, false);

        // Heavy architectural doorframe jambs + transom lintel
        placePanel(gStart - 0.04, gStart + 0.08, 0, op.height + 0.08, trimMat, wallT + 0.12, 0, false);
        placePanel(gEnd - 0.08, gEnd + 0.04, 0, op.height + 0.08, trimMat, wallT + 0.12, 0, false);
        placePanel(gStart - 0.1, gEnd + 0.1, op.height - 0.02, op.height + 0.14, trimMat, wallT + 0.16, 0.02, false);

        // Cantilevered doorway canopy / shutter housing (strictly above clear walk height!)
        const canopyY = op.height + 0.18;
        if (arch === 'steel_hangar') {
          // Industrial roll-up shutter drum box + bulkhead light
          placePanel(gStart - 0.18, gEnd + 0.18, canopyY, canopyY + 0.38, brushedMetalMat, 0.42, wallT * 0.5 + 0.2, true);
          placePanel(gStart + 0.25, gEnd - 0.25, canopyY + 0.42, canopyY + 0.5, warmGlowMat, 0.1, wallT * 0.5 + 0.06, false);
        } else if (arch === 'modern_villa') {
          // Sleek floating dark-aluminum entry awning with warm recessed LED bar
          placePanel(gStart - 0.45, gEnd + 0.45, canopyY + 0.04, canopyY + 0.18, darkMetalMat, 1.15, wallT * 0.5 + 0.56, true);
          placePanel(gStart - 0.15, gEnd + 0.15, canopyY + 0.01, canopyY + 0.05, warmGlowMat, 0.16, wallT * 0.5 + 0.42, false);
        } else if (arch === 'timber_outpost') {
          // Sloped timber-frame porch canopy with wall lantern
          placePanel(gStart - 0.42, gEnd + 0.42, canopyY + 0.08, canopyY + 0.22, roofMat, 1.08, wallT * 0.5 + 0.52, true);
          placePanel(gStart - 0.36, gStart - 0.26, canopyY - 0.12, canopyY + 0.08, woodMat, 0.85, wallT * 0.5 + 0.42, false);
          placePanel(gEnd + 0.26, gEnd + 0.36, canopyY - 0.12, canopyY + 0.08, woodMat, 0.85, wallT * 0.5 + 0.42, false);
          // Warm porch lantern beside door
          if (gEnd + 0.4 < length * 0.5) {
            placePanel(gEnd + 0.18, gEnd + 0.34, op.height - 0.58, op.height - 0.34, warmGlowMat, 0.14, wallT * 0.5 + 0.1, false);
          }
        } else {
          // Fortified bunker blast hood + amber tactical marker strip
          placePanel(gStart - 0.32, gEnd + 0.32, canopyY + 0.02, canopyY + 0.24, plinthMat, 0.82, wallT * 0.5 + 0.4, true);
          placePanel(gStart + 0.1, gEnd - 0.1, canopyY + 0.24, canopyY + 0.32, accentBandMat, 0.12, wallT * 0.5 + 0.78, false);
        }
      }

      cursor = Math.max(cursor, gEnd);
    }

    // Remaining solid wall bay after last opening
    placePanel(cursor, length * 0.5, 0, h.wallHeight);
    const tailLen = length * 0.5 - cursor;
    if (tailLen > 0.75) {
      if (arch === 'steel_hangar') {
        placePanel(cursor + 0.04, length * 0.5 - 0.04, 0.1, 0.44, accentBandMat, 0.05, wallT * 0.5 + 0.02, false);
      } else if (arch === 'modern_villa' && tailLen > 1.35) {
        const inset = Math.min(0.42, tailLen * 0.16);
        placePanel(cursor + inset, length * 0.5 - inset, 0.25, h.wallHeight - 0.35, woodMat, 0.06, wallT * 0.5 + 0.025, false);
      } else if (arch === 'timber_outpost') {
        placePanel(cursor + 0.02, length * 0.5 - 0.02, 0.08, 0.65, brickMat, 0.06, wallT * 0.5 + 0.025, false);
      } else if (arch === 'watch_compound') {
        placePanel(cursor + 0.02, length * 0.5 - 0.02, 0.08, 0.78, plinthMat, 0.1, wallT * 0.5 + 0.04, false);
      }
    }

    // Upper horizontal architectural reveal / belt course along full wall top
    if (arch === 'modern_villa') {
      placePanel(-length * 0.5, length * 0.5, h.wallHeight - 0.24, h.wallHeight - 0.12, darkMetalMat, 0.06, wallT * 0.5 + 0.025, false);
    } else if (arch === 'watch_compound') {
      placePanel(-length * 0.5, length * 0.5, h.wallHeight - 0.38, h.wallHeight - 0.16, accentBandMat, 0.06, wallT * 0.5 + 0.025, false);
    } else if (arch === 'steel_hangar' && !isSoftwareGl) {
      // Exterior structural steel I-beam ribs along solid wall sections
      const bayCount = Math.max(2, Math.floor(length / 4.2));
      for (let i = 1; i < bayCount; i++) {
        const u = -length * 0.5 + (i / bayCount) * length;
        const hitsOpening = openings.some((o) => Math.abs(u - o.offset) < o.width * 0.5 + 0.32);
        if (!hitsOpening) {
          placePanel(u - 0.09, u + 0.09, 0.06, h.wallHeight, darkMetalMat, 0.18, wallT * 0.5 + 0.08, false);
        }
      }
    }
  };

  buildSegmentedWall('N', h.width, -hd, true);
  buildSegmentedWall('S', h.width, hd, true);
  buildSegmentedWall('W', h.depth, -hw, false);
  buildSegmentedWall('E', h.depth, hw, false);

  // --- 3. Corner Architectural Pilasters / Structural Columns / Buttresses ---
  const pillarMat =
    arch === 'timber_outpost'
      ? brickMat
      : arch === 'watch_compound'
      ? plinthMat
      : darkMetalMat;
  const pillarSize =
    arch === 'watch_compound' ? 0.68 : arch === 'timber_outpost' ? 0.62 : 0.54;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        group,
        pillarSize,
        h.wallHeight + 0.06,
        pillarSize,
        pillarMat,
        sx * hw,
        h.wallHeight * 0.5,
        sz * hd,
        true,
        true
      );
      if (arch === 'watch_compound') {
        // Battered lower corner fortification block
        addBox(
          group,
          pillarSize + 0.24,
          1.15,
          pillarSize + 0.24,
          plinthMat,
          sx * hw,
          0.56,
          sz * hd,
          false,
          true
        );
      }
    }
  }

  // --- 4. Interior Divider Wall (Exact ±1.3m center doorway preserved!) ---
  if (h.interiorDivider === 'x') {
    for (const segZ of [(-hd - 1.3) * 0.5, (hd + 1.3) * 0.5]) {
      const segLen = hd - 1.3;
      addBox(group, 0.28, h.wallHeight, segLen, wallMat, 0, h.wallHeight * 0.5, segZ, true, true);
    }
    // Clean wood/metal archway lintel above divider passage
    addBox(group, 0.32, 0.22, 2.6, trimMat, 0, Math.min(h.wallHeight - 0.12, 2.75), 0, false, true);
  } else if (h.interiorDivider === 'z') {
    for (const segX of [(-hw - 1.3) * 0.5, (hw + 1.3) * 0.5]) {
      const segLen = hw - 1.3;
      addBox(group, segLen, h.wallHeight, 0.28, wallMat, segX, h.wallHeight * 0.5, 0, true, true);
    }
    addBox(group, 2.6, 0.22, 0.32, trimMat, 0, Math.min(h.wallHeight - 0.12, 2.75), 0, false, true);
  }

  // --- 5. Curated Interior Props (tucked cleanly away from doorways & passages) ---
  const rugMat = new THREE.MeshStandardMaterial({
    color:
      arch === 'modern_villa'
        ? 0x1e293b
        : arch === 'timber_outpost'
        ? 0x7c2d12
        : 0x334155,
    roughness: 0.96,
  });
  addBox(group, h.width * 0.32, 0.018, h.depth * 0.3, rugMat, 0, 0.108, 0, false, true);

  // Corner tactical table / workbench
  const tx = -h.width * 0.26;
  const tz = -h.depth * 0.24;
  addBox(group, 1.9, 0.08, 0.96, arch === 'steel_hangar' ? brushedMetalMat : woodMat, tx, 0.84, tz, true, true);
  addBox(group, 0.09, 0.76, 0.86, darkMetalMat, tx - 0.82, 0.42, tz, false, true);
  addBox(group, 0.09, 0.76, 0.86, darkMetalMat, tx + 0.82, 0.42, tz, false, true);
  if (arch === 'watch_compound') {
    // Glowing tactical map pad on ops table
    addBox(
      group,
      0.88,
      0.03,
      0.52,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
      tx,
      0.895,
      tz,
      false,
      false
    );
  }

  // Corner stacked tactical supply crates
  const crateMat = new THREE.MeshStandardMaterial({
    color: arch === 'steel_hangar' ? 0x3f4c5c : 0x4b5540,
    roughness: 0.84,
    metalness: arch === 'steel_hangar' ? 0.35 : 0.06,
  });
  const cx = h.width * 0.28;
  const cz = -h.depth * 0.26;
  addBox(group, 0.88, 0.72, 0.82, crateMat, cx, 0.45, cz, true, true);
  addBox(group, 0.56, 0.42, 0.56, crateMat, cx + 0.08, 1.02, cz - 0.04, true, true);

  // Overhead interior linear LED / bay fixtures
  if (arch === 'steel_hangar') {
    for (const ox of [-h.width * 0.22, h.width * 0.22]) {
      addBox(group, 1.8, 0.08, 0.26, darkMetalMat, ox, h.wallHeight - 0.14, 0, false, false);
      addBox(group, 1.65, 0.04, 0.18, warmGlowMat, ox, h.wallHeight - 0.18, 0, false, false);
    }
  } else {
    addBox(group, 1.5, 0.07, 0.34, darkMetalMat, 0, h.wallHeight - 0.09, 0, false, false);
    addBox(group, 1.32, 0.035, 0.22, warmGlowMat, 0, h.wallHeight - 0.13, 0, false, false);
  }

  // --- 6. Signature Archetype Roof Systems & Rooftop Mechanical/Architectural Kits ---
  if (arch === 'modern_villa') {
    // Multi-tier cantilevered concrete roof slab + crisp white/charcoal fascia
    addBox(group, h.width + 1.5, 0.2, h.depth + 1.5, darkMetalMat, 0, h.wallHeight + 0.08, 0, true, true);
    addBox(group, h.width + 1.8, 0.32, h.depth + 1.8, roofMat, 0, h.wallHeight + 0.34, 0, true, true);

    const roofTopY = h.wallHeight + 0.5;
    const rx = hw + 0.52;
    const rz = hd + 0.52;
    const railH = 0.86;

    // Sky-reflective glass & steel terrace balustrade perimeter
    addBox(group, rx * 2, railH - 0.1, 0.05, balustradeGlassMat, 0, roofTopY + railH * 0.5, -rz, false, false);
    addBox(group, rx * 2, railH - 0.1, 0.05, balustradeGlassMat, 0, roofTopY + railH * 0.5, rz, false, false);
    addBox(group, 0.05, railH - 0.1, rz * 2, balustradeGlassMat, -rx, roofTopY + railH * 0.5, 0, false, false);
    addBox(group, 0.05, railH - 0.1, rz * 2, balustradeGlassMat, rx, roofTopY + railH * 0.5, 0, false, false);
    // Top handrails
    addBox(group, rx * 2 + 0.12, 0.07, 0.09, darkMetalMat, 0, roofTopY + railH, -rz, false, true);
    addBox(group, rx * 2 + 0.12, 0.07, 0.09, darkMetalMat, 0, roofTopY + railH, rz, false, true);
    addBox(group, 0.09, 0.07, rz * 2 + 0.12, darkMetalMat, -rx, roofTopY + railH, 0, false, true);
    addBox(group, 0.09, 0.07, rz * 2 + 0.12, darkMetalMat, rx, roofTopY + railH, 0, false, true);
    for (const sx of [-1, 0, 1]) {
      for (const sz of [-1, 1]) {
        addBox(group, 0.08, railH, 0.08, darkMetalMat, sx * rx, roofTopY + railH * 0.5, sz * rz, false, false);
      }
    }

    // Architectural Cedar Terrace Pergola (left half of roof)
    const pw = Math.min(5.2, h.width * 0.42);
    const pd = Math.min(4.6, h.depth * 0.48);
    const px = -hw * 0.36;
    const pz = 0;
    const ph = 2.25;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(group, 0.16, ph, 0.16, darkMetalMat, px + sx * (pw * 0.5), roofTopY + ph * 0.5, pz + sz * (pd * 0.5), true, true);
      }
    }
    addBox(group, pw + 0.4, 0.16, 0.16, darkMetalMat, px, roofTopY + ph, pz - pd * 0.5, true, true);
    addBox(group, pw + 0.4, 0.16, 0.16, darkMetalMat, px, roofTopY + ph, pz + pd * 0.5, true, true);
    const slatCount = isSoftwareGl ? 4 : 7;
    for (let i = 0; i < slatCount; i++) {
      const lx = px - pw * 0.48 + (i / (slatCount - 1)) * (pw * 0.96);
      addBox(group, 0.12, 0.12, pd + 0.45, woodMat, lx, roofTopY + ph + 0.08, pz, !isSoftwareGl, true);
    }

    // Tilted Solar Panel Array + Dual AC Condenser Unit (right half of roof)
    const panelCount = h.width >= 13 ? 3 : 2;
    addSolarArray(group, hw * 0.32, roofTopY, -hd * 0.22, panelCount, solarMat, brushedMetalMat);
    addAcUnit(group, hw * 0.42, roofTopY, hd * 0.36, brushedMetalMat, darkMetalMat, 0);
  } else if (arch === 'timber_outpost') {
    // True Gable Roof with beveled overhanging tiled slopes & exposed wooden eave rafters
    buildGableRoof(group, h, roofMat, wallMat, woodMat, darkMetalMat, isSoftwareGl);

    // Tall masonry chimney with stepped concrete cap & twin flue pots
    const chX = hw * 0.46;
    const chZ = -hd * 0.34;
    const chH = 2.85;
    addBox(group, 0.92, chH, 0.92, brickMat, chX, h.wallHeight + chH * 0.5, chZ, true, true);
    addBox(group, 1.12, 0.16, 1.12, plinthMat, chX, h.wallHeight + chH + 0.08, chZ, false, true);
    const pot1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.3, 8), darkMetalMat);
    pot1.position.set(chX - 0.2, h.wallHeight + chH + 0.28, chZ);
    const pot2 = pot1.clone();
    pot2.position.x = chX + 0.2;
    group.add(pot1, pot2);
  } else if (arch === 'steel_hangar') {
    // Low-pitch dual-slope corrugated steel deck + raised clerestory skylight monitor ridge
    addBox(group, h.width + 1.25, 0.24, h.depth + 1.25, darkMetalMat, 0, h.wallHeight + 0.12, 0, true, true);

    const roofY = h.wallHeight + 0.24;
    const alongX = h.width >= h.depth;
    const mLen = (alongX ? h.width : h.depth) * 0.72;
    const mWid = (alongX ? h.depth : h.width) * 0.34;
    const monitorH = 1.18;

    // Pitched main roof deck plinth
    addBox(group, h.width + 0.95, 0.42, h.depth + 0.95, roofMat, 0, roofY + 0.21, 0, true, true);

    // Raised skylight monitor penthouse
    const mon = new THREE.Group();
    mon.position.y = roofY + 0.42;
    if (!alongX) mon.rotation.y = Math.PI / 2;
    // End plates
    addBox(mon, 0.22, monitorH, mWid, roofMat, -mLen * 0.5, monitorH * 0.5, 0, true, true);
    addBox(mon, 0.22, monitorH, mWid, roofMat, mLen * 0.5, monitorH * 0.5, 0, true, true);
    // Clerestory glazed strips
    addBox(mon, mLen - 0.16, monitorH * 0.65, 0.08, glassMat, 0, monitorH * 0.5, -mWid * 0.48, false, false);
    addBox(mon, mLen - 0.16, monitorH * 0.65, 0.08, glassMat, 0, monitorH * 0.5, mWid * 0.48, false, false);
    // Vertical steel mullions on monitor
    for (let i = -2; i <= 2; i++) {
      const mx = (i / 2.5) * (mLen * 0.5);
      addBox(mon, 0.1, monitorH, 0.12, darkMetalMat, mx, monitorH * 0.5, -mWid * 0.48, false, false);
      addBox(mon, 0.1, monitorH, 0.12, darkMetalMat, mx, monitorH * 0.5, mWid * 0.48, false, false);
    }
    // Overhanging monitor cap roof
    addBox(mon, mLen + 0.65, 0.2, mWid + 0.75, darkMetalMat, 0, monitorH + 0.1, 0, true, true);
    group.add(mon);

    // Rooftop whirlybird turbine vents & HVAC duct run
    const ventY = roofY + 0.42;
    addVentTurbine(group, -hw * 0.52, ventY, hd * 0.54, brushedMetalMat, darkMetalMat);
    addVentTurbine(group, hw * 0.52, ventY, hd * 0.54, brushedMetalMat, darkMetalMat);
    if (!isSoftwareGl) {
      addVentTurbine(group, 0, ventY, -hd * 0.58, brushedMetalMat, darkMetalMat);
      addBox(group, h.width * 0.36, 0.34, 0.42, brushedMetalMat, -hw * 0.25, ventY + 0.22, -hd * 0.58, false, true);
    }
    addAcUnit(group, hw * 0.45, ventY, -hd * 0.56, brushedMetalMat, darkMetalMat, Math.PI);
  } else {
    // watch_compound — Fortified tactical bunker with crenellated battlements + elevated watch canopy + radar comms
    addBox(group, h.width + 0.9, 0.34, h.depth + 0.9, roofMat, 0, h.wallHeight + 0.17, 0, true, true);
    const deckY = h.wallHeight + 0.34;

    // Low continuous parapet curb
    const pH = 0.52;
    const pT = 0.32;
    addBox(group, h.width + 0.7, pH, pT, plinthMat, 0, deckY + pH * 0.5, -hd - 0.18, true, true);
    addBox(group, h.width + 0.7, pH, pT, plinthMat, 0, deckY + pH * 0.5, hd + 0.18, true, true);
    addBox(group, pT, pH, h.depth + 0.7, plinthMat, -hw - 0.18, deckY + pH * 0.5, 0, true, true);
    addBox(group, pT, pH, h.depth + 0.7, plinthMat, hw + 0.18, deckY + pH * 0.5, 0, true, true);

    // Crenellated tactical merlon blocks along N/S and E/W parapets
    const merlonH = 0.42;
    const countX = Math.max(3, Math.floor(h.width / 2.6));
    for (let i = 0; i <= countX; i++) {
      const mx = -hw + (i / countX) * h.width;
      addBox(group, 1.05, merlonH, pT + 0.06, wallMat, mx, deckY + pH + merlonH * 0.5, -hd - 0.18, true, true);
      addBox(group, 1.05, merlonH, pT + 0.06, wallMat, mx, deckY + pH + merlonH * 0.5, hd + 0.18, true, true);
    }
    const countZ = Math.max(2, Math.floor(h.depth / 2.6));
    for (let i = 1; i < countZ; i++) {
      const mz = -hd + (i / countZ) * h.depth;
      addBox(group, pT + 0.06, merlonH, 1.05, wallMat, -hw - 0.18, deckY + pH + merlonH * 0.5, mz, true, true);
      addBox(group, pT + 0.06, merlonH, 1.05, wallMat, hw + 0.18, deckY + pH + merlonH * 0.5, mz, true, true);
    }

    // Elevated Rooftop Observation Watch-Canopy
    const ow = Math.min(4.6, h.width * 0.36);
    const od = Math.min(3.8, h.depth * 0.38);
    const ox = -hw * 0.32;
    const oz = 0;
    const oh = 2.45;
    addBox(group, ow, 0.22, od, plinthMat, ox, deckY + 0.11, oz, false, true);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(group, 0.18, oh, 0.18, darkMetalMat, ox + sx * (ow * 0.44), deckY + oh * 0.5, oz + sz * (od * 0.44), true, true);
      }
    }
    // Armored shade roof & yellow/olive tactical collar
    addBox(group, ow + 0.9, 0.22, od + 0.9, darkMetalMat, ox, deckY + oh + 0.1, oz, true, true);
    addBox(group, ow + 0.45, 0.14, od + 0.45, accentBandMat, ox, deckY + oh + 0.26, oz, false, true);

    // Mounted Parabolic Radar Dish + Tall Aviation Beacon Comms Mast
    addCommsRig(
      group,
      hw * 0.36,
      deckY,
      -hd * 0.22,
      darkMetalMat,
      brushedMetalMat,
      beaconRedMat,
      isSoftwareGl
    );
    addAcUnit(group, hw * 0.38, deckY, hd * 0.34, brushedMetalMat, darkMetalMat, 0);

    // Exterior tactical steel service ladder on a solid corner section (purely visual)
    if (!isSoftwareGl) {
      const lx = hw + wallT * 0.5 + 0.12;
      const lz = hd - 1.15;
      addBox(group, 0.05, h.wallHeight + 0.5, 0.05, darkMetalMat, lx, (h.wallHeight + 0.5) * 0.5, lz - 0.22, false, false);
      addBox(group, 0.05, h.wallHeight + 0.5, 0.05, darkMetalMat, lx, (h.wallHeight + 0.5) * 0.5, lz + 0.22, false, false);
      for (let ry = 0.45; ry <= h.wallHeight + 0.3; ry += 0.44) {
        addBox(group, 0.04, 0.04, 0.44, brushedMetalMat, lx, ry, lz, false, false);
      }
    }
  }

  // --- 7. Detalhes dos estilos novos (2026-12-09, Kenney City Kit /
  // KayKit City Builder Bits — procedural, não GLB) ---
  if (h.style === 'farmacia') {
    // Cruz verde de farmácia na fachada sul.
    const crossMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x166534, emissiveIntensity: 0.5, roughness: 0.5 });
    addBox(group, 0.9, 0.28, 0.12, crossMat, 0, h.wallHeight - 0.9, hd + wallT * 0.5 + 0.08, false, false);
    addBox(group, 0.28, 0.9, 0.12, crossMat, 0, h.wallHeight - 0.9, hd + wallT * 0.5 + 0.08, false, false);
  } else if (h.style === 'bombeiros') {
    // Portão de garagem vermelho grande na fachada oeste + faixa branca.
    addBox(group, 0.12, 3.0, 4.6, new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.5, metalness: 0.4 }), -hw - wallT * 0.5 - 0.06, 1.5, 0, false, false);
    addBox(group, 0.14, 0.3, h.depth + 0.1, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }), -hw - wallT * 0.5 - 0.05, h.wallHeight - 0.5, 0, false, false);
  } else if (h.style === 'igreja') {
    // Torre sineira + cruz dourada no topo.
    addBox(group, 2.2, 3.4, 2.2, wallMat, 0, h.wallHeight + 1.7, -hd + 1.4, true, true);
    addBox(group, 2.5, 0.3, 2.5, roofMat, 0, h.wallHeight + 3.4, -hd + 1.4, true, true);
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.8, roughness: 0.3 });
    addBox(group, 0.14, 1.2, 0.14, crossMat, 0, h.wallHeight + 4.1, -hd + 1.4, false, false);
    addBox(group, 0.7, 0.14, 0.14, crossMat, 0, h.wallHeight + 4.2, -hd + 1.4, false, false);
  } else if (h.style === 'radio') {
    // Mastro de rádio alto com travessas e luz vermelha no topo.
    addBox(group, 0.22, 9, 0.22, darkMetalMat, 0, h.wallHeight + 4.5, 0, false, false);
    for (const my of [h.wallHeight + 2, h.wallHeight + 5, h.wallHeight + 8]) {
      addBox(group, 1.6, 0.08, 0.08, darkMetalMat, 0, my, 0, false, false);
      addBox(group, 0.08, 0.08, 1.6, darkMetalMat, 0, my, 0, false, false);
    }
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2 })
    );
    beacon.position.set(0, h.wallHeight + 9.1, 0);
    group.add(beacon);
  }

  // --- 7b. Silhueta + desgaste (melhorias 17/12): 1 de 6 silhuetas
  // (varanda, caixa d'água, galpão em arco, torre, casa em L, escada
  // externa) + textura de desgaste na fachada. Entra ANTES do merge.
  try {
    applySilhouette(group, h, variantIdx);
  } catch (err) {
    console.warn('[Apex] silhueta falhou — casa mantida', err);
  }

  // --- 8. Merge estático por material (otimização de gráficos 2026-12-11) ---
  // Uma casa chegava a ~60-90 meshes (paredes em segmentos, telhado com
  // caibros, janelas, detalhes) = ~3000 draw calls no mapa. Juntar por
  // material deixa ~8-14 meshes/casa. As casas são 100% estáticas (nada
  // anima nem é referenciado por nome; colisores, loot e portas usam os
  // dados de HouseDef, não os meshes), então o merge é seguro — mesma
  // técnica já usada no aeroporto (models.ts). O merge assa matrixWorld,
  // por isso o transform do grupo é zerado durante o merge e restaurado
  // depois (senão a casa andaria 2× o offset). Se o merge falhar, a casa
  // fica com os meshes originais (o merge nunca quebra a casa).
  const savedPos = group.position.clone();
  const savedQuat = group.quaternion.clone();
  const savedScale = group.scale.clone();
  group.position.set(0, 0, 0);
  group.quaternion.identity();
  group.scale.set(1, 1, 1);
  try {
    mergeStaticGlbByMaterial(group, true);
  } catch (err) {
    console.warn('[Apex] merge da casa falhou — mantendo meshes originais', err);
  }
  group.position.copy(savedPos);
  group.quaternion.copy(savedQuat);
  group.scale.copy(savedScale);

  // Portas/janelas quebráveis + cobertura instanciada (depois do merge,
  // para os painéis continuarem individuais e quebrarem ao levar tiro).
  try {
    addBreakablesAndCover(group, h, variantIdx);
  } catch (err) {
    console.warn('[Apex] quebráveis/cobertura falhou — casa mantida', err);
  }

  return group;
}
