import * as THREE from 'three';
import type { ScopeId, VehicleType, WeaponId } from './protocol.ts';

/**
 * TOPOX — pacote de melhorias 17/12 (estruturas, personagem,
 * veículos, armas, miras, gelo, animações, lobby, terreno e física).
 *
 * Este módulo concentra os sistemas novos em funções pequenas e
 * testáveis; engine.ts / models.ts / structures.ts / LobbyOverlay.tsx
 * só chamam os ganchos. Nada aqui muda o protocolo com o servidor
 * (exceto os valores de física espelhados em server.js).
 *
 * Performance (Moto G9 / PC médio, 30 jogadores):
 * - texturas de desgaste/gelo são canvas 256² geradas 1× e reusadas;
 * - cobertura e vegetação repetida vão em InstancedMesh (1 draw call
 *   por tipo, não por objeto);
 * - personagem procedural fica abaixo de ~2,5 mil triângulos;
 * - partículas de tiro/gelo usam pools fixos (sem alocação por frame).
 */

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Suavização exponencial independente de FPS (mesmo espírito do MathUtils.damp). */
export const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* =====================================================================
 * 10. FÍSICA — constantes únicas (cliente + servidor espelham estes
 * valores; ajuste aqui e em server.js > PHYS).
 * Gravidade do jogo é 18,5 m/s² (mais pesada que a real, estilo BR
 * mobile: pulo curto e queda rápida). Antes cada sistema tinha a sua
 * (18,5 personagem / 14,5 água / 19,6 projétil / 9,8 granada no
 * servidor) — agora é uma só, com multiplicadores nomeados.
 * ===================================================================== */
export const PHYS = {
  gravity: 18.5, // m/s² — personagem, carros, objetos e granadas
  waterGravityScale: 0.42, // empuxo: na água a gravidade efetiva cai
  waterDrag: 3.2, // arrasto ao nadar (1/s)
  jumpSpeed: 6.8, // m/s
  terminalSkydive: -21, // m/s queda livre mergulhando
  terminalSkydiveFlat: -16.5, // m/s queda livre de barriga
  terminalParachute: -8.5, // m/s com paraquedas aberto
  parachuteDrag: 5.5, // lambda do damp da velocidade de descida
  skydiveDrag: 6.0,
  airControlSkydive: 4.4, // lambda do controle horizontal na queda
  airControlParachute: 3.8,
  groundAccel: 14, // lambda da inércia do personagem no chão
  groundBrake: 18,
  iceFriction: 0.08, // atrito do gelo (0 = escorrega infinito)
  groundFriction: 0.85,
  awmMuzzleVelocity: 650, // m/s — queda do projétil da AWM
  rifleMuzzleVelocity: 820,
  maxFallSpeed: -34,
} as const;

/** Passo de gravidade com velocidade terminal. Retorna o novo vy. */
export function gravityStep(vy: number, dt: number, inWater = false): number {
  const g = PHYS.gravity * (inWater ? PHYS.waterGravityScale : 1);
  return Math.max(PHYS.maxFallSpeed, vy - g * dt);
}

/**
 * Paraquedas/queda livre: velocidade vertical com arrasto em direção à
 * velocidade terminal da fase + controle horizontal ajustável.
 * `inputFwd` > 0 mergulha (desce mais rápido), < 0 freia a descida.
 */
export function parachuteStep(
  vy: number,
  phase: 'skydive' | 'parachute',
  inputFwd: number,
  dt: number
): number {
  const terminal =
    phase === 'skydive'
      ? inputFwd > 0.2
        ? PHYS.terminalSkydive
        : inputFwd < -0.2
          ? -11
          : PHYS.terminalSkydiveFlat
      : inputFwd > 0.25
        ? -10.5
        : inputFwd < -0.25
          ? -6.0
          : PHYS.terminalParachute;
  return damp(vy, terminal, phase === 'skydive' ? PHYS.skydiveDrag : PHYS.parachuteDrag, dt);
}

/** Queda do projétil (m) a uma distância, para balística da AWM. */
export function bulletDropAt(distance: number, muzzleVelocity: number = PHYS.awmMuzzleVelocity): number {
  const t = distance / Math.max(1, muzzleVelocity);
  return 0.5 * PHYS.gravity * t * t;
}

/** Inércia: acelera/freia suave em direção à velocidade alvo. */
export function inertiaStep(current: number, target: number, dt: number, braking = false): number {
  return damp(current, target, braking ? PHYS.groundBrake : PHYS.groundAccel, dt);
}

/**
 * Atrito de superfície: devolve a velocidade horizontal após o atrito.
 * No gelo (0,08) o personagem/carros deslizam; no chão (0,85) param.
 */
export function applySurfaceFriction(
  vx: number,
  vz: number,
  friction: number,
  dt: number
): { vx: number; vz: number } {
  const keep = Math.exp(-friction * 6 * dt);
  return { vx: vx * keep, vz: vz * keep };
}

/** Colisão círculo × caixa (AABB) no plano XZ — estruturas e muros. */
export function resolveCircleAabb(
  x: number,
  z: number,
  radius: number,
  box: { x: number; z: number; hw: number; hd: number }
): { x: number; z: number; hit: boolean } {
  const dx = x - box.x;
  const dz = z - box.z;
  if (Math.abs(dx) >= box.hw + radius || Math.abs(dz) >= box.hd + radius) {
    return { x, z, hit: false };
  }
  const pushX = box.hw + radius - Math.abs(dx);
  const pushZ = box.hd + radius - Math.abs(dz);
  if (pushX < pushZ) return { x: box.x + Math.sign(dx || 1) * (box.hw + radius), z, hit: true };
  return { x, z: box.z + Math.sign(dz || 1) * (box.hd + radius), hit: true };
}

/* =====================================================================
 * 1. ESTRUTURAS — 6 silhuetas, desgaste, portas/janelas quebráveis,
 * cobertura clara e instancing dos repetidos.
 * ===================================================================== */
export type SilhouetteId =
  | 'casa_varanda'
  | 'predio_caixa_dagua'
  | 'galpao_arco'
  | 'torre_vigia'
  | 'casa_em_l'
  | 'predio_escada_externa';

export const SILHOUETTES: { id: SilhouetteId; label: string; wear: WearKind }[] = [
  { id: 'casa_varanda', label: 'Casa com varanda e dormer', wear: 'peeling' },
  { id: 'predio_caixa_dagua', label: 'Prédio com platibanda e caixa d’água', wear: 'cracked' },
  { id: 'galpao_arco', label: 'Galpão de telhado em arco', wear: 'brick' },
  { id: 'torre_vigia', label: 'Torre de vigia no canto', wear: 'cracked' },
  { id: 'casa_em_l', label: 'Casa em L com anexo lateral', wear: 'peeling' },
  { id: 'predio_escada_externa', label: 'Prédio com escada externa e marquise', wear: 'brick' },
];

export type WearKind = 'peeling' | 'brick' | 'cracked';
const wearTexCache = new Map<WearKind, THREE.CanvasTexture>();

/** Textura de desgaste 256² gerada 1× por tipo (tinta descascando /
 *  tijolo aparente / concreto rachado), com alfa para overlay. */
