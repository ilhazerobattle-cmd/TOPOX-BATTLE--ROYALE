import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  DEFAULT_APPEARANCE,
  SCOPES,
  VEHICLE_SPECS,
  WEAPONS,
  type BarricadeSkinId,
  type BarricadeState,
  type CallType,
  type CharacterAppearance,
  type CharacterGlbId,
  type LootItemState,
  type ScopeId,
  type VehicleType,
  type WeaponFinish,
  type WeaponId,
} from './protocol.ts';
import { groundHeightAt, type HouseDef } from './worldData.ts';
import type { ProceduralTextureSet } from './textures.ts';
import {
  buildAwmScopeLoot,
  buildVehicleVisual,
  createIceMaterial,
  rimMaterial,
  type VehicleVisualRig,
} from './apexUpgrade.ts';

export interface BarricadeRig {
  group: THREE.Group;
  hpBarFill: THREE.Mesh;
  skin: BarricadeSkinId;
  spawnedAt: number;
}

export interface HelicopterRig {
  group: THREE.Group;
  body: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  beacon: THREE.Mesh;
}

// Avião de verdade (substitui o helicóptero reaproveitado como avião).
// O modelo GLB é o "Red Passenger Airliner" do mint.gg (CC0 1.0 — uso livre,
// sem atribuição; https://mint.gg/free-3d-models/red-passenger-airliner);
// sem ele, usa um avião procedural (fuselagem, asas, cauda, motores).
// Nos dois casos o avião tem RAMPA TRASEIRA ABERTA (estilo cargueiro /
// Blood Strike) com a pintura TOPOX, e os personagens ficam em fila
// na rampa durante a fase 'plane'.
export interface AirplaneRamp {
  tailZ: number; // z local da traseira (onde a rampa começa)
  topY: number; // y local do piso da rampa na traseira
  endZ: number; // z local da ponta da rampa (atrás da cauda)
  endY: number; // y local do piso da rampa na ponta
}
export interface AirplaneRig {
  group: THREE.Group;
  body: THREE.Group;
  beacon: THREE.Mesh;
  glb?: boolean;
  ramp: AirplaneRamp;
}

export interface AirdropRig {
  group: THREE.Group;
  crate: THREE.Group;
  parachute: THREE.Group;
  flareBeam: THREE.Mesh;
  flareRing: THREE.Mesh;
}

export interface VehicleRig {
  group: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Group[]; // [FL, FR, RL, RR] (moto: [dianteira, traseira])
  frontSteerPivots: THREE.Group[]; // [FL, FR]
  brakeLights: THREE.MeshStandardMaterial;
  hpBarFill: THREE.Mesh;
  glb?: boolean;
  glbClone?: THREE.Group;
}

export interface CharacterRig {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  weaponAnchor: THREE.Group;
  muzzleFlash: THREE.Mesh;
  geloProp: THREE.Mesh;
  parachute: THREE.Group;
  shadowPlane: THREE.Mesh;
  nameSprite?: THREE.Sprite;
  nameCanvas?: HTMLCanvasElement;
  nameCtx?: CanvasRenderingContext2D;
  nameTex?: THREE.CanvasTexture;
  lastLabelKey?: string;
  currentWeaponId: WeaponId;
  currentFinish: WeaponFinish;
  currentScopeId: ScopeId; // mira equipada na arma do boneco
  pose: 'combat' | 'lobby';
  walkPhase: number;
  lastStepPhase: number;
  geloAnimUntil: number;
  parachuteScale: number;
  // --- Personagem GLB do GitHub (Rogue.glb, KayKit Adventurers, CC0) —
  // quando presente, o corpo visual é o modelo GLB com esqueleto KayKit
  // Rig_Medium; os pivôs procedurais acima continuam existindo
  // (escondidos) e o engine anima o GLB por cima deles.
  glb?: boolean;
  glbClone?: THREE.Group;
  glbMixer?: THREE.AnimationMixer;
  glbActions?: Record<string, THREE.AnimationAction>;
  glbCurrentClip?: string;
  glbBones?: {
    hips: THREE.Bone;
    spine: THREE.Bone;
    head: THREE.Bone;
    armL: THREE.Bone;
    armR: THREE.Bone;
    legL: THREE.Bone;
    legR: THREE.Bone;
    kneeL: THREE.Bone;
    kneeR: THREE.Bone;
    handL: THREE.Bone;
    handR: THREE.Bone;
  };
  glbBlend?: { crouch: number; aim: number; air: number; slide: number; swim: number; para: number; drive: number };
  /** 'kaykit' = esqueleto KayKit (Rogue/Bárbaro/Mago); 'human' = rig
   *  MakeHuman (humano realista); 'vinish' = rig vinish.dev (17 ossos,
   *  Paraquedista/Médica — os sinais dos offsets de pose mudam). */
  glbKind?: 'kaykit' | 'human' | 'vinish';
  /** Mira procedural do humano (0..1): o humano não tem clip de mira. */
  glbHumanAim?: number;
  /** Posição de repouso do quadril (local, espaço do pai) — base do
   *  abaixamento de agachar e do reset anti-acúmulo (ver abaixo). */
  glbHipsBase?: THREE.Vector3;
  /** Direção "para cima" do quadril no espaço do pai (normalizada da
   *  posição de repouso): (0,1,0) no KayKit e no vinish, (0,0,1) no
   *  humano (o Root do MakeHuman gira -90° em X, então a altura fica
   *  no Z local). */
  glbHipsUp?: THREE.Vector3;
  /** Quaternions locais de repouso dos ossos que recebem offsets
   *  procedurais. Os clips do vsim (humano sem as animações Mixamo)
   *  são esparsos (2 keyframes) e o mixer nem sempre reescreve o osso
   *  — sem o reset, os offsets acumulam a cada frame (quadril afunda,
   *  braços sobem). O repouso é restaurado antes do mixer.update.
   *  O vinish também precisa do reset: o clip Idle não anima os
   *  joelhos (LowerLeg_L/R) — sem ele, o agachar acumula no joelho. */
  glbRestQuat?: Record<string, THREE.Quaternion>;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      // Geometria compartilhada (cache abaixo): vive a sessão inteira e
      // NÃO pode ser descartada quando um loot/personagem sai de cena.
      if (!mesh.geometry.userData.shared) mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if (!m.userData.shared) m.dispose();
      });
    } else if (mat) {
      if (!mat.userData.shared) mat.dispose();
    }
    const sprite = obj as THREE.Sprite;
    if (sprite.isSprite && sprite.material) {
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
  });
}

// ============================================================================
// Cache de geometrias/materiais compartilhados (otimização 2026-12-09)
// ----------------------------------------------------------------------------
// Loot (até 73 itens) e armas (1 por personagem + loot) criavam uma
// geometria e um material NOVOS por peça — centenas de buffers idênticos
// na GPU. Agora peças idênticas compartilham a mesma geometria/material.
// Geometria/material compartilhado é só leitura (nunca sofre mutação por
// instância), e disposeObject3D pula tudo marcado com userData.shared.
// ============================================================================

const _sharedGeoCache = new Map<string, THREE.BufferGeometry>();
const _sharedMatCache = new Map<string, THREE.Material>();

function sharedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let geo = _sharedGeoCache.get(key) as T | undefined;
  if (!geo) {
    geo = make();
    geo.userData.shared = true;
    _sharedGeoCache.set(key, geo);
  }
  return geo;
}

function sharedMat<T extends THREE.Material>(key: string, make: () => T): T {
  let mat = _sharedMatCache.get(key) as T | undefined;
  if (!mat) {
    mat = make();
    mat.userData.shared = true;
    _sharedMatCache.set(key, mat);
  }
  return mat;
}

// ============================================================================
// Personagem GLB do GitHub — Rogue_Hooded.glb (KayKit Character Pack:
// Adventurers) — NOVO personagem (2026-12-09), substitui o Knight: o
// Gilberto pediu a troca várias vezes e o Knight nunca apareceu para ele
// (o knight.glb não tinha sido subido no GitHub, e a falha era silenciosa).
// Fonte: KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 (GitHub),
// personagem "Rogue_Hooded" — licença CC0 1.0 (domínio público, uso
// comercial livre, sem atribuição obrigatória). Visual BEM diferente do
// Knight: capuz escuro cobrindo a cabeça (sem rosto à mostra), capa
// escura, roupa de couro/tecido escuro com cinto e botas — um operador
// furtivo, estilo battle royale, nada de capacete com crista nem capa
// vermelha. Esqueleto KayKit "Rig_Medium" (41 ossos: hips/spine/chest/
// head, upperarm.l/.r, hand.l/.r, handslot.l/.r, upperleg, lowerleg, foot,
// toes) — O MESMO do Knight, por isso a troca é direta: mesmos ossos e
// mesmas ~76 animações embutidas (Idle, Walking_A/B, Running_A/B,
// 1H_Ranged_Aiming, 1H_Ranged_Shooting, Jump_Start, Jump_Full_Short,
// Dodge_Forward, Cheer, Death_A, Hit_A...). O arquivo (3,6 MB) vive em
// public/rogue-hooded.glb e é servido pelo próprio servidor do jogo.
// Medido no harness Node (GLTFLoader real): altura total ~2,25 m no modelo,
// quadril a 0,41 m (igual ao Knight), olha para +Z (dedos dos pés em +Z) —
// por isso o clone gira Math.PI e usa escala 0,85 (altura final ~1,9 m,
// igual à do Knight). As cores originais são mantidas. As armas do pacote
// (adagas, bestas, arremessáveis) são escondidas; ficam só capuz e capa.
// SE O ARQUIVO FALTAR NO GITHUB (404), a falha agora é ALTA: console.error
// + flag isRogueGlbFailed() que o lobby mostra na tela ("Personagem novo
// não carregou — suba o rogue-hooded.glb"). Sem o arquivo, o personagem
// NÃO muda — o upload do .glb é obrigatório.
// Nomes dos ossos: o GLTFLoader tira o '.' — 'upperarm.l' vira 'upperarml'.
// Sinais de rotação medidos no harness (pose Idle): braço para frente =
// rotateX(+), perna para frente = rotateX(-), joelho dobra = rotateX(+),
// coluna para frente = rotateX(+).
// ============================================================================

const ROGUE_SCALE = 0.85;

// ============================================================================
// Modelos 3D de personagem do GitHub (2026-12-09, designs implantados) —
// KayKit/MakeHuman são CC0 1.0 (domínio público, sem atribuição); os
// vinish.dev (2026-12-10) são CC BY 4.0 (crédito no rodapé do lobby):
//  - 'rogue' (personagem dos bots até 10/12/2026; fora do Operador e
//    dos bots desde 11/12/2026 — pedido do Gilberto, só os 3 humanos):
//    Rogue_Hooded.glb, KayKit Character Pack Adventures
//    (KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0), 3,6 MB,
//    41 ossos Rig_Medium, ~76 animações, escala 0,85 (~1,91 m).
//  - 'human' (NOVO — humano REALISTA, pedido do Gilberto 19:05/19:08, NÃO
//    é cartoon nem bloco/Minecraft): man.glb do vsim
//    (kunalkushwaha/vsim, packages/assets/library/man.glb), 2,9 MB —
//    humano realista gerado com MakeHuman / MPFB 2 (makehumancommunity.org,
//    saída CC0), homem de terno tático preto pintado na textura ("young_
//    caucasian_male_special_suit"), rosto real com cabelo, 53 ossos,
//    1,99 m, clips idle/walk/run/wave (o walk é mocap real CMU). NÃO tem
//    clips de mira/tiro/agachar/pulo — a mira é procedural (ver
//    updateGlbCharacterPose) e o resto usa os offsets do KayKit com o
//    sinal da coluna invertido (medido no harness Node). Escala 0,95.
//  - 'barbarian': Barbarian.glb, mesmo pacote KayKit (CC0), mesmo esqueleto
//    e 76 animações do Rogue, escala 0,85 (~1,86 m). Chapéu com chifres e
//    capa mantidos; machados/escudo/caneca escondidos.
//  - 'mage': Mage.glb, mesmo pacote KayKit (CC0), mesmo esqueleto e 76
//    animações, escala 0,85 (~1,87 m). Chapéu de mago e capa mantidos;
//    varinha/cajado/livro escondidos.
//  - 'paratrooper' (PADRÃO desde 10/12/2026 — escolha do Gilberto na
//    prévia): "Paratrooper" by vinish.dev
//    (https://vinish.dev/free-3d-models/soldiers, paratrooper.glb,
//    CC BY 4.0 — crédito na tela de créditos do jogo), homem 1,83 m,
//    camuflagem de campo, capacete + óculos, mochila de paraquedas +
//    reserva no peito, 17 ossos, 15-17 mil triângulos, clips Idle/Walk/
//    Run (0 NaN nos tracks). Mira/agachar/atirar são procedurais (ver
//    updateGlbCharacterPose) — o rig vinish tem os quadros locais sem
//    torção: coluna/pernas/joelhos com o mesmo sinal do KayKit, mas o
//    braço é INVERTIDO (braço para frente = rotateX(-), medido no
//    harness Node). Escala 1,0 (~1,85 m no jogo).
//  - 'medic' (segunda opção, escolha do Gilberto na prévia): "Combat
//    Medic" by vinish.dev (mesma página/pacote, combat-medic.glb,
//    CC BY 4.0), mulher 1,67 m, camuflagem de campo, braçadeiras
//    brancas, capacete, mochila e bolsa médica listrada, mesmo rig
//    de 17 ossos e mesmos clips Idle/Walk/Run do Paraquedista (0 NaN).
//    Escala 1,0 (~1,70 m no jogo).
//  - 'infantry' (terceira opção, enviado pelo Gilberto em 10/12/2026):
//    "Infantry Soldier" by vinish.dev (mesma página/pacote,
//    infantry-soldier.glb, CC BY 4.0), homem 1,83 m, uniforme de
//    infantaria, mesmo rig de 17 ossos e mesmos clips Idle/Walk/Run
//    (0 NaN). Mira/agachar/atirar são procedurais, igual aos outros
//    vinish. Escala 1,0 (~1,85 m no jogo).
//  Todos olham para +Z no modelo (dedos dos pés / cano das armas em +Z) —
//  por isso o clone gira Math.PI. SE O ARQUIVO FALTAR (404), a falha é
//  ALTA: console.error + flag isCharacterGlbFailed(id) que o lobby mostra
//  na tela. Sem o arquivo, o personagem NÃO muda (fallback procedural).
// ============================================================================

export type CharacterGlbKind = 'kaykit' | 'human' | 'vinish';

interface CharacterGlbDef {
  file: string;
  scale: number;
  kind: CharacterGlbKind;
  /** Prefixo das partes do modelo para tintura (ex.: 'Rogue_') ou '' (sem tintura). */
  partPrefix: string;
  /** Malhas do pacote que devem ser escondidas (armas do pacote). */
  hideRegex: RegExp;
  /** Clips do modelo: nome canônico do jogo -> nome do clip no GLB. */
  clipMap: Record<string, string>;
  /** Ossos do modelo: nome canônico do jogo -> nome do osso no GLB. */
  boneMap: Record<string, string>;
}

const KAYKIT_BONES: Record<string, string> = {
  hips: 'hips', spine: 'spine', head: 'head',
  armL: 'upperarml', armR: 'upperarmr',
  legL: 'upperlegl', legR: 'upperlegr',
  kneeL: 'lowerlegl', kneeR: 'lowerlegr',
  handL: 'handl', handR: 'handr',
  footL: 'foot.l', footR: 'foot.r', chest: 'chest',
};

const KAYKIT_CLIPS: Record<string, string> = {
  Idle: 'Idle', Walking_A: 'Walking_A', Running_A: 'Running_A',
  '1H_Ranged_Aiming': '1H_Ranged_Aiming', '1H_Ranged_Shooting': '1H_Ranged_Shooting',
  Jump_Start: 'Jump_Start', Jump_Full_Short: 'Jump_Full_Short',
  Dodge_Forward: 'Dodge_Forward', Cheer: 'Cheer',
};

// Rig vinish.dev (17 ossos, quadros locais sem torção): os nomes são os
// do próprio modelo (Hips/Spine/Chest/...). Só há Idle/Walk/Run —
// mirar/atirar/agachar/pular/morrer são procedurais (ver
// updateGlbCharacterPose). Cheer não existe no modelo e cai para Idle.
const VINISH_BONES: Record<string, string> = {
  hips: 'Hips', spine: 'Spine', head: 'Head',
  armL: 'UpperArm_L', armR: 'UpperArm_R',
  legL: 'UpperLeg_L', legR: 'UpperLeg_R',
  kneeL: 'LowerLeg_L', kneeR: 'LowerLeg_R',
  handL: 'Hand_L', handR: 'Hand_R',
  footL: 'Foot_L', footR: 'Foot_R', chest: 'Chest',
};

const VINISH_CLIPS: Record<string, string> = {
  Idle: 'Idle', Walking_A: 'Walk', Running_A: 'Run', Cheer: 'Idle',
};

const CHARACTER_GLB_DEFS: Record<CharacterGlbId, CharacterGlbDef> = {
  paratrooper: {
    file: '/char-paratrooper.glb', scale: 1.0, kind: 'vinish',
    partPrefix: '', hideRegex: /(?!)/,
    clipMap: VINISH_CLIPS, boneMap: VINISH_BONES,
  },
  medic: {
    file: '/char-medic.glb', scale: 1.0, kind: 'vinish',
    partPrefix: '', hideRegex: /(?!)/,
    clipMap: VINISH_CLIPS, boneMap: VINISH_BONES,
  },
  infantry: {
    file: '/char-infantry.glb', scale: 1.0, kind: 'vinish',
    partPrefix: '', hideRegex: /(?!)/,
    clipMap: VINISH_CLIPS, boneMap: VINISH_BONES,
  },
  rogue: {
    file: '/rogue-hooded.glb', scale: ROGUE_SCALE, kind: 'kaykit',
    partPrefix: 'Rogue_', hideRegex: /sword|shield|crossbow|knife|throwable/,
    clipMap: KAYKIT_CLIPS, boneMap: KAYKIT_BONES,
  },
  barbarian: {
    file: '/char-barbarian.glb', scale: 0.85, kind: 'kaykit',
    partPrefix: '', hideRegex: /axe|shield|mug/,
    clipMap: KAYKIT_CLIPS, boneMap: KAYKIT_BONES,
  },
  mage: {
    file: '/char-mage.glb', scale: 0.85, kind: 'kaykit',
    partPrefix: '', hideRegex: /wand|staff|spellbook/,
    clipMap: KAYKIT_CLIPS, boneMap: KAYKIT_BONES,
  },
  human: {
    file: '/char-human.glb', scale: 0.95, kind: 'human',
    partPrefix: '', hideRegex: /(?!)/,
    clipMap: { Idle: 'idle', Walking_A: 'walk', Running_A: 'run', Cheer: 'wave' },
    boneMap: {
      hips: 'pelvis', spine: 'spine_01', head: 'head',
      armL: 'upperarm_l', armR: 'upperarm_r',
      legL: 'thigh_l', legR: 'thigh_r',
      kneeL: 'calf_l', kneeR: 'calf_r',
      handL: 'hand_l', handR: 'hand_r',
      footL: 'foot_l', footR: 'foot_r', chest: 'spine_02',
    },
  },
};

export interface CharacterTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  def: CharacterGlbDef;
}

const characterTemplates = new Map<CharacterGlbId, CharacterTemplate>();
const characterLoadPromises = new Map<CharacterGlbId, Promise<CharacterTemplate | null>>();
const characterLoadFailed = new Set<CharacterGlbId>();

export function isCharacterGlbReady(id: CharacterGlbId): boolean {
  return characterTemplates.has(id);
}

export function isCharacterGlbFailed(id: CharacterGlbId): boolean {
  return characterLoadFailed.has(id);
}

/** Arquivo GLB de um personagem (para a mensagem de erro do lobby). */
export function characterGlbFile(id: CharacterGlbId): string {
  return CHARACTER_GLB_DEFS[id].file;
}

export function loadCharacterGlb(id: CharacterGlbId): Promise<CharacterTemplate | null> {
  const cached = characterTemplates.get(id);
  if (cached) return Promise.resolve(cached);
  const pending = characterLoadPromises.get(id);
  if (pending) return pending;
  const def = CHARACTER_GLB_DEFS[id];
  const p = new GLTFLoader()
    .loadAsync(def.file)
    .then((g) => {
      const tpl: CharacterTemplate = { scene: g.scene, animations: g.animations, def };
      characterTemplates.set(id, tpl);
      characterLoadFailed.delete(id);
      return tpl;
    })
    .catch((err) => {
      characterLoadFailed.add(id);
      console.error(
        `[Apex] ${def.file} NÃO carregou — o personagem NÃO vai aparecer! Suba public${def.file} no GitHub e faça Manual Deploy. O jogo segue com o personagem procedural antigo.`,
        err
      );
      characterLoadPromises.delete(id);
      return null;
    });
  characterLoadPromises.set(id, p);
  return p;
}