export function wearTexture(kind: WearKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = wearTexCache.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const rnd = seeded(kind === 'peeling' ? 11 : kind === 'brick' ? 23 : 37);
  ctx.clearRect(0, 0, 256, 256);
  if (kind === 'brick') {
    // manchas de tijolo aparente onde o reboco caiu
    for (let patch = 0; patch < 5; patch++) {
      const px = rnd() * 200;
      const py = rnd() * 200;
      const pw = 46 + rnd() * 70;
      const ph = 34 + rnd() * 54;
      for (let y = 0; y < ph; y += 11) {
        const shift = (Math.floor(y / 11) % 2) * 13;
        for (let x = -13; x < pw; x += 26) {
          const v = 118 + rnd() * 46;
          ctx.fillStyle = `rgba(${v + 34},${v - 18},${v - 42},0.92)`;
          ctx.fillRect(px + x + shift + 1, py + y + 1, 24, 9);
        }
      }
      ctx.fillStyle = 'rgba(226,218,200,0.9)';
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.arc(px + rnd() * pw, py + (rnd() < 0.5 ? rnd() * 8 : ph - rnd() * 8), 2 + rnd() * 5, 0, 7);
        ctx.fill();
      }
    }
  } else if (kind === 'peeling') {
    // tinta descascando: lascas claras com sombra embaixo + escorrido
    for (let i = 0; i < 90; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 3 + rnd() * 13;
      ctx.fillStyle = 'rgba(90,74,58,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, r, r * 0.62, rnd() * 3, 0, 7);
      ctx.fill();
      ctx.fillStyle = `rgba(${225 + rnd() * 25},${214 + rnd() * 22},${188 + rnd() * 20},0.88)`;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.88, r * 0.54, rnd() * 3, 0, 7);
      ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const x = rnd() * 256;
      ctx.fillStyle = 'rgba(96,82,64,0.30)';
      ctx.fillRect(x, rnd() * 120, 2.5, 60 + rnd() * 130);
    }
  } else {
    // concreto rachado: trincas ramificadas + manchas de umidade
    ctx.strokeStyle = 'rgba(52,50,48,0.85)';
    for (let i = 0; i < 9; i++) {
      let x = rnd() * 256;
      let y = rnd() * 80;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const steps = 7 + Math.floor(rnd() * 7);
      for (let sIdx = 0; sIdx < steps; sIdx++) {
        x += (rnd() - 0.5) * 34;
        y += 14 + rnd() * 22;
        ctx.lineTo(x, y);
        if (rnd() < 0.4) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rnd() - 0.5) * 44, y + rnd() * 26);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const g = ctx.createRadialGradient(rnd() * 256, 200 + rnd() * 56, 2, rnd() * 256, 226, 44);
      g.addColorStop(0, 'rgba(70,76,66,0.34)');
      g.addColorStop(1, 'rgba(70,76,66,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 150, 256, 106);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  wearTexCache.set(kind, tex);
  return tex;
}

/* --- portas e janelas quebráveis (registro global p/ o tiro testar) --- */
export interface Breakable {
  mesh: THREE.Mesh;
  kind: 'door' | 'window';
  hp: number;
  maxHp: number;
  broken: boolean;
}
export const breakables: Breakable[] = [];

/** Aplica dano num quebrável; retorna true se quebrou agora. */
export function damageBreakable(b: Breakable, damage: number): boolean {
  if (b.broken) return false;
  b.hp -= damage;
  const mat = b.mesh.material as THREE.MeshStandardMaterial;
  if (b.hp <= 0) {
    b.broken = true;
    b.mesh.visible = false;
    return true;
  }
  // rachadura progressiva: escurece e fica translúcido
  const t = 1 - b.hp / b.maxHp;
  mat.transparent = true;
  mat.opacity = 1 - t * 0.45;
  mat.color.multiplyScalar(0.92);
  return false;
}

const _ray = new THREE.Raycaster();
/** Testa o segmento do tiro contra portas/janelas quebráveis. */
export function hitBreakableAlongShot(
  origin: THREE.Vector3,
  hitPoint: THREE.Vector3,
  damage: number
): Breakable | null {
  const dir = hitPoint.clone().sub(origin);
  const dist = dir.length();
  if (dist < 0.1) return null;
  dir.normalize();
  _ray.set(origin, dir);
  _ray.far = dist + 0.6;
  const meshes = breakables.filter((b) => !b.broken && b.mesh.visible).map((b) => b.mesh);
  if (!meshes.length) return null;
  const hits = _ray.intersectObjects(meshes, false);
  if (!hits.length) return null;
  const b = breakables.find((x) => x.mesh === hits[0].object);
  if (b) damageBreakable(b, damage);
  return b ?? null;
}

export interface BuildingDims {
  width: number;
  depth: number;
  wallHeight: number;
  style?: string;
  doors?: { side: 'N' | 'S' | 'E' | 'W'; offset: number; width: number; height: number }[];
  windows?: {
    side: 'N' | 'S' | 'E' | 'W';
    offset: number;
    width: number;
    height: number;
    sillHeight: number;
  }[];
}

const _boxGeo = new THREE.BoxGeometry(1, 1, 1);
function ubox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Mesh {
  const m = new THREE.Mesh(_boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Aplica a silhueta (1 de 6) + desgaste + cobertura a um prédio já
 * construído por structures.ts. Chamado ANTES do merge estático (a
 * silhueta/desgaste entra no merge); portas/janelas quebráveis e a
 * cobertura instanciada entram DEPOIS (ver addBreakablesAndCover).
 */
export function applySilhouette(group: THREE.Group, h: BuildingDims, variantIdx: number): SilhouetteId {
  const sil = SILHOUETTES[Math.abs(variantIdx) % SILHOUETTES.length];
  const hw = h.width / 2;
  const hd = h.depth / 2;
  const top = h.wallHeight;
  const accent = new THREE.MeshStandardMaterial({
    color: [0xff7b00, 0x118ab2, 0xef476f, 0x06d6a0, 0xffd166, 0x7b2ff7][variantIdx % 6],
    roughness: 0.62,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2f3542, roughness: 0.7, metalness: 0.25 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.95 });

  if (sil.id === 'casa_varanda') {
    // varanda na frente (sul) + dormer no telhado
    ubox(group, accent, h.width * 0.72, 0.16, 1.7, 0, 2.55, hd + 0.95);
    for (const sx of [-1, 1]) ubox(group, dark, 0.14, 2.55, 0.14, sx * h.width * 0.33, 1.27, hd + 1.65);
    ubox(group, concrete, 1.7, 1.25, 1.5, -hw * 0.4, top + 0.95, 0);
    const dormerRoof = ubox(group, accent, 2.0, 0.14, 1.8, -hw * 0.4, top + 1.68, 0);
    dormerRoof.rotation.z = 0.18;
  } else if (sil.id === 'predio_caixa_dagua') {
    // platibanda + caixa d'água cilíndrica + antena
    ubox(group, concrete, h.width + 0.5, 0.55, 0.28, 0, top + 0.28, -hd - 0.1);
    ubox(group, concrete, h.width + 0.5, 0.55, 0.28, 0, top + 0.28, hd + 0.1);
    ubox(group, concrete, 0.28, 0.55, h.depth + 0.5, -hw - 0.1, top + 0.28, 0);
    ubox(group, concrete, 0.28, 0.55, h.depth + 0.5, hw + 0.1, top + 0.28, 0);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.5, 12), accent);
    tank.position.set(hw * 0.45, top + 1.15, -hd * 0.4);
    tank.castShadow = true;
    group.add(tank);
    const tankTop = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.55, 12), dark);
    tankTop.position.set(hw * 0.45, top + 2.15, -hd * 0.4);
    group.add(tankTop);
    ubox(group, dark, 0.07, 3.4, 0.07, -hw * 0.55, top + 1.7, hd * 0.45);
  } else if (sil.id === 'galpao_arco') {
    // telhado em arco (meio cilindro) + porta de galpão distinta
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(hw, hd) + 0.4, Math.min(hw, hd) + 0.4, Math.max(h.width, h.depth) + 0.6, 14, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x8fa3b8, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide })
    );
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = h.width >= h.depth ? 0 : Math.PI / 2;
    arch.position.y = top;
    arch.castShadow = true;
    group.add(arch);
    ubox(group, accent, 3.4, 2.9, 0.16, 0, 1.45, hd + 0.3);
    for (let i = 0; i < 4; i++) ubox(group, dark, 3.4, 0.09, 0.2, 0, 0.55 + i * 0.62, hd + 0.32);
  } else if (sil.id === 'torre_vigia') {
    // torre cilíndrica no canto com telhado cônico e guarda-corpo
    const tx = hw - 0.4;
    const tz = -hd + 0.4;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, top + 2.6, 10), concrete);
    tower.position.set(tx, (top + 2.6) / 2, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.5, 10), accent);
    cone.position.set(tx, top + 3.35, tz);
    cone.castShadow = true;
    group.add(cone);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.045, 6, 18), dark);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(tx, top + 2.45, tz);
    group.add(rail);
  } else if (sil.id === 'casa_em_l') {
    // anexo lateral baixo (planta em L) com teto plano
    const aw = Math.min(4.2, h.width * 0.42);
    ubox(group, concrete, aw, top * 0.62, h.depth * 0.62, hw + aw / 2 - 0.2, top * 0.31, hd * 0.18);
    ubox(group, accent, aw + 0.5, 0.18, h.depth * 0.62 + 0.5, hw + aw / 2 - 0.2, top * 0.62 + 0.09, hd * 0.18);
    ubox(group, dark, 0.1, 1.1, 1.4, hw + aw - 0.16, 1.45, hd * 0.18);
  } else {
    // escada externa + marquise colorida
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      ubox(group, concrete, 1.15, 0.16, 0.42, hw + 0.75, 0.25 + i * ((top - 0.4) / steps), -hd + 0.8 + i * 0.46);
    }
    const railBar = ubox(group, dark, 0.06, 0.06, steps * 0.52, hw + 1.28, top * 0.62, -hd + 0.8 + steps * 0.23);
    railBar.rotation.x = -Math.atan2(top - 0.4, steps * 0.46);
    ubox(group, accent, h.width * 0.6, 0.14, 1.25, 0, 2.75, hd + 0.72);
  }

  // desgaste nas fachadas sul/norte (overlay com alfa, entra no merge)
  const tex = wearTexture(sil.wear);
  if (tex) {
    const wearMat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      depthWrite: false,
    });
    for (const s of [1, -1]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(h.width * 0.98, top * 0.96), wearMat);
      plane.position.set(0, top * 0.48, s * (hd + 0.235));
      if (s < 0) plane.rotation.y = Math.PI;
      plane.receiveShadow = true;
      group.add(plane);
    }
  }
  group.userData.silhouette = sil.id;
  return sil.id;
}

/**
 * Depois do merge: portas/janelas quebráveis (painéis próprios, cor
 * distinta da parede) + pontos de cobertura claros — muros baixos
 * (1,05 m, agachar atrás) e paredes altas (2,2 m) em InstancedMesh.
 * Cobertura fica fora do retângulo da casa para não bloquear portas.
 */