// Compatibilidade (engine/lobby usam estes nomes para o Rogue):
export function isRogueGlbReady(): boolean {
  return isCharacterGlbReady('rogue');
}

export function isRogueGlbFailed(): boolean {
  return isCharacterGlbFailed('rogue');
}

export function loadRogueGlb(): Promise<CharacterTemplate | null> {
  return loadCharacterGlb('rogue');
}

// --- Animações realistas do humano (2026-12-09) ---
// Mixamo (Adobe) — dataset tanish434/Mixamo-Animations-Characters
// (Hugging Face, espelho da biblioteca Mixamo), clips retargetados para
// o rig MakeHuman do char-human.glb (ver retarget-mixamo.mjs, fora do
// jogo) e exportados em public/char-human-anims.glb (10 clips, ~1,4 MB):
// rifle_idle, aim, shoot, reload, crouch_idle, crouch_walk, jump, fall,
// death, dodge. Licença: termos do Mixamo (grátis para uso em jogos,
// NÃO é CC0). Sem este arquivo o humano fica só com idle/walk/run/wave
// do vsim e a mira/agachar ficam procedurais (fallback, não trava o jogo).
const HUMAN_ANIMS_FILE = '/char-human-anims.glb';
let humanAnimsClips: THREE.AnimationClip[] | null = null;
let humanAnimsPromise: Promise<THREE.AnimationClip[] | null> | null = null;
const humanAnimsFailed = new Set<string>();
const humanRigsWaiting = new Set<CharacterRig>();

export function isHumanAnimsReady(): boolean {
  return !!humanAnimsClips;
}

export function isHumanAnimsFailed(): boolean {
  return humanAnimsFailed.has(HUMAN_ANIMS_FILE);
}

export function loadHumanAnims(): Promise<THREE.AnimationClip[] | null> {
  if (humanAnimsClips) return Promise.resolve(humanAnimsClips);
  if (humanAnimsPromise) return humanAnimsPromise;
  const p = new GLTFLoader()
    .loadAsync(HUMAN_ANIMS_FILE)
    .then((g) => {
      humanAnimsClips = g.animations;
      for (const rig of humanRigsWaiting) attachHumanAnimsToRig(rig);
      humanRigsWaiting.clear();
      return humanAnimsClips;
    })
    .catch((err) => {
      humanAnimsFailed.add(HUMAN_ANIMS_FILE);
      console.error(
        `[Apex] ${HUMAN_ANIMS_FILE} NÃO carregou — o humano fica só com idle/walk/run/wave do vsim (mira/agachar procedurais). Suba public${HUMAN_ANIMS_FILE} no GitHub e faça Manual Deploy.`,
        err
      );
      humanAnimsPromise = null;
      return null;
    });
  humanAnimsPromise = p;
  return p;
}

/** Nome canônico do jogo -> clip retargetado no char-human-anims.glb.
 *  Idle vira rifle_idle (segurando o fuzil, como num shooter); walk/run
 *  continuam do vsim (não foram retargetados). */
const HUMAN_ANIMS_CLIPS: Record<string, string> = {
  Idle: 'rifle_idle',
  '1H_Ranged_Aiming': 'aim',
  '1H_Ranged_Shooting': 'shoot',
  Reload: 'reload',
  Crouch_Idle: 'crouch_idle',
  Crouch_Walk: 'crouch_walk',
  Jump_Start: 'jump',
  Jump_Full_Short: 'fall',
  Dodge_Forward: 'dodge',
  Cheer: 'wave',
  Death: 'death',
};
/** Clips que tocam 1x (não em loop). */
const HUMAN_ANIMS_ONCE = new Set(['Reload', 'Jump_Start', 'Dodge_Forward', 'Death']);

/** Acopla os clips retargetados a um rig humano já criado (o mixer é o
 *  do próprio rig). Chamado quando o char-human-anims.glb carrega. */
export function attachHumanAnimsToRig(rig: CharacterRig): boolean {
  if (!rig.glbMixer || !rig.glbActions || !humanAnimsClips) return false;
  for (const [canonical, clipName] of Object.entries(HUMAN_ANIMS_CLIPS)) {
    const clip = THREE.AnimationClip.findByName(humanAnimsClips, clipName);
    if (!clip) continue;
    const action = rig.glbMixer.clipAction(clip);
    if (HUMAN_ANIMS_ONCE.has(canonical)) action.setLoop(THREE.LoopOnce, 1);
    if (canonical === 'Death') action.clampWhenFinished = true;
    rig.glbActions[canonical] = action;
  }
  return true;
}

// Emblema de paraquedas verde/branco (arte própria, desenhada por código)
// para o peito do operador — igual ao logo verde da referência.
function makeParachuteEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.beginPath();
  ctx.moveTo(38, 128);
  ctx.arc(128, 128, 90, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#eef2f5';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(38, 128);
  ctx.arc(128, 128, 90, Math.PI, 0);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#22c55e';
  for (const x of [76, 128, 180]) {
    ctx.beginPath();
    ctx.moveTo(x - 18, 40);
    ctx.lineTo(x + 18, 40);
    ctx.lineTo(x + 6, 128);
    ctx.lineTo(x - 6, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (const x of [48, 84, 128, 172, 208]) {
    ctx.beginPath();
    ctx.moveTo(x, 124);
    ctx.lineTo(128, 208);
    ctx.stroke();
  }
  ctx.fillStyle = '#eef2f5';
  ctx.beginPath();
  ctx.arc(128, 216, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(123, 222, 10, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Frente da Blusa TOPOX — camisa de time (jersey) PRETA COM
// VERMELHO, manga curta, sem capuz, igual à imagem de referência do
// Gilberto (2026-12-09). Arte própria, desenhada por código no canvas:
// listras de garra vermelhas nas laterais, logo pequeno TOPOX
// com o "A" no peito esquerdo, coroinha vermelha no peito direito,
// emblema central grande do "A" branco com asas/chamas vermelhas e a
// palavra MESTRE em letras prateadas abaixo. O nome é MESTRE, o nível
// Mestre da Ranqueada TOPOX (nada em inglês no peito).
function drawLetterA(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, color: string, lineWidth: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.26, cy + h * 0.08);
  ctx.lineTo(cx + w * 0.26, cy + h * 0.08);
  ctx.stroke();
}

function drawCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - s, cy + s * 0.55);
  ctx.lineTo(cx - s, cy - s * 0.25);
  ctx.lineTo(cx - s * 0.45, cy + s * 0.15);
  ctx.lineTo(cx, cy - s * 0.6);
  ctx.lineTo(cx + s * 0.45, cy + s * 0.15);
  ctx.lineTo(cx + s, cy - s * 0.25);
  ctx.lineTo(cx + s, cy + s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - s, cy + s * 0.65, s * 2, s * 0.28);
}

function makeApexTextBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 640);

  // Listras de garra vermelhas nas laterais.
  ctx.fillStyle = '#dc2626';
  const claw = (x0: number, flip: number) => {
    for (let i = 0; i < 3; i++) {
      const y = 90 + i * 170;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + flip * 46, y + 26);
      ctx.lineTo(x0 + flip * 26, y + 150);
      ctx.lineTo(x0 - flip * 14, y + 96);
      ctx.closePath();
      ctx.fill();
    }
  };
  claw(6, 1);
  claw(506, -1);

  // Logo pequeno no peito esquerdo: "A" + TOPOX (BR em vermelho).
  drawLetterA(ctx, 82, 62, 52, 58, '#f8fafc', 11);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('APEX', 118, 58);
  ctx.font = '900 30px Arial, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('DROP ', 118, 92);
  const dropW = ctx.measureText('DROP ').width;
  ctx.fillStyle = '#ef4444';
  ctx.fillText('BR', 118 + dropW, 92);

  // Coroinha vermelha no peito direito.
  drawCrown(ctx, 428, 62, 30, '#dc2626');

  // Asas/chamas vermelhas atrás do "A" central (penas em camadas).
  const wing = (flip: number) => {
    const reds = ['#b91c1c', '#dc2626', '#ef4444'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = reds[i];
      const spread = 62 + i * 34;
      const lift = -58 - i * 26;
      ctx.beginPath();
      ctx.moveTo(256 + flip * 58, 300 + i * 34);
      ctx.lineTo(256 + flip * (150 + spread), 300 + lift);
      ctx.lineTo(256 + flip * (120 + spread), 300 + 44 + i * 30);
      ctx.closePath();
      ctx.fill();
    }
  };
  wing(-1);
  wing(1);
  // Chamas acima do "A".
  ctx.fillStyle = '#f97316';
  for (const fx of [196, 316]) {
    ctx.beginPath();
    ctx.moveTo(fx - 12, 218);
    ctx.lineTo(fx, 168);
    ctx.lineTo(fx + 12, 218);
    ctx.closePath();
    ctx.fill();
  }

  // Emblema central: "A" branco grande.
  drawLetterA(ctx, 256, 300, 150, 170, '#f8fafc', 30);

  // MESTRE em letras prateadas grandes.
  const grad = ctx.createLinearGradient(0, 420, 0, 500);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(1, '#94a3b8');
  ctx.font = '900 76px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('MESTRE', 256, 462);
  ctx.fillStyle = grad;
  ctx.fillText('MESTRE', 256, 462);

  // Chevron vermelho abaixo do MESTRE.
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(176, 516);
  ctx.lineTo(256, 548);
  ctx.lineTo(336, 516);
  ctx.stroke();

  // Marca d'água: "A" gigante e discreto embaixo (como na camisa).
  ctx.globalAlpha = 0.08;
  drawLetterA(ctx, 256, 600, 170, 120, '#f8fafc', 26);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}


/** Emblema do peito do Personagem Mestre: coroa vermelha + "A" branco + "TOPOX" sobre fundo escuro. */
function makeMestreEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  // Coroa vermelha no topo.
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(88, 62);
  ctx.lineTo(98, 30);
  ctx.lineTo(118, 52);
  ctx.lineTo(128, 24);
  ctx.lineTo(138, 52);
  ctx.lineTo(158, 30);
  ctx.lineTo(168, 62);
  ctx.closePath();
  ctx.fill();
  // "A" branco com asas vermelhas.
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(48, 150);
  ctx.lineTo(96, 92);
  ctx.lineTo(128, 122);
  ctx.lineTo(160, 92);
  ctx.lineTo(208, 150);
  ctx.lineTo(168, 150);
  ctx.lineTo(128, 118);
  ctx.lineTo(88, 150);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(128, 84);
  ctx.lineTo(168, 152);
  ctx.lineTo(146, 152);
  ctx.lineTo(128, 116);
  ctx.lineTo(110, 152);
  ctx.lineTo(88, 152);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(118, 132);
  ctx.lineTo(138, 132);
  ctx.lineTo(134, 152);
  ctx.lineTo(122, 152);
  ctx.closePath();
  ctx.fill();
  // Texto TOPOX.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px "Chakra Petch", "Arial Black", sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#450a0a';
  ctx.strokeText('APEX', 128, 182);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('APEX', 128, 182);
  ctx.font = '900 30px "Chakra Petch", "Arial Black", sans-serif';
  ctx.strokeText('DROP BR', 128, 216);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('DROP BR', 128, 216);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Rosto de caveira do Personagem Mestre: crânio ósseo, órbitas e dentes escuros. Os olhos vermelhos brilhantes são esferas separadas. */
function makeSkullFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  // Crânio.
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath();
  ctx.ellipse(128, 108, 82, 88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(92, 160, 72, 52);
  // Rachaduras.
  ctx.strokeStyle = 'rgba(60,50,40,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(150, 30);
  ctx.lineTo(140, 70);
  ctx.lineTo(155, 105);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(80, 120);
  ctx.lineTo(100, 140);
  ctx.stroke();
  // Órbitas escuras.
  ctx.fillStyle = '#0a0a0a';
  ctx.beginPath();
  ctx.ellipse(94, 104, 26, 32, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(162, 104, 26, 32, 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Nariz.
  ctx.beginPath();
  ctx.moveTo(128, 132);
  ctx.lineTo(114, 162);
  ctx.lineTo(142, 162);
  ctx.closePath();
  ctx.fill();
  // Dentes.
  ctx.strokeStyle = '#3f3a30';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const x = 100 + i * 14;
    ctx.beginPath();
    ctx.moveTo(x, 168);
    ctx.lineTo(x, 206);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(92, 168);
  ctx.lineTo(164, 168);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Textura do velame do Paraquedas Mestre: preto com rasgos vermelhos, "A" branco e "TOPOX". */
function makeMestreParachuteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b0b0f';
  ctx.fillRect(0, 0, 512, 256);
  // Rasgos vermelhos diagonais.
  ctx.fillStyle = '#dc2626';
  for (const [x, w] of [[40, 26], [120, 18], [360, 22], [440, 30]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + w, 0);
    ctx.lineTo(x + w - 60, 256);
    ctx.lineTo(x - 60, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(220,38,38,0.35)';
  ctx.beginPath();
  ctx.moveTo(200, 0);
  ctx.lineTo(230, 0);
  ctx.lineTo(190, 256);
  ctx.lineTo(160, 256);
  ctx.closePath();
  ctx.fill();
  // "A" branco central.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(256, 42);
  ctx.lineTo(306, 138);
  ctx.lineTo(282, 138);
  ctx.lineTo(256, 92);
  ctx.lineTo(230, 138);
  ctx.lineTo(206, 138);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(246, 118);
  ctx.lineTo(266, 118);
  ctx.lineTo(262, 138);
  ctx.lineTo(250, 138);
  ctx.closePath();
  ctx.fill();
  // Texto.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 52px "Chakra Petch", "Arial Black", sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#450a0a';
  ctx.strokeText('APEX', 256, 178);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('APEX', 256, 178);
  ctx.font = '900 44px "Chakra Petch", "Arial Black", sans-serif';
  ctx.strokeText('DROP BR', 256, 222);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('DROP BR', 256, 222);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}


function glbBoneOf(root: THREE.Object3D, name: string): THREE.Bone | null {
  return (root.getObjectByName(name) as THREE.Bone | undefined) || null;
}

/**
 * Acopla o GLB do personagem escolhido a um rig procedural já criado:
 * esconde as malhas do corpo procedural (os pivôs continuam animando,
 * escondidos), clona o GLB, esconde as armas do pacote e prende a arma do
 * jogo na mão direita do esqueleto. O modelo vem de
 * appearanceInput.characterGlb ('paratrooper' padrão desde 10/12/2026;
 * 'medic' = Médica de Combate vinish; 'human' = humano realista
 * MakeHuman; 'barbarian'/'mage' = KayKit). Retorna false se o template
 * ainda não carregou (o jogo segue procedural).
 */
/** True se `obj` é `ancestor` ou está dentro dele (sobe a cadeia de pais).
 * Usado ao esconder o corpo procedural: a arma e o gelo ficam presos aos
 * braços (que são filhos do torso), então não podem ser escondidos junto.
 * (2026-12-11: esta função NÃO existia — o attach do GLB quebrava com
 * `ReferenceError: isInside is not defined`, o operador sumia do lobby
 * assim que o GLB carregava e o rig procedural recém-criado vazava.) */
function isInside(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

export function attachCharacterGlb(rig: CharacterRig, appearanceInput?: Partial<CharacterAppearance>): boolean {
  const id: CharacterGlbId = appearanceInput?.characterGlb ?? 'paratrooper';
  const tpl = characterTemplates.get(id);
  if (!tpl || rig.glb) return false;
  const def = tpl.def;
  const weaponScale = 1 / def.scale;
  // Personagem Mestre (Passe Ruptura nível 30): desde 11/12/2026 o
  // visual Mestre vale para qualquer personagem — o Rogue (ceifador de
  // capuz com caveira/coroa) saiu do Operador, então o humano escolhido
  // ganha o emblema Mestre no peito + botas pretas de sola vermelha.
  const isMestre = appearanceInput?.outfitTheme === 'mestre';
  const clone = SkeletonUtils.clone(tpl.scene) as THREE.Group;
  clone.userData.glbClone = true;
  clone.scale.setScalar(def.scale);
  // Todos os modelos olham para +Z; o jogo espera -Z para frente.
  clone.rotation.y = Math.PI;

  // Esconde as armas do pacote e (só no Rogue) tinge o traje de preto,
  // como o operador da referência: moletom/capa escuros, calça escura.
  // Bárbaro/Mago/Humano mantêm as cores/textura originais do modelo.
  clone.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const n = mesh.name.toLowerCase();
      if (def.hideRegex.test(n)) {
        mesh.visible = false;
      }
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      if (!def.partPrefix) return;
      // Nome da parte: sobe nos pais até achar Rogue_Body / Rogue_Cape /
      // Rogue_Leg* / Rogue_Arm* / Rogue_Head_Hooded.
      let part = '';
      let cur: THREE.Object3D | null = o;
      const partRe = new RegExp('^' + def.partPrefix);
      while (cur) {
        if (partRe.test(cur.name)) {
          part = cur.name;
          break;
        }
        cur = cur.parent;
      }
      const mat = (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[];
      const mats = Array.isArray(mat) ? mat : [mat];
      const tint =
        part === 'Rogue_Cape' ? (isMestre ? 0x6b1013 : 0x8f959e)
        : part === 'Rogue_Body' ? (isMestre ? 0x241014 : 0x9aa0a8)
        : part === 'Rogue_LegLeft' || part === 'Rogue_LegRight' ? (isMestre ? 0x1c0a0c : 0x878d95)
        : part === 'Rogue_ArmLeft' || part === 'Rogue_ArmRight' ? (isMestre ? 0x2a0f11 : 0x959aa2)
        : part === 'Rogue_Head_Hooded' ? (isMestre ? 0x6b1013 : 0x8f959e)
        : null;
      if (tint !== null) {
        const cloned = mats.map((m) => {
          const c = m.clone();
          c.color.setHex(tint);
          // Mestre: brasa vermelha sutil na capa e no corpo (rachaduras de brasa da referência).
          if (isMestre && (part === 'Rogue_Cape' || part === 'Rogue_Body')) {
            c.emissive.setHex(0x7f1d1d);
            c.emissiveIntensity = 0.28;
          }
          return c;
        });
        mesh.material = (Array.isArray(mat) ? cloned : cloned[0]) as typeof mat;
      }
    }
  });

  const bones = {
    hips: glbBoneOf(clone, def.boneMap.hips),
    spine: glbBoneOf(clone, def.boneMap.spine),
    head: glbBoneOf(clone, def.boneMap.head),
    armL: glbBoneOf(clone, def.boneMap.armL),
    armR: glbBoneOf(clone, def.boneMap.armR),
    legL: glbBoneOf(clone, def.boneMap.legL),
    legR: glbBoneOf(clone, def.boneMap.legR),
    kneeL: glbBoneOf(clone, def.boneMap.kneeL),
    kneeR: glbBoneOf(clone, def.boneMap.kneeR),
    handL: glbBoneOf(clone, def.boneMap.handL),
    handR: glbBoneOf(clone, def.boneMap.handR),
    footL: glbBoneOf(clone, def.boneMap.footL),
    footR: glbBoneOf(clone, def.boneMap.footR),
    chest: glbBoneOf(clone, def.boneMap.chest),
  };
  const coreBones = [bones.hips, bones.spine, bones.head, bones.armL, bones.armR, bones.legL, bones.legR, bones.kneeL, bones.kneeR, bones.handL, bones.handR];
  if (coreBones.some((b) => !b)) {
    console.warn(`[Apex] ${def.file} sem os ossos esperados — personagem procedural mantido`);
    return false;
  }
  // Checado acima: todos os ossos existem.
  const b = bones as { [K in keyof typeof bones]: THREE.Bone };

  // Esconde o corpo procedural (pivôs, arma, paraquedas, gelo e nome ficam).
  for (const part of [rig.torso, rig.legL, rig.legR]) {
    part.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !isInside(o, rig.weaponAnchor) && !isInside(o, rig.geloProp)) {
        mesh.visible = false;
      }
    });
  }

  // Arma na mão direita do esqueleto. O clone tem escala def.scale, por
  // isso o anchor ganha escala 1/def.scale para a arma (construída em
  // metros) voltar ao tamanho certo. A orientação é calculada a partir da
  // orientação da mão em repouso, então a arma segue a mão em qualquer pose.
  rig.weaponAnchor.removeFromParent();
  b.handR.add(rig.weaponAnchor);
  rig.weaponAnchor.position.set(0, 0, 0);
  rig.weaponAnchor.scale.setScalar(weaponScale);
  rig.group.add(clone);

  // Acessórios do operador da referência (2026-12-09): boné preto de
  // costas, máscara preta, emblema de paraquedas verde no peito e tênis
  // brancos com detalhe verde. Presos aos ossos, seguem as animações.
  // Mestre (Passe nível 30): no Rogue (legado — fora do Operador desde
  // 11/12/2026) é caveira com olhos vermelhos brilhantes, coroa
  // vermelha no capuz, emblema TOPOX no peito e botas pretas
  // com sola vermelha; no humano realista é só o emblema no peito +
  // as botas — sem caveira/coroa, porque o humano tem rosto real.
  // Boné/máscara/tênis são SÓ do Rogue.
  if (id === 'rogue' && isMestre) {
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, emissive: 0x991b1b, emissiveIntensity: 0.55 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
    if (b.head) {
      // Caveira no rosto.
      const skull = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.16, 0.02),
        new THREE.MeshStandardMaterial({ map: makeSkullFaceTexture(), transparent: true, roughness: 0.7 })
      );
      skull.position.set(0, -0.01, 0.135);
      // Olhos vermelhos brilhantes.
      const eyeGeo = new THREE.SphereGeometry(0.02, 10, 8);
      const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
      eyeL.position.set(-0.042, 0.005, 0.15);
      const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
      eyeR.position.set(0.042, 0.005, 0.15);
      // Coroa vermelha no capuz.
      const crown = new THREE.Group();
      const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), redMat);
      crown.add(crownBase);
      for (const cx of [-0.055, 0, 0.055]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.055, 4), redMat);
        spike.position.set(cx, 0.04, 0);
        crown.add(spike);
      }
      crown.position.set(0, 0.26, 0.02);
      b.head.add(skull, eyeL, eyeR, crown);
    }
    if (b.chest) {
      const emblem = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.3),
        new THREE.MeshBasicMaterial({ map: makeMestreEmblemTexture(), transparent: true })
      );
      emblem.position.set(0, 0.06, 0.24);
      b.chest.add(emblem);
    }
    // Botas pretas com sola vermelha.
    for (const foot of [bones.footL, bones.footR]) {
      if (!foot) continue;
      const boot = new THREE.Group();
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.32), redMat);
      sole.position.set(0, -0.1, 0.05);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.28), darkMat);
      upper.position.set(0, -0.045, 0.04);
      boot.add(sole, upper);
      foot.add(boot);
    }
  } else if (isMestre) {
    // Mestre num humano realista (Paraquedista/Médica/Soldado de
    // Infantaria, 2026-12-11): emblema Mestre no peito + botas pretas
    // de sola vermelha. Sem caveira/coroa — o humano tem rosto real.
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, emissive: 0x991b1b, emissiveIntensity: 0.55 });
    if (b.chest) {
      const emblem = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.3),
        new THREE.MeshBasicMaterial({ map: makeMestreEmblemTexture(), transparent: true })
      );
      emblem.position.set(0, 0.06, 0.24);
      b.chest.add(emblem);
    }
    // Botas pretas com sola vermelha.
    for (const foot of [bones.footL, bones.footR]) {
      if (!foot) continue;
      const boot = new THREE.Group();
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.32), redMat);
      sole.position.set(0, -0.1, 0.05);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.28), darkMat);
      upper.position.set(0, -0.045, 0.04);
      boot.add(sole, upper);
      foot.add(boot);
    }
  } else if (id === 'rogue') {
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
    if (b.head) {
      // Boné de costas: o modelo olha para +Z, a aba fica em -Z.
      const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), darkMat);
      capDome.scale.set(1, 0.75, 1.05);
      capDome.position.set(0, 0.16, -0.01);
      const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.15), darkMat);
      capBrim.position.set(0, 0.17, -0.2);
      capBrim.rotation.x = 0.12;
      // Máscara preta na parte de baixo do rosto.
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.035), darkMat);
      mask.position.set(0, -0.04, 0.13);
      b.head.add(capDome, capBrim, mask);
    }
    if (b.chest) {
      // Blusa TOPOX (Ranqueada TOPOX — Mestre): a frente da
      // camisa de time preta/vermelha vai no peito NO LUGAR do emblema de
      // paraquedas (a camisa já tem o logo TOPOX, a coroa, o "A"
      // com asas e o MESTRE). Sem a blusa, fica o paraquedas verde.
      if (appearanceInput?.chestBadge === 'apex_text') {
        const jersey = new THREE.Mesh(
          new THREE.PlaneGeometry(0.36, 0.45),
          new THREE.MeshBasicMaterial({ map: makeApexTextBadgeTexture(), transparent: true })
        );
        jersey.position.set(0, -0.03, 0.25);
        b.chest.add(jersey);
      } else {
        const emblem = new THREE.Mesh(
          new THREE.PlaneGeometry(0.3, 0.3),
          new THREE.MeshBasicMaterial({ map: makeParachuteEmblemTexture(), transparent: true })
        );
        emblem.position.set(0, 0.06, 0.24);
        b.chest.add(emblem);
      }
    }
    // Tênis brancos nos pés.
    for (const foot of [bones.footL, bones.footR]) {
      if (!foot) continue;
      const shoe = new THREE.Group();
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.32), whiteMat);
      sole.position.set(0, -0.1, 0.05);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.28), whiteMat);
      upper.position.set(0, -0.045, 0.04);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.02, 0.2), greenMat);
      stripe.position.set(0, -0.07, 0.04);
      shoe.add(sole, upper, stripe);
      foot.add(shoe);
    }
  }

  rig.group.updateMatrixWorld(true);
  const handQ = b.handR.getWorldQuaternion(new THREE.Quaternion());
  const desired = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, 0));
  rig.weaponAnchor.quaternion.copy(handQ.invert().multiply(desired));

  // Cristal de gelo na mão esquerda (mesma compensação de escala).
  rig.geloProp.removeFromParent();
  b.handL.add(rig.geloProp);
  rig.geloProp.position.set(0, 0, 0);
  rig.geloProp.scale.setScalar(weaponScale);

  const mixer = new THREE.AnimationMixer(clone);
  const actions: Record<string, THREE.AnimationAction> = {};
  // Nomes canônicos do jogo -> nome do clip no modelo (o humano só tem
  // idle/walk/run/wave; o que falta cai para 'Idle' na pose).
  for (const [canonical, modelName] of Object.entries(def.clipMap)) {
    const clip = THREE.AnimationClip.findByName(tpl.animations, modelName);
    if (clip) actions[canonical] = mixer.clipAction(clip);
  }
  if (actions.Idle) {
    actions.Idle.play();
  }

  rig.glb = true;
  rig.glbClone = clone;
  rig.glbMixer = mixer;
  rig.glbActions = actions;
  rig.glbCurrentClip = 'Idle';
  rig.glbBones = b;
  rig.glbBlend = { crouch: 0, aim: 0, air: 0, slide: 0, swim: 0, para: 0, drive: 0 };
  rig.glbKind = def.kind;
  rig.glbHumanAim = 0;
  // Base do quadril e repouso dos ossos (anti-acúmulo do humano, ver
  // updateGlbCharacterPose). A "altura" do quadril é a própria posição
  // de repouso (KayKit: Y; humano: Z local do Root girado).
  rig.glbHipsBase = b.hips.position.clone();
  rig.glbHipsUp = b.hips.position.clone().normalize();
  rig.glbRestQuat = {
    hips: b.hips.quaternion.clone(), spine: b.spine.quaternion.clone(),
    head: b.head.quaternion.clone(), armL: b.armL.quaternion.clone(),
    armR: b.armR.quaternion.clone(), legL: b.legL.quaternion.clone(),
    legR: b.legR.quaternion.clone(), kneeL: b.kneeL.quaternion.clone(),
    kneeR: b.kneeR.quaternion.clone(),
  };
  // Humano realista: carrega as animações Mixamo (retarget) e acopla
  // quando chegarem; sem elas, fica só com idle/walk/run/wave do vsim.
  if (def.kind === 'human') {
    if (humanAnimsClips) attachHumanAnimsToRig(rig);
    else {
      humanRigsWaiting.add(rig);
      loadHumanAnims();
    }
  }
  return true;
}

/** Cria o rig procedural e, se o GLB já carregou, acopla o personagem GLB
 *  escolhido (Paraquedista padrão; Médica, Humano realista, Bárbaro e
 *  Mago no Operador; Rogue nos bots). */
export function createGlbCharacterModel(
  name: string,
  isLocal: boolean,
  isBot: boolean,
  contactShadowTex: THREE.Texture,
  appearanceInput?: Partial<CharacterAppearance>,
  pose: 'combat' | 'lobby' = 'combat',
  clanTag?: string | null,
  clanColor?: string | null
): CharacterRig {
  const rig = createCharacterModel(name, isLocal, isBot, contactShadowTex, appearanceInput, pose, clanTag, clanColor);
  attachCharacterGlb(rig, appearanceInput);
  return rig;
}

export interface GlbPoseOpts {
  speed: number;
  crouching: boolean;
  sprinting: boolean;
  sliding: boolean;
  airborne: boolean;
  aiming: boolean;
  firing: boolean;
  /** Recarregando (humano: clip Reload retargetado do Mixamo). */
  reloading?: boolean;
  gelo: boolean;
  geloProgress: number;
  dropPhase: 'skydive' | 'parachute' | 'landed' | 'plane';
  swimming: boolean;
  /** Dirigindo: sentado no banco, mãos no volante (2026-12-11). */
  driving?: boolean;
  /** Direção do veículo (-1..1) para inclinar braços/tronco. */
  steer?: number;
  victory: boolean;
  victoryEmote: string;
  victoryT: number;
  elapsed: number;
}

/**
 * Anima o Rogue GLB (KayKit): toca o clip baked do próprio modelo
 * (Idle/Walking_A/Running_A/1H_Ranged_Aiming/1H_Ranged_Shooting/Jump/Dodge/
 * Cheer) e soma offsets procedurais nos ossos para agachar, pular,
 * deslizar, nadar, paraquedas e gelo. Sinais medidos no harness Node:
 * braço para frente = rotateX(+), perna para frente = rotateX(-), joelho
 * dobra = rotateX(+), coluna para frente = rotateX(+). Quadril em metros
 * (hips.position.y ~0,41 m em repouso).
 */
export function updateGlbCharacterPose(rig: CharacterRig, opts: GlbPoseOpts, dt: number): void {
  if (!rig.glb || !rig.glbMixer || !rig.glbActions || !rig.glbBones) return;
  const bones = rig.glbBones;
  const blend = rig.glbBlend || (rig.glbBlend = { crouch: 0, aim: 0, air: 0, slide: 0, swim: 0, para: 0, drive: 0 });
  const damp = (v: number, target: number) => THREE.MathUtils.damp(v, target, 10, dt);

  // --- escolha do clip (clips baked do KayKit) ---
  let clip = 'Idle';
  let timeScale = 1;
  if (opts.driving) {
    clip = 'Idle';
  } else if (opts.victory) {
    clip = 'Cheer';
  } else if (opts.dropPhase === 'skydive' || opts.dropPhase === 'parachute') {
    clip = 'Jump_Full_Short';
    timeScale = 0.8;
  } else if (opts.swimming) {
    clip = 'Walking_A';
    timeScale = 0.7;
  } else if (opts.sliding) {
    clip = 'Dodge_Forward';
    timeScale = 1.4;
  } else if (opts.airborne) {
    clip = 'Jump_Start';
    timeScale = 0.9;
  } else if (opts.reloading && rig.glbActions.Reload) {
    // Humano: clip Reload retargetado (Mixamo). KayKit não tem Reload.
    clip = 'Reload';
    timeScale = 1;
  } else if (opts.aiming && opts.speed <= 0.35) {
    clip = opts.firing ? '1H_Ranged_Shooting' : '1H_Ranged_Aiming';
  } else if (opts.crouching && rig.glbActions.Crouch_Idle) {
    // Humano: clips de agachar retargetados (Mixamo). KayKit não tem.
    clip = opts.speed > 0.35 ? 'Crouch_Walk' : 'Crouch_Idle';
  } else if (opts.sprinting) {
    clip = 'Running_A';
    timeScale = THREE.MathUtils.clamp(opts.speed / 6, 0.8, 1.6);
  } else if (opts.speed > 0.35) {
    clip = 'Walking_A';
    timeScale = THREE.MathUtils.clamp(opts.speed / 2.4, 0.6, 1.4);
  }
  if (!rig.glbActions[clip]) clip = 'Idle';
  const action = rig.glbActions[clip];
  if (action && rig.glbCurrentClip !== clip) {
    const prev = rig.glbCurrentClip ? rig.glbActions[rig.glbCurrentClip] : undefined;
    if (prev && prev !== action) prev.fadeOut(0.18);
    action.reset().setEffectiveTimeScale(timeScale).fadeIn(0.18).play();
    rig.glbCurrentClip = clip;
  } else if (action) {
    action.setEffectiveTimeScale(timeScale);
  }
  // Humano: os clips do vsim são esparsos (2 keyframes) e o mixer nem
  // sempre reescreve o osso — sem o reset, os offsets abaixo acumulam a
  // cada frame (quadril afundando, braços subindo). Restaurar o repouso
  // antes do update garante que cada offset é aplicado 1x/frame sobre o
  // valor do clip (denso, reescrito) ou do repouso (constante). KayKit
  // tem clips densos e não precisa do reset (comportamento mantido).
  // Vinish também precisa do reset: o clip Idle não anima os joelhos
  // (LowerLeg_L/R) — sem ele, o agachar acumula no joelho a cada frame.
  if ((rig.glbKind === 'human' || rig.glbKind === 'vinish') && rig.glbHipsBase && rig.glbRestQuat) {
    bones.hips.position.copy(rig.glbHipsBase);
    const rq = rig.glbRestQuat;
    bones.hips.quaternion.copy(rq.hips);
    bones.spine.quaternion.copy(rq.spine);
    bones.head.quaternion.copy(rq.head);
    bones.armL.quaternion.copy(rq.armL);
    bones.armR.quaternion.copy(rq.armR);
    bones.legL.quaternion.copy(rq.legL);
    bones.legR.quaternion.copy(rq.legR);
    bones.kneeL.quaternion.copy(rq.kneeL);
    bones.kneeR.quaternion.copy(rq.kneeR);
  }
  rig.glbMixer.update(dt);

  // --- blends suaves (0..1) ---
  blend.drive = damp(blend.drive, opts.driving ? 1 : 0);
  blend.crouch = damp(blend.crouch, !opts.driving && (opts.crouching || opts.sliding) ? 1 : 0);
  blend.aim = damp(blend.aim, !opts.driving && opts.dropPhase === 'landed' && !opts.swimming && !opts.victory ? 1 : 0);
  blend.air = damp(blend.air, !opts.driving && opts.airborne ? 1 : 0);
  blend.slide = damp(blend.slide, !opts.driving && opts.sliding ? 1 : 0);
  blend.swim = damp(blend.swim, !opts.driving && opts.swimming ? 1 : 0);
  blend.para = damp(blend.para, !opts.driving && (opts.dropPhase === 'skydive' || opts.dropPhase === 'parachute') ? 1 : 0);
  const c = blend.crouch;
  const s = blend.slide;

  // --- offsets nos ossos (somados por cima do clip) ---
  // Humano realista (rig MakeHuman): o sinal da coluna é INVERTIDO em
  // relação ao KayKit (medido no harness Node: rotateX(+) na spine_01
  // inclina o tronco para trás, não para frente). Pernas/joelhos/braços
  // têm o mesmo sinal nos dois rigs.
  const spineSign = rig.glbKind === 'human' ? -1 : 1;
  // Vinish (17 ossos, quadros locais sem torção): coluna/pernas/joelhos
  // com o mesmo sinal do KayKit, mas o BRAÇO é invertido (medido no
  // harness Node: rotateX(+) na UpperArm joga a mão para trás, -Z).
  // armSign multiplica os rotateX de braço dos blocos abaixo.
  const armSign = rig.glbKind === 'vinish' ? -1 : 1;
  // Humano: com as animações Mixamo o clip de mira já levanta os braços;
  // sem elas, a mira é procedural (ângulos medidos no harness Node:
  // rxR 0.55 / rzR 0.15 / rxL 0.7 / rzL -0.2 deixam as duas mãos na
  // frente do peito, na altura do peito, segurando o fuzil).
  const humanAnims = rig.glbKind === 'human' && !!rig.glbActions['1H_Ranged_Aiming'];
  rig.glbHumanAim = THREE.MathUtils.damp(rig.glbHumanAim ?? 0, opts.aiming && !opts.driving ? 1 : 0, 10, dt);
  const humanAim = rig.glbKind === 'human' && !humanAnims ? rig.glbHumanAim : 0;
  if (humanAim > 0.01 && !opts.swimming && !opts.victory && opts.dropPhase === 'landed') {
    bones.armR.rotateX(0.55 * humanAim);
    bones.armL.rotateX(0.7 * humanAim);
    bones.armL.rotateZ(-0.2 * humanAim);
    bones.armR.rotateZ(0.15 * humanAim);
  }
  // Vinish: o modelo só tem Idle/Walk/Run — a mira é sempre procedural.
  // Ângulos medidos no harness Node (mesma régua do humano): mãos na
  // frente do peito, na altura do peito (esq. 0,51 m à frente, dir.
  // 0,48 m; spread 0,63 m — igual à mira procedural do humano).
  const vinishAim = rig.glbKind === 'vinish' ? rig.glbHumanAim : 0;
  if (vinishAim > 0.01 && !opts.swimming && !opts.victory && opts.dropPhase === 'landed') {
    bones.armR.rotateX(-1.15 * vinishAim);
    bones.armL.rotateX(-1.3 * vinishAim);
    bones.armL.rotateZ(-0.5 * vinishAim);
    bones.armR.rotateZ(0.45 * vinishAim);
  }
  // Humano com clip retargetado ativo: o clip já faz a pose — os offsets
  // procedurais daquele estado são pulados (senão dobram a pose).
  const isHuman = rig.glbKind === 'human';
  const crouchClip = isHuman && (rig.glbCurrentClip === 'Crouch_Idle' || rig.glbCurrentClip === 'Crouch_Walk');
  const slideClip = isHuman && rig.glbCurrentClip === 'Dodge_Forward';
  const airClip = isHuman && (rig.glbCurrentClip === 'Jump_Start' || rig.glbCurrentClip === 'Jump_Full_Short');
  const shootClip = isHuman && rig.glbCurrentClip === '1H_Ranged_Shooting';
  // Agachar / deslizar: quadril mais baixo, joelhos dobrados, coxas à frente.
  // O quadril desce ao longo de glbHipsUp (KayKit: Y; humano: Z local).
  const crouchDrop = 0.22 * c + 0.06 * s;
  if (crouchDrop > 0.001 && !crouchClip) {
    if (rig.glbHipsUp) bones.hips.position.addScaledVector(rig.glbHipsUp, -crouchDrop);
    else bones.hips.position.y -= crouchDrop;
  }
  if (c > 0.01 && !crouchClip) {
    bones.legL.rotateX(-0.7 * c);
    bones.legR.rotateX(-0.7 * c);
    bones.kneeL.rotateX(1.1 * c);
    bones.kneeR.rotateX(1.1 * c);
    bones.spine.rotateX(0.15 * c * spineSign);
    bones.head.rotateX(-0.08 * c);
  }
  if (s > 0.01 && !slideClip) {
    bones.legL.rotateX(-0.25 * s);
    bones.legR.rotateX(-0.25 * s);
    bones.kneeL.rotateX(0.35 * s);
    bones.kneeR.rotateX(0.35 * s);
    bones.spine.rotateX(0.18 * s * spineSign);
  }
  // Pulo: pernas encolhidas.
  if (blend.air > 0.01 && !airClip) {
    bones.legL.rotateX(-0.4 * blend.air);
    bones.legR.rotateX(-0.4 * blend.air);
    bones.kneeL.rotateX(0.7 * blend.air);
    bones.kneeR.rotateX(0.7 * blend.air);
  }
  // Recuo do tiro (a mira em si já vem do clip 1H_Ranged_Aiming/Shooting;
  // no humano sem animações, a mira é o bloco procedural acima).
  // Vinish: braço invertido (armSign -1).
  if (opts.firing && !shootClip) {
    bones.armR.rotateX(-0.05 * armSign);
    bones.spine.rotateX(0.04 * spineSign);
  }
  // Gelo: braço esquerdo levanta o cristal (vinish: sinal invertido).
  if (opts.gelo) {
    const raise = Math.sin(opts.geloProgress * Math.PI);
    bones.armL.rotateX(1.9 * raise * armSign);
    bones.armL.rotateZ(0.2 * raise);
  }
  // Paraquedas: braços para cima (vinish: rotateX invertido; o rotateZ
  // do braço direito também inverte, para manter a abertura simétrica).
  if (blend.para > 0.01) {
    bones.armL.rotateX(2.3 * blend.para * armSign);
    bones.armR.rotateX(2.3 * blend.para * armSign);
    bones.armL.rotateZ(0.28 * blend.para);
    bones.armR.rotateZ(0.28 * blend.para * armSign);
    bones.legL.rotateX(-0.3 * blend.para);
    bones.legR.rotateX(-0.3 * blend.para);
    bones.kneeL.rotateX(0.4 * blend.para);
    bones.kneeR.rotateX(0.4 * blend.para);
  }
  // Nado: braçada (vinish: braço invertido; pernas/coluna iguais).
  if (blend.swim > 0.01) {
    rig.walkPhase += dt * 10;
    const stroke = Math.sin(rig.walkPhase);
    bones.armL.rotateX((0.6 + stroke * 1.0) * blend.swim * armSign);
    bones.armR.rotateX((0.6 - stroke * 1.0) * blend.swim * armSign);
    bones.legL.rotateX((-0.5 + stroke * 0.35) * blend.swim);
    bones.legR.rotateX((-0.5 - stroke * 0.35) * blend.swim);
    bones.kneeL.rotateX(0.25 * blend.swim);
    bones.kneeR.rotateX(0.25 * blend.swim);
    bones.spine.rotateX(0.5 * blend.swim);
  }
  // Dirigindo (2026-12-11, pedido do Gilberto: personagem VISÍVEL no
  // carro): sentado — quadril desce, coxas para a frente, joelhos
  // dobrados, tronco levemente inclinado e as duas mãos no volante.
  // Sinais iguais aos do agachar/mira já medidos (vinish: braço
  // invertido). A direção inclina tronco/braços para o lado da curva.
  if (blend.drive > 0.01) {
    const d = blend.drive;
    const steer = THREE.MathUtils.clamp(opts.steer ?? 0, -1, 1);
    if (rig.glbHipsUp) bones.hips.position.addScaledVector(rig.glbHipsUp, -0.3 * d);
    else bones.hips.position.y -= 0.3 * d;
    bones.legL.rotateX(-1.25 * d);
    bones.legR.rotateX(-1.25 * d);
    bones.kneeL.rotateX(1.3 * d);
    bones.kneeR.rotateX(1.3 * d);
    bones.spine.rotateX(0.1 * d * spineSign);
    bones.spine.rotateZ(-steer * 0.08 * d);
    bones.head.rotateX(-0.05 * d);
    if (rig.glbKind === 'vinish') {
      bones.armL.rotateX(-1.05 * d);
      bones.armR.rotateX(-1.05 * d);
      bones.armL.rotateZ(-0.42 * d + steer * 0.18 * d);
      bones.armR.rotateZ(0.42 * d + steer * 0.18 * d);
    } else {
      bones.armL.rotateX(0.85 * d);
      bones.armR.rotateX(0.85 * d);
      bones.armL.rotateZ(-0.28 * d + steer * 0.15 * d);
      bones.armR.rotateZ(0.28 * d + steer * 0.15 * d);
    }
  }
  // Vitória: o clip Cheer já dança; só um pulinho extra no quadril.
  if (opts.victory) {
    const bounce = Math.abs(Math.sin(opts.victoryT * 5.2)) * 0.05;
    if (rig.glbHipsUp) bones.hips.position.addScaledVector(rig.glbHipsUp, -bounce);
    else bones.hips.position.y -= bounce;
  }
}