export function addBreakablesAndCover(group: THREE.Group, h: BuildingDims, variantIdx: number): void {
  const hw = h.width / 2;
  const hd = h.depth / 2;
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.72 });
  const doorAccent = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fdcff,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.62,
    emissive: 0x1d4e63,
    emissiveIntensity: 0.35,
  });

  const placeOnSide = (
    side: 'N' | 'S' | 'E' | 'W',
    offset: number,
    w: number,
    height: number,
    yBase: number,
    mat: THREE.Material,
    kind: 'door' | 'window'
  ) => {
    const mesh = new THREE.Mesh(_boxGeo, mat.clone());
    const thick = 0.09;
    if (side === 'S' || side === 'N') {
      mesh.scale.set(w, height, thick);
      mesh.position.set(offset, yBase + height / 2, (side === 'S' ? 1 : -1) * (hd + 0.26));
    } else {
      mesh.scale.set(thick, height, w);
      mesh.position.set((side === 'E' ? 1 : -1) * (hw + 0.26), yBase + height / 2, offset);
    }
    mesh.castShadow = kind === 'door';
    mesh.receiveShadow = true;
    mesh.userData.breakableKind = kind;
    group.add(mesh);
    breakables.push({
      mesh,
      kind,
      hp: kind === 'door' ? 70 : 24,
      maxHp: kind === 'door' ? 70 : 24,
      broken: false,
    });
    return mesh;
  };

  // 1 porta quebrável (a primeira da casa), entreaberta para não travar a passagem
  const door = h.doors?.[0];
  if (door) {
    const panel = placeOnSide(door.side, door.offset + door.width * 0.42, door.width * 0.92, door.height * 0.96, 0.04, doorMat, 'door');
    panel.rotation.y = door.side === 'S' || door.side === 'N' ? 0.5 : 0.5;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), doorAccent);
    knob.position.copy(panel.position);
    knob.position.y = 1.05;
    group.add(knob);
  }
  // até 3 janelas quebráveis com vidro distinto
  for (const win of (h.windows ?? []).slice(0, 3)) {
    placeOnSide(win.side, win.offset, win.width * 0.9, win.height * 0.88, win.sillHeight + 0.05, glassMat, 'window');
  }

  // cobertura: muros baixos + paredes altas instanciados (2 draw calls)
  const rnd = seeded(1000 + variantIdx * 77 + Math.round(h.width * 10));
  const lowMat = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.92 });
  const highMat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, roughness: 0.88 });
  const low = new THREE.InstancedMesh(_boxGeo, lowMat, 4);
  const high = new THREE.InstancedMesh(_boxGeo, highMat, 2);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const spots: [number, number, number][] = [
    [hw + 3.4, hd * 0.4, 0.2],
    [-hw - 3.4, -hd * 0.3, -0.15],
    [hw * 0.35, hd + 3.6, Math.PI / 2],
    [-hw * 0.4, -hd - 3.6, Math.PI / 2 + 0.12],
  ];
  spots.forEach(([x, z, rot], i) => {
    e.set(0, rot + (rnd() - 0.5) * 0.2, 0);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, 0.52, z), q, new THREE.Vector3(3.1, 1.05, 0.42));
    low.setMatrixAt(i, m4);
  });
  [
    [hw + 4.6, -hd * 0.55, 0],
    [-hw * 0.55, hd + 4.8, Math.PI / 2],
  ].forEach(([x, z, rot], i) => {
    e.set(0, rot, 0);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, 1.1, z), q, new THREE.Vector3(3.8, 2.2, 0.5));
    high.setMatrixAt(i, m4);
  });
  low.castShadow = low.receiveShadow = true;
  high.castShadow = high.receiveShadow = true;
  low.name = 'cover-low';
  high.name = 'cover-high';
  group.add(low, high);
  // pontos de cobertura p/ IA/HUD saberem onde é seguro agachar
  group.userData.coverPoints = spots.map(([x, z]) => ({ x, z, height: 1.05 }));
}

/* =====================================================================
 * 2. PERSONAGEM — humano low-poly (proporções reais, <5 mil tris),
 * rig com articulações, mochila/colete/capacete, skins saturadas e
 * contorno de luz (rim). Serve de fallback leve e de referência de
 * orçamento: 30 personagens = ~75 mil tris no total.
 * ===================================================================== */
export interface HumanSkin {
  id: string;
  label: string;
  suit: number;
  vest: number;
  helmet: number;
  accent: number;
  skin: number;
}
export const HUMAN_SKINS: HumanSkin[] = [
  { id: 'tatico_preto', label: 'Tático Preto', suit: 0x1c1f26, vest: 0x11141a, helmet: 0x232833, accent: 0xffd166, skin: 0xc68642 },
  { id: 'ff_laranja', label: 'Free Fire Laranja', suit: 0xff6b00, vest: 0x22242c, helmet: 0xffd166, accent: 0x00e5ff, skin: 0xf2c49b },
  { id: 'ff_ciano', label: 'Ciano Neon', suit: 0x00b4d8, vest: 0x12314f, helmet: 0xffffff, accent: 0xff2e88, skin: 0x8d5524 },
  { id: 'selva', label: 'Selva', suit: 0x2f7d3c, vest: 0x1e4620, helmet: 0x3f9e4d, accent: 0xffe45e, skin: 0xe0ac69 },
  { id: 'roxo_ruptura', label: 'Roxo Ruptura', suit: 0x7b2ff7, vest: 0x2a1454, helmet: 0x1c1f26, accent: 0x00ffa3, skin: 0xffdbac },
];

export interface HumanRig {
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  weaponAnchor: THREE.Group;
  parachute: THREE.Group;
  triangles: number;
  skin: HumanSkin;
  setSkin: (skin: HumanSkin) => void;
  setLod: (distance: number) => void;
}

export function countTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.geometry) return;
    const g = mesh.geometry as THREE.BufferGeometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return Math.round(tris);
}

/** Material com contorno de luz (rim fresnel) via onBeforeCompile. */
export function rimMaterial(color: number, rimColor = 0x9fdcff, rimStrength = 0.55): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimColor) };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;'
      )
      .replace(
        '#include <dithering_fragment>',
        `{
          vec3 viewDir = normalize(vViewPosition);
          float fresnel = pow(1.0 - saturate(dot(normalize(normal), viewDir)), 2.6);
          gl_FragColor.rgb += uRimColor * fresnel * uRimStrength;
        }
        #include <dithering_fragment>`
      );
  };
  return mat;
}