/** Descarte seguro de um rig: o GLB compartilha geometria/textura do template. */
export function disposeCharacterRig(rig: CharacterRig): void {
  if (!rig.glb || !rig.glbClone) {
    disposeObject3D(rig.group);
    return;
  }
  rig.glbMixer?.stopAllAction();
  rig.glbClone.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if ((m as THREE.MeshStandardMaterial).userData?.glbMaterialClone) {
          (m as THREE.Material).dispose();
        }
      });
    }
  });
  rig.group.remove(rig.glbClone);
  disposeObject3D(rig.group);
}

// ============================================================================
// Armas 3D do GitHub (2026-12-09) — pacote Quaternius "50-lowpoly-guns"
// via Touhid-HZ/shooter-asset-library (GitHub), licença CC0 1.0, ~62-80 KB
// cada, sem textura externa (cores por vértice/material). Um modelo real
// por arma do jogo: M416 = assaultrifle-1, AKM = assaultrifle-2, AWM =
// sniperrifle-1, SPAS-12 = shotgun-1, Vector = submachinegun-1, P18C =
// pistol-1. Medido no harness Node (GLTFLoader real): o eixo longo é X,
// cano em +X (confirmado pelas prévias do pacote), mira em cima (+Y),
// punho/carregador embaixo (-Y). O jogo aponta a arma para -Z, por isso
// o clone gira +PI/2 (+X -> -Z). A âncora fica no punho (~32% do
// comprimento a partir da coronha) e a escala normaliza o comprimento
// para o mesmo do modelo procedural (AWM 0,64 m, Vector 0,34 m, demais
// 0,48 m, P18C 0,22 m). Skins de arma (dourada, ártica etc.) continuam
// no modelo procedural — o GLB só é usado com o acabamento 'classic'
// (padrão), para a skin comprada na loja não sumir. Se o GLB falhar, o
// procedural aparece (nunca trava).
// ============================================================================

interface WeaponGlbSpec {
  file: string;
  sizeX: number; // comprimento do modelo no eixo X (m)
  minX: number; // x mínimo do modelo (traseira)
  centerY: number; // y do centro da caixa (eixo do cano)
  targetLength: number; // comprimento alvo no jogo (m)
}

const WEAPON_GLB_SPECS: Record<WeaponId, WeaponGlbSpec> = {
  m416: { file: '/weapon-rifle-m416.glb', sizeX: 3.11, minX: -0.19, centerY: 0.19, targetLength: 0.48 },
  akm: { file: '/weapon-rifle-akm.glb', sizeX: 5.42, minX: -1.6, centerY: 0.06, targetLength: 0.48 },
  awm: { file: '/weapon-sniper-awm.glb', sizeX: 7.29, minX: -2.04, centerY: -0.05, targetLength: 0.64 },
  spas12: { file: '/weapon-shotgun-spas12.glb', sizeX: 5.21, minX: -1.41, centerY: -0.05, targetLength: 0.48 },
  vector: { file: '/weapon-smg-vector.glb', sizeX: 2.77, minX: -0.5, centerY: 0.1, targetLength: 0.34 },
  p18c: { file: '/weapon-pistol-p18c.glb', sizeX: 1.82, minX: -0.34, centerY: 0.17, targetLength: 0.22 },
};

const weaponGlbTemplates = new Map<WeaponId, THREE.Group>();
let weaponGlbLoadPromise: Promise<void> | null = null;

export function isWeaponGlbReady(id: WeaponId): boolean {
  return weaponGlbTemplates.has(id);
}

export function loadWeaponGlbs(): Promise<void> {
  if (weaponGlbLoadPromise) return weaponGlbLoadPromise;
  const loader = new GLTFLoader();
  weaponGlbLoadPromise = Promise.all(
    (Object.keys(WEAPON_GLB_SPECS) as WeaponId[]).map((id) =>
      loader
        .loadAsync(WEAPON_GLB_SPECS[id].file)
        .then((g) => {
          weaponGlbTemplates.set(id, g.scene);
        })
        .catch((err) => {
          console.warn(`[Apex] arma GLB ${id} não carregou — modelo procedural mantido`, err);
        })
    )
  ).then(() => undefined);
  return weaponGlbLoadPromise;
}

/** Distância da boca do cano até a âncora (m) — posiciona o flash do tiro. */
export function weaponMuzzleDistance(weaponId: WeaponId, finish: WeaponFinish = 'classic'): number {
  if (finish === 'classic' && weaponGlbTemplates.has(weaponId)) {
    const spec = WEAPON_GLB_SPECS[weaponId];
    const anchorX = spec.minX + 0.32 * spec.sizeX;
    const scale = spec.targetLength / spec.sizeX;
    return (spec.sizeX + spec.minX - anchorX) * scale;
  }
  return 0.68; // procedural: flash fixo em -0,68 (posição antiga)
}

// Luneta/mira procedural para a arma e para o loot no chão (2026-12-09).
// Tubo ao longo de Z (frente em -Z), objetiva em sino na frente, lente com a
// cor da mira, torres de ajuste em cima/lado e base de trilho embaixo.
// O tamanho cresce com o zoom: 1x/Red Dot pequeno, AWM 8x grande com para-sol.
export function createScopeAttachmentModel(
  scopeId: ScopeId,
  weaponId: WeaponId = 'm416'
): THREE.Group {
  const g = new THREE.Group();
  const spec = SCOPES[scopeId] || SCOPES.red_dot;
  const zoom = spec.id === 'scope_awm' ? 8 : spec.id === 'scope_thermal' ? 6
    : spec.id === 'scope_6x' ? 6 : spec.id === 'scope_5x' ? 5
    : spec.id === 'scope_4x' ? 4 : spec.id === 'scope_3x' ? 3
    : spec.id === 'scope_2x' ? 2 : spec.id === 'scope_1x' ? 1 : 1.3;
  const tubeLen = weaponId === 'awm' ? 0.3 : 0.1 + zoom * 0.028;
  const tubeR = 0.02 + zoom * 0.0022;
  const accent = new THREE.Color(spec.accentHex);

  const gunmetal = sharedMat('wmat:gunmetal:scope', () => new THREE.MeshStandardMaterial({
    color: 0x26323d, metalness: 0.78, roughness: 0.28, flatShading: true,
  }));
  const lensMat = sharedMat(`wmat:scope:lens:${spec.id}`, () => new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 0.55, metalness: 0.9, roughness: 0.1,
  }));

  // Tubo principal
  const tube = new THREE.Mesh(
    sharedGeo(`scope:tube:${zoom}`, () => new THREE.CylinderGeometry(tubeR, tubeR, tubeLen, 10)),
    gunmetal
  );
  tube.rotation.x = Math.PI / 2;
  g.add(tube);

  // Objetiva em sino (frente, -Z) nas miras 4x ou maiores
  if (zoom >= 4) {
    const bell = new THREE.Mesh(
      sharedGeo(`scope:bell:${zoom}`, () => new THREE.CylinderGeometry(tubeR * 1.45, tubeR * 1.1, tubeLen * 0.22, 10)),
      gunmetal
    );
    bell.rotation.x = Math.PI / 2;
    bell.position.z = -tubeLen * 0.42;
    g.add(bell);
  }
  // Para-sol longo da AWM 8x
  if (spec.id === 'scope_awm') {
    const shade = new THREE.Mesh(
      sharedGeo('scope:shade:awm', () => new THREE.CylinderGeometry(tubeR * 1.5, tubeR * 1.5, tubeLen * 0.2, 10)),
      gunmetal
    );
    shade.rotation.x = Math.PI / 2;
    shade.position.z = -tubeLen * 0.55;
    g.add(shade);
  }

  // Lente frontal com a cor da mira
  const lens = new THREE.Mesh(
    sharedGeo(`scope:lens:${zoom}`, () => new THREE.CircleGeometry(tubeR * 0.8, 12)),
    lensMat
  );
  lens.position.z = -tubeLen * 0.5 - 0.002;
  lens.rotation.y = Math.PI;
  g.add(lens);

  // Anéis do tubo
  for (const rz of [-tubeLen * 0.28, tubeLen * 0.28]) {
    const ring = new THREE.Mesh(
      sharedGeo(`scope:ring:${zoom}`, () => new THREE.TorusGeometry(tubeR * 1.06, 0.004, 6, 14)),
      gunmetal
    );
    ring.position.z = rz;
    g.add(ring);
  }

  // Torres de ajuste (em cima + lado) nas miras 2x ou maiores
  if (zoom >= 2) {
    const turretTop = new THREE.Mesh(
      sharedGeo(`scope:turret:${zoom}`, () => new THREE.CylinderGeometry(0.011, 0.011, 0.02, 8)),
      gunmetal
    );
    turretTop.position.set(0, tubeR + 0.008, 0);
    const turretSide = new THREE.Mesh(
      sharedGeo(`scope:turret:${zoom}`, () => new THREE.CylinderGeometry(0.011, 0.011, 0.02, 8)),
      gunmetal
    );
    turretSide.rotation.z = Math.PI / 2;
    turretSide.position.set(tubeR + 0.008, 0, 0);
    g.add(turretTop, turretSide);
  }

  // Base de trilho embaixo
  const rail = new THREE.Mesh(
    sharedGeo(`scope:rail:${zoom}`, () => new THREE.BoxGeometry(0.03, 0.014, tubeLen * 0.6)),
    gunmetal
  );
  rail.position.y = -tubeR - 0.006;
  g.add(rail);

  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true;
  });
  return g;
}

export function createWeaponModel(
  weaponId: WeaponId,
  finish: WeaponFinish = 'classic',
  scopeId: ScopeId = 'red_dot'
): THREE.Group {
  // Modelo GLB real (só com acabamento clássico — skins usam o procedural).
  const glbTemplate = finish === 'classic' ? weaponGlbTemplates.get(weaponId) : undefined;
  if (glbTemplate) {
    const spec = WEAPON_GLB_SPECS[weaponId];
    const scale = spec.targetLength / spec.sizeX;
    const anchorX = spec.minX + 0.32 * spec.sizeX;
    const clone = glbTemplate.clone(true) as THREE.Group;
    clone.rotation.y = Math.PI / 2; // cano (+X) -> -Z (frente do jogo)
    clone.scale.setScalar(scale);
    clone.position.set(0, -spec.centerY * scale, anchorX * scale);
    clone.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = true;
      }
    });
    const wrapper = new THREE.Group();
    wrapper.add(clone);
    return wrapper;
  }

  const g = new THREE.Group();

  const finishMap: Record<WeaponFinish, { receiver: number; accent: number; metalness: number }> = {
    classic: { receiver: 0x26323d, accent: 0x3b4856, metalness: 0.78 },
    gold: { receiver: 0x1f242b, accent: 0xd99b26, metalness: 0.88 },
    cobalt: { receiver: 0x1e293b, accent: 0x0284c7, metalness: 0.82 },
    crimson: { receiver: 0x1f1d24, accent: 0xb91c1c, metalness: 0.8 },
    arctic: { receiver: 0xcbd5e1, accent: 0x475569, metalness: 0.55 },
    emerald: { receiver: 0x182623, accent: 0x059669, metalness: 0.84 },
    cyber: { receiver: 0x1e1b2e, accent: 0x8b5cf6, metalness: 0.86 },
    crystal: { receiver: 0x0f172a, accent: 0x22d3ee, metalness: 0.92 },
    ruptura_violet: { receiver: 0x140d26, accent: 0xa855f7, metalness: 0.95 },
    ruptura_cyan: { receiver: 0x0b192c, accent: 0x38bdf8, metalness: 0.94 },
  };
  const pal = finishMap[finish] || finishMap.classic;

  // Materiais compartilhados por acabamento (cache no topo do arquivo).
  const gunmetal = sharedMat(`wmat:${finish}:gunmetal`, () => new THREE.MeshStandardMaterial({
    color: pal.receiver,
    metalness: pal.metalness,
    roughness: 0.28,
    flatShading: true,
  }));
  const polymer = sharedMat('wmat:polymer', () => new THREE.MeshStandardMaterial({
    color: 0x15191e,
    metalness: 0.2,
    roughness: 0.68,
    flatShading: true,
  }));
  const accentColor =
    finish === 'classic'
      ? weaponId === 'akm'
        ? 0x854d27
        : weaponId === 'awm'
        ? 0x3f5a36
        : pal.accent
      : pal.accent;
  const accentMat = sharedMat(`wmat:${finish}:${weaponId}:accent`, () => new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.45,
    roughness: 0.45,
    flatShading: true,
  }));
  const railMat = sharedMat('wmat:rail', () => new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.25,
    flatShading: true,
  }));
  const opticGlass = sharedMat('wmat:optic', () => new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.5,
    metalness: 0.9,
    roughness: 0.1,
  }));

  if (weaponId === 'p18c') {
    const slide = new THREE.Mesh(sharedGeo('wgeo:p18c:slide', () => new THREE.BoxGeometry(0.048, 0.058, 0.22)), gunmetal);
    slide.position.set(0, 0.03, -0.04);
    const grip = new THREE.Mesh(sharedGeo('wgeo:p18c:grip', () => new THREE.BoxGeometry(0.042, 0.12, 0.056)), polymer);
    grip.position.set(0, -0.04, 0.03);
    grip.rotation.x = 0.22;
    const barrel = new THREE.Mesh(sharedGeo('wgeo:p18c:barrel', () => new THREE.CylinderGeometry(0.013, 0.013, 0.06, 6)), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.16);
    g.add(slide, grip, barrel);
    return g;
  }

  const length = weaponId === 'awm' ? 0.64 : weaponId === 'vector' ? 0.34 : 0.48;

  // Faceted Receiver
  const receiver = new THREE.Mesh(sharedGeo(`wgeo:${length}:receiver`, () => new THREE.BoxGeometry(0.06, 0.09, length * 0.68)), gunmetal);
  receiver.position.set(0, 0.012, -0.05);

  // Top Picatinny Rail
  const topRail = new THREE.Mesh(sharedGeo(`wgeo:${length}:topRail`, () => new THREE.BoxGeometry(0.034, 0.02, length * 0.92)), railMat);
  topRail.position.set(0, 0.062, -length * 0.24);

  // Handguard / Forend
  const handguard = new THREE.Mesh(sharedGeo(`wgeo:${length}:handguard`, () => new THREE.BoxGeometry(0.054, 0.068, length * 0.56)), accentMat);
  handguard.position.set(0, 0.015, -length * 0.58);

  // Barrel + Front Sight + Muzzle brake
  const barrel = new THREE.Mesh(
    sharedGeo(`wgeo:${length}:barrel`, () => new THREE.CylinderGeometry(0.015, 0.017, length * 0.68, 6)),
    gunmetal
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -length * 0.94);

  const frontSight = new THREE.Mesh(sharedGeo('wgeo:frontSight', () => new THREE.BoxGeometry(0.016, 0.045, 0.03)), gunmetal);
  frontSight.position.set(0, 0.055, -length * 0.92);

  const muzzle = new THREE.Mesh(sharedGeo('wgeo:muzzle', () => new THREE.CylinderGeometry(0.024, 0.021, 0.065, 6)), gunmetal);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.02, -length * 1.26);

  // Angled Tactical Stock
  const stock = new THREE.Mesh(sharedGeo('wgeo:stock', () => new THREE.BoxGeometry(0.046, 0.1, 0.25)), accentMat);
  stock.position.set(0, -0.012, 0.21);

  // Pistol Grip
  const grip = new THREE.Mesh(sharedGeo('wgeo:grip', () => new THREE.BoxGeometry(0.042, 0.115, 0.052)), polymer);
  grip.position.set(0, -0.062, 0.05);
  grip.rotation.x = 0.25;

  // Curved Faceted Magazine
  const mag = new THREE.Mesh(
    sharedGeo(`wgeo:${weaponId === 'awm' ? 'awm' : 'std'}:mag`, () => new THREE.BoxGeometry(0.038, weaponId === 'awm' ? 0.085 : 0.17, 0.064)),
    polymer
  );
  mag.position.set(0, -0.095, -0.095);
  mag.rotation.x = weaponId === 'akm' ? -0.24 : -0.14;

  // Mira equipada na arma (2026-12-09): luneta procedural no trilho superior.
  // Design inspirado nas miras do GitHub/3DAssets "Mega Weapon Pack" (Rifle
  // Scope 4x/8x — tubo com objetiva em sino, torres de ajuste e base de trilho)
  // e vinish.dev (CC BY 4.0 — Rifle Scope 33 cm, 3 torres, anéis e base):
  // tubo + objetiva + lente com a cor da mira + torres. Nada copiado — o
  // modelo é desenhado por código, no mesmo estilo das outras armas do jogo.
  // Red Dot mantém a ótica pequena de antes; miras maiores crescem com o zoom.
  const scopeParts = createScopeAttachmentModel(scopeId, weaponId);
  scopeParts.position.set(0, 0.088, -0.04);
  mag.name = 'magazine'; // animação de troca de carregador
  g.add(receiver, topRail, handguard, barrel, frontSight, muzzle, stock, grip, mag, scopeParts);
  // Melhorias 17/12: faixa colorida de silhueta (reconhecível de longe)
  // + alavanca (bolt) animável na AWM.
  const stripe = new THREE.Mesh(
    sharedGeo('wgeo:silhouetteStripe', () => new THREE.BoxGeometry(0.066, 0.028, length * 0.62)),
    accentMat
  );
  stripe.position.set(0, -0.028, -length * 0.3);
  g.add(stripe);
  if (weaponId === 'awm') {
    const bolt = new THREE.Group();
    bolt.name = 'awm-bolt';
    bolt.position.set(0.04, 0.03, 0.06);
    const boltArm = new THREE.Mesh(sharedGeo('wgeo:awmBoltArm', () => new THREE.BoxGeometry(0.09, 0.022, 0.022)), gunmetal);
    boltArm.position.x = 0.045;
    const boltKnob = new THREE.Mesh(sharedGeo('wgeo:awmBoltKnob', () => new THREE.SphereGeometry(0.028, 8, 6)), accentMat);
    boltKnob.position.x = 0.1;
    bolt.add(boltArm, boltKnob);
    g.add(bolt);
  }
  if (weaponId === 'spas12') {
    // pump da espingarda bem visível
    const pump = new THREE.Mesh(sharedGeo('wgeo:spasPump', () => new THREE.BoxGeometry(0.07, 0.07, 0.18)), accentMat);
    pump.position.set(0, -0.045, -length * 0.72);
    g.add(pump);
  }
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });
  return g;
}

export function createCharacterModel(
  name: string,
  isLocal: boolean,
  isBot: boolean,
  contactShadowTex: THREE.Texture,
  appearanceInput?: Partial<CharacterAppearance>,
  pose: 'combat' | 'lobby' = 'combat',
  clanTag?: string | null,
  clanColor?: string | null
): CharacterRig {
  const app: CharacterAppearance = { ...DEFAULT_APPEARANCE, ...appearanceInput };
  const group = new THREE.Group();

  // Melhorias 17/12: cor saturada estilo Free Fire + contorno de luz
  // (rim fresnel) para o personagem destacar do cenário.
  const suitColorSat = new THREE.Color(app.suitColor);
  const suitHsl = { h: 0, s: 0, l: 0 };
  suitColorSat.getHSL(suitHsl);
  suitColorSat.setHSL(suitHsl.h, Math.min(1, suitHsl.s * 1.45 + 0.12), suitHsl.l);
  const suitMat = rimMaterial(suitColorSat.getHex(), 0x9fdcff, 0.5);
  suitMat.flatShading = true;
  const suitDarkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(app.suitColor).multiplyScalar(0.68),
    roughness: 0.85,
    metalness: 0.08,
    flatShading: true,
  });
  const vestMat = rimMaterial(new THREE.Color(app.vestColor).getHex(), 0xffffff, 0.28);
  vestMat.flatShading = true;
  const pouchMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(app.vestColor).offsetHSL(0.01, 0.05, 0.08),
    roughness: 0.62,
    metalness: 0.16,
    flatShading: true,
  });
  const helmetMat = rimMaterial(new THREE.Color(app.helmetColor).getHex(), 0xffe9a8, 0.45);
  helmetMat.flatShading = true;
  const scarfMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(app.scarfColor),
    roughness: 0.76,
    metalness: 0.05,
    flatShading: true,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(app.gloveColor),
    roughness: 0.65,
    metalness: 0.12,
    flatShading: true,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(app.visorColor),
    metalness: 0.92,
    roughness: 0.12,
    flatShading: true,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.42,
    metalness: 0.68,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd4a17a,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
  });
  const holsterMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.48,
    metalness: 0.35,
    flatShading: true,
  });

  // Contact Shadow at bottom-center (0, 0.03, 0)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  // --- LEGS (Articulated Hip + Knee Pivot + Knee Pads + Boots + Drop-Leg Holsters) ---
  const buildLeg = (side: -1 | 1): { leg: THREE.Group; knee: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.145, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.42, 6), suitMat);
    thigh.position.y = -0.21;
    thigh.rotation.y = Math.PI / 6;

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);

    const kneePad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), darkMetalMat);
    kneePad.scale.set(1.05, 0.9, 0.75);
    kneePad.position.set(0, 0, -0.07);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.36, 6), suitDarkMat);
    shin.position.y = -0.17;
    shin.rotation.y = Math.PI / 6;

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.27), darkMetalMat);
    boot.position.set(0, -0.35, -0.04);

    knee.add(kneePad, shin, boot);
    leg.add(thigh, knee);

    if (app.holsters) {
      const thighRig = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.15), holsterMat);
      thighRig.position.set(side * 0.12, -0.2, 0.01);
      thighRig.rotation.z = side * -0.06;
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.11, 0.05, 6), darkMetalMat);
      strap.position.y = -0.2;
      leg.add(thighRig, strap);
    }

    return { leg, knee };
  };

  const builtLegL = buildLeg(-1);
  const builtLegR = buildLeg(1);
  const legL = builtLegL.leg;
  const legR = builtLegR.leg;
  const kneeL = builtLegL.knee;
  const kneeR = builtLegR.knee;

  // --- TORSO (Broad Faceted Shoulders + Plate Carrier + Pouches + Belt + Scarf) ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.84, 0);

  // Sculpted angular upper chest/waist
  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.62, 6), suitMat);
  chestCore.scale.set(1.12, 1, 0.74);
  chestCore.position.y = 0.31;
  chestCore.rotation.y = Math.PI / 6;

  // Armored Plate Carrier Front & Back
  const vestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.24, 0.46, 6), vestMat);
  vestPlate.scale.set(1.1, 1, 0.82);
  vestPlate.position.y = 0.32;
  vestPlate.rotation.y = Math.PI / 6;

  // Shoulder Armor Straps
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.28), vestMat);
    strap.position.set(s * 0.16, 0.56, 0);
    strap.rotation.z = s * -0.15;
    torso.add(strap);
  }

  // Upper Chest Admin Pouch (rectangular beveled plate facing -Z front)
  const adminPouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), pouchMat);
  adminPouch.position.set(0, 0.42, -0.225);

  // Three Vertical Tactical Magazine Pouches across stomach (facing -Z front)
  for (const px of [-0.11, 0, 0.11]) {
    const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.15, 0.08), pouchMat);
    magPouch.position.set(px, 0.24, -0.232);
    torso.add(magPouch);
  }

  // Tactical Utility Belt & Side Hip Pouches
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.09, 6), darkMetalMat);
  belt.scale.set(1.12, 1, 0.82);
  belt.position.y = 0.07;
  belt.rotation.y = Math.PI / 6;

  const sidePouchL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.14), holsterMat);
  sidePouchL.position.set(-0.27, 0.11, -0.02);
  const sidePouchR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.14), vestMat);
  sidePouchR.position.set(0.27, 0.11, -0.02);

  // Iconic Folded Neck Scarf / Bandana (collar + front V-fold facing -Z)
  const scarfCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.22, 0.13, 7), scarfMat);
  scarfCollar.position.y = 0.63;
  const scarfFold = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.15, 4), scarfMat);
  scarfFold.rotation.x = Math.PI;
  scarfFold.position.set(0, 0.56, -0.15);

  torso.add(chestCore, vestPlate, adminPouch, belt, sidePouchL, sidePouchR, scarfCollar, scarfFold);

  // Backpack (+Z Back)
  if (app.backpackStyle !== 'none') {
    const bpGroup = new THREE.Group();
    bpGroup.position.set(0, 0.34, 0.24);
    if (app.backpackStyle === 'assault') {
      const mainPack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), suitDarkMat);
      mainPack.scale.set(1.15, 1.35, 0.72);
      const subPack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), vestMat);
      subPack.position.set(0, -0.08, 0.11);
      bpGroup.add(mainPack, subPack);
    } else if (app.backpackStyle === 'radio') {
      const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.16), darkMetalMat);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.55, 5), darkMetalMat);
      antenna.position.set(0.11, 0.38, 0.02);
      bpGroup.add(radioBox, antenna);
    } else {
      const compactPack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.12), vestMat);
      bpGroup.add(compactPack);
    }
    torso.add(bpGroup);
  }

  // --- HEAD, OPEN-FRONT FACETED HELMET, GOGGLES, NVG & MASK (Front = -Z) ---
  const head = new THREE.Group();
  head.position.set(0, 0.69, 0);

  // Faceted Head Base (shifted slightly forward so face features sit proud of collar)
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.148, 1), skinMat);
  skull.scale.set(0.92, 1.04, 0.96);
  skull.position.set(0, 0.155, -0.01);
  head.add(skull);

  // Mask Style (strictly on -Z Front face)
  if (app.maskStyle === 'v_respirator') {
    // rotation.x = Math.PI with rotation.y = 0 points tip DOWN (-Y) and sharp V-ridge FORWARD (-Z)
    const vMask = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.15, 4), helmetMat);
    vMask.rotation.x = Math.PI;
    vMask.scale.set(0.96, 1, 0.92);
    vMask.position.set(0, 0.095, -0.085);

    const vRim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.042, 0.09), darkMetalMat);
    vRim.position.set(0, 0.14, -0.125);
    head.add(vMask, vRim);
  } else if (app.maskStyle === 'full_balaclava') {
    const bala = new THREE.Mesh(new THREE.IcosahedronGeometry(0.152, 1), darkMetalMat);
    bala.scale.set(0.94, 0.72, 0.98);
    bala.position.set(0, 0.115, -0.015);
    head.add(bala);
  } else {
    // Open-jaw subtle nose/chin silhouette
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.052, 0.045), skinMat);
    nose.position.set(0, 0.14, -0.155);
    head.add(nose);
  }

  // Tactical Goggles / Visor (prominently on -Z Front face, tucked under helmet brow)
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.096, 0.11), darkMetalMat);
  goggleFrame.position.set(0, 0.195, -0.125);
  const goggleLens = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.072, 0.045), visorMat);
  goggleLens.position.set(0, 0.195, -0.168);
  head.add(goggleFrame, goggleLens);

  // Helmet Variants (Open-Front so face, goggles & mask are never occluded!)
  if (app.helmetStyle === 'comms_cap') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.5),
      helmetMat
    );
    capDome.scale.set(0.96, 0.72, 1.04);
    capDome.position.set(0, 0.225, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.024, 0.14), helmetMat);
    brim.position.set(0, 0.238, -0.185);
    brim.rotation.x = 0.12;
    head.add(capDome, brim);
  } else {
    const helmetShellMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(app.helmetColor),
      roughness: 0.45,
      metalness: 0.28,
      flatShading: true,
      side: THREE.DoubleSide,
    });

    // Upper crown dome (stops at brow line so eyes/goggles stay completely visible)
    const upperDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.48),
      helmetShellMat
    );
    upperDome.scale.set(1.02, 0.92, 1.06);
    upperDome.position.set(0, 0.228, 0.005);

    // Rear & side ballistic skirt: phi covers sides (-X, +X) and back (+Z), leaving front (-Z) open!
    const rearSkirt = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.194,
        7,
        3,
        -Math.PI * 0.22,
        Math.PI * 1.44,
        Math.PI * 0.44,
        Math.PI * 0.34
      ),
      helmetShellMat
    );
    rearSkirt.scale.set(1.02, 0.92, 1.06);
    rearSkirt.position.set(0, 0.228, 0.005);

    // Crisp Front Brow Rim above the goggles (-Z)
    const browRim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.065), helmetMat);
    browRim.position.set(0, 0.242, -0.175);

    head.add(upperDome, rearSkirt, browRim);

    // Side Ear-Pro Tactical Comms Pods
    for (const s of [-1, 1]) {
      const earPod = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.105, 0.115), helmetMat);
      earPod.position.set(s * 0.185, 0.185, 0.01);
      const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.048, 6), darkMetalMat);
      earCup.rotation.z = Math.PI / 2;
      earCup.position.set(s * 0.205, 0.168, 0.01);
      head.add(earPod, earCup);
    }

    // Forehead NVG Shroud Mount (Front -Z)
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.08, 0.042), darkMetalMat);
    shroud.position.set(0, 0.278, -0.188);
    const shroudCore = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.044, 0.05), helmetMat);
    shroudCore.position.set(0, 0.278, -0.192);
    head.add(shroud, shroudCore);

    if (app.helmetStyle === 'dual_nvg') {
      for (const nx of [-0.046, 0.046]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.11, 6), darkMetalMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(nx, 0.235, -0.235);
        const glow = new THREE.Mesh(
          new THREE.CircleGeometry(0.02, 6),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        glow.position.set(nx, 0.235, -0.292);
        glow.rotation.y = Math.PI;
        head.add(tube, glow);
      }
    } else if (app.helmetStyle === 'heavy_visor') {
      const browArmor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.072, 0.11), darkMetalMat);
      browArmor.position.set(0, 0.245, -0.17);
      head.add(browArmor);
    }
  }

  // --- ARMS & TACTICAL GLOVES ---
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 0.54, 0);

    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), vestMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.28, 6), suitMat);
    upperArm.position.y = -0.16;
    const elbowPad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.078, 0), darkMetalMat);
    elbowPad.position.set(0, -0.29, 0.03);
    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.24, 6), suitDarkMat);
    foreArm.position.y = -0.4;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.105), gloveMat);
    glove.position.set(0, -0.54, -0.01);

    arm.add(shoulder, upperArm, elbowPad, foreArm, glove);
    return arm;
  };

  const armL = buildArm(-1);
  const armR = buildArm(1);

  const weaponAnchor = new THREE.Group();
  const initialWeaponId = pose === 'lobby' ? app.previewWeapon : 'm416';
  const weaponMesh = createWeaponModel(initialWeaponId, app.weaponFinish, app.scopeId ?? 'red_dot');
  weaponAnchor.add(weaponMesh);

  // Positive rotation.x swings hanging arms (-Y) FORWARD (-Z) in front of the chest!
  weaponAnchor.rotation.order = 'ZXY';
  if (pose === 'lobby') {
    // Across-chest heroic tactical stance matching the reference image (in front of chest -Z)
    armR.rotation.set(0.98, 0, -0.34);
    armL.rotation.set(1.06, 0, 0.52);
    weaponAnchor.position.set(-0.02, -0.5, -0.05);
    weaponAnchor.rotation.set(-0.7, 0.92, 0.34);
  } else {
    // Combat forward aiming stance (weapon pointing straight forward along -Z)
    armR.rotation.set(1.25, 0, -0.16);
    armL.rotation.set(1.08, 0, 0.58);
    weaponAnchor.position.set(-0.02, -0.52, -0.05);
    weaponAnchor.rotation.set(-1.25, 0.08, 0.16);
  }

  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.38, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.9,
    })
  );
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0.02, -weaponMuzzleDistance(initialWeaponId, app.weaponFinish));
  muzzleFlash.visible = false;
  weaponAnchor.add(muzzleFlash);

  const geloProp = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.75,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9,
    })
  );
  geloProp.position.set(0, -0.58, -0.07);
  geloProp.visible = false;
  armL.add(geloProp);

  armR.add(weaponAnchor);
  torso.add(head, armL, armR);
  group.add(legL, legR, torso);

  // Composite 3D Tactical Parachute Canopy + Risers + Suspension Cords
  const parachute = new THREE.Group();
  parachute.position.set(0, 1.48, 0);
  parachute.visible = false;

  // Paraquedas Mestre (Passe nível 25): velame preto/vermelho com selo
  // TOPOX. O clássico continua usando a cor do lenço (scarfColor).
  const isMestreChute = app.parachuteSkin === 'mestre';
  const canopyColor = isLocal
    ? new THREE.Color(app.scarfColor || '#f59e0b')
    : isBot
    ? new THREE.Color(app.scarfColor || '#ef4444')
    : new THREE.Color('#38bdf8');
  const canopyPrimaryMat = new THREE.MeshStandardMaterial({
    color: isMestreChute ? 0xffffff : canopyColor,
    map: isMestreChute ? makeMestreParachuteTexture() : null,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const canopyStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const canopyTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.25,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const canopyMestreBandMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.7,
    metalness: 0.08,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  // Curved arched parafoil wing canopy (wide curved dome + center gore stripes + side stabilizers)
  const canopyWing = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.44),
    canopyPrimaryMat
  );
  canopyWing.scale.set(1.25, 0.62, 0.78);
  canopyWing.position.set(0, 2.55, 0.06);
  parachute.add(canopyWing);

  // Contrasting crisp fabric stripe bands across the canopy top
  for (const sx of [-0.95, 0, 0.95]) {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 2.35),
      isMestreChute ? canopyMestreBandMat : sx === 0 ? canopyStripeMat : canopyTrimMat
    );
    band.position.set(sx, 3.85 - Math.abs(sx) * 0.2, 0.06);
    band.rotation.z = sx * -0.22;
    parachute.add(band);
  }

  // Side stabilizing wing-tip fins
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 1.55), isMestreChute ? canopyMestreBandMat : canopyTrimMat);
    fin.position.set(side * 2.48, 2.68, 0.06);
    fin.rotation.z = side * 0.24;
    parachute.add(fin);
  }

  // 4 Taut Suspension Shroud Cords from shoulder harness up to canopy corners
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const cordAnchors: [[number, number, number], [number, number, number]][] = [
    [[-0.26, 0.05, -0.06], [-1.95, 2.75, -0.78]],
    [[0.26, 0.05, -0.06], [1.95, 2.75, -0.78]],
    [[-0.26, 0.05, 0.12], [-1.95, 2.75, 0.92]],
    [[0.26, 0.05, 0.12], [1.95, 2.75, 0.92]],
  ];
  for (const [sArr, eArr] of cordAnchors) {
    const start = new THREE.Vector3(sArr[0], sArr[1], sArr[2]);
    const end = new THREE.Vector3(eArr[0], eArr[1], eArr[2]);
    const len = start.distanceTo(end);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 4), cordMat);
    cord.position.copy(start).lerp(end, 0.5);
    cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    parachute.add(cord);
  }

  // Harness chest straps
  const harnessPack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.16), canopyTrimMat);
  harnessPack.position.set(0, -0.22, 0.28);
  parachute.add(harnessPack);

  group.add(parachute);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && c !== shadowPlane && c !== muzzleFlash && c !== geloProp) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  // Floating nametag sprite for non-local players (includes optional [TAG] Clan Badge)
  let nameSprite: THREE.Sprite | undefined;
  let nameCanvas: HTMLCanvasElement | undefined;
  let nameCtx: CanvasRenderingContext2D | undefined;
  let nameTex: THREE.CanvasTexture | undefined;
  let lastLabelKey: string | undefined;
  if (!isLocal && pose === 'combat') {
    nameCanvas = document.createElement('canvas');
    nameCanvas.width = 340;
    nameCanvas.height = 56;
    nameCtx = nameCanvas.getContext('2d')!;
    drawNameplate(nameCanvas, nameCtx, name, isBot, clanTag, clanColor);
    nameTex = new THREE.CanvasTexture(nameCanvas);
    nameTex.colorSpace = THREE.SRGBColorSpace;
    lastLabelKey = `${name}|${isBot ? 1 : 0}|${clanTag || ''}|${clanColor || ''}`;
    nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: true })
    );
    nameSprite.position.set(0, 2.26, 0);
    nameSprite.scale.set(2.35, 0.4, 1);
    group.add(nameSprite);
  }

  return {
    group,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    kneeL,
    kneeR,
    weaponAnchor,
    muzzleFlash,
    geloProp,
    parachute,
    shadowPlane,
    nameSprite,
    nameCanvas,
    nameCtx,
    nameTex,
    lastLabelKey,
    currentWeaponId: initialWeaponId,
    currentFinish: app.weaponFinish,
    currentScopeId: app.scopeId ?? 'red_dot',
    pose,
    walkPhase: 0,
    lastStepPhase: 0,
    geloAnimUntil: 0,
    parachuteScale: 0,
  };
}