export function buildLowPolyHuman(skin: HumanSkin = HUMAN_SKINS[1]): HumanRig {
  const group = new THREE.Group();
  const mats = {
    suit: rimMaterial(skin.suit),
    vest: rimMaterial(skin.vest, 0xffffff, 0.3),
    helmet: rimMaterial(skin.helmet),
    accent: new THREE.MeshStandardMaterial({ color: skin.accent, roughness: 0.45, emissive: skin.accent, emissiveIntensity: 0.22 }),
    skin: new THREE.MeshStandardMaterial({ color: skin.skin, roughness: 0.68 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x171a21, roughness: 0.8 }),
  };
  const detail: THREE.Object3D[] = []; // some no LOD longe
  const box = (parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, isDetail = false) => {
    const m = new THREE.Mesh(_boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    if (isDetail) detail.push(m);
    return m;
  };
  const capsule = (parent: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // proporções humanas (~1,78 m): pernas 0,86 / tronco 0,62 / cabeça 0,30
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  group.add(hips);
  box(hips, mats.suit, 0.4, 0.24, 0.27, 0, 0.02, 0); // quadril
  box(hips, mats.dark, 0.42, 0.09, 0.29, 0, 0.16, 0, true); // cinto

  const torso = new THREE.Group();
  torso.position.y = 0.14;
  hips.add(torso);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.58, 9), mats.suit);
  chest.scale.z = 0.72;
  chest.position.y = 0.3;
  chest.castShadow = true;
  torso.add(chest);
  box(torso, mats.vest, 0.44, 0.46, 0.16, 0, 0.32, -0.16); // colete frontal
  box(torso, mats.accent, 0.3, 0.07, 0.03, 0, 0.46, -0.25, true); // faixa do colete
  for (let i = 0; i < 3; i++) box(torso, mats.dark, 0.1, 0.16, 0.05, -0.13 + i * 0.13, 0.2, -0.25, true); // bolsos
  box(torso, mats.vest, 0.46, 0.56, 0.24, 0, 0.3, 0.24); // mochila
  box(torso, mats.accent, 0.34, 0.1, 0.05, 0, 0.52, 0.37, true); // tampa da mochila
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 8), mats.accent);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.64, 0.24);
  torso.add(roll);
  detail.push(roll);

  const head = new THREE.Group();
  head.position.y = 0.66;
  torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), mats.skin);
  skull.position.y = 0.14;
  skull.castShadow = true;
  head.add(skull);
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.185, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.helmet
  );
  helmet.position.y = 0.17;
  helmet.castShadow = true;
  head.add(helmet);
  box(head, mats.helmet, 0.3, 0.05, 0.2, 0, 0.2, -0.19, true); // aba do capacete
  box(head, mats.dark, 0.24, 0.07, 0.04, 0, 0.13, -0.145, true); // viseira/óculos
  box(head, mats.accent, 0.05, 0.16, 0.05, 0.19, 0.22, 0, true); // antena do capacete

  const makeArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.52, 0);
    torso.add(shoulder);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 7), mats.vest);
    pad.castShadow = true;
    shoulder.add(pad);
    capsule(shoulder, mats.suit, 0.085, 0.2, 0, -0.17, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.34;
    shoulder.add(elbow);
    capsule(elbow, mats.suit, 0.072, 0.18, 0, -0.15, 0);
    box(elbow, mats.dark, 0.11, 0.13, 0.11, 0, -0.34, 0, true); // luva
    return { shoulder, elbow };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const makeLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, -0.06, 0);
    hips.add(hip);
    capsule(hip, mats.suit, 0.105, 0.26, 0, -0.22, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    capsule(knee, mats.suit, 0.085, 0.24, 0, -0.2, 0);
    box(knee, mats.dark, 0.13, 0.1, 0.3, 0, -0.42, -0.05); // bota
    box(knee, mats.accent, 0.135, 0.035, 0.3, 0, -0.465, -0.05, true); // sola colorida
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.24, 0.34, -0.34);
  torso.add(weaponAnchor);

  const parachute = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: skin.accent, roughness: 0.6, side: THREE.DoubleSide, flatShading: true })
  );
  canopy.scale.y = 0.6;
  canopy.position.y = 3.1;
  parachute.add(canopy);
  parachute.visible = false;
  group.add(parachute);

  const rig: HumanRig = {
    group,
    hips,
    torso,
    head,
    armL: armL.shoulder,
    armR: armR.shoulder,
    forearmL: armL.elbow,
    forearmR: armR.elbow,
    legL: legL.hip,
    legR: legR.hip,
    shinL: legL.knee,
    shinR: legR.knee,
    weaponAnchor,
    parachute,
    triangles: 0,
    skin,
    setSkin(next: HumanSkin) {
      rig.skin = next;
      mats.suit.color.set(next.suit);
      mats.vest.color.set(next.vest);
      mats.helmet.color.set(next.helmet);
      mats.accent.color.set(next.accent);
      mats.accent.emissive.set(next.accent);
      mats.skin.color.set(next.skin);
      (canopy.material as THREE.MeshStandardMaterial).color.set(next.accent);
    },
    setLod(distance: number) {
      // LOD: longe some detalhe miúdo e sombra; perto volta tudo.
      const far = distance > 85;
      for (const d of detail) d.visible = !far;
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.castShadow = distance < 55;
      });
    },
  };
  rig.triangles = countTriangles(group);
  return rig;
}

/* =====================================================================
 * 7. ANIMAÇÕES — máquina de estados com blend 0,15–0,25 s.
 * Estados: idle, run, jump, fall, crouch, reload, hurt, death,
 * parachute_pull, parachute_open. Atirar NÃO trava o movimento: o
 * tronco/braços miram por cima da locomoção (camada superior).
 * ===================================================================== */
export type AnimState =
  | 'idle' | 'run' | 'jump' | 'fall' | 'crouch'
  | 'reload' | 'hurt' | 'death' | 'parachute_pull' | 'parachute_open';

export const ANIM_BLEND_SECONDS = 0.2; // dentro da faixa 0,15–0,25
export const ANIM_TRANSITIONS: Record<AnimState, AnimState[]> = {
  idle: ['run', 'jump', 'crouch', 'reload', 'hurt', 'death', 'fall'],
  run: ['idle', 'jump', 'crouch', 'reload', 'hurt', 'death', 'fall'],
  jump: ['fall', 'idle', 'run', 'hurt', 'death'],
  fall: ['parachute_pull', 'idle', 'run', 'hurt', 'death'],
  crouch: ['idle', 'run', 'reload', 'hurt', 'death'],
  reload: ['idle', 'run', 'crouch', 'hurt', 'death'],
  hurt: ['idle', 'run', 'crouch', 'death'],
  death: [],
  parachute_pull: ['parachute_open', 'death'],
  parachute_open: ['idle', 'run', 'death'],
};

export class CharacterAnimator {
  state: AnimState = 'idle';
  private from: AnimState = 'idle';
  private blend = 1;
  private time = 0;
  private stateTime = 0;
  /** 0..1 abertura do paraquedas (puxar corda -> tecido inflando). */
  chuteInflate = 0;

  setState(next: AnimState): boolean {
    if (next === this.state) return true;
    if (!ANIM_TRANSITIONS[this.state].includes(next) && this.state !== 'death') {
      // transição não listada: passa por idle para não dar tranco
      if (next !== 'death') return false;
    }
    this.from = this.state;
    this.state = next;
    this.blend = 0;
    this.stateTime = 0;
    if (next === 'parachute_pull') this.chuteInflate = 0;
    return true;
  }

  /**
   * Aplica a pose no rig. `speed` = velocidade horizontal real,
   * `vy` = velocidade vertical real (a queda combina com a física),
   * `aiming` mantém os braços na arma sem travar as pernas.
   */
  update(rig: HumanRig, dt: number, opts: { speed?: number; vy?: number; aiming?: boolean } = {}): void {
    this.time += dt;
    this.stateTime += dt;
    this.blend = Math.min(1, this.blend + dt / ANIM_BLEND_SECONDS);
    const t = this.time;
    const speed = opts.speed ?? 0;
    const vy = opts.vy ?? 0;
    const runPhase = t * (4.2 + speed * 1.15);
    const swing = clamp(speed / 6, 0, 1) * 0.85;

    // pose base por estado (valores-alvo; o blend suaviza a troca)
    let hipY = 0.92;
    let torsoPitch = 0;
    let legSwing = 0;
    let kneeBend = 0.08;
    let armSwing = 0;
    let armRaise = 0; // 0 = braço solto, 1 = segurando arma
    if (this.state === 'run') {
      legSwing = Math.sin(runPhase) * swing;
      kneeBend = 0.35 + Math.max(0, Math.sin(runPhase + 1.2)) * 0.7 * swing;
      armSwing = Math.sin(runPhase) * swing * 0.7;
      torsoPitch = 0.14;
      hipY = 0.9 + Math.abs(Math.sin(runPhase)) * 0.045;
    } else if (this.state === 'idle') {
      hipY = 0.92 + Math.sin(t * 1.7) * 0.012;
      armSwing = Math.sin(t * 1.7) * 0.05;
    } else if (this.state === 'jump') {
      legSwing = 0.45;
      kneeBend = 0.75;
      armSwing = -0.7;
      torsoPitch = -0.06;
    } else if (this.state === 'fall') {
      // queda livre: quanto mais rápido cai, mais abre braços/pernas
      const k = clamp(Math.abs(vy) / 21, 0.25, 1);
      legSwing = 0.35 * k;
      kneeBend = 0.4 * k;
      armSwing = -2.35 * k;
      torsoPitch = 0.55 * k;
    } else if (this.state === 'crouch') {
      hipY = 0.58;
      legSwing = 0.85;
      kneeBend = 1.65;
      torsoPitch = 0.32;
    } else if (this.state === 'reload') {
      armRaise = 1;
      torsoPitch = 0.1;
    } else if (this.state === 'hurt') {
      torsoPitch = -0.28 * Math.max(0, 1 - this.stateTime * 4);
      armSwing = 0.5;
    } else if (this.state === 'death') {
      const k = Math.min(1, this.stateTime * 2.4);
      rig.group.rotation.x = -Math.PI / 2 * k;
      rig.hips.position.y = lerp(0.92, 0.22, k);
      return;
    } else if (this.state === 'parachute_pull') {
      // puxa a corda com a mão direita; o tecido começa a inflar
      this.chuteInflate = Math.min(1, this.chuteInflate + dt * 2.2);
      armSwing = -2.6;
      legSwing = 0.3;
      kneeBend = 0.45;
      rig.parachute.visible = true;
      const s = 0.25 + this.chuteInflate * 0.75;
      rig.parachute.scale.set(s, 0.4 + this.chuteInflate * 0.6, s);
      if (this.chuteInflate >= 1) this.setState('parachute_open');
    } else if (this.state === 'parachute_open') {
      rig.parachute.visible = true;
      rig.parachute.scale.set(1, 1, 1);
      armSwing = -2.75;
      legSwing = 0.42 + Math.sin(t * 1.3) * 0.08;
      kneeBend = 0.5;
      torsoPitch = 0.08;
    }
    if (this.state !== 'parachute_pull' && this.state !== 'parachute_open') {
      rig.parachute.visible = false;
    }
    if (opts.aiming) armRaise = 1;

    const b = this.blend;
    const mix = (current: number, target: number) => lerp(current, target, Math.min(1, b + dt * 9));
    rig.hips.position.y = mix(rig.hips.position.y, hipY);
    rig.torso.rotation.x = mix(rig.torso.rotation.x, torsoPitch);
    rig.legL.rotation.x = mix(rig.legL.rotation.x, legSwing);
    rig.legR.rotation.x = mix(rig.legR.rotation.x, -legSwing);
    rig.shinL.rotation.x = mix(rig.shinL.rotation.x, kneeBend);
    rig.shinR.rotation.x = mix(rig.shinR.rotation.x, kneeBend * (this.state === 'run' ? 1.15 : 0.8));
    // camada superior: mirar/recarregar não trava a corrida
    const armTargetL = armRaise > 0 ? -1.32 : armSwing;
    const armTargetR = armRaise > 0 ? -1.42 : -armSwing;
    rig.armL.rotation.x = mix(rig.armL.rotation.x, armTargetL);
    rig.armR.rotation.x = mix(rig.armR.rotation.x, armTargetR);
    rig.forearmL.rotation.x = mix(rig.forearmL.rotation.x, armRaise > 0 ? -0.42 : -0.18);
    rig.forearmR.rotation.x = mix(
      rig.forearmR.rotation.x,
      this.state === 'reload' ? -1.15 + Math.sin(this.stateTime * 9) * 0.35 : armRaise > 0 ? -0.24 : -0.18
    );
  }
}