function drawNameplate(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  name: string,
  isBot: boolean,
  clanTag?: string | null,
  clanColor?: string | null
): void {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cleanName = name.slice(0, 16);
  const cleanTag = clanTag ? `[${clanTag.slice(0, 5)}]` : '';
  const tagAccent = clanColor || '#f59e0b';

  ctx.font = 'bold 18px "Chakra Petch", sans-serif';
  const tagWidth = cleanTag ? ctx.measureText(cleanTag).width + 14 : 0;
  ctx.font = 'bold 21px "Chakra Petch", sans-serif';
  const nameWidth = ctx.measureText(cleanName).width;
  const gap = cleanTag ? 8 : 0;
  const contentWidth = tagWidth + gap + nameWidth;
  const boxWidth = Math.min(w - 16, Math.max(150, contentWidth + 30));
  const boxX = (w - boxWidth) * 0.5;

  // Rounded dark plate
  ctx.fillStyle = 'rgba(9, 12, 16, 0.78)';
  ctx.beginPath();
  ctx.roundRect(boxX, 8, boxWidth, 40, 10);
  ctx.fill();
  ctx.strokeStyle = cleanTag ? tagAccent : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  let cursorX = (w - contentWidth) * 0.5;
  if (cleanTag) {
    ctx.fillStyle = tagAccent;
    ctx.beginPath();
    ctx.roundRect(cursorX, 14, tagWidth, 28, 6);
    ctx.fill();

    ctx.font = 'bold 17px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#090c10';
    ctx.fillText(cleanTag, cursorX + tagWidth * 0.5, 29);
    cursorX += tagWidth + gap;
  }

  ctx.font = 'bold 21px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isBot ? '#fca5a5' : '#38bdf8';
  ctx.fillText(cleanName, cursorX, 29);
}

export function updateCharacterNameplate(
  rig: CharacterRig,
  name: string,
  isBot: boolean,
  clanTag?: string | null,
  clanColor?: string | null
): void {
  if (!rig.nameSprite || !rig.nameCanvas || !rig.nameCtx || !rig.nameTex) return;
  const key = `${name}|${isBot ? 1 : 0}|${clanTag || ''}|${clanColor || ''}`;
  if (rig.lastLabelKey === key) return;
  drawNameplate(rig.nameCanvas, rig.nameCtx, name, isBot, clanTag, clanColor);
  rig.nameTex.needsUpdate = true;
  rig.lastLabelKey = key;
}

export function swapCharacterWeapon(
  rig: CharacterRig,
  weaponId: WeaponId,
  finish: WeaponFinish = rig.currentFinish,
  scopeId: ScopeId = rig.currentScopeId ?? 'red_dot',
  force = false
): void {
  if (!force && rig.currentWeaponId === weaponId && rig.currentFinish === finish && rig.currentScopeId === scopeId) return;
  rig.currentWeaponId = weaponId;
  rig.currentFinish = finish;
  rig.currentScopeId = scopeId;
  const flash = rig.muzzleFlash;
  while (rig.weaponAnchor.children.length > 0) {
    rig.weaponAnchor.remove(rig.weaponAnchor.children[0]);
  }
  const newWeapon = createWeaponModel(weaponId, finish, scopeId);
  rig.weaponAnchor.add(newWeapon);
  rig.weaponAnchor.add(flash);
  // Flash do tiro na boca do cano (o GLB tem o cano mais curto que o
  // procedural; sem isso o flash flutuaria à frente da arma).
  flash.position.z = -weaponMuzzleDistance(weaponId, finish);
}

/** Recria a arma atual do rig (usado quando os GLBs de arma carregam). */
export function refreshCharacterWeapon(rig: CharacterRig): void {
  swapCharacterWeapon(rig, rig.currentWeaponId, rig.currentFinish, rig.currentScopeId ?? 'red_dot', true);
}

// ============================================================================
// Veículos GLB do GitHub — Kenney Car Kit 3.1 (KenneyNL, CC0 1.0) e Kenney
// Starter-Kit-Racing (CC0 1.0). Carros de passeio/esportivo/caminhonete e
// SUV (~170-210 KB cada, ~2k tris, rodas separadas com nome
// wheel-front-left, wheel-back, ...). Frente do modelo em +Z (rodas
// "front" em +Z, medido no harness), igual ao veículo procedural do jogo.
// Os GLBs Kenney usam UMA textura compartilhada externa
// (Textures/colormap.png, 512², CC0, SHA-256 f3622a03...) — o arquivo
// VIVE em public/Textures/colormap.png e é OBRIGATÓRIO, senão os carros
// aparecem brancos (o GLB carrega a textura por caminho relativo).
// Mapeamento (2026-12-09): suv -> SUV Kenney, sedan -> sedã Kenney,
// sport -> sedã esportivo Kenney (com aerofólio), pickup -> caminhonete
// Kenney, jeep -> caminhão verde Racing, buggy -> moto Racing.
// ============================================================================

const VEHICLE_GLB_FILES: Record<VehicleType, string> = {
  suv: '/vehicle-suv.glb',
  sedan: '/vehicle-sedan.glb',
  buggy: '/vehicle-motorcycle.glb',
  jeep: '/vehicle-truck-green.glb',
  sport: '/vehicle-sport.glb',
  pickup: '/vehicle-pickup.glb',
};
const VEHICLE_GLB_SCALE: Record<VehicleType, number> = {
  suv: 1.6,
  sedan: 1.7,
  buggy: 1.4,
  jeep: 1.55,
  sport: 1.7,
  pickup: 1.5,
};
const VEHICLE_GLB_HP_Y: Record<VehicleType, number> = {
  suv: 2.2,
  sedan: 2.3,
  buggy: 2.2,
  jeep: 2.6,
  sport: 2.0,
  pickup: 2.1,
};

const vehicleGlbTemplates = new Map<VehicleType, THREE.Group>();
let vehicleGlbLoadPromise: Promise<void> | null = null;

export function isVehicleGlbReady(type: VehicleType): boolean {
  return vehicleGlbTemplates.has(type);
}

export function loadVehicleGlbs(): Promise<void> {
  if (vehicleGlbLoadPromise) return vehicleGlbLoadPromise;
  const loader = new GLTFLoader();
  vehicleGlbLoadPromise = Promise.all(
    (Object.keys(VEHICLE_GLB_FILES) as VehicleType[]).map((type) =>
      loader
        .loadAsync(VEHICLE_GLB_FILES[type])
        .then((g) => {
          vehicleGlbTemplates.set(type, g.scene);
        })
        .catch((err) => {
          console.warn(`[Apex] veículo GLB ${type} não carregou — modelo procedural mantido`, err);
        })
    )
  ).then(() => undefined);
  return vehicleGlbLoadPromise;
}

/** Cria o rig de veículo a partir do GLB Kenney (ou null se não carregou). */
export function createVehicleGlbModel(
  type: VehicleType,
  contactShadowTex: THREE.Texture
): VehicleRig | null {
  const template = vehicleGlbTemplates.get(type);
  if (!template) return null;
  const spec = VEHICLE_SPECS[type];
  const scale = VEHICLE_GLB_SCALE[type];
  const group = new THREE.Group();
  const chassis = new THREE.Group();
  group.add(chassis);
  const clone = template.clone(true) as THREE.Group;
  clone.userData.glbClone = true;
  clone.scale.setScalar(scale);
  chassis.add(clone);

  // Rodas: cada malha wheel-* vira pivô de direção (Y) + pivô de giro (X).
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Mesh[] = [];
  clone.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.name.toLowerCase().startsWith('wheel-')) wheelMeshes.push(mesh);
  });
  for (const mesh of wheelMeshes) {
    const pos = mesh.position.clone();
    mesh.removeFromParent();
    mesh.position.set(0, 0, 0);
    const spin = new THREE.Group();
    spin.add(mesh);
    const steer = new THREE.Group();
    steer.position.copy(pos);
    steer.add(spin);
    clone.add(steer);
    wheels.push(spin);
    if (mesh.name.toLowerCase().includes('front')) frontSteerPivots.push(steer);
  }

  // Sombra de contato + barra de vida (criadas por rig, descartáveis).
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width + 1.4, spec.length + 1.4),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.userData.perRig = true;
  group.add(shadow);

  const hpY = VEHICLE_GLB_HP_Y[type];
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, hpY, 0);
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
  );
  hpBarFill.position.set(0, hpY, 0.01);
  hpBg.visible = false;
  hpBarFill.visible = false;
  hpBg.userData.perRig = true;
  hpBarFill.userData.perRig = true;
  group.add(hpBg, hpBarFill);

  clone.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  // Material de freio (o engine ajusta a intensidade; sem malha própria
  // no GLB Kenney, fica como material avulso sem efeito visual direto).
  const brakeLights = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.9 });

  return { group, chassis, wheels, frontSteerPivots, brakeLights, hpBarFill, glb: true, glbClone: clone };
}

/** Descarte seguro de um rig de veículo GLB (não descarta o template). */
export function disposeVehicleRig(rig: VehicleRig): void {
  if (!rig.glb) {
    disposeObject3D(rig.group);
    return;
  }
  rig.group.traverse((o) => {
    if (!o.userData?.perRig) return;
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat?.dispose();
  });
  rig.group.remove(rig.glbClone!);
  disposeObject3D(rig.group);
}

export function createVehicleModel(
  type: VehicleType,
  isSoftwareGl: boolean,
  contactShadowTex: THREE.Texture
): VehicleRig {
  // Modelo GLB Kenney do GitHub quando já carregou; senão o modelo
  // único novo (17/12): mesma geometria compartilhada para todos os
  // tipos, variação só de cor/escala — carroceria com reflexo, vidros,
  // faróis/lanternas, rodas que giram/viram, suspensão e dano visual
  // (updateVehicleVisual + setDamage em apexUpgrade.ts, chamados pelo
  // engine). Economiza memória: geometrias em cache por peça.
  const glbRig = isVehicleGlbReady(type) ? createVehicleGlbModel(type, contactShadowTex) : null;
  if (glbRig) return glbRig;
  const spec = VEHICLE_SPECS[type];
  const visual: VehicleVisualRig = buildVehicleVisual(type, spec.primaryColor);
  const group = visual.group;
  group.scale.set(spec.width / 1.92, 1, spec.length / 4.4);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width + 1.4, spec.length + 1.4),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, 1.95, 0);
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
  );
  hpBarFill.position.set(0, 1.95, 0.01);
  hpBg.visible = false;
  hpBarFill.visible = false;
  group.add(hpBg, hpBarFill);
  group.userData.upgradeVehicle = visual;
  void isSoftwareGl;
  return {
    group,
    chassis: visual.chassis,
    wheels: visual.wheels,
    frontSteerPivots: visual.frontSteer,
    brakeLights: visual.brakeMat,
    hpBarFill,
  };
}

export function createEnterableHouse(
  h: HouseDef,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  const baseY = groundHeightAt(h.x, h.z);
  group.position.set(h.x, baseY, h.z);

  const isMetalBuilding = h.style === 'barracks' || h.style === 'warehouse';
  const wallMat = new THREE.MeshStandardMaterial({
    color: h.wallColor,
    map: isMetalBuilding ? textures.metalCorrugated : textures.stuccoWall,
    bumpMap: isMetalBuilding ? undefined : textures.wallBump,
    bumpScale: isMetalBuilding ? 0 : 0.04,
    roughness: h.style === 'warehouse' ? 0.52 : 0.86,
    metalness: h.style === 'warehouse' ? 0.45 : 0.04,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: h.style === 'warehouse' || h.style === 'barracks' ? textures.concreteFloor : textures.woodFloor,
    roughness: 0.78,
    metalness: 0.05,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: h.roofColor,
    map: h.style === 'warehouse' ? textures.metalCorrugated : textures.roofTiles,
    roughness: 0.65,
    metalness: h.style === 'warehouse' ? 0.45 : 0.1,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x52453b,
    roughness: 0.7,
    metalness: 0.12,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.75,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // 1. Foundation slab & Interior Floor (offset Y >= 0.04 so zero Z-fighting)
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(h.width + 0.6, 0.32, h.depth + 0.6),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 })
  );
  foundation.position.y = -0.11;
  foundation.receiveShadow = true;
  group.add(foundation);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(h.width - 0.1, 0.08, h.depth - 0.1),
    floorMat
  );
  floor.position.y = 0.05;
  floor.receiveShadow = true;
  group.add(floor);

  // Helper to build wall with real door & window cutouts!
  const wallT = 0.42;
  const hw = h.width * 0.5;
  const hd = h.depth * 0.5;

  const buildSegmentedWall = (
    side: 'N' | 'S' | 'E' | 'W',
    length: number,
    fixedPos: number,
    horizontal: boolean
  ) => {
    const openings = [
      ...h.doors.filter((d) => d.side === side).map((d) => ({
        offset: d.offset,
        width: d.width,
        sill: 0,
        height: d.height,
        isDoor: true,
      })),
      ...h.windows.filter((w) => w.side === side).map((w) => ({
        offset: w.offset,
        width: w.width,
        sill: w.sillHeight,
        height: w.height,
        isDoor: false,
      })),
    ].sort((a, b) => a.offset - b.offset);

    const placePanel = (uStart: number, uEnd: number, yStart: number, yEnd: number, mat = wallMat) => {
      const segLen = uEnd - uStart;
      const segH = yEnd - yStart;
      if (segLen <= 0.02 || segH <= 0.02) return;
      const geo = horizontal
        ? new THREE.BoxGeometry(segLen, segH, wallT)
        : new THREE.BoxGeometry(wallT, segH, segLen);
      const mesh = new THREE.Mesh(geo, mat);
      const uMid = (uStart + uEnd) * 0.5;
      const yMid = (yStart + yEnd) * 0.5;
      if (horizontal) mesh.position.set(uMid, yMid, fixedPos);
      else mesh.position.set(fixedPos, yMid, uMid);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };

    let cursor = -length * 0.5;
    for (const op of openings) {
      const gStart = op.offset - op.width * 0.5;
      const gEnd = op.offset + op.width * 0.5;

      // Full-height wall before opening
      placePanel(cursor, gStart, 0, h.wallHeight);

      // Lintel above opening
      placePanel(gStart, gEnd, op.sill + op.height, h.wallHeight);

      // Sill below window
      if (!op.isDoor && op.sill > 0) {
        placePanel(gStart, gEnd, 0, op.sill);
        // Window glass pane & frame
        const glassGeo = horizontal
          ? new THREE.BoxGeometry(op.width - 0.1, op.height - 0.1, 0.05)
          : new THREE.BoxGeometry(0.05, op.height - 0.1, op.width - 0.1);
        const glass = new THREE.Mesh(glassGeo, glassMat);
        glass.position.set(
          horizontal ? op.offset : fixedPos,
          op.sill + op.height * 0.5,
          horizontal ? fixedPos : op.offset
        );
        group.add(glass);

        const sillTrim = new THREE.Mesh(
          horizontal
            ? new THREE.BoxGeometry(op.width + 0.16, 0.08, wallT + 0.14)
            : new THREE.BoxGeometry(wallT + 0.14, 0.08, op.width + 0.16),
          trimMat
        );
        sillTrim.position.set(
          horizontal ? op.offset : fixedPos,
          op.sill,
          horizontal ? fixedPos : op.offset
        );
        // Window vertical mullion bar
        const mullion = new THREE.Mesh(
          horizontal
            ? new THREE.BoxGeometry(0.06, op.height, 0.1)
            : new THREE.BoxGeometry(0.1, op.height, 0.06),
          trimMat
        );
        mullion.position.set(
          horizontal ? op.offset : fixedPos,
          op.sill + op.height * 0.5,
          horizontal ? fixedPos : op.offset
        );
        group.add(sillTrim, mullion);
      } else if (op.isDoor) {
        // Doorframe jambs + porch step
        const step = new THREE.Mesh(
          horizontal
            ? new THREE.BoxGeometry(op.width + 0.4, 0.16, 0.7)
            : new THREE.BoxGeometry(0.7, 0.16, op.width + 0.4),
          trimMat
        );
        const outward = side === 'S' || side === 'E' ? 0.5 : -0.5;
        step.position.set(
          horizontal ? op.offset : fixedPos + outward,
          0.02,
          horizontal ? fixedPos + outward : op.offset
        );
        step.receiveShadow = true;

        for (const jSide of [-1, 1]) {
          const jambOffset = op.offset + jSide * (op.width * 0.5 - 0.04);
          const jamb = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, op.height, wallT + 0.08),
            trimMat
          );
          if (!horizontal) jamb.rotation.y = Math.PI / 2;
          jamb.position.set(
            horizontal ? jambOffset : fixedPos,
            op.height * 0.5,
            horizontal ? fixedPos : jambOffset
          );
          group.add(jamb);
        }
        group.add(step);
      }

      cursor = Math.max(cursor, gEnd);
    }

    // Remaining wall after last opening
    placePanel(cursor, length * 0.5, 0, h.wallHeight);
  };

  buildSegmentedWall('N', h.width, -hd, true);
  buildSegmentedWall('S', h.width, hd, true);
  buildSegmentedWall('W', h.depth, -hw, false);
  buildSegmentedWall('E', h.depth, hw, false);

  // Interior divider with central doorway
  if (h.interiorDivider === 'x') {
    for (const segZ of [(-hd - 1.3) * 0.5, (hd + 1.3) * 0.5]) {
      const segLen = hd - 1.3;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, h.wallHeight, segLen), wallMat);
      m.position.set(0, h.wallHeight * 0.5, segZ);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  } else if (h.interiorDivider === 'z') {
    for (const segX of [(-hw - 1.3) * 0.5, (hw + 1.3) * 0.5]) {
      const segLen = hw - 1.3;
      const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, h.wallHeight, 0.28), wallMat);
      m.position.set(segX, h.wallHeight * 0.5, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  }

  // Interior Furniture (Tactical Table + Supply Crate + Woven Rug + Ceiling Lamp)
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(h.width * 0.36, 0.02, h.depth * 0.34),
    new THREE.MeshStandardMaterial({
      color: h.style === 'villa' ? 0x7c2d12 : 0x334155,
      roughness: 0.95,
    })
  );
  rug.position.set(0, 0.1, 0);
  rug.receiveShadow = true;
  group.add(rug);

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 1.0), trimMat);
  tableTop.position.set(-h.width * 0.22, 0.85, -h.depth * 0.18);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.7), trimMat);
  tableLeg.position.set(-h.width * 0.22, 0.42, -h.depth * 0.18);
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.75, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x4b5340, roughness: 0.85 })
  );
  crate.position.set(h.width * 0.26, 0.46, -h.depth * 0.24);
  crate.castShadow = true;
  crate.receiveShadow = true;
  group.add(tableTop, tableLeg, crate);

  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.35, 0.14, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 1.5,
    })
  );
  lamp.position.set(0, h.wallHeight - 0.12, 0);
  group.add(lamp);

  // Roof (Pitched overhang roof)
  if (h.style === 'warehouse' || h.style === 'barracks') {
    const flatRoof = new THREE.Mesh(
      new THREE.BoxGeometry(h.width + 1.1, 0.35, h.depth + 1.1),
      roofMat
    );
    flatRoof.position.y = h.wallHeight + 0.15;
    flatRoof.castShadow = true;
    flatRoof.receiveShadow = true;
    group.add(flatRoof);
  } else {
    // Gabled / Pyramidal pitched roof
    const roofPeakH = 2.0;
    const roofCone = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(h.width, h.depth) * 0.78, roofPeakH, 4),
      roofMat
    );
    roofCone.rotation.y = Math.PI / 4;
    roofCone.scale.set(
      (h.width + 1.2) / Math.max(h.width, h.depth),
      1,
      (h.depth + 1.2) / Math.max(h.width, h.depth)
    );
    roofCone.position.y = h.wallHeight + roofPeakH * 0.5;
    roofCone.castShadow = true;
    roofCone.receiveShadow = true;
    group.add(roofCone);

    // Ceiling soffit underside so looking up inside looks clean
    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(h.width + 0.6, 0.16, h.depth + 0.6),
      trimMat
    );
    ceiling.position.y = h.wallHeight;
    ceiling.receiveShadow = true;
    group.add(ceiling);
  }

  return group;
}