/* =====================================================================
 * 3. VEÍCULOS — um modelo só, variações de cor (economia de memória:
 * geometrias compartilhadas, só o material da carroceria muda).
 * Rodas giram/viram, suspensão inclina, dano visual por batida.
 * ===================================================================== */
export interface VehicleVisualRig {
  group: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Group[]; // FL FR RL RR
  frontSteer: THREE.Group[];
  bodyMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  damage: number; // 0..1
  setColor: (color: number) => void;
  setDamage: (amount01: number) => void;
}

const vehicleGeoCache = new Map<string, THREE.BufferGeometry>();
function vGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = vehicleGeoCache.get(key);
  if (!g) {
    g = make();
    vehicleGeoCache.set(key, g);
  }
  return g;
}

export function buildVehicleVisual(type: VehicleType, color: number): VehicleVisualRig {
  const group = new THREE.Group();
  const chassis = new THREE.Group();
  group.add(chassis);
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.28, // reflexo na lataria
    metalness: 0.62,
    envMapIntensity: 1.15,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fdcff,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.4,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x171a21, roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd7dde6, roughness: 0.22, metalness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6c9, emissive: 0xffedb0, emissiveIntensity: 1.5 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.35 });

  const isMoto = (type as string) === 'motorcycle';
  const L = type === 'buggy' ? 3.6 : 4.4;
  const W = type === 'buggy' ? 1.95 : 1.92;
  const bodyH = type === 'suv' || type === 'jeep' ? 0.78 : 0.58;
  const cabinH = type === 'suv' || type === 'jeep' ? 0.72 : 0.52;

  const add = (geoKey: string, geo: () => THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(vGeo(geoKey, geo), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    chassis.add(m);
    return m;
  };
  // carroceria (frente = -Z, igual aos rigs existentes)
  add('body', () => new THREE.BoxGeometry(W, bodyH, L), bodyMat, 0, 0.55 + bodyH / 2, 0);
  const nose = add('nose', () => new THREE.BoxGeometry(W * 0.94, bodyH * 0.62, 0.7), bodyMat, 0, 0.5 + bodyH * 0.31, -L / 2 - 0.18);
  nose.rotation.x = 0.1;
  add('cabin', () => new THREE.BoxGeometry(W * 0.86, cabinH, L * 0.46), glassMat, 0, 0.55 + bodyH + cabinH / 2, L * 0.02);
  add('roof', () => new THREE.BoxGeometry(W * 0.9, 0.09, L * 0.5), bodyMat, 0, 0.6 + bodyH + cabinH, L * 0.02);
  add('bumperF', () => new THREE.BoxGeometry(W * 1.02, 0.3, 0.24), darkMat, 0, 0.42, -L / 2 - 0.42);
  add('bumperR', () => new THREE.BoxGeometry(W * 1.02, 0.3, 0.24), darkMat, 0, 0.42, L / 2 + 0.1);
  add('grille', () => new THREE.BoxGeometry(W * 0.55, 0.24, 0.08), chromeMat, 0, 0.66, -L / 2 - 0.56);
  for (const sx of [-1, 1]) {
    add('headlight', () => new THREE.BoxGeometry(0.34, 0.16, 0.08), headMat, sx * W * 0.34, 0.74, -L / 2 - 0.55);
    add('taillight', () => new THREE.BoxGeometry(0.36, 0.14, 0.08), brakeMat, sx * W * 0.34, 0.78, L / 2 + 0.23);
    add('mirror', () => new THREE.BoxGeometry(0.08, 0.16, 0.24), bodyMat, sx * (W / 2 + 0.1), 0.62 + bodyH + cabinH * 0.55, -L * 0.18);
  }
  if (type === 'sport') {
    add('spoiler', () => new THREE.BoxGeometry(W * 0.96, 0.08, 0.42), darkMat, 0, 1.28, L / 2 - 0.1);
    for (const sx of [-1, 1]) add('spoilerLeg', () => new THREE.BoxGeometry(0.08, 0.34, 0.08), darkMat, sx * W * 0.36, 1.08, L / 2 - 0.1);
  }
  if (type === 'pickup') {
    add('bed', () => new THREE.BoxGeometry(W * 0.92, 0.4, L * 0.34), darkMat, 0, 0.72 + bodyH * 0.4, L * 0.3);
  }

  // sombra de contato suave sob o carro (além da sombra dinâmica)
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(W * 0.72, L * 0.58, 1);
  blob.position.y = 0.03;
  group.add(blob);

  const wheelR = type === 'buggy' || type === 'suv' ? 0.42 : 0.36;
  const wheels: THREE.Group[] = [];
  const frontSteer: THREE.Group[] = [];
  const tireGeo = vGeo('tire', () => new THREE.CylinderGeometry(wheelR, wheelR, 0.3, 14));
  const hubGeo = vGeo('hub', () => new THREE.CylinderGeometry(wheelR * 0.52, wheelR * 0.52, 0.32, 8));
  const positions: [number, number, boolean][] = isMoto
    ? [[0, -L / 2 + 0.4, true], [0, L / 2 - 0.4, false]]
    : [
        [-W / 2 - 0.04, -L / 2 + 0.72, true],
        [W / 2 + 0.04, -L / 2 + 0.72, true],
        [-W / 2 - 0.04, L / 2 - 0.72, false],
        [W / 2 + 0.04, L / 2 - 0.72, false],
      ];
  for (const [x, z, isFront] of positions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, wheelR, z);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, darkMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    hub.rotation.z = Math.PI / 2;
    spin.add(tire, hub);
    steerPivot.add(spin);
    group.add(steerPivot);
    wheels.push(spin);
    if (isFront) frontSteer.push(steerPivot);
  }

  const rig: VehicleVisualRig = {
    group,
    chassis,
    wheels,
    frontSteer,
    bodyMat,
    glassMat,
    brakeMat,
    damage: 0,
    setColor(c: number) {
      bodyMat.color.set(c);
    },
    setDamage(amount01: number) {
      rig.damage = clamp(amount01, 0, 1);
      // amassado: carroceria afunda/inclina um pouco e perde o brilho;
      // vidro quebrado: fica opaco e esbranquiçado
      chassis.scale.y = 1 - rig.damage * 0.06;
      chassis.rotation.z = rig.damage * 0.035;
      bodyMat.roughness = 0.28 + rig.damage * 0.5;
      glassMat.opacity = 0.72 - rig.damage * 0.25;
      glassMat.color.setHSL(0.55, 0.35 - rig.damage * 0.3, 0.78 - rig.damage * 0.18);
    },
  };
  return rig;
}

/**
 * Atualiza rodas/suspensão a partir da física: roda gira com a
 * velocidade, dianteira vira com o steer, carroceria inclina ao
 * acelerar (para trás), frear (para frente) e curvar (rola).
 */
export function updateVehicleVisual(
  rig: VehicleVisualRig,
  dt: number,
  opts: { speed: number; steer: number; accel: number; braking: boolean }
): void {
  const wheelR = 0.38;
  const spin = (opts.speed / wheelR) * dt;
  for (const w of rig.wheels) w.rotation.x -= spin;
  const steerAngle = clamp(opts.steer, -1, 1) * 0.46 * clamp(1.15 - Math.abs(opts.speed) / 26, 0.45, 1);
  for (const p of rig.frontSteer) p.rotation.y = damp(p.rotation.y, -steerAngle, 14, dt);
  const pitch = clamp(opts.accel * 0.012, -0.045, 0.06) + (opts.braking ? -0.05 : 0);
  const roll = clamp(-opts.steer * Math.abs(opts.speed) * 0.006, -0.09, 0.09);
  const bounce = Math.sin(performance.now() * 0.02) * clamp(Math.abs(opts.speed) / 900, 0, 0.012);
  rig.chassis.rotation.x = damp(rig.chassis.rotation.x, pitch, 7, dt);
  rig.chassis.rotation.z = damp(rig.chassis.rotation.z, roll + rig.damage * 0.035, 7, dt);
  rig.chassis.position.y = damp(rig.chassis.position.y, bounce, 10, dt);
  rig.brakeMat.emissiveIntensity = opts.braking ? 2.4 : 0.35;
}

/* =====================================================================
 * 4. ARMAS — silhueta reconhecível, 1ª/3ª pessoa, recuo, troca de
 * carregador, alavanca da AWM, brilho no cano, fumaça e cartucho.
 * ===================================================================== */
export interface WeaponVisual {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  magazine: THREE.Mesh;
  bolt: THREE.Group | null; // alavanca da AWM
  flash: THREE.Mesh;
  length: number;
}

const WEAPON_SILHOUETTE: Record<WeaponId, { len: number; barrel: number; mag: number; stock: number; accent: number }> = {
  awm: { len: 1.18, barrel: 0.62, mag: 0.2, stock: 0.34, accent: 0x10b981 },
  m416: { len: 0.82, barrel: 0.34, mag: 0.3, stock: 0.24, accent: 0xf59e0b },
  akm: { len: 0.86, barrel: 0.36, mag: 0.34, stock: 0.26, accent: 0xef4444 },
  vector: { len: 0.58, barrel: 0.16, mag: 0.32, stock: 0.14, accent: 0x38bdf8 },
  spas12: { len: 0.92, barrel: 0.48, mag: 0.12, stock: 0.28, accent: 0xf97316 },
  p18c: { len: 0.34, barrel: 0.1, mag: 0.17, stock: 0, accent: 0x94a3b8 },
};

export function buildWeaponVisual(id: WeaponId, view: 'first' | 'third' = 'third'): WeaponVisual {
  const s = WEAPON_SILHOUETTE[id];
  const group = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.42, metalness: 0.62 });
  const accent = new THREE.MeshStandardMaterial({ color: s.accent, roughness: 0.5, emissive: s.accent, emissiveIntensity: 0.18 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.85 });
  const part = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(_boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = view === 'third';
    group.add(m);
    return m;
  };
  // corpo + cano longo (AWM/espingarda reconhecíveis de longe)
  part(0.075, 0.13, s.len * 0.52, body, 0, 0, -s.len * 0.08);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(id === 'spas12' ? 0.035 : 0.024, id === 'spas12' ? 0.035 : 0.024, s.barrel, 9), body);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.035, -s.len * 0.34 - s.barrel / 2);
  group.add(barrel);
  if (id === 'spas12') {
    // tubo inferior + pump da espingarda
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, s.barrel * 0.9, 8), accent);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.045, -s.len * 0.34 - s.barrel * 0.42);
    group.add(tube);
    part(0.09, 0.09, 0.2, gripMat, 0, -0.05, -s.len * 0.42);
  }
  if (s.stock > 0) {
    const stock = part(0.07, 0.16, s.stock, id === 'akm' ? gripMat : body, 0, -0.03, s.len * 0.2 + s.stock / 2);
    stock.rotation.x = 0.12;
  }
  part(0.06, 0.17, 0.09, gripMat, 0, -0.13, s.len * 0.1).rotation.x = 0.32; // empunhadura
  const magazine = part(0.06, s.mag, 0.1, id === 'akm' ? accent : body, 0, -0.08 - s.mag / 2, -s.len * 0.12);
  magazine.rotation.x = id === 'akm' ? 0.34 : 0.1; // AKM: carregador curvo inclinado
  part(0.085, 0.045, s.len * 0.4, accent, 0, 0.085, -s.len * 0.1); // trilho/faixa colorida
  if (id === 'awm') {
    part(0.05, 0.05, 0.3, body, 0, 0.15, -s.len * 0.12); // luneta
    const bipodL = part(0.03, 0.3, 0.03, body, -0.09, -0.16, -s.len * 0.52);
    bipodL.rotation.z = 0.4;
    const bipodR = part(0.03, 0.3, 0.03, body, 0.09, -0.16, -s.len * 0.52);
    bipodR.rotation.z = -0.4;
  }
  // alavanca (bolt) da AWM — anima a cada tiro
  let bolt: THREE.Group | null = null;
  if (id === 'awm') {
    bolt = new THREE.Group();
    bolt.position.set(0.055, 0.03, s.len * 0.08);
    const arm = new THREE.Mesh(_boxGeo, body);
    arm.scale.set(0.1, 0.03, 0.03);
    arm.position.x = 0.05;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), accent);
    knob.position.x = 0.11;
    bolt.add(arm, knob);
    group.add(bolt);
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.035, -s.len * 0.34 - s.barrel - 0.03);
  group.add(muzzle);
  const flash = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.34, 7),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, depthWrite: false })
  );
  flash.rotation.x = -Math.PI / 2;
  flash.position.copy(muzzle.position);
  flash.position.z -= 0.14;
  flash.visible = false;
  group.add(flash);
  if (view === 'first') group.scale.setScalar(1.12); // 1ª pessoa um pouco maior
  return { group, muzzle, magazine, bolt, flash, length: s.len + s.barrel };
}

export const WEAPON_ANIMATIONS = [
  'recoil (recuo + subida do cano)',
  'reload (carregador sai, entra o novo, ferrolho)',
  'awm_bolt (puxar a alavanca da AWM após o tiro)',
  'muzzle_flash (brilho no cano)',
  'smoke (fumaça leve subindo)',
  'shell_eject (cartucho caindo e girando)',
  'equip (arma sobe ao trocar)',
] as const;

export const WEAPON_SOUND_PROFILES: Record<WeaponId, { freq: number; decay: number; impact: string }> = {
  awm: { freq: 92, decay: 0.62, impact: 'estalo metálico distante + eco' },
  m416: { freq: 210, decay: 0.16, impact: 'impacto seco em concreto' },
  akm: { freq: 165, decay: 0.22, impact: 'impacto grave em madeira/metal' },
  vector: { freq: 300, decay: 0.1, impact: 'impacto curto e rápido' },
  spas12: { freq: 120, decay: 0.34, impact: 'impacto espalhado de chumbo' },
  p18c: { freq: 260, decay: 0.12, impact: 'impacto leve' },
};

interface ShellParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: number;
  life: number;
  kind: 'shell' | 'smoke';
}