export function createLootModel(item: LootItemState): THREE.Group {
  const g = new THREE.Group();
  g.position.set(item.x, item.y, item.z);

  const glowColor =
    item.kind === 'weapon'
      ? new THREE.Color(WEAPONS[item.weaponId || 'm416'].color)
      : item.kind === 'medkit'
      ? new THREE.Color(0x22c55e)
      : item.kind === 'armor'
      ? new THREE.Color(0x38bdf8)
      : item.kind === 'gelo'
      ? new THREE.Color(0x06b6d4)
      : item.kind === 'frag'
      ? new THREE.Color(0xf97316)
      : item.kind === 'smoke'
      ? new THREE.Color(0x94a3b8)
      : item.kind === 'uav'
      ? new THREE.Color(0x22d3ee)
      : item.kind === 'scope'
      ? new THREE.Color(SCOPES[item.scopeId || 'red_dot'].accentHex)
      : item.kind === 'deathbox'
      ? new THREE.Color(0xf59e0b)
      : new THREE.Color(0xeab308);

  const ring = new THREE.Mesh(
    sharedGeo('loot:ring', () => new THREE.RingGeometry(0.45, 0.62, 24)),
    sharedMat(`loot:ring:${glowColor.getHexString()}`, () => new THREE.MeshBasicMaterial({
      color: glowColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    }))
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  const inner = new THREE.Group();
  inner.position.y = 0.35;
  inner.name = 'lootBob';

  if (item.kind === 'weapon' && item.weaponId) {
    const wMesh = createWeaponModel(item.weaponId);
    wMesh.scale.setScalar(1.35);
    wMesh.rotation.z = 0.25;
    inner.add(wMesh);
  } else if (item.kind === 'medkit') {
    const box = new THREE.Mesh(
      sharedGeo('loot:medkit:box', () => new THREE.BoxGeometry(0.55, 0.36, 0.42)),
      sharedMat('loot:medkit:box', () => new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }))
    );
    const crossH = new THREE.Mesh(
      sharedGeo('loot:medkit:crossH', () => new THREE.BoxGeometry(0.28, 0.08, 0.44)),
      sharedMat('loot:medkit:cross', () => new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.4 }))
    );
    const crossV = new THREE.Mesh(
      sharedGeo('loot:medkit:crossV', () => new THREE.BoxGeometry(0.08, 0.24, 0.44)),
      sharedMat('loot:medkit:cross', () => new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.4 }))
    );
    inner.add(box, crossH, crossV);
  } else if (item.kind === 'armor') {
    const vest = new THREE.Mesh(
      sharedGeo('loot:armor:vest', () => new THREE.BoxGeometry(0.54, 0.56, 0.32)),
      sharedMat('loot:armor:vest', () => new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.4, roughness: 0.4 }))
    );
    const plate = new THREE.Mesh(
      sharedGeo('loot:armor:plate', () => new THREE.BoxGeometry(0.38, 0.38, 0.36)),
      sharedMat('loot:armor:plate', () => new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 }))
    );
    inner.add(vest, plate);
  } else if (item.kind === 'gelo') {
    const crystal = new THREE.Mesh(
      sharedGeo('loot:gelo:crystal', () => new THREE.BoxGeometry(0.56, 0.48, 0.24)),
      sharedMat('loot:gelo:crystal', () => new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.25,
        transparent: true,
        opacity: 0.88,
      }))
    );
    const core = new THREE.Mesh(
      sharedGeo('loot:gelo:core', () => new THREE.OctahedronGeometry(0.2, 0)),
      sharedMat('loot:gelo:core', () => new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.5 }))
    );
    inner.add(crystal, core);
  } else if (item.kind === 'frag') {
    const body = new THREE.Mesh(
      sharedGeo('loot:frag:body', () => new THREE.DodecahedronGeometry(0.21, 0)),
      sharedMat('loot:frag:body', () => new THREE.MeshStandardMaterial({ color: 0x3f4f32, roughness: 0.45, metalness: 0.45 }))
    );
    const band = new THREE.Mesh(
      sharedGeo('loot:frag:band', () => new THREE.CylinderGeometry(0.19, 0.19, 0.06, 12)),
      sharedMat('loot:frag:band', () => new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.55, roughness: 0.25 }))
    );
    const cap = new THREE.Mesh(
      sharedGeo('loot:frag:cap', () => new THREE.CylinderGeometry(0.07, 0.09, 0.12, 8)),
      sharedMat('loot:frag:cap', () => new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 }))
    );
    cap.position.y = 0.2;
    const pin = new THREE.Mesh(
      sharedGeo('loot:frag:pin', () => new THREE.TorusGeometry(0.06, 0.014, 6, 12)),
      sharedMat('loot:frag:pin', () => new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }))
    );
    pin.position.set(0.09, 0.22, 0);
    inner.add(body, band, cap, pin);
  } else if (item.kind === 'smoke') {
    const can = new THREE.Mesh(
      sharedGeo('loot:smoke:can', () => new THREE.CylinderGeometry(0.13, 0.13, 0.44, 14)),
      sharedMat('loot:smoke:can', () => new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.6 }))
    );
    const stripe = new THREE.Mesh(
      sharedGeo('loot:smoke:stripe', () => new THREE.CylinderGeometry(0.136, 0.136, 0.1, 14)),
      sharedMat('loot:smoke:stripe', () => new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x64748b, emissiveIntensity: 0.35, roughness: 0.25 }))
    );
    const nozzle = new THREE.Mesh(
      sharedGeo('loot:smoke:nozzle', () => new THREE.CylinderGeometry(0.06, 0.08, 0.09, 10)),
      sharedMat('loot:smoke:nozzle', () => new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 }))
    );
    nozzle.position.y = 0.25;
    inner.add(can, stripe, nozzle);
  } else if (item.kind === 'uav') {
    const hub = new THREE.Mesh(
      sharedGeo('loot:uav:hub', () => new THREE.BoxGeometry(0.28, 0.1, 0.28)),
      sharedMat('loot:uav:hub', () => new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.25 }))
    );
    const eye = new THREE.Mesh(
      sharedGeo('loot:uav:eye', () => new THREE.SphereGeometry(0.07, 10, 8)),
      sharedMat('loot:uav:eye', () => new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.1 }))
    );
    eye.position.y = -0.05;
    inner.add(hub, eye);
    const armMat = sharedMat('loot:uav:arm', () => new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 }));
    const rotorMat = sharedMat('loot:uav:rotor', () => new THREE.MeshBasicMaterial({ color: 0x67e8f9, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }));
    for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const arm = new THREE.Mesh(sharedGeo('loot:uav:arm', () => new THREE.BoxGeometry(0.32, 0.03, 0.045)), armMat);
      arm.position.set(ax * 0.16, 0.02, az * 0.16);
      arm.rotation.y = Math.atan2(ax, az);
      const rotor = new THREE.Mesh(sharedGeo('loot:uav:rotor', () => new THREE.RingGeometry(0.04, 0.12, 12)), rotorMat);
      rotor.rotation.x = -Math.PI / 2;
      rotor.position.set(ax * 0.26, 0.05, az * 0.26);
      inner.add(arm, rotor);
    }
  } else if (item.kind === 'deathbox') {
    inner.position.y = 0.22;
    const base = new THREE.Mesh(
      sharedGeo('loot:deathbox:base', () => new THREE.BoxGeometry(0.92, 0.42, 0.56)),
      sharedMat('loot:deathbox:base', () => new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.62, roughness: 0.38 }))
    );
    const lid = new THREE.Mesh(
      sharedGeo('loot:deathbox:lid', () => new THREE.BoxGeometry(0.96, 0.1, 0.6)),
      sharedMat('loot:deathbox:lid', () => new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.24 }))
    );
    lid.position.y = 0.23;
    const trim = new THREE.Mesh(
      sharedGeo('loot:deathbox:trim', () => new THREE.BoxGeometry(0.98, 0.06, 0.62)),
      sharedMat('loot:deathbox:trim', () => new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.75, roughness: 0.2 }))
    );
    trim.position.y = 0.16;
    const claspL = new THREE.Mesh(
      sharedGeo('loot:deathbox:clasp', () => new THREE.BoxGeometry(0.1, 0.16, 0.62)),
      sharedMat('loot:deathbox:clasp', () => new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }))
    );
    claspL.position.set(-0.28, 0.12, 0);
    const claspR = claspL.clone();
    claspR.position.x = 0.28;
    inner.add(base, lid, trim, claspL, claspR);

    const beam = new THREE.Mesh(
      sharedGeo('loot:deathbox:beam', () => new THREE.CylinderGeometry(0.07, 0.22, 6.5, 8)),
      sharedMat('loot:deathbox:beam', () => new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }))
    );
    beam.position.y = 3.25;
    g.add(beam);
  } else if (item.kind === 'scope' && item.scopeId === 'scope_awm') {
    // Mira AWM coletável com anel/feixe de brilho (melhorias 17/12)
    inner.add(buildAwmScopeLoot());
  } else if (item.kind === 'scope') {
    // Mira no chão: luneta deitada, maior conforme o zoom, com a cor da mira
    const scopeMesh = createScopeAttachmentModel(item.scopeId || 'red_dot');
    scopeMesh.scale.setScalar(1.6);
    scopeMesh.rotation.z = 0.28;
    scopeMesh.rotation.y = 0.5;
    inner.add(scopeMesh);
  } else {
    const crate = new THREE.Mesh(
      sharedGeo('loot:ammo:crate', () => new THREE.BoxGeometry(0.5, 0.32, 0.38)),
      sharedMat('loot:ammo:crate', () => new THREE.MeshStandardMaterial({ color: 0x3f4a3c, metalness: 0.5, roughness: 0.5 }))
    );
    const band = new THREE.Mesh(
      sharedGeo('loot:ammo:band', () => new THREE.BoxGeometry(0.52, 0.08, 0.4)),
      sharedMat('loot:ammo:band', () => new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.7, roughness: 0.3 }))
    );
    inner.add(crate, band);
  }

  g.add(inner);
  return g;
}