/** Animador de arma: recuo, recarregar, alavanca AWM, flash/fumaça/cartucho. */
export class WeaponAnimator {
  private recoil = 0;
  private reloadT = -1;
  private boltT = -1;
  private flashUntil = 0;
  private particles: ShellParticle[] = [];
  private shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6);
  private shellMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.8, roughness: 0.3 });
  private smokeMat = new THREE.MeshBasicMaterial({ color: 0xd8dee6, transparent: true, opacity: 0.34, depthWrite: false });

  private visual: WeaponVisual;
  private weaponId: WeaponId;
  private scene: THREE.Scene;
  constructor(visual: WeaponVisual, weaponId: WeaponId, scene: THREE.Scene) {
    this.visual = visual;
    this.weaponId = weaponId;
    this.scene = scene;
  }

  onFire(worldMuzzle: THREE.Vector3): void {
    this.recoil = this.weaponId === 'awm' ? 1 : this.weaponId === 'spas12' ? 0.8 : 0.45;
    this.flashUntil = performance.now() + 48;
    this.visual.flash.visible = true;
    this.visual.flash.rotation.z = Math.random() * Math.PI;
    if (this.weaponId === 'awm') this.boltT = 0;
    // cartucho ejetado para o lado, caindo com gravidade do jogo
    if (this.particles.length < 24) {
      const shell = new THREE.Mesh(this.shellGeo, this.shellMat);
      shell.position.copy(worldMuzzle);
      this.scene.add(shell);
      this.particles.push({
        mesh: shell,
        vel: new THREE.Vector3(1.6 + Math.random(), 2.1, 0.4),
        spin: 14 + Math.random() * 10,
        life: 0.85,
        kind: 'shell',
      });
      const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 6), this.smokeMat);
      smoke.position.copy(worldMuzzle);
      this.scene.add(smoke);
      this.particles.push({
        mesh: smoke,
        vel: new THREE.Vector3(0.15, 0.85, -0.5),
        spin: 0,
        life: 0.7,
        kind: 'smoke',
      });
    }
  }

  onReload(): void {
    this.reloadT = 0;
  }

  update(dt: number): void {
    const g = this.visual.group;
    this.recoil = damp(this.recoil, 0, 11, dt);
    g.position.z = this.recoil * 0.085;
    g.rotation.x = this.recoil * 0.11;
    if (performance.now() > this.flashUntil) this.visual.flash.visible = false;
    // troca de carregador: desce, some, volta
    if (this.reloadT >= 0) {
      this.reloadT += dt * 1.15;
      const t = this.reloadT;
      const dip = t < 0.4 ? t / 0.4 : t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
      this.visual.magazine.position.y = -0.08 - WEAPON_SILHOUETTE[this.weaponId].mag / 2 - dip * 0.34;
      this.visual.magazine.visible = dip < 0.92;
      g.rotation.x += Math.sin(Math.min(1, t) * Math.PI) * 0.22;
      if (t >= 1) {
        this.reloadT = -1;
        this.visual.magazine.visible = true;
      }
    }
    // alavanca da AWM: gira, puxa, empurra, trava
    if (this.boltT >= 0 && this.visual.bolt) {
      this.boltT += dt * 1.7;
      const t = Math.min(1, this.boltT);
      const pull = Math.sin(t * Math.PI);
      this.visual.bolt.rotation.x = pull * 1.15;
      this.visual.bolt.position.z = WEAPON_SILHOUETTE.awm.len * 0.08 + pull * 0.13;
      if (this.boltT >= 1) {
        this.boltT = -1;
        this.visual.bolt.rotation.x = 0;
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.kind === 'shell') p.vel.y -= PHYS.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin * dt;
      if (p.kind === 'smoke') p.mesh.scale.multiplyScalar(1 + dt * 2.4);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}

/* =====================================================================
 * 5. MIRAS 1–6 + AWM — visual próprio, zoom suave, equipar/trocar,
 * mira AWM coletável no chão das estruturas com brilho.
 * (Os dados de zoom/FOV continuam em protocol.ts > SCOPES.)
 * ===================================================================== */
export interface ScopeVisualSpec {
  id: ScopeId;
  reticle: 'dot' | 'cross' | 'circle' | 'mil-dot' | 'awm';
  tubeLength: number;
  lensRadius: number;
  glow: number;
}
export const SCOPE_VISUALS: ScopeVisualSpec[] = [
  { id: 'scope_1x', reticle: 'dot', tubeLength: 0.12, lensRadius: 0.032, glow: 0xffffff },
  { id: 'red_dot', reticle: 'dot', tubeLength: 0.1, lensRadius: 0.036, glow: 0xef4444 },
  { id: 'scope_2x', reticle: 'circle', tubeLength: 0.2, lensRadius: 0.04, glow: 0x22d3ee },
  { id: 'scope_3x', reticle: 'cross', tubeLength: 0.24, lensRadius: 0.044, glow: 0x22c55e },
  { id: 'scope_4x', reticle: 'mil-dot', tubeLength: 0.28, lensRadius: 0.048, glow: 0xf59e0b },
  { id: 'scope_5x', reticle: 'mil-dot', tubeLength: 0.31, lensRadius: 0.052, glow: 0xeab308 },
  { id: 'scope_6x', reticle: 'mil-dot', tubeLength: 0.34, lensRadius: 0.056, glow: 0xa855f7 },
  { id: 'scope_thermal', reticle: 'circle', tubeLength: 0.34, lensRadius: 0.056, glow: 0xff2e88 },
  { id: 'scope_awm', reticle: 'awm', tubeLength: 0.42, lensRadius: 0.062, glow: 0xef4444 },
];

/** Desenha a retícula da mira num canvas (HUD/overlay). */
export function drawReticle(ctx: CanvasRenderingContext2D, size: number, spec: ScopeVisualSpec): void {
  const c = size / 2;
  const color = `#${spec.glow.toString(16).padStart(6, '0')}`;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.006);
  if (spec.reticle === 'dot') {
    ctx.beginPath();
    ctx.arc(c, c, size * 0.012, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c, c, size * 0.09, 0, 7);
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  // cruz com abertura central (não tampa o alvo)
  const gap = size * 0.035;
  const arm = size * 0.42;
  ctx.beginPath();
  ctx.moveTo(c - arm, c); ctx.lineTo(c - gap, c);
  ctx.moveTo(c + gap, c); ctx.lineTo(c + arm, c);
  ctx.moveTo(c, c - arm); ctx.lineTo(c, c - gap);
  ctx.moveTo(c, c + gap); ctx.lineTo(c, c + arm);
  ctx.stroke();
  if (spec.reticle === 'circle' || spec.reticle === 'awm') {
    ctx.beginPath();
    ctx.arc(c, c, size * (spec.reticle === 'awm' ? 0.21 : 0.16), 0, 7);
    ctx.stroke();
  }
  if (spec.reticle === 'mil-dot' || spec.reticle === 'awm') {
    for (let i = 1; i <= 4; i++) {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + s * i * size * 0.075, c, size * 0.008, 0, 7);
        ctx.arc(c, c + s * i * size * 0.075, size * 0.008, 0, 7);
        ctx.fill();
      }
    }
    // marcas de queda do projétil abaixo do centro
    ctx.font = `bold ${Math.round(size * 0.035)}px Arial`;
    ctx.textAlign = 'left';
    ctx.fillText('100', c + size * 0.03, c + size * 0.16);
    ctx.fillText('200', c + size * 0.03, c + size * 0.24);
  }
  ctx.beginPath();
  ctx.arc(c, c, size * 0.007, 0, 7);
  ctx.fill();
}

/** Zoom suave: FOV atual -> FOV da mira sem tranco nem tremida. */
export function smoothScopeFov(currentFov: number, targetFov: number, dt: number, aiming: boolean): number {
  return damp(currentFov, targetFov, aiming ? 13 : 10, dt);
}

/**
 * Lógica de equipar/trocar mira: mira AWM só vai na AWM; miras 1–6
 * vão em rifle/SMG/espingarda; pistola aceita 1x/red dot. Trocar
 * devolve a mira antiga para a mochila (não some item).
 */
export function canEquipScope(weaponId: WeaponId, scopeId: ScopeId): boolean {
  if (scopeId === 'scope_awm') return weaponId === 'awm';
  if (weaponId === 'awm') return scopeId === 'scope_6x' || scopeId === 'scope_thermal';
  if (weaponId === 'p18c') return scopeId === 'scope_1x' || scopeId === 'red_dot';
  return true;
}
export function equipScope(
  weaponId: WeaponId,
  current: ScopeId | null,
  next: ScopeId
): { equipped: ScopeId | null; returnedToBag: ScopeId | null; ok: boolean } {
  if (!canEquipScope(weaponId, next)) return { equipped: current, returnedToBag: null, ok: false };
  return { equipped: next, returnedToBag: current, ok: true };
}

/** Mira AWM coletável: tubo longo + lente brilhando + anel de luz. */
export function buildAwmScopeLoot(): THREE.Group {
  const g = new THREE.Group();
  const spec = SCOPE_VISUALS.find((s) => s.id === 'scope_awm')!;
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.lensRadius, spec.lensRadius * 0.82, spec.tubeLength, 12),
    new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.35, metalness: 0.6 })
  );
  tube.rotation.z = Math.PI / 2;
  tube.position.y = 0.22;
  tube.castShadow = true;
  g.add(tube);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(spec.lensRadius * 0.92, 16),
    new THREE.MeshBasicMaterial({ color: 0xff5566 })
  );
  lens.rotation.y = -Math.PI / 2;
  lens.position.set(-spec.tubeLength / 2 - 0.005, 0.22, 0);
  g.add(lens);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.46, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.name = 'awm-scope-glow-ring';
  g.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.2, 1.7, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff8896, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 0.95;
  g.add(beam);
  g.userData.scopeId = 'scope_awm';
  return g;
}

/* =====================================================================
 * 6. GELO — translúcido com reflexo/refração leve, rachaduras,
 * partículas de neve/cristais, derretimento nas bordas e atrito baixo.
 * O gelo continua bloqueando tiro e escorregando (PHYS.iceFriction).
 * ===================================================================== */
let iceCrackTex: THREE.CanvasTexture | null = null;
export function iceCrackTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (iceCrackTex) return iceCrackTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const rnd = seeded(99);
  ctx.fillStyle = '#bfe9ff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const g = ctx.createRadialGradient(rnd() * 256, rnd() * 256, 2, rnd() * 256, rnd() * 256, 60);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 26; i++) {
    let x = rnd() * 256;
    let y = rnd() * 256;
    ctx.lineWidth = 0.8 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      x += (rnd() - 0.5) * 72;
      y += (rnd() - 0.5) * 72;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  iceCrackTex = new THREE.CanvasTexture(c);
  iceCrackTex.wrapS = iceCrackTex.wrapT = THREE.RepeatWrapping;
  iceCrackTex.colorSpace = THREE.SRGBColorSpace;
  return iceCrackTex;
}

export function createIceMaterial(opts: { warmArea?: boolean } = {}): THREE.MeshPhysicalMaterial {
  const crackTex = iceCrackTexture();
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xaee3ff,
    ...(crackTex ? { map: crackTex } : {}),
    roughness: 0.16,
    metalness: 0,
    transparent: true,
    opacity: 0.78,
    transmission: 0.42, // refração leve (custo controlado: sem transmission pass extra em software GL)
    thickness: 0.65,
    ior: 1.31, // índice de refração do gelo
    clearcoat: 0.85, // reflexo especular na superfície
    clearcoatRoughness: 0.22,
    emissive: 0x1d5f86,
    emissiveIntensity: 0.24,
  });
  if (opts.warmArea) {
    // derretimento sutil nas bordas: alfa cai perto das bordas do UV
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `{
          vec2 edgeUv = abs(vMapUv - 0.5) * 2.0;
          float edge = max(edgeUv.x, edgeUv.y);
          gl_FragColor.a *= 1.0 - smoothstep(0.72, 1.0, edge) * 0.55;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.75, 0.93, 1.0), smoothstep(0.8, 1.0, edge) * 0.5);
        }
        #include <dithering_fragment>`
      );
    };
  }
  return mat;
}

/** Parede de gelo (barricada) com o material novo + cristais na base. */
export function buildIceWall(width = 3.2, height = 2.5, warmArea = false): THREE.Group {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.42), createIceMaterial({ warmArea }));
  wall.position.y = height / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  wall.name = 'ice-wall';
  g.add(wall);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xd6f2ff,
    roughness: 0.2,
    transparent: true,
    opacity: 0.9,
    emissive: 0x2b7fb8,
    emissiveIntensity: 0.3,
    flatShading: true,
  });
  const rnd = seeded(7);
  for (let i = 0; i < 9; i++) {
    const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.09 + rnd() * 0.1, 0.35 + rnd() * 0.55, 5), crystalMat);
    crystal.position.set(-width / 2 + rnd() * width, 0.2, (rnd() - 0.5) * 0.7);
    crystal.rotation.set((rnd() - 0.5) * 0.5, rnd() * 3, (rnd() - 0.5) * 0.5);
    g.add(crystal);
  }
  g.userData.friction = PHYS.iceFriction;
  return g;
}

/** Rajada de neve/cristais ao pisar ou quebrar o gelo (pool simples). */
export function spawnIceBurst(scene: THREE.Scene, at: THREE.Vector3, count = 16): () => void {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    pos.set([at.x, at.y, at.z], i * 3);
    vel.push(new THREE.Vector3((Math.random() - 0.5) * 3.4, Math.random() * 3.2, (Math.random() - 0.5) * 3.4));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xe8f7ff, size: 0.09, transparent: true, opacity: 0.95, depthWrite: false })
  );
  scene.add(points);
  let life = 0.75;
  return () => {
    // chamado pelo loop; retorna quando pode descartar
    life -= 1 / 60;
    const arr = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < count; i++) {
      vel[i].y -= PHYS.gravity * 0.55 * (1 / 60);
      arr[i * 3] += vel[i].x / 60;
      arr[i * 3 + 1] += vel[i].y / 60;
      arr[i * 3 + 2] += vel[i].z / 60;
    }
    geo.attributes.position.needsUpdate = true;
    if (life <= 0) {
      scene.remove(points);
      geo.dispose();
    }
  };
}

/* =====================================================================
 * 9. TERRENO — relevo com ruído natural, texturas grama/terra/
 * asfalto/neve com transição suave, vegetação instanciada, LOD por
 * distância e névoa nas bordas. (A altura oficial do mapa continua
 * em worldData.ts/groundHeightAt — aqui é o sistema visual/LOD.)
 * ===================================================================== */
function hash2(x: number, z: number): number {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function valueNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  return lerp(
    lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
    lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u),
    v
  );
}
export function fbmNoise(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}
/** Colinas e vales suaves (0 no centro jogável, sobe nas bordas). */
export function naturalRelief(x: number, z: number, mapRadius = 240): number {
  const d = Math.hypot(x, z) / mapRadius;
  const hills = (fbmNoise(x * 0.012 + 40, z * 0.012 + 9) - 0.5) * 9;
  const rim = Math.max(0, d - 0.78) * 46; // borda sobe e some na névoa
  return hills * clamp(d * 1.6, 0.25, 1) + rim;
}

export type GroundKind = 'grass' | 'dirt' | 'asphalt' | 'snow' | 'sand';
export const GROUND_COLORS: Record<GroundKind, THREE.Color> = {
  grass: new THREE.Color(0x35b84f),
  dirt: new THREE.Color(0x8a6844),
  asphalt: new THREE.Color(0x3c4148),
  snow: new THREE.Color(0xf4f9ff),
  sand: new THREE.Color(0xeed9a3),
};
/** Cor do chão com transição suave entre biomas (splat por altura/ruído). */
export function groundColorAt(x: number, z: number, height: number, out = new THREE.Color()): THREE.Color {
  const n = fbmNoise(x * 0.03 + 7, z * 0.03 + 3, 3);
  out.copy(GROUND_COLORS.grass);
  // terra onde o ruído é alto ou em encosta
  out.lerp(GROUND_COLORS.dirt, clamp((n - 0.58) * 3.2, 0, 0.85));
  // areia perto do nível da água, neve no alto
  out.lerp(GROUND_COLORS.sand, clamp((1.1 - height) * 0.8, 0, 0.9));
  out.lerp(GROUND_COLORS.snow, clamp((height - 13) / 7, 0, 1));
  return out;
}
/** Mistura asfalto da estrada com a grama na borda (transição suave). */
export function roadBlendColor(base: THREE.Color, distToRoad: number, roadHalfWidth = 3.4): THREE.Color {
  const t = clamp(1 - (distToRoad - roadHalfWidth) / 2.6, 0, 1);
  return base.clone().lerp(GROUND_COLORS.asphalt, t * t * (3 - 2 * t));
}

export interface VegetationSpot {
  x: number;
  z: number;
  scale: number;
  rot: number;
  kind: 'tree' | 'bush' | 'rock';
}
/** Vegetação instanciada: 3 InstancedMesh (árvore/arbusto/pedra). */
export function buildInstancedVegetation(spots: VegetationSpot[], groundY: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  const byKind = {
    tree: spots.filter((s) => s.kind === 'tree'),
    bush: spots.filter((s) => s.kind === 'bush'),
    rock: spots.filter((s) => s.kind === 'rock'),
  };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const fill = (mesh: THREE.InstancedMesh, list: VegetationSpot[], yOff: number) => {
    list.forEach((s, i) => {
      e.set(0, s.rot, 0);
      q.setFromEuler(e);
      m4.compose(
        new THREE.Vector3(s.x, groundY(s.x, s.z) + yOff * s.scale, s.z),
        q,
        new THREE.Vector3(s.scale, s.scale * (0.9 + (i % 5) * 0.07), s.scale)
      );
      mesh.setMatrixAt(i, m4);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  if (byKind.tree.length) {
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x7a4a2b, roughness: 1 }),
      byKind.tree.length
    );
    const crown = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.9, 4.6, 7),
      new THREE.MeshStandardMaterial({ color: 0x1f9e4d, roughness: 0.95, flatShading: true }),
      byKind.tree.length
    );
    fill(trunk, byKind.tree, 1.2);
    fill(crown, byKind.tree, 4.4);
  }
  if (byKind.bush.length) {
    fill(
      new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({ color: 0x2fbf71, roughness: 1, flatShading: true }),
        byKind.bush.length
      ),
      byKind.bush,
      0.55
    );
  }
  if (byKind.rock.length) {
    fill(
      new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1.05, 0),
        new THREE.MeshStandardMaterial({ color: 0x8d99ae, roughness: 1, flatShading: true }),
        byKind.rock.length
      ),
      byKind.rock,
      0.5
    );
  }
  return group;
}

/** LOD por distância: nível 0 perto (detalhe), 1 médio, 2 longe (some detalhe). */
export function lodLevelForDistance(distance: number): 0 | 1 | 2 {
  return distance < 70 ? 0 : distance < 160 ? 1 : 2;
}
export const LOD_PERFORMANCE = [
  { level: 0, range: '0–70 m', detail: 'tudo: sombras, detalhe miúdo, animações completas', cost: '100%' },
  { level: 1, range: '70–160 m', detail: 'sem detalhe miúdo, sombra desligada no personagem', cost: '~45%' },
  { level: 2, range: '160 m+', detail: 'só silhueta/instancing, sem sombra, pose simplificada', cost: '~15%' },
] as const;

/** Névoa das bordas: esconde o limite do mapa sem apagar o centro. */
export function edgeFog(color = 0xcfe8ff): THREE.Fog {
  return new THREE.Fog(color, 150, 430);
}

/* =====================================================================
 * 8. LOBBY — dados dos modos 2v2/3v3/4v4 e lista da sala.
 * A entrada na partida NÃO muda: os cartões chamam o mesmo
 * setTeamMode existente (duo/trio/squad = tamanho do time).
 * ===================================================================== */
export interface LobbyModeCard {
  id: 'duo' | 'trio' | 'squad';
  label: string;
  versus: string;
  teamSize: number;
  desc: string;
  accent: string;
}
export const LOBBY_MODE_CARDS: LobbyModeCard[] = [
  { id: 'duo', label: 'Dupla', versus: '2v2', teamSize: 2, desc: 'Você + 1 parceiro contra outros times de 2', accent: '#22c55e' },
  { id: 'trio', label: 'Trio', versus: '3v3', teamSize: 3, desc: 'Você + 2 parceiros contra outros times de 3', accent: '#38bdf8' },
  { id: 'squad', label: 'Esquadrão', versus: '4v4', teamSize: 4, desc: 'Você + 3 parceiros contra outros times de 4', accent: '#f59e0b' },
];
export interface LobbySeat {
  name: string;
  ready: boolean;
  isYou: boolean;
  isBot: boolean;
}
export function lobbySeats(teamSize: number, yourName: string, botNames: string[]): LobbySeat[] {
  const seats: LobbySeat[] = [{ name: yourName, ready: true, isYou: true, isBot: false }];
  for (let i = 1; i < teamSize; i++) {
    seats.push({ name: botNames[i - 1] ?? `Parceiro ${i}`, ready: i <= 1, isYou: false, isBot: true });
  }
  return seats;
}