export function createBarricadeModel(
  b: BarricadeState,
  textures: ProceduralTextureSet
): BarricadeRig {
  const group = new THREE.Group();
  group.position.set(b.x, b.y, b.z);
  group.rotation.y = b.yaw;

  const skinTex = textures.barricades[b.skin] || textures.barricades.apex_ice;
  // Redesenho do gelo (2026-12-11): bordas/crista com cor de cristal de
  // verdade (antes um tom pastel lavado que apagava a silhueta). O Gelo
  // Mestre fica quase preto com emissivo vermelho (brasa), não rosa claro.
  const edgeColorMap: Record<BarricadeSkinId, number> = {
    apex_ice: 0x8fd8ff,
    ruby_ice: 0xfb8fa5,
    gold_ice: 0xfbbf24,
    obsidian_ice: 0xa78bfa,
    crystal_ice: 0x67e8f9,
    ruptura_ice: 0xe879f9,
    mestre_ice: 0x200505,
  };
  const edgeEmissiveMap: Record<BarricadeSkinId, number> = {
    apex_ice: 0x0284c7,
    ruby_ice: 0xbe123c,
    gold_ice: 0xb45309,
    obsidian_ice: 0x6d28d9,
    crystal_ice: 0x0891b2,
    ruptura_ice: 0xa21caf,
    mestre_ice: 0xdc2626,
  };
  const edgeColor = edgeColorMap[b.skin] ?? 0x8fd8ff;
  const edgeEmissive = edgeEmissiveMap[b.skin] ?? 0x0284c7;
  const isMestreIce = b.skin === 'mestre_ice';

  // Otimização (2026-12-09): a barricada tem tamanho FIXO no servidor
  // (width 3, height 2.2 — server.js deploy_barricade e bot), então TODAS
  // as geometrias são compartilhadas (sharedGeo) e os materiais de borda/
  // HP também (sharedMat). Antes cada gelo criava 10 geometrias + 4
  // materiais novos (até 24 gelos = 240 geometrias + 96 materiais, com
  // alocação e GC no meio da partida). Agora só o material da face é
  // criado por gelo — ele referencia a textura do engine atual e por
  // isso NÃO pode ser compartilhado (a textura morre com o engine).
  // disposeObject3D já respeita userData.shared: o cache sobrevive.
  // O gelo novo é opaco (sem transparent) — parede sólida, legível como
  // barricada, e sem o custo do passo de transparência/ordenação.
  // Gelo novo (17/12): material físico translúcido com reflexo
  // especular (clearcoat), refração leve (transmission/ior do gelo)
  // e rachaduras da textura da skin. Continua bloqueando tiro.
  const faceMat = createIceMaterial({ warmArea: b.skin === 'gold_ice' });
  faceMat.map = skinTex;
  faceMat.color.set(0xffffff);
  faceMat.opacity = 0.94;
  faceMat.transmission = 0.22;
  faceMat.emissive.set(edgeEmissive);
  faceMat.emissiveIntensity = isMestreIce ? 0.05 : 0.04;

  const crystalEdgeMat = sharedMat(
    `barricade:edge:${b.skin}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: edgeColor,
        emissive: edgeEmissive,
        emissiveIntensity: isMestreIce ? 0.42 : 0.2,
        roughness: 0.18,
        metalness: 0.05,
        flatShading: true,
      })
  );

  // Main textured center slab (both sides show the ice crystal!)
  const centerW = b.width * 0.58;
  const wingW = b.width * 0.26;
  const h = b.height;
  const thick = 0.28;

  const centerPanel = new THREE.Mesh(
    sharedGeo('barricade:center', () => new THREE.BoxGeometry(centerW, h, thick)),
    [crystalEdgeMat, crystalEdgeMat, crystalEdgeMat, crystalEdgeMat, faceMat, faceMat]
  );
  centerPanel.position.set(0, h * 0.5, 0);
  centerPanel.castShadow = true;
  centerPanel.receiveShadow = true;
  group.add(centerPanel);

  // Asas anguladas. O UV da asa é recortado (uma vez, na geometria
  // compartilhada) para a parte inferior/lateral do cristal: sem selo
  // repetido nas asas e sem textura/material novos — o selo TOPOX
  // aparece uma única vez, no painel central.
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(
      sharedGeo('barricade:wing', () => {
        const geo = new THREE.BoxGeometry(wingW, h * 0.92, thick * 0.92);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, 0.03 + uv.getX(i) * 0.35, uv.getY(i) * 0.72);
        }
        uv.needsUpdate = true;
        return geo;
      }),
      [crystalEdgeMat, crystalEdgeMat, crystalEdgeMat, crystalEdgeMat, faceMat, faceMat]
    );
    wing.position.set(side * (centerW * 0.5 + wingW * 0.42), h * 0.46, -0.2);
    wing.rotation.y = side * -0.42;
    wing.castShadow = true;
    wing.receiveShadow = true;
    group.add(wing);
  }

  // Crista de cristal no topo: 7 lascas octaédricas alongadas (uma única
  // geometria compartilhada, escala por lasca) com flatShading — lê como
  // cristal quebrado, não como cones lisos. Sem castShadow (pequenas).
  const shardGeo = sharedGeo(
    'barricade:shard',
    () => new THREE.OctahedronGeometry(0.2, 0)
  );
  const crestHeights = [0.62, 0.86, 0.44, 0.92, 0.66, 0.46, 0.7];
  for (let i = 0; i < 7; i++) {
    const shard = new THREE.Mesh(shardGeo, crystalEdgeMat);
    shard.scale.set(0.85, crestHeights[i] / 0.4, 0.58);
    shard.position.set(-1.2 + i * 0.4, h + crestHeights[i] / 2 - 0.12, 0);
    shard.rotation.y = 0.4 + (i % 3) * 0.35;
    shard.rotation.z = (i % 2 === 0 ? -1 : 1) * 0.09;
    group.add(shard);
  }

  // Espinhos laterais nas pontas das asas (mesma lasca, inclinada).
  for (const side of [-1, 1]) {
    const spike = new THREE.Mesh(shardGeo, crystalEdgeMat);
    spike.scale.set(0.62, 1.55, 0.5);
    spike.position.set(side * 1.4, h * 0.56, -0.28);
    spike.rotation.z = side * -0.62;
    spike.rotation.y = 0.5;
    group.add(spike);
  }

  // Blocos de gelo na base (pé de geleira, meio enterrados).
  for (let i = 0; i < 3; i++) {
    const chunk = new THREE.Mesh(shardGeo, crystalEdgeMat);
    chunk.scale.set(1.35, 0.72, 0.95);
    chunk.position.set(-0.92 + i * 0.94, 0.1, 0.24);
    chunk.rotation.y = 0.5 + i * 0.7;
    chunk.rotation.z = (i - 1) * 0.14;
    group.add(chunk);
  }

  // Compact Floating HP Bar (acima da crista de cristal)
  const hpBg = new THREE.Mesh(
    sharedGeo('barricade:hpBg', () => new THREE.PlaneGeometry(1.5, 0.12)),
    sharedMat(
      'barricade:hpBg',
      () => new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    )
  );
  hpBg.position.set(0, h + 0.98, 0);
  const hpBarFill = new THREE.Mesh(
    sharedGeo('barricade:hpFill', () => new THREE.PlaneGeometry(1.44, 0.08)),
    sharedMat(
      'barricade:hpFill',
      () => new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    )
  );
  hpBarFill.position.set(0, h + 0.98, 0.01);
  group.add(hpBg, hpBarFill);

  return { group, hpBarFill, skin: b.skin, spawnedAt: performance.now() };
}

export function createPingMarkerModel(callType: CallType): THREE.Group {
  const g = new THREE.Group();
  const colorMap: Record<CallType, number> = {
    enemy: 0xef4444,
    cover: 0x38bdf8,
    vehicle: 0xf59e0b,
    zone: 0x10b981,
    loot: 0xa855f7,
  };
  const col = colorMap[callType] || 0xf59e0b;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 16, 8),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  beam.position.y = 8;

  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: col })
  );
  diamond.position.y = 3.2;
  diamond.name = 'pingDiamond';

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.95, 24),
    new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;

  g.add(beam, diamond, ring);
  return g;
}

export function createHelicopterModel(): HelicopterRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x334139,
    roughness: 0.55,
    metalness: 0.42,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.72,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.3,
    roughness: 0.14,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.35,
  });

  // Main fuselage cabin (+Z forward nose)
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 5.4), hullMat);
  cabin.position.set(0, 0, 0);
  cabin.castShadow = true;

  // Sloped armored nose & tinted canopy
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 1.8), hullMat);
  nose.position.set(0, -0.22, 3.2);
  nose.rotation.x = 0.24;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.95, 1.5), glassMat);
  windshield.position.set(0, 0.42, 2.75);
  windshield.rotation.x = 0.56;

  // High-visibility stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.24, 4.2), accentMat);
  stripe.position.set(0, -0.2, 0.1);

  // Twin side engine turbine nacelles
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 2.3, 8), trimMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 1.15, 0.82, -0.1);
    body.add(pod);

    const skidLegF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.12), trimMat);
    skidLegF.position.set(side * 1.1, -1.15, 1.4);
    skidLegF.rotation.z = side * -0.18;
    const skidLegR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.12), trimMat);
    skidLegR.position.set(side * 1.1, -1.15, -1.4);
    skidLegR.rotation.z = side * -0.18;
    const skidRail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.9, 6), trimMat);
    skidRail.rotation.x = Math.PI / 2;
    skidRail.position.set(side * 1.2, -1.55, 0.15);
    body.add(skidLegF, skidLegR, skidRail);
  }

  // Tail boom & vertical stabilizer fin
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.72, 5.2), hullMat);
  boom.position.set(0, 0.28, -4.8);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 1.15), accentMat);
  fin.position.set(0, 0.95, -7.1);
  fin.rotation.x = -0.35;

  // Blinking strobe beacon under belly
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), beaconMat);
  beacon.position.set(0, -1.0, 0);

  // Main overhead 4-blade rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.38, 0.15);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.42, 8), trimMat);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 5.4), trimMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.sin((i * Math.PI) / 2) * 2.75, 0.12, Math.cos((i * Math.PI) / 2) * 2.75);
    mainRotor.add(blade);
  }

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.28, 1.15, -7.25);
  for (let i = 0; i < 2; i++) {
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 0.18), accentMat);
    tBlade.rotation.x = (i * Math.PI) / 2;
    tailRotor.add(tBlade);
  }

  body.add(cabin, nose, windshield, stripe, boom, fin, beacon, mainRotor, tailRotor);
  return { group, body, mainRotor, tailRotor, beacon };
}

// --- AVIÃO DE VERDADE (2026-12-09) ---------------------------------------
// GLB: avião comercial do arquivo Poly by Google, licença CC BY 3.0,
// espelhado no GitHub em RR0/UfoAtHome (public/models/poly-google/
// airplane.glb). Nariz em +Z no modelo, igual à convenção do jogo.
// Sem o GLB (404 no GitHub), cai no avião procedural abaixo.
let airplaneTemplate: THREE.Group | null = null;
let airplaneLoadPromise: Promise<THREE.Group | null> | null = null;

export function isAirplaneGlbReady(): boolean {
  return airplaneTemplate !== null;
}

export function loadAirplaneGlb(): Promise<THREE.Group | null> {
  if (airplaneTemplate) return Promise.resolve(airplaneTemplate);
  if (!airplaneLoadPromise) {
    airplaneLoadPromise = new GLTFLoader()
      .loadAsync('/airplane.glb')
      .then((g) => {
        airplaneTemplate = g.scene;
        return airplaneTemplate;
      })
      .catch((err) => {
        console.warn('[Apex] airplane.glb não carregou — avião procedural mantido', err);
        airplaneLoadPromise = null;
        return null;
      });
  }
  return airplaneLoadPromise;
}

// --- BASE AÉREA / AEROPORTO MILITAR (2026-12-10) ---------------------------
// GLB: "Military Airfield" by vinish.dev
// (https://vinish.dev/free-3d-models/, military-airfield.glb, CC BY 4.0),
// enviado pelo Gilberto. Kit completo de 200×200 m num só arquivo (7 MB):
// pista, 2 hangares, torre de controle, 5 jatos, avião de carga, 2 abrigos
// de aeronave, caminhões, tanques de combustível, mastro de radar, torres
// de vigia, cerca e luzes de pista. No jogo entra em escala 0,45 (90×90 m)
// como marco "Base Aérea" na Ilha Aurora e no Cânion Rubro (ver worldData.ts
// e structures.ts). Sem o GLB (404 no GitHub), fica só o pátio procedural
// (laje + pista) — o jogo não trava (mesmo padrão do avião).
export const AIRFIELD_GLB_SCALE = 0.45;

let airfieldTemplate: THREE.Group | null = null;
let airfieldLoadPromise: Promise<THREE.Group | null> | null = null;

export function isAirfieldGlbReady(): boolean {
  return airfieldTemplate !== null;
}

/**
 * Junta os meshes estáticos de um GLB por material (2026-12-11, otimização):
 * o aeroporto tinha 379 meshes (~758 draw calls com sombra) — depois do
 * merge fica 1 mesh por material (≤ ~130). Só vale para geometria estática
 * sem skinning e sem morph; as matrizes são assadas na geometria e os
 * atributos normalizados (position/normal/uv; tangent é mantida quando
 * existe, em bucket separado). Se qualquer merge falhar, nada é removido
 * e o GLB original é mantido.
 */
export function mergeStaticGlbByMaterial(root: THREE.Group, preserveShadowFlags = false): void {
  root.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    { material: THREE.Material; geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const mergedFrom: THREE.Mesh[] = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !Array.isArray(m.material)) {
      meshes.push(m);
    }
  });
  for (const mesh of meshes) {
    const geo = mesh.geometry as THREE.BufferGeometry;
    if (!geo.attributes.position || !geo.attributes.normal) continue;
    if (geo.morphAttributes && Object.keys(geo.morphAttributes).length > 0) continue;
    const baked = geo.clone();
    baked.applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(baked.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'tangent') {
        baked.deleteAttribute(name);
      }
    }
    if (!baked.attributes.uv) {
      baked.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(baked.attributes.position.count * 2), 2));
    }
    const sig = Object.keys(baked.attributes).sort().join(',') + '|' + (baked.index ? 'idx' : 'noidx');
    const mat = mesh.material as THREE.Material;
    // preserveShadowFlags=true (casas): o mesh juntado herda cast/receive
    // de cada grupo — partes sem sombra (piso, forro, vidro) não viram
    // emissoras de sombra. false (padrão, aeroporto GLB): mantém o
    // comportamento antigo — tudo com sombra (o GLTFLoader cria os meshes
    // com castShadow=false, então respeitar as flags tiraria as sombras
    // do aeroporto inteiro).
    const key =
      mat.uuid +
      '|' +
      sig +
      (preserveShadowFlags ? `|${mesh.castShadow ? 'c' : ''}${mesh.receiveShadow ? 'r' : ''}` : '');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        geos: [],
        castShadow: preserveShadowFlags ? mesh.castShadow : true,
        receiveShadow: preserveShadowFlags ? mesh.receiveShadow : true,
      };
      buckets.set(key, bucket);
    }
    bucket.geos.push(baked);
    mergedFrom.push(mesh);
  }
  if (mergedFrom.length === 0) return;
  const mergedMeshes: THREE.Mesh[] = [];
  try {
    for (const { material, geos, castShadow, receiveShadow } of buckets.values()) {
      const merged = mergeGeometries(geos, false);
      if (!merged) throw new Error('mergeGeometries devolveu null');
      const mm = new THREE.Mesh(merged, material);
      mm.castShadow = castShadow;
      mm.receiveShadow = receiveShadow;
      mergedMeshes.push(mm);
    }
  } catch (err) {
    console.warn('[Apex] merge do aeroporto falhou — mantendo meshes originais', err);
    return;
  }
  for (const mesh of mergedFrom) mesh.removeFromParent();
  for (const mm of mergedMeshes) root.add(mm);
}

export function loadAirfieldGlb(): Promise<THREE.Group | null> {
  if (airfieldTemplate) return Promise.resolve(airfieldTemplate);
  if (!airfieldLoadPromise) {
    airfieldLoadPromise = new GLTFLoader()
      .loadAsync('/military-airfield.glb')
      .then((g) => {
        airfieldTemplate = g.scene;
        try {
          mergeStaticGlbByMaterial(airfieldTemplate);
        } catch (err) {
          console.warn('[Apex] merge do aeroporto falhou — usando original', err);
        }
        return airfieldTemplate;
      })
      .catch((err) => {
        console.warn('[Apex] military-airfield.glb não carregou — pátio procedural mantido', err);
        airfieldLoadPromise = null;
        return null;
      });
  }
  return airfieldLoadPromise;
}

/** Cópia do aeroporto (o template é compartilhado entre Ilha e Cânion). */
export function cloneAirfieldGlb(): THREE.Group | null {
  if (!airfieldTemplate) return null;
  const clone = airfieldTemplate.clone(true);
  clone.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return clone;
}

// Pintura TOPOX do avião: textura desenhada por código (mesma técnica
// do emblema do peito / Gelo Mestre) — nome do jogo em âmbar/laranja com
// contorno escuro, sobre fundo transparente. Vai no leme e nas laterais da
// fuselagem (2 lados) e no piso da rampa traseira.
let airplaneLiveryTexture: THREE.CanvasTexture | null = null;
function makeAirplaneLiveryTexture(): THREE.CanvasTexture {
  if (airplaneLiveryTexture) return airplaneLiveryTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 256);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const grad = ctx.createLinearGradient(0, 40, 0, 216);
  grad.addColorStop(0, '#fde68a');
  grad.addColorStop(0.45, '#f59e0b');
  grad.addColorStop(1, '#ea580c');
  ctx.font = 'italic 900 148px Arial, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(12,10,9,0.92)';
  ctx.lineJoin = 'round';
  ctx.strokeText('TOPOX', 512, 128);
  ctx.fillStyle = grad;
  ctx.fillText('TOPOX', 512, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  airplaneLiveryTexture = tex;
  return tex;
}

// Adesivo com o nome do jogo nos 2 lados (leme ou fuselagem): o plano fica
// de frente para ±X; o texto lê certo dos dois lados (verificado pela
// rotação: +X lê para -Z, -X lê para +Z, que é a direita de quem olha).
function addLiveryDecal(body: THREE.Group, x: number, y: number, z: number, w: number, h: number): void {
  const tex = makeAirplaneLiveryTexture();
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    );
    decal.position.set(side * x, y, z);
    decal.rotation.y = (side * Math.PI) / 2;
    body.add(decal);
  }
}

// Luzes de navegação nas pontas das asas (padrão aeronáutico: esquerda
// vermelha, direita verde) — o avião fica visível de longe no céu.
function addWingtipNavLights(body: THREE.Group, x: number, y: number, z: number): void {
  for (const side of [-1, 1]) {
    const color = side > 0 ? 0xef4444 : 0x22c55e;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 8, 8),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2 })
    );
    lamp.position.set(side * x, y, z);
    body.add(lamp);
  }
}

// Rampa traseira aberta (estilo cargueiro / Blood Strike): moldura da
// abertura na traseira + "buraco" escuro por onde pulam + piso inclinado
// descendo para trás + corrimãos com luz âmbar + nome do jogo pintado no
// piso (lê-se da câmera atrás do avião). `ramp` usa as coordenadas locais
// do `body` do avião (nariz em +Z, cauda em tailZ).
function addAirplaneRearRamp(body: THREE.Group, ramp: AirplaneRamp, width: number): void {
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.5 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.85, metalness: 0.25 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.4 });
  const run = ramp.tailZ - ramp.endZ; // > 0 (para trás)
  const drop = ramp.topY - ramp.endY; // > 0 (para baixo)
  const len = Math.hypot(run, drop);
  const slope = Math.atan2(drop, run);
  const midZ = (ramp.tailZ + ramp.endZ) / 2;
  const midY = (ramp.topY + ramp.endY) / 2;

  // Moldura da abertura: 4 cantoneiras ao redor do buraco escuro.
  const frameT = 0.28;
  const ow = width - 0.6;
  const oh = 2.9;
  const cy = ramp.topY + 1.2;
  const fz = ramp.tailZ - 0.12;
  const mk = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.32), darkMat);
    m.position.set(x, y, fz);
    body.add(m);
  };
  mk(ow + frameT * 2, frameT, 0, cy + oh / 2 + frameT / 2); // topo
  mk(ow + frameT * 2, frameT, 0, cy - oh / 2 - frameT / 2); // base
  mk(frameT, oh, -(ow / 2 + frameT / 2), cy); // esquerda
  mk(frameT, oh, ow / 2 + frameT / 2, cy); // direita
  const hole = new THREE.Mesh(
    new THREE.PlaneGeometry(ow, oh),
    new THREE.MeshBasicMaterial({ color: 0x020617, side: THREE.DoubleSide })
  );
  hole.position.set(0, cy, fz - 0.25);
  body.add(hole);

  // Piso da rampa (inclinado: alto na traseira, baixo na ponta).
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, len), floorMat);
  floor.position.set(0, midY, midZ);
  floor.rotation.x = -slope;
  floor.receiveShadow = true;
  body.add(floor);

  // Corrimãos laterais + faixa âmbar nas bordas.
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, len), darkMat);
    rail.position.set(side * (width / 2 - 0.07), midY + 0.45, midZ);
    rail.rotation.x = -slope;
    body.add(rail);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), amberMat);
    strip.position.set(side * (width / 2 - 0.07), midY + 0.95, midZ);
    strip.rotation.x = -slope;
    body.add(strip);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.4 })
    );
    lamp.position.set(side * (width / 2 - 0.2), ramp.endY + 0.35, ramp.endZ + 0.3);
    body.add(lamp);
  }

  // Nome do jogo pintado no piso da rampa (lê-se de trás, da câmera do avião).
  const tex = makeAirplaneLiveryTexture();
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.3),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  label.position.set(0, midY + 0.14, midZ);
  label.rotation.x = -Math.PI / 2 - slope; // deitado sobre o piso inclinado
  label.rotateZ(Math.PI); // topo do texto para o nariz (lê certo de trás)
  body.add(label);
}

/** Avião procedural (fallback): jato comercial com fuselagem, asas, cauda e 2 motores. */
function createProceduralAirplane(): AirplaneRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.45, metalness: 0.25, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4, metalness: 0.35, flatShading: true });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35, flatShading: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0c4a6e, emissiveIntensity: 0.4, roughness: 0.14, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6, flatShading: true });

  // Fuselagem (+Z é o nariz): cilindro ao longo de Z + nariz cônico
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 17, 12), hullMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  body.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 12), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, 10.2);
  nose.castShadow = true;
  body.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 12), hullMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.set(0, 0.3, -10.1);
  body.add(tailCone);
  // Faixa azul gelo + janelas
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.5, 15.5), accentMat);
  stripe.position.set(0, 0.25, -0.4);
  body.add(stripe);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.28, 14.5), glassMat);
  windows.position.set(0, 0.75, -0.4);
  body.add(windows);
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.6), glassMat);
  cockpit.position.set(0, 0.7, 8.6);
  cockpit.rotation.x = 0.3;
  body.add(cockpit);
  // Asas principais (enflechadas) + winglets âmbar
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.28, 3.4), hullMat);
    wing.position.set(side * 6.2, -0.35, -0.6);
    wing.rotation.y = side * -0.22;
    wing.castShadow = true;
    body.add(wing);
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 1.6), amberMat);
    winglet.position.set(side * 11.4, 0.4, -1.8);
    winglet.rotation.z = side * -0.25;
    body.add(winglet);
    // Motor a jato sob a asa
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.6, 10), darkMat);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 3.4, -1.15, 0.6);
    engine.castShadow = true;
    body.add(engine);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10), glassMat);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(side * 3.4, -1.15, 1.95);
    body.add(intake);
  }
  // Cauda: estabilizador vertical + horizontais
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 3.2), accentMat);
  fin.position.set(0, 2.6, -10.6);
  fin.rotation.x = -0.25;
  fin.castShadow = true;
  body.add(fin);
  for (const side of [-1, 1]) {
    const stab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.8), hullMat);
    stab.position.set(side * 2.4, 0.9, -10.8);
    stab.rotation.y = side * -0.18;
    body.add(stab);
  }
  // Luz de navegação (beacon) no topo da cauda
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2 })
  );
  beacon.position.set(0, 1.9, -9.6);
  body.add(beacon);
  // Pintura TOPOX (laterais da fuselagem + leme) + luzes de navegação
  // nas pontas das asas + rampa traseira aberta (cauda em z≈-11.7).
  addLiveryDecal(body, 1.58, 0.25, 2, 9, 1.3);
  addLiveryDecal(body, 0.18, 2.6, -10.6, 2.8, 1.0);
  addWingtipNavLights(body, 11.55, -0.35, -1.8);
  const ramp: AirplaneRamp = { tailZ: -11.7, topY: -1.2, endZ: -19, endY: -3.4 };
  addAirplaneRearRamp(body, ramp, 4.4);
  return { group, body, beacon, ramp };
}

export function createAirplaneModel(): AirplaneRig {
  if (airplaneTemplate) {
    // Normaliza o GLB: comprimento ~26 m, centrado na origem, nariz em +Z.
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const clone = airplaneTemplate.clone(true) as THREE.Group;
    clone.userData.glbClone = true;
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    const scale = size.z > 0 ? 26 / size.z : 0.015;
    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; }
    });
    body.add(clone);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2 })
    );
    beacon.position.set(0, 1.9, -9.6);
    body.add(beacon);
    // Pintura TOPOX no leme (2 lados) + luzes de navegação nas pontas
    // das asas + rampa traseira aberta. O GLB normalizado tem ~26 m de
    // comprimento: cauda em z=-13, leme em z≈-10, pontas das asas em x≈±12.4.
    // (Medidas conferidas no arquivo GLB: leme fino em x≈0, y 0.7..4.5 m,
    // z -12.6..-7.5 m; asa em y≈-0.5 m, z≈-1.9 m.)
    addLiveryDecal(body, 0.35, 2.6, -10.05, 3.6, 0.9);
    addWingtipNavLights(body, 12.35, -0.5, -1.9);
    const ramp: AirplaneRamp = { tailZ: -13, topY: -3.6, endZ: -20.5, endY: -5.9 };
    addAirplaneRearRamp(body, ramp, 3.4);
    return { group, body, beacon, glb: true, ramp };
  }
  return createProceduralAirplane();
}

export function createAirdropModel(): AirdropRig {
  const group = new THREE.Group();
  const crate = new THREE.Group();
  group.add(crate);

  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x2f4836,
    roughness: 0.65,
    metalness: 0.25,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.42,
    metalness: 0.45,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    metalness: 0.72,
    roughness: 0.28,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.28, 1.55), crateMat);
  box.position.y = 0.64;
  box.castShadow = true;
  box.receiveShadow = true;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.22, 1.66), trimMat);
  lid.position.y = 1.24;
  lid.castShadow = true;

  const bandA = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 1.62), goldMat);
  bandA.position.y = 0.62;
  const tarpCross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.34, 1.6), trimMat);
  tarpCross.position.y = 0.66;

  crate.add(box, lid, bandA, tarpCross);

  // Parachute canopy & 4 suspension shroud lines
  const parachute = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.78,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const canopyTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.8,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.48),
    canopyMat
  );
  dome.position.y = 4.6;
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(2.58, 2.65, 0.45, 12, 1, true),
    canopyTrimMat
  );
  skirt.position.y = 4.42;
  parachute.add(dome, skirt);

  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (const [cx, cz] of [
    [-0.65, -0.65],
    [0.65, -0.65],
    [-0.65, 0.65],
    [0.65, 0.65],
  ]) {
    const start = new THREE.Vector3(cx, 1.32, cz);
    const end = new THREE.Vector3(cx * 3.1, 4.45, cz * 3.1);
    const len = start.distanceTo(end);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 4), cordMat);
    cord.position.copy(start).lerp(end, 0.5);
    cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    parachute.add(cord);
  }
  group.add(parachute);

  // Supply Drop Smoke/Flare Beacon Column + Ground Ring
  const flareBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.42, 34, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  flareBeam.position.y = 17;
  flareBeam.visible = false;

  const flareRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.48, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
    })
  );
  flareRing.rotation.x = -Math.PI / 2;
  flareRing.position.y = 0.08;
  group.add(flareBeam, flareRing);

  return { group, crate, parachute, flareBeam, flareRing };
}

export interface JumpPadRig {
  group: THREE.Group;
  energyRing: THREE.Mesh;
  coreDisk: THREE.Mesh;
}

export function createJumpPadModel(): JumpPadRig {
  const group = new THREE.Group();

  // Primary silhouette: octagonal armored base resting flush at y = 0
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.34,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.02, 0.24, 8), baseMat);
  base.position.y = 0.12;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // Secondary: beveled metallic collar ring
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.82,
    roughness: 0.22,
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.14, 8, 16), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.26;
  group.add(collar);

  // 4 hydraulic diagonal anchor struts
  const strutMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.5,
    roughness: 0.42,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.65), strutMat);
    strut.position.set(Math.cos(a) * 1.56, 0.18, Math.sin(a) * 1.56);
    strut.rotation.y = -a + Math.PI / 2;
    strut.rotation.x = 0.26;
    group.add(strut);
  }

  // Accent: glowing emerald-cyan propulsion pad core
  const coreDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.38, 0.08, 16),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.15,
      roughness: 0.15,
      metalness: 0.15,
    })
  );
  coreDisk.position.y = 0.25;
  group.add(coreDisk);

  // Directional chevrons on top surface
  const chevMat = new THREE.MeshBasicMaterial({ color: 0xecfeff });
  for (let i = -1; i <= 1; i++) {
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.1), chevMat);
    barL.position.set(-0.2, 0.3, i * 0.42 + 0.08);
    barL.rotation.y = 0.55;
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.1), chevMat);
    barR.position.set(0.2, 0.3, i * 0.42 + 0.08);
    barR.rotation.y = -0.55;
    group.add(barL, barR);
  }

  // Floating animated lift halo ring
  const energyRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.35, 24),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  energyRing.rotation.x = -Math.PI / 2;
  energyRing.position.y = 0.65;
  group.add(energyRing);

  // Soft updraft energy column
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.35, 2.8, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
  );
  column.position.y = 1.65;
  group.add(column);

  return { group, energyRing, coreDisk };
}

export function createGrenadeProjectileModel(kind: 'frag' | 'smoke'): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    kind === 'frag'
      ? new THREE.DodecahedronGeometry(0.14, 0)
      : new THREE.CylinderGeometry(0.09, 0.09, 0.28, 10),
    new THREE.MeshStandardMaterial({
      color: kind === 'frag' ? 0x3f4f32 : 0x64748b,
      metalness: 0.55,
      roughness: 0.35,
    })
  );
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshBasicMaterial({
      color: kind === 'frag' ? 0xff3b1f : 0x38bdf8,
    })
  );
  led.name = 'grenadeLed';
  led.position.y = 0.14;
  g.add(body, led);
  return g;
}

export function createSmokeCloudModel(radius: number): THREE.Group {
  const g = new THREE.Group();
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const baseColors = [0xdbe3ec, 0xcbd5e1, 0xe2e8f0, 0xbec9d6];
  const offsets: [number, number, number, number][] = [
    [0, 1.9, 0, radius * 0.56],
    [radius * 0.42, 1.4, radius * 0.22, radius * 0.46],
    [-radius * 0.4, 1.5, radius * 0.26, radius * 0.48],
    [radius * 0.26, 1.6, -radius * 0.42, radius * 0.45],
    [-radius * 0.3, 1.35, -radius * 0.36, radius * 0.44],
    [0, 3.1, radius * 0.14, radius * 0.44],
    [radius * 0.56, 1.1, -radius * 0.18, radius * 0.38],
    [-radius * 0.56, 1.15, -radius * 0.08, radius * 0.39],
    [0.12, 1.2, radius * 0.56, radius * 0.4],
    [-0.18, 2.75, -radius * 0.24, radius * 0.39],
  ];
  offsets.forEach(([ox, oy, oz, s], idx) => {
    const mat = new THREE.MeshLambertMaterial({
      color: baseColors[idx % baseColors.length],
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(puffGeo, mat);
    puff.position.set(ox, oy, oz);
    puff.scale.set(s, s * 0.72, s);
    puff.rotation.set(idx * 0.7, idx * 1.1, idx * 0.4);
    g.add(puff);
  });
  return g;
}
