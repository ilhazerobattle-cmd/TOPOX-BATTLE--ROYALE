import * as THREE from 'three';
import {
  DEFAULT_APPEARANCE,
  EVO_SHIELD_TIERS,
  MSI5_RESOLUTIONS,
  normalizeCharacterGlb,
  SCOPES,
  SCOPE_ORDER,
  WEAPONS,
  type BarricadeSkinId,
  type CallType,
  type CalloutEvent,
  type CharacterAppearance,
  type ControlScheme,
  type DropPhase,
  type EvoShieldTier,
  type ExplosionEvent,
  type GraphicsQuality,
  type GrenadeKind,
  type LootItemState,
  type MapId,
  type MatchSnapshot,
  type MsiResolutionId,
  type PlayerNetState,
  type RedZoneState,
  type ScopeId,
  type ServerMessage,
  type ShotEvent,
  type TargetFps,
  type TeamMode,
  type VictoryEmoteId,
  type WeatherState,
  type WeatherType,
} from './protocol.ts';
import type { RankedMatchResult } from './ranked.ts';
import {
  classifyGpu,
  graphicsProfileFor,
  higherGraphicsQualityToward,
  isConstrainedGraphicsEnv,
  lowerGraphicsQuality,
  MANUAL_DYNAMIC_SCALE_HARD_FLOOR,
  MANUAL_DYNAMIC_SCALE_SOFT_FLOOR,
  perfTierForQuality,
  REALISTIC_GRAPHICS,
  ULTRA_GRAPHICS,
  type PerfTier,
} from './perfTiers.ts';
import {
  WATER_LEVEL,
  getMapJumpPads,
  getMapWorld,
  groundHeightAt,
  isLandPoint,
  isPointUnderHouseRoof,
  rayHouseStructureIntersect,
  resolveCircleBarricades,
  resolveCircleWallCollision,
  surfaceAt,
  type TreeSpawn,
} from './worldData.ts';
import { tacticalAudio } from './audio.ts';
import { tacticalHaptics } from './haptics.ts';
import {
  createAirdropModel,
  createBarricadeModel,
  createCharacterModel,
  createGlbCharacterModel,
  createGrenadeProjectileModel,
  createAirplaneModel,
  createJumpPadModel,
  createLootModel,
  createPingMarkerModel,
  createSmokeCloudModel,
  createVehicleModel,
  disposeCharacterRig,
  disposeObject3D,
  disposeVehicleRig,
  isCharacterGlbFailed,
  isCharacterGlbReady,
  loadCharacterGlb,
  loadHumanAnims,
  isHumanAnimsReady,
  isAirplaneGlbReady,
  loadAirplaneGlb,
  loadVehicleGlbs,
  loadWeaponGlbs,
  refreshCharacterWeapon,
  swapCharacterWeapon,
  updateCharacterNameplate,
  updateGlbCharacterPose,
  type AirdropRig,
  type BarricadeRig,
  type CharacterRig,
  type AirplaneRig,
  type JumpPadRig,
  type VehicleRig,
} from './models.ts';
import { createModularBuilding } from './structures.ts';
import {
  PHYS,
  gravityStep,
  hitBreakableAlongShot,
  lodLevelForDistance,
  parachuteStep,
  smoothScopeFov,
  groundColorAt,
  fbmNoise,
  spawnIceBurst,
  type VehicleVisualRig,
} from './apexUpgrade.ts';
import { createProceduralTextures, type ProceduralTextureSet } from './textures.ts';
import { VoiceCallManager } from './voiceCall.ts';
import {
  DEFAULT_GAMEPAD_CONTROLS,
  DEFAULT_PC_CONTROLS,
  loadGamepadControls,
  loadPcControls,
  type GamepadControlsConfig,
  type PcControlsConfig,
} from './controlsConfig.ts';

function createCompatibleSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      turbidity: { value: 2.0 },
      rayleigh: { value: 2.0 },
      mieCoefficient: { value: 0.005 },
      mieDirectionalG: { value: 0.8 },
      sunPosition: { value: new THREE.Vector3(0, 1, 0) },
    },
    vertexShader: `varying vec3 vDirection; void main(){ vDirection=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 sunPosition;
      uniform float turbidity;
      uniform float rayleigh;
      uniform float mieCoefficient;
      uniform float mieDirectionalG;
      void main(){
        vec3 d=normalize(vDirection);
        float h=max(d.y*0.5+0.5,0.0);
        vec3 horizon=vec3(0.72,0.82,0.96);
        vec3 zenith=vec3(0.12,0.36,0.72);
        float haze=clamp((turbidity-1.0)/12.0,0.0,0.35);
        vec3 col=mix(horizon,zenith,pow(h,0.72));
        col=mix(col,vec3(0.82,0.86,0.92),haze*(1.0-h));
        col*=0.88+clamp(rayleigh/8.0,0.0,0.25);
        float sun=max(dot(d,normalize(sunPosition)),0.0);
        float disc=smoothstep(0.9992,0.99985,sun);
        float glow=pow(sun, max(8.0, 80.0*(1.0-mieDirectionalG))) * mieCoefficient * 180.0;
        col=mix(col,vec3(1.0,0.91,0.72),disc);
        col+=vec3(1.0,0.72,0.42)*glow;
        gl_FragColor=vec4(col,1.0);
      }`
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
}

export type AtmospherePresetId = 'midday' | 'morning' | 'golden' | 'vivid';

export interface AtmospherePresetSpec {
  id: AtmospherePresetId;
  label: string;
  elevation: number;
  azimuth: number;
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  ambientIntensity: number;
  rimColor: number;
  rimIntensity: number;
  fogColor: number;
  fogDensity: number;
  cloudColor: number;
  cloudOpacity: number;
  exposure: number;
  swatch: string;
}

export const ATMOSPHERE_PRESETS: Record<AtmospherePresetId, AtmospherePresetSpec> = {
  midday: {
    id: 'midday',
    label: 'Meio-Dia',
    elevation: 44,
    azimuth: 42,
    turbidity: 3.1,
    rayleigh: 1.48,
    mieCoefficient: 0.0042,
    mieDirectionalG: 0.82,
    sunColor: 0xfff5e4,
    sunIntensity: 2.8,
    hemiSky: 0xd9f0ff,
    hemiGround: 0x8b9078,
    hemiIntensity: 1.18,
    ambientIntensity: 0.62,
    rimColor: 0xbae6fd,
    rimIntensity: 0.95,
    fogColor: 0xd4e8f7,
    fogDensity: 0.00085,
    cloudColor: 0xffffff,
    cloudOpacity: 0.42,
    exposure: 1.04,
    swatch: '#38bdf8',
  },
  morning: {
    id: 'morning',
    label: 'Manhã',
    elevation: 22,
    azimuth: 68,
    turbidity: 4.4,
    rayleigh: 1.85,
    mieCoefficient: 0.0058,
    mieDirectionalG: 0.86,
    sunColor: 0xffe4be,
    sunIntensity: 2.7,
    hemiSky: 0xe6effa,
    hemiGround: 0x8b8f74,
    hemiIntensity: 1.12,
    ambientIntensity: 0.6,
    rimColor: 0xcbe4ff,
    rimIntensity: 0.92,
    fogColor: 0xe8e2d8,
    fogDensity: 0.00112,
    cloudColor: 0xfff2e0,
    cloudOpacity: 0.38,
    exposure: 1.02,
    swatch: '#fcd34d',
  },
  golden: {
    id: 'golden',
    label: 'Dourado',
    elevation: 11.5,
    azimuth: -125,
    turbidity: 7.0,
    rayleigh: 2.55,
    mieCoefficient: 0.0082,
    mieDirectionalG: 0.9,
    sunColor: 0xffc784,
    sunIntensity: 2.9,
    hemiSky: 0xffdfc2,
    hemiGround: 0x735c46,
    hemiIntensity: 1.06,
    ambientIntensity: 0.58,
    rimColor: 0xfdba74,
    rimIntensity: 1.05,
    fogColor: 0xe8caa9,
    fogDensity: 0.00118,
    cloudColor: 0xffdcb8,
    cloudOpacity: 0.46,
    exposure: 1.03,
    swatch: '#f97316',
  },
  vivid: {
    id: 'vivid',
    label: 'Vibrante',
    elevation: 36,
    azimuth: 25,
    turbidity: 1.7,
    rayleigh: 1.75,
    mieCoefficient: 0.0028,
    mieDirectionalG: 0.78,
    // Vibrante continua o preset mais vivo dos quatro, mas sem
    // brigar com a saturação baixa estilo Free Fire (2026-12-11:
    // "a saturação não está no jogo" — sol/hemisfério/exposição
    // fortes e céu muito azul mascaravam o filtro saturate()).
    sunColor: 0xfff8eb,
    sunIntensity: 2.9,
    hemiSky: 0xd6e9f5,
    hemiGround: 0x84907a,
    hemiIntensity: 1.16,
    ambientIntensity: 0.62,
    rimColor: 0xa8d4f0,
    rimIntensity: 0.98,
    fogColor: 0xd3e6f4,
    fogDensity: 0.00078,
    cloudColor: 0xffffff,
    cloudOpacity: 0.42,
    exposure: 1.0,
    swatch: '#0ea5e9',
  },
};

const ATMOSPHERE_STORAGE_KEY = 'apex_drop_atmosphere_preset_v1';

export function loadSavedAtmospherePreset(): AtmospherePresetId {
  try {
    const raw = window.localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
    if (raw === 'midday' || raw === 'morning' || raw === 'golden' || raw === 'vivid') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  // Padrão 'vivid' (Vibrante, estilo Free Fire): o 'midday' antigo era o
  // visual apagado/"chato" que o Gilberto reclamou.
  return 'vivid';
}

export function saveAtmospherePreset(id: AtmospherePresetId): void {
  try {
    window.localStorage.setItem(ATMOSPHERE_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export type { VictoryEmoteId };

export type MissionGameplayEvent =
  | { type: 'match_join' }
  | { type: 'kill'; headshot: boolean }
  | { type: 'airdrop' }
  | { type: 'gelo' }
  | { type: 'win' };

export interface DamagePopup {
  id: string;
  amount: number;
  sx: number;
  sy: number;
  dx: number;
  headshot: boolean;
  shieldBreak: boolean;
  armorHit: boolean;
  killed: boolean;
  at: number;
}

export interface LocalHudState {
  connected: boolean;
  inLobby: boolean;
  characterGlbFailed: boolean;
  pointerLocked: boolean;
  playerId: string;
  playerName: string;
  alive: boolean;
  dropPhase: DropPhase;
  altitude: number;
  dropSpeedKmh: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorPlates: number;
  evoTier: EvoShieldTier;
  vestLevel: number;
  helmetLevel: number;
  damageDealt: number;
  evoNextDamage: number | null;
  sliding: boolean;
  canRedeployChute: boolean;
  kills: number;
  streak: number;
  medkits: number;
  barricades: number;
  fragGrenades: number;
  smokeGrenades: number;
  uavCharges: number;
  uavActive: boolean;
  uavSecondsLeft: number;
  activeSlot: number;
  weapons: PlayerNetState['weapons'];
  reloading: boolean;
  inVehicleId: string | null;
  vehicleName: string | null;
  vehicleSpeedKmh: number;
  vehicleHp: number;
  vehicleMaxHp: number;
  nearbyPrompt: { kind: 'vehicle' | 'loot' | 'airdrop'; id: string; label: string } | null;
  aliveCount: number;
  totalCount: number;
  teamMode: TeamMode;
  mapId: MapId;
  phase: 'active' | 'finished';
  winnerName: string | null;
  winnerClanTag?: string | null;
  winnerClanColor?: string | null;
  victoryEmote: VictoryEmoteId;
  zonePhase: number;
  zoneShrinking: boolean;
  zoneNextIn: number;
  outsideZone: boolean;
  killFeed: MatchSnapshot['killFeed'];
  leaderboard: {
    id: string;
    name: string;
    clanTag?: string | null;
    clanColor?: string | null;
    kills: number;
    alive: boolean;
    isBot: boolean;
    isLocal: boolean;
  }[];
  lastKillBanner: {
    id: string;
    victimName: string;
    victimClanTag?: string | null;
    victimClanColor?: string | null;
    weaponName: string;
    headshot: boolean;
    distance: number;
    streak: number;
    multiKill: number;
    totalKills: number;
    firstBlood: boolean;
    coinsEarned: number;
    crystalsEarned: number;
    at: number;
  } | null;
  crystalBonusBanner: {
    id: string;
    crystals: number;
    label: string;
    at: number;
  } | null;
  callFeed: CalloutEvent[];
  spectating: boolean;
  spectateTarget: {
    id: string;
    name: string;
    clanTag?: string | null;
    clanColor?: string | null;
    hp: number;
    maxHp: number;
    armor: number;
    kills: number;
    weaponName: string;
    isBot: boolean;
  } | null;
  hitmarkerAt: number;
  hitKilled: boolean;
  hitHeadshot: boolean;
  hitShieldBreak: boolean;
  damagePopups: DamagePopup[];
  damageFlashAt: number;
  minimapPlayers: {
    x: number;
    z: number;
    yaw: number;
    isLocal: boolean;
    isTeammate?: boolean;
    parachuting?: boolean;
  }[];
  minimapVehicles: { x: number; z: number }[];
  minimapBarricades: { x: number; z: number }[];
  minimapCalls: { x: number; z: number; callType: CallType }[];
  minimapHelicopter: { x: number; z: number; yaw: number } | null;
  minimapAirdrops: { x: number; z: number; landed: boolean; opened: boolean }[];
  minimapJumpPads: { x: number; z: number }[];
  minimapUavEnemies: { x: number; z: number }[];
  redZone: RedZoneState | null;
  inRedZone: boolean;
  shelteredFromRedZone: boolean;
  evoUpgradeBanner: {
    id: string;
    tier: EvoShieldTier;
    tierName: string;
    maxArmor: number;
    hex: string;
    at: number;
  } | null;
  playerPos: { x: number; z: number };
  zoneInfo: { x: number; z: number; r: number; tx: number; tz: number; tr: number };
  fps: number;
  /** Qualidade EFETIVA em uso agora (pode ser menor que a escolhida
   *  se o Auto FPS rebaixou nesta partida). O painel mostra as duas —
   *  nunca finge que Ultra está ativo quando o efetivo é Equilibrado. */
  effectiveQuality: GraphicsQuality;
  /** Escala dinâmica de resolução em uso (1 = cheia; <1 = Auto FPS
   *  baixou a resolução interna para segurar o FPS). */
  graphicsDynamicScale: number;
  isSoftwareGl: boolean;
  adsActive: boolean;
  activeScope: ScopeId;
  playerYaw: number;
  scopeTarget: {
    name: string;
    clanTag?: string | null;
    clanColor?: string | null;
    distance: number;
    headshot: boolean;
  } | null;
  micEnabled: boolean;
  micAvailable: boolean;
  micError: string | null;
  speakerEnabled: boolean;
  talkingNames: string[];
  voicePeerCount: number;
  weather: WeatherState;
}

interface TracerLine {
  mesh: THREE.Mesh;
  expiresAt: number;
}

interface PhysicsProp {
  kind: 'barrel' | 'crate' | 'cone';
  instIdx: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  tiltX: number;
  tiltZ: number;
  vTiltX: number;
  vTiltZ: number;
  radius: number;
  halfH: number;
  /** Escondido pelo culling de props do nível de desempenho (só o desenho
   *  some — a física e o colisor continuam ativos). */
  culled: boolean;
}

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  colorHex: number;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
// Otimização (2026-12-09): estes dois eram `new THREE.Vector3` a cada
// tiro/acerto (alocação + GC no meio do tiroteio). Agora reutilizados.
const _UP = new THREE.Vector3(0, 1, 0);
const _hitProj = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _fogTargetColor = new THREE.Color();
const _cloudTarget = new THREE.Color();
const _sunColorTarget = new THREE.Color();
const _hemiSkyTarget = new THREE.Color();
const _hemiGndTarget = new THREE.Color();
const _rimColorTarget = new THREE.Color();

export class BattleRoyaleEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;
  private ambientLight!: THREE.AmbientLight;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Resolution, Quality, FPS & Auto Optimization (Default: Medium 3D for smooth performance)
  private resolutionId: MsiResolutionId = 'msi_fhd';
  private quality: GraphicsQuality = 'medium';
  private controlScheme: ControlScheme = 'emulator';
  private targetFps: TargetFps = 240;
  private autoOptimize = true;
  private dynamicScale = 1.0;
  private particleScale = 1.0;
  // Níveis de Desempenho (perfTiers.ts, tabela PERF_TIERS — fonte única):
  // o nível deriva da qualidade e alimenta sombras, culling e névoa.
  private perfTier: PerfTier = 'medio';
  // Escolha do jogador (seletor do lobby) x nível EFETIVO: o auto-degrade
  // da partida pode baixar `perfTier`/`quality` (efetivos), mas NUNCA
  // apaga a escolha — ela volta a valer ao retornar ao lobby e na
  // próxima partida. Sem essa separação, clicar em "Alto" no lobby
  // revertia sozinho para "Equilibrado" em poucos segundos (o degrade
  // rodava também no lobby e o App sincronizava o seletor para baixo).
  private chosenQuality: GraphicsQuality = 'medium';
  private chosenTier: PerfTier = 'medio';
  // Modo MANUAL (jogador clicou num nível): escolha ABSOLUTA — o Auto
  // FPS nunca desce de nível, nem em emergência sustentada (pedido
  // repetido 3x; a correção anterior ainda descia a ~10-15 FPS
  // sustentados no Moto G9). Só o modo Auto adapta o nível. Sem este
  // flag o engine nem sabia distinguir manual de Auto: tratava os dois
  // igual e rebaixava a escolha dele.
  private manualQuality = false;
  private propCullDistance = Infinity;
  private lootCullDistance = Infinity;
  private characterCullDistance = 170;
  private treeSwayDistance = 85;
  // Geração da construção do mundo (rebuildMapWorld em pedaços): cada
  // rebuild novo invalida os passos do anterior que ainda não rodaram.
  private mapWorldGen = 0;
  private shadowUpdateMs = 130;
  private shadowMoveThresholdSq = 4.8;
  // Celular fraco/intermediário (Moto G9): perfis constrained de
  // perfTiers.ts e sem MSAA. Aparelho forte/PC mantém o máximo.
  private constrainedGraphics = false;
  private fogDensityMul = 1.0;
  private currentAnisotropy = 0;
  // Auto FPS: janelas curtas (500 ms) de FPS real. A carência normal
  // protege a escolha manual por 2,5 s para o jogador VER o nível que
  // clicou, mas a carência de emergência é curta (600 ms): se estiver
  // travando de verdade (< emergencyFps), a resolução dinâmica cai já
  // na primeira janela — nada de 10 s congelado esperando resgate.
  private degradeGraceUntil = 0;
  private emergencyGraceUntil = 0;
  private floorLowFpsWindows = 0;
  private goodFpsWindows = 0;
  private recoveryWindows = 0;
  // Última descida de degrau do Auto FPS: cooldown longo entre
  // descidas para nunca despencar vários níveis em segundos
  // (2026-12-11: "quando eu escolho eles volta pra baixo DMS" —
  // Ultra a 15 FPS caía até o Leve em ~5 s).
  private lastTierDropAt = 0;
  private frameCount = 0;
  private lastCullAt = 0;
  private onPerfTierAutoChange?: (tier: PerfTier) => void;
  private lastRenderAt = 0;
  private lastOptCheckAt = 0;
  private optCheckFrames = 0;
  private pcControls: PcControlsConfig = loadPcControls();

  // Controle Bluetooth / Gamepad (Gamepad API, 2026-12-09): analógico
  // esquerdo move, direito mira, RT atira, LT mira, botões configuráveis.
  private gamepadConfig: GamepadControlsConfig = loadGamepadControls();
  private gamepadMoveX = 0;
  private gamepadMoveY = 0;
  private gamepadFireDown = false;
  private gamepadConnectedId: string | null = null;
  private gamepadPrevButtons: boolean[] = [];

  // World entities & caches
  private playerRigs = new Map<string, CharacterRig>();
  private vehicleRigs = new Map<string, VehicleRig>();
  private vehiclePrevSpeed = new Map<string, number>();
  private barricadeMeshes = new Map<string, BarricadeRig>();
  private airplaneRig: AirplaneRig | null = null;
  private airdropRigs = new Map<string, AirdropRig>();
  private pingMarkers = new Map<string, { group: THREE.Group; expiresAt: number }>();
  private lootMeshes = new Map<string, THREE.Group>();
  private lootBobs = new Map<string, THREE.Object3D>();
  private tracers: TracerLine[] = [];
  private tracerGeo: THREE.CylinderGeometry;
  private tracerMatAmber: THREE.MeshBasicMaterial;
  private tracerMatCyan: THREE.MeshBasicMaterial;
  private zoneCylinder: THREE.Mesh;
  private activeMapId: MapId = 'ilha_aurora';
  private mapWorldGroup: THREE.Group;
  private oceanMesh!: THREE.Mesh;
  private oceanMat!: THREE.MeshStandardMaterial;
  private terrainMat!: THREE.MeshStandardMaterial;
  private rockMat!: THREE.MeshStandardMaterial;

  // Movable Tree Physics state
  private canopyTrees: TreeSpawn[] = [];
  private palms: TreeSpawn[] = [];
  private canopyBaseY: Float32Array = new Float32Array(0);
  private palmBaseY: Float32Array = new Float32Array(0);
  private trunkInst: THREE.InstancedMesh | null = null;
  private crownInst: THREE.InstancedMesh | null = null;
  private palmTrunkInst: THREE.InstancedMesh | null = null;
  private frondInst: THREE.InstancedMesh | null = null;
  private canopyTiltX: Float32Array = new Float32Array(0);
  private canopyTiltZ: Float32Array = new Float32Array(0);
  private canopyVelX: Float32Array = new Float32Array(0);
  private canopyVelZ: Float32Array = new Float32Array(0);
  private canopyFallen: Uint8Array = new Uint8Array(0);
  private palmTiltX: Float32Array = new Float32Array(0);
  private palmTiltZ: Float32Array = new Float32Array(0);
  private palmVelX: Float32Array = new Float32Array(0);
  private palmVelZ: Float32Array = new Float32Array(0);
  private palmFallen: Uint8Array = new Uint8Array(0);

  // Movable World Props (Barrels, Crates, Cones) + Particle Pool
  private physicsProps: PhysicsProp[] = [];
  private barrelInst: THREE.InstancedMesh | null = null;
  private crateInst: THREE.InstancedMesh | null = null;
  private coneInst: THREE.InstancedMesh | null = null;
  private particleInst!: THREE.InstancedMesh;
  private particles: ParticleItem[] = [];
  private particleCursor = 0;

  private lastShadowAt = 0;
  private lastShadowX = 9999;
  private lastShadowZ = 9999;
  private cachedNearbyPrompt: LocalHudState['nearbyPrompt'] = null;
  private lastNearbyCheckAt = 0;
  private skyMesh!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private pmremGenerator!: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastBakedEnvKey = '';
  private atmospherePreset: AtmospherePresetId = loadSavedAtmospherePreset();
  private sunDir = new THREE.Vector3(0.55, 0.7, 0.45).normalize();
  private skyUniforms: {
    cloudColor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    cloudOpacity: { value: number };
  };

  // Weather kept permanently clear (no automatic rain/fog/sandstorm cycling)
  private currentWeather: WeatherState = { type: 'clear', intensity: 0, nextChangeIn: 0, locked: true };
  private weatherWindMult = 1.0;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainDrops: { x: number; y: number; z: number; speed: number; len: number }[] = [];
  private rainMat!: THREE.LineBasicMaterial;
  private weatherPoints!: THREE.Points;
  private weatherPointPositions!: Float32Array;
  private weatherDustDrifts: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  private weatherPointMat!: THREE.PointsMaterial;
  private weatherPointTex!: THREE.CanvasTexture;

  // Lobby 3D Character Showcase & Diorama
  private lobbyAppearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private lobbyRig: CharacterRig | null = null;
  private lobbyVehicle: VehicleRig;
  private lobbyDiorama: THREE.Group;
  private lobbyPassRing: THREE.Mesh | null = null;
  private lobbyBeaconMat: THREE.MeshStandardMaterial | null = null;
  // Lobby realista (2026-12-09, referência do Gilberto): dirigível com o
  // nome do jogo, anel verde brilhante sob o operador e neon do hangar.
  private lobbyBlimp: THREE.Group | null = null;
  private lobbyBlimpBaseX = 0;
  private lobbyGreenRing: THREE.Mesh | null = null;
  private lobbyGreenRingMat: THREE.MeshBasicMaterial | null = null;
  private lobbyPassMode = false;
  private lobbyYaw = 0.28;
  private lobbyTargetYaw = 0.28;

  // Network & Match State
  private ws: WebSocket | null = null;
  private localId = '';
  private inLobby = true;
  private latestSnapshot: MatchSnapshot | null = null;
  private cachedLoot: LootItemState[] = []; // loot do último snapshot que trouxe a lista
  private seenShotIds = new Set<string>();
  private seenExplosionIds = new Set<string>();
  private lastNetSendAt = 0;
  private lastHudPushAt = 0;

  // Modern BR Mechanics 3D Rigs & Visual Effects
  private jumpPadRigs: JumpPadRig[] = [];
  private grenadeMeshes = new Map<string, THREE.Group>();
  private smokeMeshes = new Map<string, { group: THREE.Group; radius: number; createdAt: number; expiresAt: number }>();
  private activeBlasts: {
    group: THREE.Group;
    flash: THREE.Mesh;
    ring: THREE.Mesh;
    createdAt: number;
    durationMs: number;
    maxRadius: number;
  }[] = [];
  private redZoneGroup: THREE.Group | null = null;
  private redZoneCylinder: THREE.Mesh | null = null;
  private redZoneRing: THREE.Mesh | null = null;
  private lastRedZoneId: string | null = null;
  private uavPulses: {
    mesh: THREE.Mesh;
    createdAt: number;
    durationMs: number;
    maxRadius: number;
  }[] = [];
  private lastUavAutoPingAt = 0;
  private evoUpgradeBanner: LocalHudState['evoUpgradeBanner'] = null;
  private cameraShake = 0;

  // Local player physics state
  private px = 0;
  private py = 0;
  private pz = 28;
  private pvx = 0;
  private pvz = 0;
  private vy = 0;
  private onGround = true;
  private dropPhase: DropPhase = 'landed';
  private parachuteOpenAt = 0;
  private yaw = 0;
  private pitch = -0.08;
  private crouching = false;
  private sliding = false;
  private slideUntil = 0;
  private slideCooldownUntil = 0;
  private slideDirX = 0;
  private slideDirZ = 0;
  private slideRoll = 0;
  private jumpPadBoostUntil = 0;
  private lastJumpPadAt = 0;
  private lastGrenadeThrowAt = 0;
  private sprinting = false;
  private adsActive = false;
  private activeScope: ScopeId = 'red_dot';
  private activeSlot = 0;
  private lastShotAt = 0;
  private localReloadUntil = 0;
  private lastAutoReloadAt = 0;
  private muzzleFlashUntil = 0;
  private hitmarkerAt = 0;
  private hitKilled = false;
  private hitHeadshot = false;
  private hitShieldBreak = false;
  private damagePopups: DamagePopup[] = [];
  private dmgPopupSeq = 0;
  private damageFlashAt = 0;
  private fpsWindowStartAt = 0;
  private fpsFrames = 0;
  private currentFps = 60;

  // Input states (Keyboard/Mouse + Mobile Touch)
  private keys = new Set<string>();
  private mouseFireDown = false;
  private mobileMoveX = 0;
  private mobileMoveY = 0;
  // HUD de carro (2026-12-11): pedais/direção/freio de mão touch,
  // separados do analógico a pé. Zerados ao sair do veículo.
  private vehicleTouchThrottle = 0;
  private vehicleTouchSteer = 0;
  private vehicleTouchBrake = false;
  private mobileFireDown = false;
  private pendingShot = false;
  private pointerLocked = false;

  // Call, Kills & Spectator State
  private voiceCall: VoiceCallManager;
  private micError: string | null = null;
  private talkingIds: string[] = [];
  private voicePeerIds: string[] = [];
  private callFeed: CalloutEvent[] = [];
  private lastKillBanner: LocalHudState['lastKillBanner'] = null;
  private crystalBonusBanner: LocalHudState['crystalBonusBanner'] = null;
  private localStepDist = 0;
  private lastSwimAudioAt = 0;
  private spectating = false;
  private spectateTargetId: string | null = null;
  private awardedWinTick = -1;

  // Victory Showcase & Custom Celebration Animation State
  private victoryActive = false;
  private victoryStartedAt = 0;
  private victorySpinYaw = 0;
  private victoryTargetSpinYaw = 0.25;
  private victoryEmote: VictoryEmoteId = 'champion';
  private lastVictoryBurstAt = 0;
  private victoryStageGroup: THREE.Group | null = null;
  private victoryStageRing: THREE.Mesh | null = null;

  // Callbacks
  private onHudUpdate: (hud: LocalHudState) => void;
  private onRewardEarned?: (reward: { coins: number; crystals: number; kills: number; wins: number }) => void;
  private onBanned?: (reason: string) => void;
  private onMissionEvent?: (event: MissionGameplayEvent) => void;
  private onRankedResult?: (result: RankedMatchResult) => void;

  // Bound event listeners
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onWindowBlurBound: () => void;
  private onResizeBound: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: LocalHudState) => void,
    onRewardEarned?: (reward: { coins: number; crystals: number; kills: number; wins: number }) => void,
    onBanned?: (reason: string) => void,
    onMissionEvent?: (event: MissionGameplayEvent) => void,
    onRankedResult?: (result: RankedMatchResult) => void,
    onPerfTierAutoChange?: (tier: PerfTier) => void,
    // Otimização (2026-12-09): qualidade inicial (nível de desempenho
    // resolvido no lobby) — o MSAA é decidido AQUI, na criação do
    // renderer, porque o WebGL não deixa trocar antialias depois. O
    // App passa a qualidade inicial; sem ela, cai no 'medium' de antes.
    initialQuality?: GraphicsQuality,
    // true = qualidade inicial veio de escolha manual salva (localStorage):
    // trava o nível desde a abertura, sem janela para o Auto FPS descer.
    initialManualQuality = false
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onRewardEarned = onRewardEarned;
    this.onBanned = onBanned;
    this.onMissionEvent = onMissionEvent;
    this.onRankedResult = onRankedResult;
    this.onPerfTierAutoChange = onPerfTierAutoChange;
    if (initialQuality) this.quality = initialQuality;
    this.manualQuality = initialManualQuality;
    this.chosenQuality = this.quality;
    this.chosenTier = perfTierForQuality(this.quality);
    this.perfTier = this.chosenTier;

    this.voiceCall = new VoiceCallManager({
      sendSignal: (targetId, signal) => {
        this.sendWs({ type: 'rtc_signal', targetId, signal });
      },
      onMicChanged: (enabled, err) => {
        this.micError = err ?? null;
        this.sendWs({ type: 'voice_state', talking: false, micEnabled: enabled });
        this.pushHud(true);
      },
      onSpeakingChanged: (talking) => {
        this.sendWs({
          type: 'voice_state',
          talking,
          micEnabled: this.voiceCall.isMicEnabled(),
        });
        this.pushHud(true);
      },
    });

    // 1. Detecta GPU/software e se é celular fraco/intermediário.
    // O nome do renderer decide o perfil: Adreno 610 (Moto G9) entra
    // no perfil constrained — Ultra continua o mais bonito, mas com
    // DPR/sombra/culling dimensionados para a GPU dele.
    const gpuRenderer = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return '';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return gpu;
    })();
    this.isSoftwareGl =
      !gpuRenderer ||
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer);
    this.constrainedGraphics = isConstrainedGraphicsEnv({
      gpuClass: classifyGpu(gpuRenderer),
      touch:
        typeof window !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0),
      memoryGB:
        (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8,
      cores: navigator.hardwareConcurrency || 8,
    });

    // 2. Renderer PBR. MSAA só em aparelho forte/PC nos níveis altos:
    // no Adreno 610 o multisampling (4 amostras por pixel) somado ao
    // DPR alto era um dos maiores custos do Ultra. No celular fraco o
    // DPR maior do Ultra compensa a nitidez sem pagar MSAA. O WebGL
    // não deixa trocar antialias depois da criação do contexto.
    const isHighTier =
      this.quality === 'high' || this.quality === 'ultra' || this.quality === 'realistic';
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.constrainedGraphics && isHighTier,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Saturação baixa estilo Free Fire (cores naturais): todos os
    // degraus bem abaixo do neutro, por qualidade em
    // applyResolutionAndQuality (Leve 0,82 até Ultra 0,90).
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    // Sombras: PCFSoft só no Alto/Ultra/Realista; Médio/Leve usam PCF
    // simples (4 taps em vez de 9 — bem mais leve por fragmento; no
    // software GL mantém o PCF simples). O tipo também é ajustado em
    // applyResolutionAndQuality quando o nível muda.
    this.renderer.shadowMap.type =
      this.isSoftwareGl || !isHighTier ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    // Sem object-fit: contain — o canvas já tem o mesmo aspecto do
    // container (applyResolutionAndQuality) e o 'contain' deixava uma
    // faixa preta na lateral quando o aspecto divergia (ex.: presets).

    this.container.appendChild(this.renderer.domElement);

    // 3. Scene + Preetham Atmospheric Sky Shader + Live PMREM IBL Reflections
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xd4e8f7);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xd4e8f7, 0.00098);
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.15, 650);
    this.camera.position.set(0, 12, 34);

    // 4. Physically-Aligned Outdoor PBR Lighting Rig (synced to Sky shader sun vector)
    this.ambientLight = new THREE.AmbientLight(0xf8fafc, 0.62);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xd9f0ff, 0x869872, 1.32);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 3.25);
    this.sunLight.position.set(78, 88, 62);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isSoftwareGl ? 512 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.radius = 2.4;
    const d = 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 290;
    this.sunLight.shadow.bias = -0.00042;
    this.sunLight.shadow.normalBias = 0.05;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.95);
    this.rimLight.position.set(-60, 42, -70);
    this.scene.add(this.rimLight);

    // 5. Shared GPU Tracer Pool + Procedural Textures (anisotropy capped for mobile bandwidth)
    this.tracerGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.tracerMatAmber = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.88,
    });
    this.tracerMatCyan = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });

    // Anisotropia do perfil da qualidade/aparelho (perfTiers.ts):
    // Ultra/Realista forte 8, constrained/Alto 4, Equilibrado/Leve 1.
    const maxAniso = Math.min(
      graphicsProfileFor(this.quality, this.constrainedGraphics).anisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.textures = createProceduralTextures(maxAniso);
    this.currentAnisotropy = maxAniso;

    this.skyUniforms = {
      cloudColor: { value: new THREE.Color(0xffffff) },
      sunDir: { value: this.sunDir.clone() },
      uTime: { value: 0 },
      cloudOpacity: { value: 0.42 },
    };

    this.mapWorldGroup = new THREE.Group();
    this.scene.add(this.mapWorldGroup);

    this.buildSkyDome();
    this.applyAtmosphereSky(true);
    this.rebuildMapWorld('ilha_aurora');
    this.buildParticlePool();
    this.initWeatherSystems();
    this.zoneCylinder = this.buildZoneWall();

    // Lobby 3D Tactical Helipad Showcase + Parked SUV
    this.lobbyDiorama = this.buildLobbyDiorama();
    this.lobbyVehicle = createVehicleModel('suv', this.isSoftwareGl, this.textures.contactShadow);
    const suvY = groundHeightAt(5.6, 19.8, this.activeMapId);
    this.lobbyVehicle.group.position.set(5.6, suvY, 19.8);
    this.lobbyVehicle.group.rotation.y = -0.58;
    this.scene.add(this.lobbyVehicle.group);
    this.rebuildLobbyRig();

    // Personagens GLB do GitHub (vinish.dev, CC BY 4.0) e veículos GLB
    // (Kenney CC0): carregam em segundo plano e, quando prontos, trocam
    // todos os rigs para os modelos novos. Se falharem, o jogo segue com
    // os modelos procedurais — sem travar nada.
    // 2026-12-11: o Rogue NÃO carrega mais no arranque — saiu do
    // Operador e dos bots (só os 3 humanos). Isso também tira 3,6 MB
    // da rajada de GLBs do início (menos risco de travar no celular).
    // O pushHud(true) depois de cada tentativa atualiza o aviso do lobby.
    // Paraquedista (padrão) e Médica de Combate (vinish.dev, CC BY 4.0):
    // carregam em segundo plano no arranque para o lobby mostrar o
    // Paraquedista de imediato; 2ª tentativa 6 s depois, igual ao Rogue.
    loadCharacterGlb('paratrooper').then(() => {
      this.upgradeRigsToGlb();
      this.pushHud(true);
    });
    loadCharacterGlb('medic').then(() => {
      this.upgradeRigsToGlb();
      this.pushHud(true);
    });
    loadCharacterGlb('infantry').then(() => {
      this.upgradeRigsToGlb();
      this.pushHud(true);
    });
    setTimeout(() => {
      if (!isCharacterGlbReady('paratrooper'))
        loadCharacterGlb('paratrooper').then(() => {
          this.upgradeRigsToGlb();
          this.pushHud(true);
        });
      if (!isCharacterGlbReady('medic'))
        loadCharacterGlb('medic').then(() => {
          this.upgradeRigsToGlb();
          this.pushHud(true);
        });
      if (!isCharacterGlbReady('infantry'))
        loadCharacterGlb('infantry').then(() => {
          this.upgradeRigsToGlb();
          this.pushHud(true);
        });
    }, 6000);
    // Veículos/arma/avião/animações: NÃO entram na rajada inicial junto
    // com os personagens (2026-12-11, otimização) — esperam 1,2 s para o
    // lobby abrir liso e o parse dos GLBs não travar tudo de uma vez.
    // Os upgrades já tratam chegada tardia; as retentativas de 6 s ficam.
    setTimeout(() => {
      loadVehicleGlbs().then(() => this.upgradeVehiclesToGlb());
    }, 1200);
    // Armas de verdade (Quaternius 50-lowpoly-guns, CC0): carregam em
    // segundo plano e trocam o modelo procedural pelo GLB quando prontas.
    setTimeout(() => {
      loadWeaponGlbs().then(() => this.refreshAllWeaponModels());
    }, 1200);
    setTimeout(() => {
      loadWeaponGlbs().then(() => this.refreshAllWeaponModels());
    }, 6000);
    // Animações realistas do humano (Mixamo, retarget): carregam em
    // segundo plano e entram nos rigs humanos quando prontas (o lobby
    // e a partida usam o humano só se ele for o escolhido no Operador).
    setTimeout(() => {
      loadHumanAnims().then(() => this.pushHud(true));
    }, 1200);
    setTimeout(() => {
      if (!isHumanAnimsReady()) loadHumanAnims().then(() => this.pushHud(true));
    }, 6000);
    // Avião de verdade (airplane.glb, "Red Passenger Airliner" do mint.gg, CC0): carrega em
    // segundo plano e troca o avião procedural pelo modelo real quando pronto.
    setTimeout(() => {
      loadAirplaneGlb().then(() => this.upgradeAirplaneToGlb());
    }, 1200);
    setTimeout(() => {
      if (!isAirplaneGlbReady()) loadAirplaneGlb().then(() => this.upgradeAirplaneToGlb());
    }, 6000);

    // 6. Apply initial MSI 5 resolution
    this.applyResolutionAndQuality();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 7. Bind Inputs & Resize
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onPointerLockChangeBound = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (!this.pointerLocked) {
        this.mouseFireDown = false;
      }
      this.pushHud(true);
    };
    this.onWindowBlurBound = () => {
      this.mouseFireDown = false;
      this.mobileFireDown = false;
      this.keys.clear();
      tacticalHaptics.cancel();
    };
    this.onResizeBound = () => this.applyResolutionAndQuality();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    window.addEventListener('resize', this.onResizeBound);

    this.startLoop();
  }

  private buildSkyDome(): void {
    // 1. Official mrdoob/three.js Preetham Physical Atmospheric Scattering Sky Shader
    this.skyMesh = createCompatibleSky();
    this.skyMesh.scale.setScalar(1150);
    this.scene.add(this.skyMesh);

    // 2. High-Altitude Soft Cirrus/Cumulus Cloud Layer (transparent overlay lit by sunDir)
    const cloudGeo = new THREE.SphereGeometry(520, 28, 18);
    const cloudMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform vec3 cloudColor;
        uniform vec3 sunDir;
        uniform float uTime;
        uniform float cloudOpacity;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          if (dir.y < 0.045) discard;
          vec2 uv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.0085, uTime * 0.003);
          float fbm = noise(uv) * 0.56 + noise(uv * 2.15 + 3.1) * 0.29 + noise(uv * 4.4 - 1.7) * 0.15;
          float mask = smoothstep(0.50, 0.82, fbm) * smoothstep(0.045, 0.26, dir.y) * smoothstep(0.98, 0.52, dir.y * 0.65);
          if (mask < 0.01) discard;
          float sunHighlight = pow(max(dot(dir, normalize(sunDir)), 0.0), 4.0) * 0.22;
          vec3 lit = cloudColor * (0.94 + sunHighlight);
          gl_FragColor = vec4(lit, mask * cloudOpacity);
        }
      `,
    });
    const clouds = new THREE.Mesh(cloudGeo, cloudMat);
    this.scene.add(clouds);
  }

  public getAtmospherePreset(): AtmospherePresetId {
    return this.atmospherePreset;
  }

  public setAtmospherePreset(id: AtmospherePresetId): void {
    if (!ATMOSPHERE_PRESETS[id]) return;
    this.atmospherePreset = id;
    saveAtmospherePreset(id);
    this.applyAtmosphereSky(false);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private applyAtmosphereSky(immediate: boolean): void {
    const preset = ATMOSPHERE_PRESETS[this.atmospherePreset] ?? ATMOSPHERE_PRESETS.midday;
    const isCanyon = !this.inLobby && this.activeMapId === 'canyon_rubro';
    const turbidity = isCanyon ? preset.turbidity + 1.45 : preset.turbidity;
    const rayleigh = isCanyon ? Math.max(1.1, preset.rayleigh + 0.15) : preset.rayleigh;

    const phi = THREE.MathUtils.degToRad(90 - preset.elevation);
    const theta = THREE.MathUtils.degToRad(preset.azimuth);
    this.sunDir.setFromSphericalCoords(1, phi, theta).normalize();

    const uniforms = this.skyMesh.material.uniforms;
    uniforms['turbidity'].value = turbidity;
    uniforms['rayleigh'].value = rayleigh;
    uniforms['mieCoefficient'].value = preset.mieCoefficient;
    uniforms['mieDirectionalG'].value = preset.mieDirectionalG;
    (uniforms['sunPosition'].value as THREE.Vector3).copy(this.sunDir);

    this.skyUniforms.sunDir.value.copy(this.sunDir);
    if (immediate) {
      this.skyUniforms.cloudColor.value.setHex(isCanyon ? 0xfef0dc : preset.cloudColor);
      this.skyUniforms.cloudOpacity.value = isCanyon
        ? preset.cloudOpacity * 0.72
        : preset.cloudOpacity;
      this.sunLight.position.set(
        this.sunDir.x * 125,
        Math.max(30, this.sunDir.y * 125),
        this.sunDir.z * 125
      );
      this.rimLight.position.set(-this.sunDir.x * 80, 44, -this.sunDir.z * 80);
      this.renderer.toneMappingExposure = preset.exposure;
    }

    // Bake live PMREM environment cubemap from the Preetham Sky shader (cached by preset+biome!)
    const bakeKey = `${preset.id}_${isCanyon ? 'canyon' : 'island'}`;
    if (bakeKey !== this.lastBakedEnvKey) {
      this.lastBakedEnvKey = bakeKey;
      const bakeScene = new THREE.Scene();
      const bakeSky = createCompatibleSky();
      bakeSky.scale.setScalar(200);
      const bu = bakeSky.material.uniforms;
      bu['turbidity'].value = turbidity;
      bu['rayleigh'].value = rayleigh;
      bu['mieCoefficient'].value = preset.mieCoefficient;
      bu['mieDirectionalG'].value = preset.mieDirectionalG;
      (bu['sunPosition'].value as THREE.Vector3).copy(this.sunDir);
      bakeScene.add(bakeSky);

      // Subtle bounce hemisphere floor in bake scene so metallic undersides pick up realistic ground tint
      const bounceGeo = new THREE.CircleGeometry(180, 24);
      const bounceMat = new THREE.MeshBasicMaterial({
        color: isCanyon ? 0xb57b4e : 0x6f8760,
        side: THREE.DoubleSide,
      });
      const bounce = new THREE.Mesh(bounceGeo, bounceMat);
      bounce.rotation.x = -Math.PI / 2;
      bounce.position.y = -4;
      bakeScene.add(bounce);

      const prevRt = this.envRenderTarget;
      this.envRenderTarget = this.pmremGenerator.fromScene(bakeScene, 0.035, 0.1, 450);
      this.scene.environment = this.envRenderTarget.texture;
      if (prevRt) prevRt.dispose();

      bakeSky.geometry.dispose();
      bakeSky.material.dispose();
      bounceGeo.dispose();
      bounceMat.dispose();
    }
  }

  // Otimização (2026-12-09 — "não travar em nenhum celular"): a construção
  // do mundo era TODA síncrona — terreno + 31/25 casas + árvores + props
  // de uma vez, travando a abertura do jogo e a entrada na partida por
  // centenas de ms no celular fraco. Agora o chão (terreno + mar) é
  // construído na hora, e o resto vai em pedaços de 8 casas por frame
  // (requestAnimationFrame): a tela nunca congela, e o mundo fica pronto
  // em ~5 quadros — durante o skydive ou no lobby, muito antes do
  // jogador pousar. `mapWorldGen` invalida os pedaços de um rebuild
  // antigo se outro rebuild começar no meio (troca de mapa rápida).
  // No fim, `renderer.compile` pré-compila os shaders (warmup): a
  // primeira renderização da partida não dá aquela travada de compilação
  // no meio da luta. Tudo isso é só construção/visual — colisão, loot,
  // zona e bots são do servidor e não dependem daqui.
  /** Congela as matrizes de um objeto estático do mundo: sem isso o
   *  Three recalcula matrixWorld de TODOS os objetos da cena a cada
   *  render (casas mescladas são ~1.447 meshes + terreno/estradas/
   *  instanciados) — custo fixo de CPU mesmo parado num campo aberto.
   *  Só para o que nunca se move; filhos animados (bob do loot, anel
   *  do jump pad) usam recursive=false no pai. */
  private freezeStatic(root: THREE.Object3D, recursive = true): void {
    root.updateMatrixWorld(true);
    if (recursive) {
      root.traverse((o) => {
        o.matrixAutoUpdate = false;
      });
    } else {
      root.matrixAutoUpdate = false;
    }
  }

  private rebuildMapWorld(mapId: MapId): void {
    const gen = ++this.mapWorldGen;
    this.activeMapId = mapId;
    disposeObject3D(this.mapWorldGroup);
    this.mapWorldGroup.clear();
    this.trunkInst = null;
    this.crownInst = null;
    this.palmTrunkInst = null;
    this.frondInst = null;
    this.barrelInst = null;
    this.crateInst = null;
    this.coneInst = null;
    this.canopyTrees = [];
    this.palms = [];
    this.physicsProps = [];
    this.jumpPadRigs = [];

    // Chão primeiro, na hora: o jogador cai do céu e o chão tem que
    // existir antes de qualquer coisa.
    this.oceanMesh = this.buildWaterPlane(mapId);
    this.buildTerrainAndRoads(mapId);
    this.applyAtmosphereSky(false);
    this.renderer.shadowMap.needsUpdate = true;

    // Resto em pedaços (8 casas por quadro).
    const world = getMapWorld(mapId);
    const houses = world.houses;
    let hi = 0;
    const step = () => {
      if (gen !== this.mapWorldGen || this.disposed) return;
      const end = Math.min(houses.length, hi + 8);
      for (; hi < end; hi++) {
        const houseGroup = createModularBuilding(houses[hi], this.textures, this.isSoftwareGl, mapId, hi);
        this.mapWorldGroup.add(houseGroup);
        this.freezeStatic(houseGroup);
      }
      if (hi < houses.length) {
        requestAnimationFrame(step);
        return;
      }
      if (gen !== this.mapWorldGen || this.disposed) return;
      this.buildInstancedFoliageAndRocks(mapId);
      this.buildMovableProps(mapId);
      this.buildJumpPads(mapId);
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Warmup é melhor esforço — se falhar, o jogo segue normal.
      }
    };
    requestAnimationFrame(step);
  }

  private buildJumpPads(mapId: MapId): void {
    const pads = getMapJumpPads(mapId);
    for (const def of pads) {
      const rig = createJumpPadModel();
      const y = groundHeightAt(def.x, def.z, mapId);
      rig.group.position.set(def.x, y, def.z);
      rig.group.rotation.y = def.yaw;
      this.mapWorldGroup.add(rig.group);
      this.freezeStatic(rig.group, false);
      this.jumpPadRigs.push(rig);
    }
  }

  private buildWaterPlane(mapId: MapId): THREE.Mesh {
    const isCanyon = mapId === 'canyon_rubro';
    const oceanGeo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: isCanyon ? 0x2b8698 : 0x2a7d96,
      roughness: 0.22,
      metalness: 0.38,
    });
    const ocean = new THREE.Mesh(oceanGeo, this.oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = WATER_LEVEL;
    ocean.receiveShadow = true;
    this.mapWorldGroup.add(ocean);

    if (!isCanyon) {
      // Shallow turquoise coastal ring around Ilha Aurora
      const shallowGeo = new THREE.RingGeometry(176, 226, 48);
      const shallowMat = new THREE.MeshStandardMaterial({
        color: 0x4aa3b5,
        transparent: true,
        opacity: 0.45,
        roughness: 0.24,
        depthWrite: false,
      });
      const shallow = new THREE.Mesh(shallowGeo, shallowMat);
      shallow.rotation.x = -Math.PI / 2;
      shallow.position.y = WATER_LEVEL + 0.05;
      this.mapWorldGroup.add(shallow);
      this.freezeStatic(shallow);
    }

    return ocean;
  }

  private buildTerrainAndRoads(mapId: MapId): void {
    const world = getMapWorld(mapId);
    const isCanyon = mapId === 'canyon_rubro';
    const size = 520;
    const segs = 128;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z, mapId);
      pos.setY(i, y);

      const r = Math.hypot(x, z);
      // ruído natural (fbm) em vez de seno — manchas orgânicas
      const n = fbmNoise(x * 0.035 + 40, z * 0.035 + 9, 3);
      const n2 = fbmNoise(x * 0.11 + 3, z * 0.11 + 17, 2);

      if (isCanyon) {
        if (y < -1.1) {
          // Oasis muddy silt / river bed
          _color.setRGB(0.68 + n * 0.06, 0.58 + n * 0.05, 0.42 + n2 * 0.04);
        } else if (y < 0.35) {
          // Sun-bleached oasis shoreline sand
          _color.setRGB(0.86 + n * 0.05, 0.72 + n * 0.05, 0.49 + n2 * 0.03);
        } else if (y > 6.2 || r > 177) {
          // Stratified terracotta red-rock canyon walls & high mesas
          _color.setRGB(0.61 + n * 0.11, 0.25 + n2 * 0.07, 0.17 + n * 0.04);
        } else if (y > 3.2) {
          // Terracotta plateau ochre
          _color.setRGB(0.75 + n * 0.08, 0.39 + n2 * 0.06, 0.24 + n * 0.04);
        } else {
          // Golden desert basin sand
          _color.setRGB(0.84 + n * 0.08, 0.61 + n2 * 0.06, 0.36 + n * 0.04);
        }
      } else {
        // Grama/terra/areia/neve com transição suave (splat por
        // altura + ruído, apexUpgrade.groundColorAt). O asfalto das
        // estradas entra por cima com borda suave (polygonOffset).
        groundColorAt(x, z, y, _color);
        const shade = 0.88 + n * 0.2;
        _color.multiplyScalar(shade);
        if (r > 196) _color.lerp(new THREE.Color(0xd4be92), Math.min(1, (r - 196) / 26));
      }
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: isCanyon ? null : this.textures.grassDetail,
      bumpMap: this.textures.terrainBump,
      bumpScale: isCanyon ? 0.08 : 0,
      roughness: isCanyon ? 0.96 : 0.94,
      metalness: 0.01,
    });
    const terrain = new THREE.Mesh(geo, this.terrainMat);
    terrain.receiveShadow = true;
    this.mapWorldGroup.add(terrain);
    this.freezeStatic(terrain);

    // Asphalt / Desert Sandstone Road Segments
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphalt,
      color: isCanyon ? 0xb59b7c : 0xffffff,
      roughness: isCanyon ? 0.88 : 0.8,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    for (const r of world.roads) {
      const dx = r.x2 - r.x1;
      const dz = r.z2 - r.z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const segCount = Math.max(12, Math.floor(len / 4.5));
      const roadGeo = new THREE.PlaneGeometry(r.width, len, 2, segCount);
      roadGeo.rotateX(-Math.PI / 2);
      roadGeo.rotateY(angle);

      const cx = (r.x1 + r.x2) * 0.5;
      const cz = (r.z1 + r.z2) * 0.5;
      const rPos = roadGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const wx = cx + rPos.getX(i);
        const wz = cz + rPos.getZ(i);
        rPos.setY(i, groundHeightAt(wx, wz, mapId) + 0.08);
      }
      roadGeo.computeVertexNormals();

      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.position.set(cx, 0, cz);
      roadMesh.receiveShadow = true;
      this.mapWorldGroup.add(roadMesh);
      this.freezeStatic(roadMesh);
    }
  }

  private buildInstancedFoliageAndRocks(mapId: MapId): void {
    const world = getMapWorld(mapId);
    const isCanyon = mapId === 'canyon_rubro';
    const trees = world.worldProps.trees;
    const rocks = world.worldProps.rocks;

    this.palms = trees.filter((t) => t.kind === 'palm');
    this.canopyTrees = trees.filter((t) => t.kind !== 'palm');

    this.canopyBaseY = new Float32Array(this.canopyTrees.length);
    this.canopyTiltX = new Float32Array(this.canopyTrees.length);
    this.canopyTiltZ = new Float32Array(this.canopyTrees.length);
    this.canopyVelX = new Float32Array(this.canopyTrees.length);
    this.canopyVelZ = new Float32Array(this.canopyTrees.length);
    this.canopyFallen = new Uint8Array(this.canopyTrees.length);

    this.palmBaseY = new Float32Array(this.palms.length);
    this.palmTiltX = new Float32Array(this.palms.length);
    this.palmTiltZ = new Float32Array(this.palms.length);
    this.palmVelX = new Float32Array(this.palms.length);
    this.palmVelZ = new Float32Array(this.palms.length);
    this.palmFallen = new Uint8Array(this.palms.length);

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 3.6, 8);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.bark,
      color: isCanyon ? 0xd6bfa6 : 0xffffff,
      roughness: 0.92,
    });
    const crownMat = new THREE.MeshStandardMaterial({
      map: this.textures.foliage,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    });

    if (this.canopyTrees.length > 0) {
      this.trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, this.canopyTrees.length);
      this.trunkInst.castShadow = true;
      this.trunkInst.receiveShadow = true;
      this.trunkInst.frustumCulled = false;

      const crownGeo = new THREE.IcosahedronGeometry(1.45, 1);
      this.crownInst = new THREE.InstancedMesh(crownGeo, crownMat, this.canopyTrees.length * 3);
      this.crownInst.castShadow = true;
      this.crownInst.receiveShadow = true;
      this.crownInst.frustumCulled = false;

      this.canopyTrees.forEach((t, i) => {
        const y = groundHeightAt(t.x, t.z, mapId);
        this.canopyBaseY[i] = y;
        const yaw = (i * 1.9) % (Math.PI * 2);
        _dummy.position.set(t.x, y, t.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.setScalar(t.scale);
        _dummy.updateMatrix();
        this.trunkInst!.setMatrixAt(i, _dummy.matrix);

        const baseHex = isCanyon
          ? t.kind === 'pine'
            ? 0x5c6e38
            : 0x7a8544
          : t.kind === 'pine'
          ? 0x4a7a4c
          : 0x5d8a52;
        const clusterOffsets: [number, number, number, number][] = [
          [0, 4.1, 0, 1.15],
          [0.65, 3.55, 0.45, 0.85],
          [-0.55, 3.7, -0.45, 0.88],
        ];
        clusterOffsets.forEach(([ox, oy, oz, cScale], cIdx) => {
          const cosR = Math.cos(yaw);
          const sinR = Math.sin(yaw);
          _dummy.position.set(
            t.x + (ox * cosR - oz * sinR) * t.scale,
            y + oy * t.scale,
            t.z + (ox * sinR + oz * cosR) * t.scale
          );
          _dummy.rotation.set(cIdx * 0.5, yaw + cIdx, cIdx * 0.3);
          _dummy.scale.set(
            t.scale * cScale * 1.08,
            t.scale * cScale * (t.kind === 'pine' ? 1.35 : 0.86),
            t.scale * cScale
          );
          _dummy.updateMatrix();
          this.crownInst!.setMatrixAt(i * 3 + cIdx, _dummy.matrix);
          _color.setHex(baseHex).offsetHSL(0, 0, (cIdx - 1) * 0.03);
          this.crownInst!.setColorAt(i * 3 + cIdx, _color);
        });
      });

      this.trunkInst.instanceMatrix.needsUpdate = true;
      this.crownInst.instanceMatrix.needsUpdate = true;
      if (this.crownInst.instanceColor) this.crownInst.instanceColor.needsUpdate = true;
      this.trunkInst.computeBoundingSphere();
      this.crownInst.computeBoundingSphere();
      this.mapWorldGroup.add(this.trunkInst, this.crownInst);
      this.freezeStatic(this.trunkInst);
      this.freezeStatic(this.crownInst);
    }

    // 2. Palm Trees (coastal on Ilha Aurora, oasis groves on Cânion Rubro)
    if (this.palms.length > 0) {
      const palmTrunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 5.2, 7);
      palmTrunkGeo.translate(0, 2.6, 0);
      this.palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, this.palms.length);
      this.palmTrunkInst.castShadow = true;
      this.palmTrunkInst.frustumCulled = false;

      const frondGeo = new THREE.BoxGeometry(0.45, 0.06, 2.3);
      frondGeo.translate(0, 0, 1.15);
      this.frondInst = new THREE.InstancedMesh(frondGeo, crownMat, this.palms.length * 5);
      this.frondInst.castShadow = true;
      this.frondInst.frustumCulled = false;

      this.palms.forEach((p, i) => {
        const y = groundHeightAt(p.x, p.z, mapId);
        this.palmBaseY[i] = y;
        const tilt = ((i % 5) - 2) * 0.04;
        this.palmTiltX[i] = tilt;
        this.palmTiltZ[i] = tilt * 0.7;
        _dummy.position.set(p.x, y, p.z);
        _dummy.rotation.set(tilt, i * 1.1, tilt * 0.7);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        this.palmTrunkInst!.setMatrixAt(i, _dummy.matrix);

        for (let f = 0; f < 5; f++) {
          const ang = (f / 5) * Math.PI * 2 + i;
          _dummy.position.set(p.x, y + 5.1 * p.scale, p.z);
          _dummy.rotation.set(0.32, ang, 0);
          _dummy.scale.setScalar(p.scale);
          _dummy.updateMatrix();
          this.frondInst!.setMatrixAt(i * 5 + f, _dummy.matrix);
          _color.setHex(isCanyon ? 0x679c42 : 0x5da348);
          this.frondInst!.setColorAt(i * 5 + f, _color);
        }
      });
      this.palmTrunkInst.instanceMatrix.needsUpdate = true;
      this.frondInst.instanceMatrix.needsUpdate = true;
      if (this.frondInst.instanceColor) this.frondInst.instanceColor.needsUpdate = true;
      this.palmTrunkInst.computeBoundingSphere();
      this.frondInst.computeBoundingSphere();
      this.mapWorldGroup.add(this.palmTrunkInst, this.frondInst);
      this.freezeStatic(this.palmTrunkInst);
      this.freezeStatic(this.frondInst);
    }

    // 3. Roadside Utility Street Lamps
    const lampCoords: [number, number, number][] = [];
    for (let z = -130; z <= 130; z += 36) {
      if (Math.abs(z) < 16) continue;
      lampCoords.push([5.4, z, Math.PI]);
      lampCoords.push([-5.4, z, 0]);
    }
    for (let x = -130; x <= 130; x += 38) {
      if (Math.abs(x) < 16) continue;
      lampCoords.push([x, 5.4, -Math.PI / 2]);
    }
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 4.8, 6);
    poleGeo.translate(0, 2.4, 0);
    const poleMat = new THREE.MeshStandardMaterial({
      color: isCanyon ? 0x5c4738 : 0x334155,
      metalness: 0.7,
      roughness: 0.4,
    });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
    poleInst.castShadow = true;

    const bulbGeo = new THREE.BoxGeometry(0.45, 0.12, 0.25);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: isCanyon ? 0xf59e0b : 0xfde68a,
      emissiveIntensity: 0.75,
    });
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);

    lampCoords.forEach(([lx, lz, rot], i) => {
      const ly = groundHeightAt(lx, lz, mapId);
      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set(0, rot, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      poleInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(lx - Math.cos(rot) * 0.35, ly + 4.75, lz + Math.sin(rot) * 0.35);
      _dummy.updateMatrix();
      bulbInst.setMatrixAt(i, _dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    this.mapWorldGroup.add(poleInst, bulbInst);
    this.freezeStatic(poleInst);
    this.freezeStatic(bulbInst);

    // 4. Rocks / Sandstone Boulders InstancedMesh
    if (rocks.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(0.95, 1);
      this.rockMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        bumpMap: this.textures.terrainBump,
        bumpScale: 0,
        roughness: 0.9,
        metalness: 0.05,
        flatShading: true,
      });
      const rockInst = new THREE.InstancedMesh(rockGeo, this.rockMat, rocks.length);
      rockInst.castShadow = true;
      rockInst.receiveShadow = true;

      rocks.forEach((rk, i) => {
        const y = groundHeightAt(rk.x, rk.z, mapId);
        _dummy.position.set(rk.x, y + rk.scale * 0.25, rk.z);
        _dummy.rotation.set(0.15, rk.rotY, 0.1);
        _dummy.scale.set(rk.scale * 1.2, rk.scale * 0.78, rk.scale);
        _dummy.updateMatrix();
        rockInst.setMatrixAt(i, _dummy.matrix);
        if (isCanyon) {
          const t = (i % 5) * 0.045;
          _color.setRGB(0.64 + t, 0.31 + t * 0.6, 0.2 + t * 0.4);
        } else {
          const shade = 0.56 + (i % 5) * 0.05;
          _color.setRGB(shade, shade, shade + 0.02);
        }
        rockInst.setColorAt(i, _color);
      });
      rockInst.instanceMatrix.needsUpdate = true;
      if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
      rockInst.computeBoundingSphere();
      this.mapWorldGroup.add(rockInst);
    this.freezeStatic(rockInst);
    }
  }

  private buildMovableProps(mapId: MapId): void {
    const world = getMapWorld(mapId);
    const barrels = world.propSpawns.filter((p) => p.kind === 'barrel');
    const crates = world.propSpawns.filter((p) => p.kind === 'crate');
    const cones = world.propSpawns.filter((p) => p.kind === 'cone');

    this.physicsProps = [];

    if (barrels.length > 0) {
      const geo = new THREE.CylinderGeometry(0.36, 0.36, 0.95, 8);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.45,
        metalness: 0.35,
        flatShading: true,
      });
      this.barrelInst = new THREE.InstancedMesh(geo, mat, barrels.length);
      this.barrelInst.castShadow = true;
      this.barrelInst.frustumCulled = false;
      barrels.forEach((b, idx) => {
        const y = groundHeightAt(b.x, b.z, mapId) + 0.475;
        this.physicsProps.push({
          kind: 'barrel',
          instIdx: idx,
          x: b.x,
          y,
          z: b.z,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: idx * 0.7,
          tiltX: 0,
          tiltZ: 0,
          vTiltX: 0,
          vTiltZ: 0,
          radius: 0.44,
          halfH: 0.475,
          culled: false,
        });
        _dummy.position.set(b.x, y, b.z);
        _dummy.rotation.set(0, idx * 0.7, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.barrelInst!.setMatrixAt(idx, _dummy.matrix);
      });
      this.barrelInst.instanceMatrix.needsUpdate = true;
      this.mapWorldGroup.add(this.barrelInst);
    this.freezeStatic(this.barrelInst);
    }

    if (crates.length > 0) {
      const geo = new THREE.BoxGeometry(0.82, 0.78, 0.82);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x92683e,
        roughness: 0.78,
        metalness: 0.08,
        flatShading: true,
      });
      this.crateInst = new THREE.InstancedMesh(geo, mat, crates.length);
      this.crateInst.castShadow = true;
      this.crateInst.frustumCulled = false;
      crates.forEach((c, idx) => {
        const y = groundHeightAt(c.x, c.z, mapId) + 0.39;
        this.physicsProps.push({
          kind: 'crate',
          instIdx: idx,
          x: c.x,
          y,
          z: c.z,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: idx * 1.1,
          tiltX: 0,
          tiltZ: 0,
          vTiltX: 0,
          vTiltZ: 0,
          radius: 0.52,
          halfH: 0.39,
          culled: false,
        });
        _dummy.position.set(c.x, y, c.z);
        _dummy.rotation.set(0, idx * 1.1, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.crateInst!.setMatrixAt(idx, _dummy.matrix);
      });
      this.crateInst.instanceMatrix.needsUpdate = true;
      this.mapWorldGroup.add(this.crateInst);
    this.freezeStatic(this.crateInst);
    }

    if (cones.length > 0) {
      const geo = new THREE.ConeGeometry(0.24, 0.68, 6);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.55,
        metalness: 0.1,
        flatShading: true,
      });
      this.coneInst = new THREE.InstancedMesh(geo, mat, cones.length);
      this.coneInst.castShadow = true;
      this.coneInst.frustumCulled = false;
      cones.forEach((cn, idx) => {
        const y = groundHeightAt(cn.x, cn.z, mapId) + 0.34;
        this.physicsProps.push({
          kind: 'cone',
          instIdx: idx,
          x: cn.x,
          y,
          z: cn.z,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: 0,
          tiltX: 0,
          tiltZ: 0,
          vTiltX: 0,
          vTiltZ: 0,
          radius: 0.3,
          halfH: 0.34,
          culled: false,
        });
        _dummy.position.set(cn.x, y, cn.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.coneInst!.setMatrixAt(idx, _dummy.matrix);
      });
      this.coneInst.instanceMatrix.needsUpdate = true;
      this.mapWorldGroup.add(this.coneInst);
    this.freezeStatic(this.coneInst);
    }
  }

  /**
   * Culling de props pequenos por nível de desempenho (tabela PERF_TIERS):
   * barris/caixas/cones além de `propCullDistance` do jogador são
   * escondidos (matriz com escala 0) e restaurados quando o jogador se
   * aproxima. NADA é removido: a física e o colisor continuam ativos, e
   * o loot/casas/árvores nunca entram aqui. Roda no máximo 2× por segundo.
   * Um prop escondido que for arremessado continua simulado; a matriz só
   * volta a ser escrita quando ele reaparecer (o passo de física pula a
   * escrita de props `culled`).
   */
  private cullFarProps(now: number): void {
    if (this.inLobby) return;
    if (now - this.lastCullAt < 500) return;
    this.lastCullAt = now;
    if (Number.isFinite(this.propCullDistance) && this.physicsProps.length > 0) {
      const cullSq = this.propCullDistance * this.propCullDistance;
      let barrelDirty = false;
      let crateDirty = false;
      let coneDirty = false;
      for (const pr of this.physicsProps) {
        const dx = pr.x - this.px;
        const dz = pr.z - this.pz;
        const wantCulled = dx * dx + dz * dz > cullSq;
        if (wantCulled === pr.culled) continue;
        pr.culled = wantCulled;
        _dummy.position.set(pr.x, pr.y, pr.z);
        _dummy.rotation.set(pr.tiltX, pr.yaw, pr.tiltZ);
        _dummy.scale.setScalar(wantCulled ? 0 : 1);
        _dummy.updateMatrix();
        if (pr.kind === 'barrel' && this.barrelInst) {
          this.barrelInst.setMatrixAt(pr.instIdx, _dummy.matrix);
          barrelDirty = true;
        } else if (pr.kind === 'crate' && this.crateInst) {
          this.crateInst.setMatrixAt(pr.instIdx, _dummy.matrix);
          crateDirty = true;
        } else if (pr.kind === 'cone' && this.coneInst) {
          this.coneInst.setMatrixAt(pr.instIdx, _dummy.matrix);
          coneDirty = true;
        }
      }
      if (barrelDirty && this.barrelInst) this.barrelInst.instanceMatrix.needsUpdate = true;
      if (crateDirty && this.crateInst) this.crateInst.instanceMatrix.needsUpdate = true;
      if (coneDirty && this.coneInst) this.coneInst.instanceMatrix.needsUpdate = true;
    }

    // Loot no chão além de lootCullDistance some (só o desenho; pegar
    // loot, minimapa e o aviso "perto" não dependem da visibilidade).
    // Loot é pequeno e some na névoa longe mesmo — no Leve (70 m) isso
    // corta ~200 meshes da cena. Sem culling no Alto (Infinity).
    if (Number.isFinite(this.lootCullDistance)) {
      const lootCullSq = this.lootCullDistance * this.lootCullDistance;
      for (const mesh of this.lootMeshes.values()) {
        const dx = mesh.position.x - this.px;
        const dz = mesh.position.z - this.pz;
        mesh.visible = dx * dx + dz * dz <= lootCullSq;
      }
    }
  }

  /** Restaura todo o loot escondido (ao subir para o Alto, que não usa
   *  culling, ou ao trocar de mapa). */
  private restoreCulledLoot(): void {
    for (const mesh of this.lootMeshes.values()) mesh.visible = true;
  }

  /** Restaura todos os props escondidos (ao subir para o Alto, que não
   *  usa culling, ou ao trocar de mapa). */
  private restoreCulledProps(): void {
    if (this.physicsProps.length === 0) return;
    let barrelDirty = false;
    let crateDirty = false;
    let coneDirty = false;
    for (const pr of this.physicsProps) {
      if (!pr.culled) continue;
      pr.culled = false;
      _dummy.position.set(pr.x, pr.y, pr.z);
      _dummy.rotation.set(pr.tiltX, pr.yaw, pr.tiltZ);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      if (pr.kind === 'barrel' && this.barrelInst) {
        this.barrelInst.setMatrixAt(pr.instIdx, _dummy.matrix);
        barrelDirty = true;
      } else if (pr.kind === 'crate' && this.crateInst) {
        this.crateInst.setMatrixAt(pr.instIdx, _dummy.matrix);
        crateDirty = true;
      } else if (pr.kind === 'cone' && this.coneInst) {
        this.coneInst.setMatrixAt(pr.instIdx, _dummy.matrix);
        coneDirty = true;
      }
    }
    if (barrelDirty && this.barrelInst) this.barrelInst.instanceMatrix.needsUpdate = true;
    if (crateDirty && this.crateInst) this.crateInst.instanceMatrix.needsUpdate = true;
    if (coneDirty && this.coneInst) this.coneInst.instanceMatrix.needsUpdate = true;
  }

  private buildParticlePool(): void {
    // Pooled 3D Debris / Leaf / Spark Particles
    const maxParticles = 120;
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, maxParticles);
    this.particleInst.frustumCulled = false;
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        colorHex: 0xfbbf24,
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
      _color.setHex(0xffffff);
      this.particleInst.setColorAt(i, _color);
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    this.scene.add(this.particleInst);
  }

  private initWeatherSystems(): void {
    // 1. Rain Streaks (LineSegments around active camera)
    const rainCount = 620;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 48,
        y: (Math.random() - 0.5) * 26,
        z: (Math.random() - 0.5) * 48,
        speed: 26 + Math.random() * 11,
        len: 0.72 + Math.random() * 0.55,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe3f7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // 2. Soft Radial Texture for Fog Wisps & Sandstorm Grains
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.38)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    this.weatherPointTex = new THREE.CanvasTexture(c);
    this.weatherPointTex.colorSpace = THREE.SRGBColorSpace;

    const dustCount = 500;
    this.weatherPointPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      this.weatherDustDrifts.push({
        x: (Math.random() - 0.5) * 46,
        y: (Math.random() - 0.5) * 16,
        z: (Math.random() - 0.5) * 46,
        phase: Math.random() * Math.PI * 2,
        speed: 0.75 + Math.random() * 0.6,
      });
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPointPositions, 3));
    this.weatherPointMat = new THREE.PointsMaterial({
      map: this.weatherPointTex,
      color: 0xd99b52,
      size: 1.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(dustGeo, this.weatherPointMat);
    this.weatherPoints.frustumCulled = false;
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);
  }

  public setMatchWeather(weather: WeatherType | 'dynamic'): void {
    this.sendWs({ type: 'set_weather', weather });
  }

  private stepWeatherVisuals(dt: number, _now: number, _elapsed: number): void {
    const isMatch = !this.inLobby && !this.disposed;
    // Automatic weather disabled — smoothly maintain crisp Preetham Sky PBR lighting preset
    const preset = ATMOSPHERE_PRESETS[this.atmospherePreset] ?? ATMOSPHERE_PRESETS.midday;
    const isRealistic = this.quality === 'realistic';
    const isCanyonClear = isMatch && this.activeMapId === 'canyon_rubro';

    const targetFogDensity =
      preset.fogDensity * (isRealistic ? 1.08 : 0.96) * this.fogDensityMul;
    _fogTargetColor.setHex(preset.fogColor);
    if (isCanyonClear) _fogTargetColor.lerp(_color.setHex(0xeed3b4), 0.55);

    _cloudTarget.setHex(preset.cloudColor);
    if (isCanyonClear) _cloudTarget.lerp(_color.setHex(0xfef0dc), 0.5);
    const targetCloudOpacity = isCanyonClear ? preset.cloudOpacity * 0.72 : preset.cloudOpacity;

    _sunColorTarget.setHex(preset.sunColor);
    if (isCanyonClear) _sunColorTarget.lerp(_color.setHex(0xffe0b5), 0.42);
    const targetSunInt = preset.sunIntensity * (isRealistic ? 1.06 : 1.0);

    _hemiSkyTarget.setHex(preset.hemiSky);
    if (isCanyonClear) _hemiSkyTarget.lerp(_color.setHex(0xfce7cd), 0.45);
    _hemiGndTarget.setHex(isCanyonClear ? 0xc28654 : preset.hemiGround);
    const targetHemiInt = preset.hemiIntensity * (isRealistic ? 1.04 : 1.0);
    const targetAmbInt = preset.ambientIntensity;

    _rimColorTarget.setHex(isCanyonClear ? 0xfcd9b6 : preset.rimColor);
    const targetRimInt = preset.rimIntensity * (isRealistic ? 1.1 : 1.0);
    const targetExposure = preset.exposure + (isRealistic ? 0.04 : 0);

    const blendRate = isMatch ? 3.5 : 6.0;
    const colorAlpha = 1 - Math.exp(-blendRate * dt);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, targetFogDensity, blendRate, dt);
      this.scene.fog.color.lerp(_fogTargetColor, colorAlpha);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this.scene.fog.color);
      }
    }

    this.skyUniforms.cloudColor.value.lerp(_cloudTarget, colorAlpha);
    this.skyUniforms.cloudOpacity.value = THREE.MathUtils.damp(
      this.skyUniforms.cloudOpacity.value,
      targetCloudOpacity,
      blendRate,
      dt
    );

    this.sunLight.color.lerp(_sunColorTarget, colorAlpha);
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, targetSunInt, blendRate, dt);
    this.hemiLight.color.lerp(_hemiSkyTarget, colorAlpha);
    this.hemiLight.groundColor.lerp(_hemiGndTarget, colorAlpha);
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, targetHemiInt, blendRate, dt);
    this.ambientLight.intensity = THREE.MathUtils.damp(this.ambientLight.intensity, targetAmbInt, blendRate, dt);
    this.rimLight.color.lerp(_rimColorTarget, colorAlpha);
    this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, targetRimInt, blendRate, dt);
    this.rimLight.position.set(-this.sunDir.x * 80, 44, -this.sunDir.z * 80);
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      targetExposure,
      blendRate,
      dt
    );
    this.weatherWindMult = THREE.MathUtils.damp(this.weatherWindMult, 1.0, blendRate, dt);

    // Keep all storm/fog particle emitters hidden & weather ambient audio silent
    if (this.rainLines) this.rainLines.visible = false;
    if (this.weatherPoints) this.weatherPoints.visible = false;
    this.currentWeather = { type: 'clear', intensity: 0, nextChangeIn: 0, locked: true };
    tacticalAudio.updateWeatherAudio('clear', false, false);
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed = 5
  ): void {
    const n = Math.max(1, Math.round(count * this.particleScale));
    for (let k = 0; k < n; k++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.6 + Math.random() * speed * 0.75;
      p.vz = Math.sin(ang) * spd;
      p.maxLife = 0.4 + Math.random() * 0.45;
      p.life = p.maxLife;
      p.size = 0.7 + Math.random() * 0.9;
      p.colorHex = colorHex;
      _color.setHex(colorHex);
      this.particleInst.setColorAt(this.particleCursor === 0 ? this.particles.length - 1 : this.particleCursor - 1, _color);
    }
    if (this.particleInst.instanceColor) {
      this.particleInst.instanceColor.needsUpdate = true;
    }
  }

  private impulseTreesAround(
    ix: number,
    iz: number,
    dirX: number,
    dirZ: number,
    radius: number,
    force: number,
    canTopple = false
  ): void {
    const rSq = radius * radius;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;

    for (let i = 0; i < this.canopyTrees.length; i++) {
      const t = this.canopyTrees[i];
      const dx = t.x - ix;
      const dz = t.z - iz;
      if (dx * dx + dz * dz < rSq) {
        this.canopyVelX[i] += nz * force;
        this.canopyVelZ[i] -= nx * force;
        if (canTopple && t.scale < 1.08) {
          this.canopyFallen[i] = 1;
        }
        this.spawnParticles(t.x, this.canopyBaseY[i] + 2.8 * t.scale, t.z, 0x4d7c0f, 6, 4.5);
      }
    }

    for (let i = 0; i < this.palms.length; i++) {
      const p = this.palms[i];
      const dx = p.x - ix;
      const dz = p.z - iz;
      if (dx * dx + dz * dz < rSq) {
        this.palmVelX[i] += nz * force * 1.15;
        this.palmVelZ[i] -= nx * force * 1.15;
        if (canTopple) {
          this.palmFallen[i] = 1;
        }
        this.spawnParticles(p.x, this.palmBaseY[i] + 3.8 * p.scale, p.z, 0x65a30d, 6, 4.5);
      }
    }
  }

  // Textura de canvas (padrão já usado em textures.ts): desenha um
  // paraquedas branco/verde sobre fundo escuro — mural do hangar e
  // emblema do operador. Arte própria, desenhada por código.
  private makeParachuteCanvasTexture(withText: string | null): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);
    // Fundo escuro do hangar (transparente nas bordas do mural).
    ctx.fillStyle = '#232a31';
    ctx.fillRect(0, 0, 512, 512);
    // Brilho verde de fundo.
    const glow = ctx.createRadialGradient(256, 220, 20, 256, 220, 260);
    glow.addColorStop(0, 'rgba(34,255,136,0.28)');
    glow.addColorStop(1, 'rgba(34,255,136,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 512);
    // Paraquedas: cúpula branca com gomos verdes.
    ctx.beginPath();
    ctx.moveTo(76, 250);
    ctx.arc(256, 250, 180, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#e8eef2';
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(76, 250);
    ctx.arc(256, 250, 180, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#22c55e';
    for (const x of [150, 256, 362]) {
      ctx.beginPath();
      ctx.moveTo(x - 34, 70);
      ctx.lineTo(x + 34, 70);
      ctx.lineTo(x + 12, 252);
      ctx.lineTo(x - 12, 252);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#d7dee5';
    ctx.lineWidth = 5;
    for (const x of [96, 166, 256, 346, 416]) {
      ctx.beginPath();
      ctx.moveTo(x, 246);
      ctx.lineTo(256, 430);
      ctx.stroke();
    }
    // Pessoa pendurada.
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath();
    ctx.arc(256, 448, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(246, 462, 20, 26);
    if (withText) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 44px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(withText, 256, 500 - 460);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Textura de canvas com o nome do jogo para o lado do dirigível.
  private makeBlimpLabelTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 1024, 256);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'italic 900 118px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TOPOX', 512, 118);
    // Paraquedinho verde antes do nome, como o logo do jogo.
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(72, 108, 42, Math.PI, 0);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Lobby realista (2026-12-09, referência do Gilberto): plataforma
  // redonda com anel verde brilhante, piso escuro brilhante (reflexo),
  // hangar ao fundo com neon verde + mural de paraquedas, caixas
  // amarelo/preto, dirigível "TOPOX" no céu, torre de vigia e
  // árvores ao longe, céu azul. Tudo procedural, com os modelos do jogo.
  // A câmera do lobby fica ao sul do operador (z maior) olhando para o
  // norte (-z): o cenário fica atrás do operador, em z local negativo.
  private buildLobbyDiorama(): THREE.Group {
    const g = new THREE.Group();
    const lx = 1.6;
    const lz = 25.5;
    const ly = groundHeightAt(lx, lz);
    g.position.set(lx, ly, lz);

    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.6, metalness: 0.45 });
    const darkerMetal = new THREE.MeshStandardMaterial({ color: 0x1c2127, roughness: 0.55, metalness: 0.5 });
    const neonGreen = new THREE.MeshBasicMaterial({ color: 0x22ff88 });
    const neonGreenDim = new THREE.MeshBasicMaterial({ color: 0x16a34a });

    // Piso escuro brilhante (asfalto molhado / reflexo) — disco grande.
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 13, 0.12, 40),
      new THREE.MeshStandardMaterial({ color: 0x232a31, roughness: 0.22, metalness: 0.55 })
    );
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    g.add(floor);
    const floorOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20, 0.1, 40),
      new THREE.MeshStandardMaterial({ color: 0x161b21, roughness: 0.35, metalness: 0.4 })
    );
    floorOuter.position.y = -0.08;
    floorOuter.receiveShadow = true;
    g.add(floorOuter);

    // Plataforma redonda do operador (concreto escuro liso, sem o "H"
    // gigante do helipad — o H amarelo dominava o piso do lobby).
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.7, 0.2, 24),
      new THREE.MeshStandardMaterial({
        color: 0x2e343c,
        roughness: 0.8,
        metalness: 0.1,
      })
    );
    pad.position.y = 0.06;
    pad.receiveShadow = true;
    g.add(pad);

    // Outer steel rim
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(3.55, 3.8, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 })
    );
    rim.position.y = 0.01;
    rim.receiveShadow = true;
    g.add(rim);

    // Anel verde brilhante ao redor da plataforma (igual ao da referência).
    const greenRingMat = new THREE.MeshBasicMaterial({
      color: 0x22ff88,
      transparent: true,
      opacity: 0.95,
    });
    const greenRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.09, 10, 64), greenRingMat);
    greenRing.rotation.x = Math.PI * 0.5;
    greenRing.position.y = 0.2;
    g.add(greenRing);
    this.lobbyGreenRing = greenRing;
    this.lobbyGreenRingMat = greenRingMat;
    // Segundo arco verde quebrado, como o piso da referência.
    const greenArc = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.05, 8, 64, Math.PI * 0.9), neonGreenDim);
    greenArc.rotation.x = Math.PI * 0.5;
    greenArc.rotation.z = Math.PI * 1.05;
    greenArc.position.y = 0.18;
    g.add(greenArc);

    // ---- Hangar ao fundo (atrás do operador) ----
    const hangar = new THREE.Group();
    hangar.position.set(0, 0, -10.5);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(17, 8.5, 0.7), darkMetal);
    wall.position.y = 4.25;
    wall.castShadow = true;
    wall.receiveShadow = true;
    hangar.add(wall);
    // Telhado em balanço.
    const roof = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.5, 3.2), darkerMetal);
    roof.position.set(0, 8.7, 0.9);
    roof.castShadow = true;
    hangar.add(roof);
    // Pilares laterais.
    for (const px of [-8.2, 8.2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8.5, 1.1), darkerMetal);
      pillar.position.set(px, 4.25, 0.3);
      pillar.castShadow = true;
      hangar.add(pillar);
    }
    // Neon verde: faixas verticais + faixa horizontal no topo.
    for (const px of [-6.5, -3.2, 3.2, 6.5]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.6, 0.1), neonGreen);
      strip.position.set(px, 4.1, 0.42);
      hangar.add(strip);
    }
    const topStrip = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.16, 0.1), neonGreen);
    topStrip.position.set(0, 8.1, 0.42);
    hangar.add(topStrip);
    // Mural do paraquedas (textura de canvas desenhada por código).
    const mural = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshStandardMaterial({
        map: this.makeParachuteCanvasTexture(null),
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    mural.position.set(-2.6, 4.3, 0.44);
    hangar.add(mural);
    g.add(hangar);

    // ---- Caixas amarelo/preto (suprimento) ao lado do hangar ----
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7, metalness: 0.15 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8, metalness: 0.2 });
    const addCrate = (x: number, y: number, z: number, s: number, ry: number) => {
      const crate = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), yellowMat);
      body.castShadow = true;
      body.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 0.16, s * 1.02), blackMat);
      band.position.y = s * 0.12;
      crate.add(body, band);
      crate.position.set(x, y, z);
      crate.rotation.y = ry;
      g.add(crate);
    };
    // Caixas empilhadas: a de cima apoia na de baixo (antes flutuava
    // ~12 cm: y 1.28 com topo da de baixo em 0.84 + metade 0.32 = 1.16).
    addCrate(-6.4, 0.42, -7.6, 1.05, 0.3);
    addCrate(-6.2, 1.16, -7.5, 0.8, -0.15);
    addCrate(-7.8, 0.36, -6.4, 0.9, 0.9);
    addCrate(6.6, 0.42, -7.8, 1.05, -0.4);
    addCrate(6.5, 1.16, -7.7, 0.8, 0.25);
    addCrate(7.9, 0.36, -6.6, 0.9, 0.1);

    // Faixas de neon verde no piso, como as da referência.
    for (const [sx, sz, w] of [
      [-8.5, -4.5, 6],
      [8.5, -4.5, 6],
      [0, -8.2, 10],
    ] as const) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.14), neonGreenDim);
      strip.position.set(sx, 0.06, sz);
      g.add(strip);
    }

    // ---- Torre de vigia ao longe (esquerda) ----
    const tower = new THREE.Group();
    tower.position.set(-15, 0, -24);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3f3a33, roughness: 0.85 });
    for (const [tx, tz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]] as const) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7, 6), legMat);
      leg.position.set(tx, 3.5, tz);
      leg.rotation.z = tx > 0 ? -0.08 : 0.08;
      leg.rotation.x = tz > 0 ? 0.08 : -0.08;
      tower.add(leg);
    }
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 2.6), darkMetal);
    cabin.position.y = 7.6;
    cabin.castShadow = true;
    tower.add(cabin);
    const cabinRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.1, 4), blackMat);
    cabinRoof.position.y = 9.2;
    cabinRoof.rotation.y = Math.PI / 4;
    tower.add(cabinRoof);
    const towerLight = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.12), neonGreen);
    towerLight.position.set(0, 8.4, 1.32);
    tower.add(towerLight);
    g.add(tower);

    // ---- Árvores ao longe (fundo) ----
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7a32, roughness: 0.9 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3d8b40, roughness: 0.9 });
    const treeSpots: Array<[number, number, number]> = [
      [-22, -18, 1.4], [-19, -28, 1.8], [-11, -30, 1.5], [12, -29, 1.7],
      [19, -24, 1.4], [24, -16, 1.6], [-26, -26, 1.9], [26, -28, 1.8],
      // Preenchem o lado direito do quadro do lobby (antes só céu/grama).
      [30, -10, 1.5], [33, -24, 1.7],
    ];
    for (const [tx, tz, ts] of treeSpots) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * ts, 0.26 * ts, 2.2 * ts, 6), trunkMat);
      trunk.position.y = 1.1 * ts;
      tree.add(trunk);
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.5 * ts, 8, 6), leafMat);
      c1.position.y = 2.9 * ts;
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.0 * ts, 8, 6), leafMat2);
      c2.position.set(0.6 * ts, 3.7 * ts, 0.3 * ts);
      tree.add(c1, c2);
      tree.position.set(tx, 0, tz);
      g.add(tree);
    }

    // ---- Dirigível "TOPOX" no céu ----
    // Antes em (9, 22, -30): o centro projetava a 2% do topo da tela
    // (medido por projeção: quase todo acima do quadro + atrás da barra
    // superior), por isso nunca aparecia. Agora mais baixo e mais perto,
    // projeta a ~19–27% da altura, bem dentro do quadro, em todos os
    // tamanhos de tela (verificado por projeção em 1280x800, 900x450 e
    // 390x844). Deriva menor (±2) para nunca sair do quadro.
    const blimp = new THREE.Group();
    const envelope = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.35 })
    );
    envelope.scale.set(6.5, 2.1, 2.1);
    envelope.castShadow = true;
    blimp.add(envelope);
    // Faixa verde no dirigível.
    const stripe = new THREE.Mesh(
      new THREE.SphereGeometry(1.01, 24, 8),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    stripe.scale.set(6.5, 0.35, 2.12);
    stripe.position.y = -0.9;
    blimp.add(stripe);
    // Nome do jogo no lado virado para a câmera do lobby (+z local).
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 1.9),
      new THREE.MeshBasicMaterial({ map: this.makeBlimpLabelTexture(), transparent: true, side: THREE.DoubleSide })
    );
    label.position.set(0, 0.1, 2.12);
    blimp.add(label);
    const labelBack = label.clone();
    labelBack.position.z = -2.12;
    labelBack.rotation.y = Math.PI;
    blimp.add(labelBack);
    // Gôndola + barbatanas.
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 1.1), darkerMetal);
    gondola.position.y = -2.35;
    blimp.add(gondola);
    for (const [fx, fy, fz, ry] of [
      [-5.6, 0.9, 0, 0.5],
      [-5.6, -0.9, 0, -0.5],
      [-5.6, 0, 0.9, 0],
    ] as const) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.12), darkerMetal);
      fin.position.set(fx, fy, fz);
      fin.rotation.z = ry;
      if (fz !== 0) {
        fin.rotation.y = Math.PI / 2;
        fin.rotation.z = 0;
      }
      blimp.add(fin);
    }
    blimp.position.set(5, 12.5, -34);
    this.lobbyBlimpBaseX = 5;
    g.add(blimp);
    this.lobbyBlimp = blimp;

    // Tactical Supply Crates & Sandbag Cover around the stage (mantidos)
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x45503b, roughness: 0.82 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x9c8b6d, roughness: 0.92 });
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.95), crateMat);
    // Apoiada no piso (base em 0.42 - 0.375 ≈ 0.04, o topo do piso;
    // antes em y 0.5 flutuava ~12 cm).
    crate1.position.set(-2.3, 0.42, -1.6);
    crate1.rotation.y = 0.35;
    crate1.castShadow = true;
    crate1.receiveShadow = true;

    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), crateMat);
    // Apoiada no topo da crate1 (0.795 + 0.275 = 1.07).
    crate2.position.set(-2.0, 1.07, -1.55);
    crate2.rotation.y = -0.2;
    crate2.castShadow = true;
    g.add(crate1, crate2);

    for (let s = 0; s < 4; s++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.32, 0.45), sandbagMat);
      // Base em 0.20 - 0.16 = 0.04 (topo do piso; antes flutuava).
      bag.position.set(1.8 + s * 0.45, 0.2, -2.1 + s * 0.25);
      bag.rotation.y = -0.5;
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }

    // Perimeter Corner Tactical Beacons (amber in Lobby, neon violet in Passe Ruptura)
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.3,
    });
    this.lobbyBeaconMat = beaconMat;
    for (const [bx, bz] of [
      [-2.8, 1.8],
      [2.8, 1.8],
      [-2.8, -1.8],
      [2.8, -1.8],
    ]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 8), beaconMat);
      b.position.set(bx, 0.22, bz);
      g.add(b);
    }

    // Glowing Violet Ring for Passe Ruptura showcase mode
    const passRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.075, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.92,
      })
    );
    passRing.rotation.x = Math.PI * 0.5;
    passRing.position.y = 0.19;
    passRing.visible = false;
    g.add(passRing);
    this.lobbyPassRing = passRing;

    this.scene.add(g);
    return g;
  }

  private buildZoneWall(): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(1, 1, 55, 64, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 24;
    this.scene.add(mesh);
    return mesh;
  }

  public setPcControls(config: PcControlsConfig): void {
    this.pcControls = {
      bindings: { ...DEFAULT_PC_CONTROLS.bindings, ...config.bindings },
      mouseSensitivity: config.mouseSensitivity || 1.0,
    };
  }

  public setGamepadControls(config: GamepadControlsConfig): void {
    this.gamepadConfig = {
      enabled: config.enabled !== false,
      sensitivity: Math.max(0.3, Math.min(2.5, config.sensitivity || 1.0)),
      deadzone: Math.max(0.05, Math.min(0.4, config.deadzone || 0.18)),
      buttonMap: { ...DEFAULT_GAMEPAD_CONTROLS.buttonMap, ...(config.buttonMap || {}) },
    };
    if (!this.gamepadConfig.enabled) {
      this.gamepadMoveX = 0;
      this.gamepadMoveY = 0;
      this.gamepadFireDown = false;
    }
  }

  public getGamepadStatus(): { connected: boolean; id: string | null; enabled: boolean } {
    return {
      connected: this.gamepadConnectedId !== null,
      id: this.gamepadConnectedId,
      enabled: this.gamepadConfig.enabled,
    };
  }

  // Poll do controle Bluetooth a cada frame da partida: lê os analógicos e
  // os botões pela Gamepad API e alimenta os mesmos canais de entrada do
  // teclado/celular (mover, mirar, atirar, ações). Sem controle pareado ou
  // com o controle desligado nas configurações, não faz nada.
  private pollGamepad(dt: number): void {
    const reset = () => {
      this.gamepadMoveX = 0;
      this.gamepadMoveY = 0;
      this.gamepadFireDown = false;
      this.gamepadPrevButtons = [];
    };
    if (!this.gamepadConfig.enabled) {
      this.gamepadConnectedId = null;
      reset();
      return;
    }
    let gp: Gamepad | null = null;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      gp = Array.from(pads).find((p) => p && p.connected) ?? null;
    } catch {
      gp = null;
    }
    if (!gp) {
      this.gamepadConnectedId = null;
      reset();
      return;
    }
    this.gamepadConnectedId = gp.id;
    const dz = this.gamepadConfig.deadzone;
    const applyDz = (v: number) => {
      if (Math.abs(v) < dz) return 0;
      const s = (Math.abs(v) - dz) / (1 - dz);
      return Math.sign(v) * Math.min(1, s);
    };
    const ax = (i: number) => (gp!.axes[i] ?? 0);
    // Analógico esquerdo: mover (mesma convenção do analógico de celular).
    this.gamepadMoveX = applyDz(ax(0));
    this.gamepadMoveY = applyDz(ax(1));
    // Analógico direito: mirar (sensibilidade do controle).
    const lookX = applyDz(ax(2));
    const lookY = applyDz(ax(3));
    if (lookX !== 0 || lookY !== 0) {
      const rate = 10 * this.gamepadConfig.sensitivity * dt * 60;
      this.addLookDelta(lookX * rate, lookY * rate);
    }
    const pressed = (i: number) => {
      const b = gp!.buttons[i];
      if (!b) return false;
      // Gatilhos analógicos (LT/RT) contam como apertados acima de 0.35.
      return b.value > 0.35 || b.pressed;
    };
    const map = this.gamepadConfig.buttonMap;
    const was = (i: number) => this.gamepadPrevButtons[i] === true;
    const edge = (i: number) => pressed(i) && !was(i);
    // Atirar (segurar RT) e mirar (segurar LT) — como o mouse/celular.
    const fireHeld = pressed(map.fire);
    if (fireHeld && !this.gamepadFireDown && this.dropPhase === 'landed') {
      this.pendingShot = true;
    }
    this.gamepadFireDown = fireHeld;
    const adsHeld = pressed(map.ads);
    if (adsHeld !== this.adsActive) this.setMobileAds(adsHeld);
    if (edge(map.jump)) this.triggerAction('jump');
    if (edge(map.crouch)) this.triggerAction('crouch');
    if (edge(map.reload)) this.triggerAction('reload');
    if (edge(map.interact)) this.triggerAction('interact');
    if (edge(map.gelo)) this.triggerAction('gelo');
    if (edge(map.medkit)) this.triggerAction('medkit');
    if (edge(map.armorPlate)) this.triggerAction('armorPlate');
    if (edge(map.swapWeapon)) this.swapActiveWeapon();
    if (edge(map.uav)) this.triggerAction('uav');
    if (edge(map.frag)) this.triggerAction('frag');
    if (edge(map.smoke)) this.triggerAction('smoke');
    // Guarda o estado dos botões para detectar a próxima borda de subida.
    this.gamepadPrevButtons = Array.from({ length: 17 }, (_, i) => pressed(i));
  }

  /** Arma as carências do Auto FPS e zera as janelas de medição.
   *  Normal: protege a escolha manual por alguns segundos.
   *  Emergência: bem mais curta — travando feio, resgata rápido. */
  private armAdaptationGrace(normalMs: number, emergencyMs: number): void {
    const now = performance.now();
    this.degradeGraceUntil = now + normalMs;
    this.emergencyGraceUntil = now + emergencyMs;
    this.lastOptCheckAt = 0;
    this.optCheckFrames = 0;
    this.floorLowFpsWindows = 0;
    this.goodFpsWindows = 0;
    this.recoveryWindows = 0;
  }

  public setSettings(
    resolutionId: MsiResolutionId,
    quality: GraphicsQuality,
    controlScheme: ControlScheme,
    targetFps: TargetFps = 240,
    autoOptimize = true,
    manualQuality?: boolean
  ): void {
    this.resolutionId = resolutionId;
    this.controlScheme = controlScheme;
    this.targetFps = targetFps;
    this.autoOptimize = autoOptimize;
    // `quality` aqui é a ESCOLHA do jogador (seletor do lobby, salva no
    // navegador pelo App). A escolha só vira nível efetivo na hora se
    // ela MUDOU ou se estamos no lobby; um eco de configuração no meio
    // da partida (trocar FPS/resolução) não desfaz um degrade já
    // aplicado nem reseta a escala dinâmica.
    const newTier = perfTierForQuality(quality);
    const choiceChanged =
      quality !== this.chosenQuality || newTier !== this.chosenTier;
    const nextManualQuality = manualQuality ?? this.manualQuality;
    const modeChanged = nextManualQuality !== this.manualQuality;
    this.manualQuality = nextManualQuality;
    this.chosenQuality = quality;
    this.chosenTier = newTier;
    if (choiceChanged || modeChanged || this.inLobby) {
      // Troca de modo (manual<->Auto) também reaplica: entrar no manual
      // trava o efetivo no escolhido na hora; voltar ao Auto entrega o
      // nível detectado ao Auto FPS. Eco de configuração sem mudança
      // de escolha/modo no meio da partida não mexe no efetivo.
      this.quality = quality;
      this.perfTier = newTier;
      this.dynamicScale = 1.0;
      if ((choiceChanged || modeChanged) && !this.inLobby) {
        this.armAdaptationGrace(2500, 600);
      } else {
        this.armAdaptationGrace(0, 0);
      }
    }
    this.applyResolutionAndQuality();
  }

  /** Escolha MANUAL de qualidade (clique no lobby ou no painel da
   *  partida): aplica na hora como nível efetivo — inclusive quando é
   *  a MESMA qualidade já escolhida mas o Auto FPS tinha rebaixado o
   *  efetivo. Carência normal de 2,5 s para ver o nível clicado, mas
   *  emergência após 600 ms se estiver travando de verdade. */
  public applyChosenQuality(quality: GraphicsQuality): void {
    this.manualQuality = true;
    this.lastTierDropAt = 0;
    this.chosenQuality = quality;
    this.chosenTier = perfTierForQuality(quality);
    this.quality = quality;
    this.perfTier = this.chosenTier;
    this.dynamicScale = 1.0;
    this.armAdaptationGrace(2500, 600);
    this.applyResolutionAndQuality();
    this.pushHud(true);
  }

  /** Volta ao modo Auto (botão Auto do lobby): entrega o nível
   *  detectado ao Auto FPS, que aí sim pode adaptar o nível. */
  public applyAutoQuality(quality: GraphicsQuality): void {
    this.manualQuality = false;
    this.lastTierDropAt = 0;
    this.chosenQuality = quality;
    this.chosenTier = perfTierForQuality(quality);
    this.quality = quality;
    this.perfTier = this.chosenTier;
    this.dynamicScale = 1.0;
    this.armAdaptationGrace(2500, 600);
    this.applyResolutionAndQuality();
    this.pushHud(true);
  }

  /** Restaura o nível escolhido pelo jogador (desfaz o auto-degrade da
   *  partida). Chamado ao voltar ao lobby e ao entrar numa partida nova:
   *  o degrade vale só dentro da partida em que aconteceu. Na entrada
   *  da partida a carência normal é 3 s (carga inicial derruba o FPS),
   *  mas a emergência já pode agir após 1 s. */
  private restoreChosenGraphics(): void {
    this.lastTierDropAt = 0;
    this.quality = this.chosenQuality;
    this.perfTier = this.chosenTier;
    this.dynamicScale = 1.0;
    this.armAdaptationGrace(3000, 1000);
    this.applyResolutionAndQuality();
  }

  /** Nível de desempenho atual (Leve/Equilibrado/Alto). */
  public getPerfTier(): PerfTier {
    return this.perfTier;
  }

  /** Troca só a qualidade EFETIVA da partida (degrade/recuperação do
   *  Auto FPS). A escolha salva e o seletor não mudam. A escala
   *  dinâmica recomeça em 0,92 para não voltar travando no degrau
   *  novo; ela sobe sozinha se houver folga. */
  private applyEffectiveQuality(quality: GraphicsQuality): void {
    // TRAVA DO MANUAL: nenhuma descida/recuperação automática de nível
    // passa daqui em modo manual — nem emergência, nunca. Só o Auto
    // adapta nível. (Defesa em profundidade: o loop do Auto FPS também
    // nem tenta descer no manual.)
    if (this.manualQuality) return;
    this.quality = quality;
    this.perfTier = perfTierForQuality(quality);
    this.dynamicScale = 0.92;
    this.armAdaptationGrace(4000, 1000);
    this.applyResolutionAndQuality();
    this.onPerfTierAutoChange?.(this.perfTier);
    this.pushHud(true);
  }

  public applyResolutionAndQuality(): void {
    // Invariante do manual: efetivo == escolhido, sempre. Se algum
    // caminho futuro tentar divergir, o perfil aplicado (sombra,
    // saturação, culling, DPR) continua sendo o do nível clicado.
    if (this.manualQuality && this.quality !== this.chosenQuality) {
      this.quality = this.chosenQuality;
      this.perfTier = this.chosenTier;
    }
    const rect = this.container.getBoundingClientRect();
    const viewW = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const viewH = Math.max(240, Math.floor(rect.height || window.innerHeight));

    const isRealistic = this.quality === 'realistic';
    const isUltra = this.quality === 'ultra';
    // Perfil único da qualidade para ESTE aparelho (perfTiers.ts):
    // escada Leve feio/rápido → Equilibrado simples/rápido → Alto
    // bonito → Ultra/Realista mais bonitos. Em celular fraco o topo
    // usa DPR/sombra/culling dimensionados (constrained), sem cair
    // para o visual do Alto.
    const profile = graphicsProfileFor(this.quality, this.constrainedGraphics);
    const preset = MSI5_RESOLUTIONS.find((r) => r.id === this.resolutionId);
    let renderW = viewW;
    let renderH = viewH;
    const dynamicFactor =
      this.autoOptimize && !this.inLobby ? this.dynamicScale : 1.0;

    if (preset && preset.width > 0 && preset.height > 0 && this.controlScheme === 'emulator') {
      // Preset de emulador: escala proporcional ao DPR do perfil
      // (Alto forte = 1,0) para o Leve/Equilibrado não desenharem em
      // Full HD cheio só porque o preset é grande.
      const profileDpr = this.inLobby ? profile.lobbyDpr : profile.matchDpr;
      const scale = this.isSoftwareGl
        ? 0.5
        : Math.min(1, profileDpr / 1.215) * dynamicFactor;
      renderW = Math.max(320, Math.round(preset.width * scale));
      renderH = Math.max(180, Math.round(preset.height * scale));
      this.renderer.setPixelRatio(1);
      this.camera.aspect = preset.width / preset.height;
    } else {
      // DPR direto do perfil. No Moto G9 (viewport ~800×360):
      // Leve 0,46 · Equilibrado 0,68 · Alto 1,12 · Realista 1,34 ·
      // Ultra 1,42 — cada degrau visivelmente mais nítido e mais
      // caro que o de baixo. A escala dinâmica multiplica por cima.
      const baseDpr = this.inLobby ? profile.lobbyDpr : profile.matchDpr;
      const dpr = Math.max(0.3, baseDpr * dynamicFactor);
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : dpr);
      this.camera.aspect = viewW / viewH;
    }

    this.renderer.setSize(renderW, renderH, false);
    // Saturação baixa estilo Free Fire em todos os degraus (cores
    // naturais, bem abaixo do neutro para ser VISÍVEL): Leve 0,82 ·
    // Equilibrado 0,84 · Alto 0,86 · Realista 0,88 · Ultra 0,90.
    // Mesmo caminho no lobby e na partida, e SEMPRE aplicado —
    // antes o caminho software-GL apagava o filtro (''), e os
    // valores 0,93–0,97 eram sutis demais: o Gilberto disse que
    // "a saturação não está no jogo" (2026-12-11). Nenhum preset de
    // atmosfera escreve neste filtro; eles compõem via luz/céu.
    this.renderer.domElement.style.filter = profile.saturation;
    this.renderer.toneMappingExposure = isUltra
      ? ULTRA_GRAPHICS.toneMappingExposure
      : isRealistic
        ? REALISTIC_GRAPHICS.toneMappingExposure
        : 1.05;
    this.camera.far = profile.farPlane;
    this.particleScale = profile.particleScale;
    this.fogDensityMul = profile.fogDensityMul;
    this.shadowUpdateMs = profile.shadowUpdateMs;
    this.shadowMoveThresholdSq = profile.shadowMoveThresholdSq;
    this.propCullDistance = profile.propCullDistance;
    this.lootCullDistance = profile.lootCullDistance;
    this.characterCullDistance = profile.characterCullDistance;
    this.treeSwayDistance = profile.treeSwayDistance;
    if (!Number.isFinite(this.propCullDistance)) this.restoreCulledProps();
    if (!Number.isFinite(this.lootCullDistance)) this.restoreCulledLoot();
    this.camera.updateProjectionMatrix();

    this.scene.environmentIntensity = isRealistic
      ? REALISTIC_GRAPHICS.environmentIntensity
      : isUltra
        ? ULTRA_GRAPHICS.environmentIntensity
        : 1.0;
    if (this.sunLight) {
      // Lobby: câmera de sombra apertada no diorama (±24 m). Partida:
      // extensão do perfil — Ultra constrained ±64 m com mapa 2560
      // (texel mais fino que o Alto) e menos casters por passe.
      this.sunLight.shadow.radius = this.inLobby ? 2.4 : profile.shadowRadius;
      const shadowExtent = this.inLobby ? 24 : profile.shadowExtent;
      const shadowCam = this.sunLight.shadow.camera;
      if (shadowCam.right !== shadowExtent) {
        shadowCam.left = -shadowExtent;
        shadowCam.right = shadowExtent;
        shadowCam.top = shadowExtent;
        shadowCam.bottom = -shadowExtent;
        shadowCam.updateProjectionMatrix();
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    if (this.oceanMat) {
      this.oceanMat.roughness = isRealistic ? 0.11 : isUltra ? 0.14 : 0.22;
      this.oceanMat.metalness = isRealistic ? 0.56 : isUltra ? 0.5 : 0.38;
    }

    if (!this.isSoftwareGl) {
      const wantShadows = profile.shadowMapSize > 0;
      const shadowEnabledChanged = this.renderer.shadowMap.enabled !== wantShadows;
      this.renderer.shadowMap.enabled = wantShadows;
      // PCFSoft só no Alto/Ultra/Realista; Equilibrado usa PCF simples
      // (4 taps vs 9) e Leve não tem sombra. Trocar tipo ou ligar/
      // desligar exige recompilar materiais, senão o shader continua
      // pagando amostragem de sombra.
      const wantShadowType =
        this.quality === 'high' || isUltra || isRealistic
          ? THREE.PCFSoftShadowMap
          : THREE.PCFShadowMap;
      if (this.renderer.shadowMap.type !== wantShadowType || shadowEnabledChanged) {
        this.renderer.shadowMap.type = wantShadowType;
        const seenMats = new Set<THREE.Material>();
        this.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
          for (const mm of mats) {
            if (seenMats.has(mm)) continue;
            seenMats.add(mm);
            mm.needsUpdate = true;
          }
        });
      }
      const useBump = isRealistic || this.quality === 'high' || isUltra;
      if (this.terrainMat) {
        this.terrainMat.bumpScale = isRealistic ? 0.44 : isUltra ? 0.34 : useBump ? 0.24 : 0;
        this.terrainMat.roughness = isRealistic ? 0.88 : isUltra ? 0.9 : 0.94;
      }
      if (this.rockMat) this.rockMat.bumpScale = isRealistic ? 0.3 : isUltra ? 0.2 : useBump ? 0.14 : 0;

      const targetMapSize = profile.shadowMapSize;
      if (targetMapSize > 0 && this.sunLight.shadow.mapSize.width !== targetMapSize) {
        this.sunLight.shadow.mapSize.set(targetMapSize, targetMapSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    // Anisotropia do perfil (Ultra/Realista forte 8, constrained e
    // Alto 4, Equilibrado/Leve 1). Só mexe quando o valor muda.
    const wantAniso = this.isSoftwareGl
      ? 1
      : Math.min(
          profile.anisotropy,
          this.renderer.capabilities.getMaxAnisotropy()
        );
    if (this.currentAnisotropy !== wantAniso) {
      this.currentAnisotropy = wantAniso;
      const seen = new Set<THREE.Texture>();
      const applyAniso = (tex: THREE.Texture | null | undefined) => {
        if (!tex || seen.has(tex)) return;
        seen.add(tex);
        tex.anisotropy = wantAniso;
        tex.needsUpdate = true;
      };
      for (const tex of Object.values(this.textures)) {
        if (tex && typeof tex === 'object' && 'isTexture' in tex) applyAniso(tex as THREE.Texture);
        else if (tex && typeof tex === 'object') {
          for (const sub of Object.values(tex as Record<string, unknown>)) {
            if (sub && typeof sub === 'object' && 'isTexture' in sub) applyAniso(sub as THREE.Texture);
          }
        }
      }
      this.scene.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
        const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
        for (const m of mats) {
          applyAniso(m.map);
          applyAniso(m.bumpMap);
          applyAniso(m.roughnessMap);
          applyAniso(m.metalnessMap);
          applyAniso(m.emissiveMap);
        }
      });
    }
  }

  /** Troca as armas atuais (lobby + jogadores) para os GLBs Quaternius. */
  private refreshAllWeaponModels(): void {
    if (this.lobbyRig) refreshCharacterWeapon(this.lobbyRig);
    for (const rig of this.playerRigs.values()) refreshCharacterWeapon(rig);
  }

  private rebuildLobbyRig(): void {
    if (this.lobbyRig) {
      this.scene.remove(this.lobbyRig.group);
      disposeCharacterRig(this.lobbyRig);
      this.lobbyRig = null;
    }
    const lobbyChar = this.lobbyAppearance.characterGlb ?? 'paratrooper';
    // Se o GLB falhar ao montar (ex.: 2026-12-11, o attach quebrava e o
    // operador sumia do lobby), volta ao procedural — o operador nunca
    // some do lobby e o rig não vaza.
    let glbRig: CharacterRig | null = null;
    if (isCharacterGlbReady(lobbyChar)) {
      try {
        glbRig = createGlbCharacterModel('Operador', true, false, this.textures.contactShadow, this.lobbyAppearance, 'lobby');
      } catch (err) {
        console.error('[Apex] Falha ao montar o operador GLB — usando procedural', err);
        glbRig = null;
      }
    }
    this.lobbyRig =
      glbRig ??
      createCharacterModel(
        'Operador',
        true,
        false,
        this.textures.contactShadow,
        this.lobbyAppearance,
        'lobby'
      );
    const lx = 1.6;
    const lz = 25.5;
    this.lobbyRig.group.position.set(lx, groundHeightAt(lx, lz) + 0.16, lz);
    this.lobbyRig.group.rotation.y = Math.PI + this.lobbyYaw;
    this.lobbyRig.group.visible = this.inLobby;
    this.scene.add(this.lobbyRig.group);
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Troca os rigs atuais (lobby + jogadores) para o GLB do GitHub. */
  private upgradeRigsToGlb(): void {
    const lobbyChar = this.lobbyAppearance.characterGlb ?? 'paratrooper';
    if (this.lobbyRig && !this.lobbyRig.glb && isCharacterGlbReady(lobbyChar)) {
      this.rebuildLobbyRig();
    }
    if (!this.latestSnapshot) return;
    for (const p of this.latestSnapshot.players) {
      const old = this.playerRigs.get(p.id);
      if (!old || old.glb) continue;
      // Bots usam um dos 3 humanos realistas (o servidor sorteia); o
      // jogador usa o personagem escolhido no Operador.
      if (!isCharacterGlbReady(p.appearance?.characterGlb ?? 'paratrooper')) continue;
      // Cria o rig novo ANTES de remover o velho (2026-12-11): se a
      // montagem falhar, o jogador fica com o procedural em vez de sumir
      // da partida — era assim que ele ficava invisível quando o attach
      // quebrava. Um jogador que falhar não aborta os outros.
      try {
        const rig = createGlbCharacterModel(
          p.name,
          p.id === this.localId,
          p.isBot,
          this.textures.contactShadow,
          p.appearance,
          'combat',
          p.clanTag,
          p.clanColor
        );
        this.scene.remove(old.group);
        disposeCharacterRig(old);
        this.playerRigs.set(p.id, rig);
        this.scene.add(rig.group);
        const glbWeaponId = p.weapons[p.activeSlot]?.weaponId;
        if (glbWeaponId) {
          swapCharacterWeapon(rig, glbWeaponId, p.appearance?.weaponFinish ?? rig.currentFinish);
        }
      } catch (err) {
        console.error('[Apex] Falha ao trocar o personagem para GLB — mantendo procedural', err);
      }
    }
  }

  /** Troca o avião procedural pelo avião de verdade (airplane.glb) quando ele carrega. */
  private upgradeAirplaneToGlb(): void {
    if (!isAirplaneGlbReady() || !this.airplaneRig || this.airplaneRig.glb) return;
    const pos = this.airplaneRig.group.position.clone();
    const yaw = this.airplaneRig.group.rotation.y;
    this.scene.remove(this.airplaneRig.group);
    disposeObject3D(this.airplaneRig.group);
    this.airplaneRig = createAirplaneModel();
    this.airplaneRig.group.position.copy(pos);
    this.airplaneRig.group.rotation.y = yaw;
    this.scene.add(this.airplaneRig.group);
  }

  /** Troca os veículos atuais (lobby + partida) para os GLBs Kenney. */
  private upgradeVehiclesToGlb(): void {
    if (this.lobbyVehicle && !this.lobbyVehicle.glb) {
      const pos = this.lobbyVehicle.group.position.clone();
      const yaw = this.lobbyVehicle.group.rotation.y;
      this.scene.remove(this.lobbyVehicle.group);
      disposeVehicleRig(this.lobbyVehicle);
      this.lobbyVehicle = createVehicleModel('suv', this.isSoftwareGl, this.textures.contactShadow);
      this.lobbyVehicle.group.position.copy(pos);
      this.lobbyVehicle.group.rotation.y = yaw;
      this.scene.add(this.lobbyVehicle.group);
    }
    if (!this.latestSnapshot) return;
    for (const v of this.latestSnapshot.vehicles) {
      const old = this.vehicleRigs.get(v.id);
      if (!old || old.glb) continue;
      this.scene.remove(old.group);
      disposeVehicleRig(old);
      const rig = createVehicleModel(v.type, this.isSoftwareGl, this.textures.contactShadow);
      this.vehicleRigs.set(v.id, rig);
      this.scene.add(rig.group);
    }
  }

  public setCharacterAppearance(appearance: CharacterAppearance): void {
    // Migração (2026-12-11): seleção salva de um personagem removido
    // (Rogue/Soldado/Bárbaro/Mago) vira Paraquedista.
    this.lobbyAppearance = { ...appearance, characterGlb: normalizeCharacterGlb(appearance.characterGlb) };
    if (appearance.scopeId) {
      this.activeScope = appearance.scopeId;
    }
    // Personagem novo (Paraquedista/Médica/Soldado de Infantaria):
    // carrega o GLB dele e refaz o rig do lobby quando chegar — sem
    // travar nada se falhar.
    const charId = this.lobbyAppearance.characterGlb ?? 'paratrooper';
    if (!isCharacterGlbReady(charId)) {
      loadCharacterGlb(charId).then(() => {
        if ((this.lobbyAppearance.characterGlb ?? 'paratrooper') === charId) {
          this.rebuildLobbyRig();
          this.pushHud(true);
        }
      });
    }
    this.rebuildLobbyRig();
  }

  public rotateLobbyCharacter(deltaX: number): void {
    this.lobbyTargetYaw += deltaX * 0.012;
  }

  public cycleScope(): void {
    const idx = SCOPE_ORDER.indexOf(this.activeScope);
    this.activeScope = SCOPE_ORDER[(idx + 1) % SCOPE_ORDER.length];
    this.pushHud(true);
  }

  public setScope(scopeId: ScopeId): void {
    this.activeScope = scopeId;
    this.pushHud(true);
  }

  public setLobbyPassMode(active: boolean): void {
    this.lobbyPassMode = active;
    if (this.lobbyPassRing) {
      this.lobbyPassRing.visible = active;
    }
    if (this.lobbyBeaconMat) {
      this.lobbyBeaconMat.color.setHex(active ? 0xc084fc : 0xfbbf24);
      this.lobbyBeaconMat.emissive.setHex(active ? 0x9333ea : 0xf59e0b);
    }
  }

  public connectOnline(
    playerName: string,
    roomId: string,
    appearance?: CharacterAppearance,
    teamId?: string | null,
    uid?: string,
    mapId: MapId = 'ilha_aurora',
    teamMode: TeamMode = 'solo'
  ): void {
    tacticalAudio.unlock();
    if (appearance) {
      this.lobbyAppearance = { ...appearance };
      if (appearance.scopeId) {
        this.activeScope = appearance.scopeId;
      }
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join',
          name: playerName,
          roomId,
          mapId,
          uid: uid || undefined,
          teamId: teamId || null,
          teamMode,
          appearance: this.lobbyAppearance,
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as ServerMessage;

        if (msg.type === 'welcome') {
          this.localId = msg.playerId;
          this.inLobby = false;
          this.activeSlot = 0;
          this.spectating = false;
          this.spectateTargetId = null;
          this.lastKillBanner = null;
          this.damagePopups = [];
          this.callFeed = [];
          this.awardedWinTick = -1;
          this.victoryActive = false;
          if (this.victoryStageGroup) this.victoryStageGroup.visible = false;
          this.mouseFireDown = false;
          this.mobileFireDown = false;
          this.pendingShot = false;
          this.lastShotAt = 0;
          this.localReloadUntil = 0;
          this.lastAutoReloadAt = 0;
          this.pvx = 0;
          this.pvz = 0;
          const targetMap = msg.mapId || msg.snapshot.mapId || mapId || 'ilha_aurora';
          if (targetMap !== this.activeMapId) {
            this.rebuildMapWorld(targetMap);
          }
          this.canopyFallen.fill(0);
          this.palmFallen.fill(0);
          if (this.lobbyRig) this.lobbyRig.group.visible = false;
          this.lobbyVehicle.group.visible = false;
          this.lobbyDiorama.visible = false;
          // Partida nova começa no nível ESCOLHIDO e na escala da
          // partida (resScale/dynamicScale voltam a valer; o lobby
          // desenhava mais nítido). O auto-degrade só atua daqui em
          // diante, medindo só frames da partida.
          this.restoreChosenGraphics();
          this.latestSnapshot = msg.snapshot;
          const me = msg.snapshot.players.find((p) => p.id === this.localId);
          if (me) {
            this.px = me.x;
            this.py = me.y;
            this.pz = me.z;
            this.yaw = me.yaw;
            this.dropPhase = me.dropPhase || 'landed';
            this.pitch = this.dropPhase !== 'landed' ? -0.42 : -0.08;
            this.onGround = this.dropPhase === 'landed';
            this.vy = this.dropPhase === 'landed' ? 0 : -4;
            this.crouching = false;
            this.sprinting = false;
            this.adsActive = false;
            this.parachuteOpenAt = 0;
          }
          this.voicePeerIds = msg.peerIds || [];
          this.voiceCall.syncPeers(this.localId, this.voicePeerIds);
          this.syncWorldSnapshot(msg.snapshot);
          this.onMissionEvent?.({ type: 'match_join' });
          this.pushHud(true);
        } else if (msg.type === 'snapshot') {
          this.latestSnapshot = msg.snapshot;
          if (msg.snapshot.weather) {
            this.currentWeather = msg.snapshot.weather;
          }
          this.syncWorldSnapshot(msg.snapshot);
        } else if (msg.type === 'hit_confirm') {
          const hitNow = performance.now();
          const isHeadshot = Boolean(msg.headshot);
          const isShieldBreak = Boolean(msg.shieldBreak);
          const isArmorHit = (msg.armorAbsorbed ?? 0) > 0;
          this.hitmarkerAt = hitNow;
          this.hitKilled = msg.killed;
          this.hitHeadshot = isHeadshot;
          this.hitShieldBreak = isShieldBreak;
          tacticalAudio.playHitmarker(msg.killed, isHeadshot, isShieldBreak);

          // Project 3D hit point into viewport percentage for Free Fire-style floating damage numbers
          let sx = 50 + (Math.random() - 0.5) * 3.5;
          let sy = (isHeadshot ? 44 : 48) + (Math.random() - 0.5) * 3;
          if (
            typeof msg.hitX === 'number' &&
            typeof msg.hitY === 'number' &&
            typeof msg.hitZ === 'number' &&
            Number.isFinite(msg.hitX) &&
            Number.isFinite(msg.hitY) &&
            Number.isFinite(msg.hitZ)
          ) {
            const projected = _hitProj
              .set(msg.hitX, msg.hitY + (isHeadshot ? 0.28 : 0.12), msg.hitZ)
              .project(this.camera);
            if (projected.z >= -1 && projected.z <= 1) {
              sx = Math.max(16, Math.min(84, (projected.x * 0.5 + 0.5) * 100));
              sy = Math.max(18, Math.min(76, (-projected.y * 0.5 + 0.5) * 100));
            }
          }
          this.dmgPopupSeq += 1;
          const fanDir = this.dmgPopupSeq % 2 === 0 ? 1 : -1;
          const dx = fanDir * (10 + Math.round(Math.random() * 18));
          this.damagePopups.push({
            id: `dmg_${this.dmgPopupSeq}_${Math.round(hitNow)}`,
            amount: Math.max(1, Math.round(msg.damage)),
            sx: sx + (Math.random() - 0.5) * 2.2,
            sy: sy + (Math.random() - 0.5) * 1.6,
            dx,
            headshot: isHeadshot,
            shieldBreak: isShieldBreak,
            armorHit: isArmorHit,
            killed: msg.killed,
            at: hitNow,
          });
          if (this.damagePopups.length > 14) {
            this.damagePopups = this.damagePopups.slice(-14);
          }

          if (msg.killed) {
            const crystals = msg.crystalsEarned ?? 4;
            const multiKill = Math.max(1, msg.multiKill ?? 1);
            const firstBlood = Boolean(msg.firstBlood);
            tacticalAudio.playKillChime(isHeadshot, multiKill, firstBlood);
            const fallbackWeapon =
              WEAPONS[this.getLocalPlayerNet()?.weapons[this.activeSlot]?.weaponId || 'm416'].name;
            this.lastKillBanner = {
              id: `kb_${Date.now()}_${this.dmgPopupSeq}`,
              victimName: msg.victimName || 'Inimigo',
              victimClanTag: msg.victimClanTag ?? null,
              victimClanColor: msg.victimClanColor ?? null,
              weaponName: msg.weaponName || fallbackWeapon,
              headshot: isHeadshot,
              distance: msg.distance ?? 0,
              streak: msg.streak ?? 1,
              multiKill,
              totalKills: msg.totalKills ?? (this.getLocalPlayerNet()?.kills ?? 1),
              firstBlood,
              coinsEarned: msg.coinsEarned ?? 50,
              crystalsEarned: crystals,
              at: hitNow,
            };
            this.onRewardEarned?.({
              coins: msg.coinsEarned ?? 50,
              crystals,
              kills: 1,
              wins: 0,
            });
            this.onMissionEvent?.({ type: 'kill', headshot: isHeadshot });
          }
          this.pushHud(true);
        } else if (msg.type === 'damaged') {
          this.damageFlashAt = performance.now();
          const me = this.getLocalPlayerNet();
          const fatal = me ? !me.alive || me.hp - msg.amount <= 0 : false;
          tacticalHaptics.triggerDamage(msg.amount, { fatal });
          if (typeof msg.fromX === 'number' && typeof msg.fromZ === 'number') {
            const dx = this.px - msg.fromX;
            const dz = this.pz - msg.fromZ;
            const d = Math.hypot(dx, dz) || 1;
            this.pvx += (dx / d) * 3.8;
            this.pvz += (dz / d) * 3.8;
          }
          this.pushHud(true);
        } else if (msg.type === 'call_event') {
          this.upsertCallout(msg.call);
          if (msg.call.senderId !== this.localId) {
            tacticalAudio.playRadioCall();
          }
          this.pushHud(true);
        } else if (msg.type === 'voice_peers') {
          this.talkingIds = msg.talkingIds || [];
          this.voicePeerIds = msg.activePeerIds || [];
          if (this.localId) {
            this.voiceCall.syncPeers(this.localId, this.voicePeerIds);
          }
          this.pushHud(true);
        } else if (msg.type === 'rtc_signal') {
          void this.voiceCall.handleSignal(msg.fromId, msg.signal);
        } else if (msg.type === 'match_reward') {
          if (this.awardedWinTick !== (this.latestSnapshot?.tick ?? 0)) {
            this.awardedWinTick = this.latestSnapshot?.tick ?? 1;
            const crystals = msg.crystalsEarned ?? 40;
            tacticalAudio.playCrystalEarned();
            this.onRewardEarned?.({
              coins: msg.coinsEarned,
              crystals,
              kills: 0,
              wins: 1,
            });
            this.onMissionEvent?.({ type: 'win' });
          }
        } else if (msg.type === 'ranked_result') {
          // Ranqueada: o servidor manda colocação + abates 1x no fim da
          // partida (vitória ou derrota). O App calcula os PR com ranked.ts.
          this.onRankedResult?.({
            placement: msg.placement,
            totalPlayers: msg.totalPlayers,
            kills: msg.kills,
            win: msg.win,
            teamMode: msg.teamMode,
            pointsDelta: msg.pointsDelta,
            placementPoints: msg.placementPoints,
            killPoints: msg.killPoints,
            winBonus: msg.winBonus,
          });
        } else if (msg.type === 'airdrop_reward') {
          tacticalAudio.playCrystalEarned();
          this.crystalBonusBanner = {
            id: `${Date.now()}`,
            crystals: msg.crystalsEarned,
            label: `Airdrop (${msg.weaponName})`,
            at: performance.now(),
          };
          this.onRewardEarned?.({
            coins: 0,
            crystals: msg.crystalsEarned,
            kills: 0,
            wins: 0,
          });
          this.onMissionEvent?.({ type: 'airdrop' });
          this.pushHud(true);
        } else if (msg.type === 'evo_upgrade') {
          tacticalAudio.playEvoUpgrade();
          this.evoUpgradeBanner = {
            id: `${Date.now()}`,
            tier: msg.tier,
            tierName: msg.tierName,
            maxArmor: msg.maxArmor,
            hex: msg.hex,
            at: performance.now(),
          };
          this.pushHud(true);
        } else if (msg.type === 'uav_pulse') {
          tacticalAudio.playUavPing();
          this.spawnUavPulseRing(msg.x, msg.z);
          this.lastUavAutoPingAt = performance.now();
          this.pushHud(true);
        } else if (msg.type === 'banned') {
          this.leaveToLobby();
          this.onBanned?.(msg.reason || 'Banido pelo dono do jogo.');
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.pushHud(true);
    };
  }

  public requestPointerLock(): void {
    if (this.controlScheme === 'emulator' && !this.inLobby && document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  public leaveToLobby(): void {
    this.inLobby = true;
    this.spectating = false;
    this.spectateTargetId = null;
    this.latestSnapshot = null;
    for (const r of this.playerRigs.values()) {
      this.scene.remove(r.group);
      disposeObject3D(r.group);
    }
    this.playerRigs.clear();
    for (const v of this.vehicleRigs.values()) {
      this.scene.remove(v.group);
      disposeVehicleRig(v);
    }
    this.vehicleRigs.clear();
    for (const b of this.barricadeMeshes.values()) {
      this.scene.remove(b.group);
      disposeObject3D(b.group);
    }
    this.barricadeMeshes.clear();
    for (const pm of this.pingMarkers.values()) {
      this.scene.remove(pm.group);
      disposeObject3D(pm.group);
    }
    this.pingMarkers.clear();
    for (const l of this.lootMeshes.values()) {
      this.scene.remove(l);
      disposeObject3D(l);
    }
    this.lootMeshes.clear();
    this.lootBobs.clear();
    if (this.airplaneRig) {
      this.scene.remove(this.airplaneRig.group);
      disposeObject3D(this.airplaneRig.group);
      this.airplaneRig = null;
    }
    for (const ad of this.airdropRigs.values()) {
      this.scene.remove(ad.group);
      disposeObject3D(ad.group);
    }
    this.airdropRigs.clear();
    this.cachedNearbyPrompt = null;
    this.callFeed = [];
    this.talkingIds = [];
    this.voicePeerIds = [];
    this.voiceCall.disableMic();

    if (this.activeMapId !== 'ilha_aurora') {
      this.rebuildMapWorld('ilha_aurora');
    }
    if (this.lobbyRig) this.lobbyRig.group.visible = true;
    this.lobbyVehicle.group.visible = true;
    this.lobbyDiorama.visible = true;
    // Volta ao lobby: desfaz o auto-degrade da partida e reaplica a
    // escala nítida do lobby. O seletor mostra a escolha do jogador,
    // não o nível rebaixado durante a partida.
    this.restoreChosenGraphics();
    this.renderer.shadowMap.needsUpdate = true;
    this.adsActive = false;
    this.victoryActive = false;
    if (this.victoryStageGroup) this.victoryStageGroup.visible = false;
    this.activeSlot = 0;
    this.dropPhase = 'landed';
    this.parachuteOpenAt = 0;
    this.mouseFireDown = false;
    this.mobileFireDown = false;
    this.pendingShot = false;
    this.lastShotAt = 0;
    this.localReloadUntil = 0;
    this.lastAutoReloadAt = 0;
    this.camera.fov = 74;
    this.camera.updateProjectionMatrix();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.currentWeather = { type: 'clear', intensity: 0, nextChangeIn: 45, locked: false };
    this.rainLines.visible = false;
    this.weatherPoints.visible = false;
    tacticalAudio.updateWeatherAudio('clear', false, false);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    tacticalAudio.updateVehicleEngine(false, 0);
    tacticalAudio.updateHelicopter(false, 999);
    tacticalAudio.updateWindRush(false, 0);
    tacticalHaptics.cancel();
    this.pushHud(true);
  }

  public previewKillEffect(headshot = false, multiKill = 1, firstBlood = false): void {
    const now = performance.now();
    this.dmgPopupSeq += 1;
    this.hitmarkerAt = now;
    this.hitKilled = true;
    this.hitHeadshot = headshot;
    this.hitShieldBreak = multiKill >= 2;
    tacticalAudio.unlock();
    tacticalAudio.playHitmarker(true, headshot, multiKill >= 2);
    tacticalAudio.playKillChime(headshot, multiKill, firstBlood);

    this.damagePopups.push({
      id: `prev_${this.dmgPopupSeq}_${Math.round(now)}`,
      amount: headshot ? 112 : 48,
      sx: 50 + (Math.random() - 0.5) * 4,
      sy: headshot ? 43 : 47,
      dx: (this.dmgPopupSeq % 2 === 0 ? 1 : -1) * 16,
      headshot,
      shieldBreak: multiKill >= 2,
      armorHit: multiKill >= 2,
      killed: true,
      at: now,
    });
    if (this.damagePopups.length > 14) {
      this.damagePopups = this.damagePopups.slice(-14);
    }

    this.lastKillBanner = {
      id: `prev_kb_${this.dmgPopupSeq}_${Math.round(now)}`,
      victimName: headshot ? 'Viper_BR' : multiKill >= 3 ? 'Shadow_FF' : 'Ghost_07',
      weaponName: headshot ? 'AWM Sniper' : multiKill >= 2 ? 'MP40 Cobra' : 'M416 Tático',
      headshot,
      distance: headshot ? 64 : 28,
      streak: Math.max(1, multiKill),
      multiKill: Math.max(1, multiKill),
      totalKills: Math.max(multiKill, this.getLocalPlayerNet()?.kills ?? multiKill),
      firstBlood,
      coinsEarned: 50 + (headshot ? 25 : 0) + (multiKill >= 2 ? 25 : 0) + (firstBlood ? 20 : 0),
      crystalsEarned: 4 + (headshot ? 4 : 0) + (multiKill >= 2 ? 4 : 0) + (firstBlood ? 2 : 0),
      at: now,
    };
    this.pushHud(true);
  }

  public playAgain(): void {
    this.spectating = false;
    this.spectateTargetId = null;
    this.lastKillBanner = null;
    this.damagePopups = [];
    this.crystalBonusBanner = null;
    this.localStepDist = 0;
    this.awardedWinTick = -1;
    this.victoryActive = false;
    if (this.victoryStageGroup) this.victoryStageGroup.visible = false;
    this.activeSlot = 0;
    this.adsActive = false;
    this.crouching = false;
    this.sprinting = false;
    this.parachuteOpenAt = 0;
    this.mouseFireDown = false;
    this.mobileFireDown = false;
    this.pendingShot = false;
    this.lastShotAt = 0;
    this.localReloadUntil = 0;
    this.lastAutoReloadAt = 0;
    tacticalAudio.updateWindRush(false, 0);
    this.sendWs({ type: 'respawn_match' });
  }

  public rotateVictoryCharacter(deltaX: number): void {
    this.victoryTargetSpinYaw += deltaX * 0.012;
  }

  public setVictoryEmote(emote: VictoryEmoteId): void {
    this.victoryEmote = emote;
    this.victoryStartedAt = performance.now();
    this.spawnVictoryFireworks(true);
    this.pushHud(true);
  }

  public replayVictoryCelebration(): void {
    this.victoryStartedAt = performance.now();
    this.victoryTargetSpinYaw = this.victorySpinYaw + 0.15;
    this.spawnVictoryFireworks(true);
    tacticalAudio.playVictoryFanfare();
    this.pushHud(true);
  }

  private ensureVictoryStage(): THREE.Group {
    if (this.victoryStageGroup) return this.victoryStageGroup;

    const stage = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x161b24,
      metalness: 0.72,
      roughness: 0.3,
      flatShading: true,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      metalness: 0.88,
      roughness: 0.22,
      flatShading: true,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 0.16, 28), baseMat);
    plinth.position.y = 0.08;
    plinth.receiveShadow = true;

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.66, 0.06, 28), goldMat);
    rim.position.y = 0.15;

    const ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.02, 36), haloMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    this.victoryStageRing = ring;

    const innerStar = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 6), goldMat);
    innerStar.rotation.x = -Math.PI / 2;
    innerStar.position.y = 0.165;

    stage.add(plinth, rim, ring, innerStar);
    stage.visible = false;
    this.scene.add(stage);
    this.victoryStageGroup = stage;
    return stage;
  }

  private spawnVictoryFireworks(bigBurst = false): void {
    const baseY = groundHeightAt(this.px, this.pz, this.activeMapId);
    const colors = [0xfbbf24, 0xfde047, 0x34d399, 0x38bdf8, 0xf97316];
    const rockets = bigBurst ? 4 : 2;
    for (let i = 0; i < rockets; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 1.6 + Math.random() * 2.2;
      const fx = this.px + Math.cos(ang) * dist;
      const fz = this.pz + Math.sin(ang) * dist;
      const fy = baseY + 1.8 + Math.random() * 1.9;
      const col = colors[(Math.floor(Math.random() * colors.length)) % colors.length];
      this.spawnParticles(fx, fy, fz, col, bigBurst ? 14 : 9, bigBurst ? 6.8 : 5.2);
    }
  }

  // Spectator Controls
  public startSpectating(): void {
    this.spectating = true;
    this.adsActive = false;
    this.pickValidSpectateTarget(1);
    this.pushHud(true);
  }

  public stopSpectating(): void {
    this.spectating = false;
    this.pushHud(true);
  }

  public cycleSpectate(dir: -1 | 1): void {
    this.spectating = true;
    this.pickValidSpectateTarget(dir);
    this.pushHud(true);
  }

  private pickValidSpectateTarget(dir: -1 | 1): PlayerNetState | null {
    const candidates = (this.latestSnapshot?.players || []).filter(
      (p) => p.alive && p.id !== this.localId
    );
    if (candidates.length === 0) {
      this.spectateTargetId = null;
      return null;
    }
    const idx = candidates.findIndex((p) => p.id === this.spectateTargetId);
    if (idx === -1) {
      const preferred = candidates.find((p) => !p.isBot) || candidates[0];
      this.spectateTargetId = preferred.id;
      return preferred;
    }
    const nextIdx = (idx + dir + candidates.length) % candidates.length;
    this.spectateTargetId = candidates[nextIdx].id;
    return candidates[nextIdx];
  }

  // Voice Call & Tactical Ping Radio Controls
  public async toggleVoiceMic(): Promise<void> {
    tacticalAudio.unlock();
    await this.voiceCall.toggleMic();
    // Depois do getUserMedia o contexto de áudio do jogo pode ter sido
    // suspenso/interrompido pelo sistema (bug: voz ligada matava o som
    // do jogo). Retoma agora, com a voz já ligada/desligada.
    tacticalAudio.unlock();
    this.pushHud(true);
  }

  public toggleVoiceSpeaker(): void {
    this.voiceCall.setSpeakerEnabled(!this.voiceCall.isSpeakerEnabled());
    this.pushHud(true);
  }

  public sendTacticalCall(callType: CallType, text: string): void {
    tacticalAudio.unlock();
    const me = this.getLocalPlayerNet();
    if (!me || !me.alive) return;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const cosP = Math.cos(this.pitch);
    const forwardDist = callType === 'cover' || callType === 'zone' ? 2.5 : 22;
    const tx = THREE.MathUtils.clamp(this.px - sinY * cosP * forwardDist, -236, 236);
    const tz = THREE.MathUtils.clamp(this.pz - cosY * cosP * forwardDist, -236, 236);
    const ty = groundHeightAt(tx, tz, this.activeMapId);

    this.sendWs({
      type: 'tactical_call',
      callType,
      text,
      x: tx,
      y: ty,
      z: tz,
    });
    tacticalAudio.playRadioCall();
  }

  private upsertCallout(call: CalloutEvent): void {
    this.callFeed = [call, ...this.callFeed.filter((c) => c.id !== call.id && c.expiresAt > Date.now())].slice(0, 5);
    if (!this.pingMarkers.has(call.id)) {
      const marker = createPingMarkerModel(call.callType);
      marker.position.set(call.x, call.y, call.z);
      this.scene.add(marker);
      this.pingMarkers.set(call.id, { group: marker, expiresAt: call.expiresAt });
    }
  }

  // Mobile Touch Control APIs
  public setMobileMove(x: number, y: number): void {
    this.mobileMoveX = x;
    this.mobileMoveY = y;
  }

  /** HUD de carro: acelerador (+1), freio/ré (-1), direção (-1..1) e
   *  freio de mão, vindos dos botões touch (pressionar e segurar). */
  public setVehicleTouchControl(throttle: number, steer: number, brake: boolean): void {
    this.vehicleTouchThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
    this.vehicleTouchSteer = THREE.MathUtils.clamp(steer, -1, 1);
    this.vehicleTouchBrake = brake;
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = this.adsActive
      ? 0.0042 * SCOPES[this.activeScope].sensMultiplier
      : 0.0042;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.15, 0.95);
  }

  public setMobileFire(down: boolean): void {
    if (this.dropPhase !== 'landed') {
      this.mobileFireDown = false;
      this.pendingShot = false;
      return;
    }
    tacticalAudio.unlock();
    this.mobileFireDown = down;
    if (down) {
      this.pendingShot = true;
    }
  }

  public setMobileAds(down: boolean): void {
    if (this.dropPhase !== 'landed') {
      this.adsActive = false;
      return;
    }
    this.adsActive = down;
    this.pushHud(true);
  }

  public toggleAds(): void {
    if (this.dropPhase !== 'landed') {
      this.adsActive = false;
      return;
    }
    this.adsActive = !this.adsActive;
    this.pushHud(true);
  }

  // Sem fase dentro do avião (2026-12-09): a partida já começa em queda
  // livre no céu (dropPhase 'skydive' vindo do snapshot); não há botão
  // PULAR nem jumpFromPlane. O paraquedas abre sozinho aos 20 m do chão
  // ou manualmente com Espaço / botão PARAQUEDAS durante a queda.
  public openParachute(): void {
    if (this.inLobby || this.dropPhase !== 'skydive') return;
    tacticalAudio.unlock();
    this.dropPhase = 'parachute';
    this.parachuteOpenAt = performance.now();
    this.vy = Math.max(this.vy, -8.5);
    tacticalAudio.playParachuteOpen();
    this.spawnParticles(this.px, this.py + 2.4, this.pz, 0xf8fafc, 10, 4.2);
    this.pushHud(true);
  }

  public triggerAction(
    action:
      | 'jump'
      | 'crouch'
      | 'reload'
      | 'interact'
      | 'medkit'
      | 'armorPlate'
      | 'gelo'
      | 'frag'
      | 'smoke'
      | 'uav'
      | 'slot0'
      | 'slot1'
  ): void {
    tacticalAudio.unlock();
    const now = performance.now();
    if (action === 'jump') {
      if (this.dropPhase === 'skydive') {
        const gY = groundHeightAt(this.px, this.pz, this.activeMapId);
        const surfY = WATER_LEVEL - gY > 0.65 ? WATER_LEVEL - 0.98 : gY;
        if (this.py - surfY <= 78) {
          this.openParachute();
        }
        return;
      }
      if (this.dropPhase === 'parachute') return;

      // Mid-air Parachute Re-deploy after launching from a Jump Pad!
      if (!this.onGround && now < this.jumpPadBoostUntil) {
        const gY = groundHeightAt(this.px, this.pz, this.activeMapId);
        if (this.py - gY > 5.5) {
          this.jumpPadBoostUntil = 0;
          this.openParachute();
          return;
        }
      }

      // Cancel tactical slide into a crisp bunny-hop jump!
      if (this.sliding) {
        this.sliding = false;
        this.crouching = false;
      }

      const inSwimWater = WATER_LEVEL - groundHeightAt(this.px, this.pz, this.activeMapId) > 0.65;
      if (inSwimWater) {
        this.vy = 3.8;
        this.onGround = false;
        this.spawnParticles(this.px, WATER_LEVEL + 0.08, this.pz, 0xe0f2fe, 5, 3.2);
      } else if (this.onGround) {
        this.vy = PHYS.jumpSpeed;
        this.onGround = false;
      }
    } else if (action === 'crouch') {
      if (this.dropPhase !== 'landed') return;
      const inSwimWater = WATER_LEVEL - groundHeightAt(this.px, this.pz, this.activeMapId) > 0.65;
      if (!inSwimWater) {
        const horizSpeed = Math.hypot(this.pvx, this.pvz);
        // Trigger Apex/Warzone-style Tactical Slide when sprinting fast on ground
        if (
          this.onGround &&
          !this.sliding &&
          !this.crouching &&
          now >= this.slideCooldownUntil &&
          (this.sprinting || horizSpeed > 5.6)
        ) {
          const dirLen = horizSpeed > 0.2 ? horizSpeed : 1;
          this.slideDirX = horizSpeed > 0.2 ? this.pvx / dirLen : -Math.sin(this.yaw);
          this.slideDirZ = horizSpeed > 0.2 ? this.pvz / dirLen : -Math.cos(this.yaw);
          this.sliding = true;
          this.crouching = true;
          this.slideUntil = now + 720;
          this.slideCooldownUntil = now + 1250;
          this.pvx = this.slideDirX * 12.6;
          this.pvz = this.slideDirZ * 12.6;
          tacticalAudio.playSlide();
          this.spawnParticles(this.px, this.py + 0.12, this.pz, 0xc2b280, 9, 4.4);
          this.pushHud(true);
        } else {
          this.sliding = false;
          this.crouching = !this.crouching;
        }
      }
    } else if (action === 'reload') {
      if (this.dropPhase !== 'landed') return;
      const me = this.getLocalPlayerNet();
      const slot = me?.weapons[this.activeSlot];
      if (slot && slot.reserve > 0 && slot.ammo < WEAPONS[slot.weaponId].magSize) {
        this.localReloadUntil = now + WEAPONS[slot.weaponId].reloadMs;
      }
      this.sendWs({ type: 'reload' });
      tacticalAudio.playReload();
    } else if (action === 'medkit') {
      if (this.dropPhase !== 'landed') return;
      const me = this.getLocalPlayerNet();
      if (!me || me.medkits <= 0 || me.hp >= me.maxHp) return;
      this.sendWs({ type: 'use_medkit' });
      tacticalAudio.playPickup();
    } else if (action === 'armorPlate') {
      if (this.dropPhase !== 'landed') return;
      const me = this.getLocalPlayerNet();
      if (!me || me.armorPlates <= 0 || me.armor >= me.maxArmor) return;
      this.sendWs({ type: 'use_armor_plate' });
      tacticalAudio.playArmorPlate();
    } else if (action === 'frag' || action === 'smoke') {
      if (this.dropPhase !== 'landed') return;
      this.throwGrenade(action);
    } else if (action === 'uav') {
      const me = this.getLocalPlayerNet();
      if (!me || !me.alive || me.uavCharges <= 0) return;
      this.sendWs({ type: 'activate_uav' });
    } else if (action === 'gelo') {
      if (this.dropPhase !== 'landed') return;
      this.deployBarricade();
    } else if (action === 'slot0') {
      if (this.activeSlot !== 0) {
        this.activeSlot = 0;
        this.localReloadUntil = 0;
        this.sendWs({ type: 'switch_slot', slot: 0 });
        tacticalAudio.playWeaponSwitch();
        this.pushHud(true);
      }
    } else if (action === 'slot1') {
      if (this.activeSlot !== 1) {
        this.activeSlot = 1;
        this.localReloadUntil = 0;
        this.sendWs({ type: 'switch_slot', slot: 1 });
        tacticalAudio.playWeaponSwitch();
        this.pushHud(true);
      }
    } else if (action === 'interact') {
      if (this.dropPhase !== 'landed') return;
      this.handleInteract();
    }
  }

  private throwGrenade(kind: GrenadeKind): void {
    const now = performance.now();
    if (now - this.lastGrenadeThrowAt < 550) return;
    const me = this.getLocalPlayerNet();
    if (!me || !me.alive || me.inVehicleId) return;
    if (kind === 'frag' && me.fragGrenades <= 0) return;
    if (kind === 'smoke' && me.smokeGrenades <= 0) return;
    this.lastGrenadeThrowAt = now;

    _v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this.sendWs({
      type: 'throw_grenade',
      kind,
      originX: this.px,
      originY: this.py + (this.crouching ? 1.05 : 1.48),
      originZ: this.pz,
      dirX: _v1.x,
      dirY: _v1.y,
      dirZ: _v1.z,
    });
    tacticalAudio.playGrenadeThrow();
  }

  private spawnExplosionEffect(ev: ExplosionEvent): void {
    const dist = Math.hypot(ev.x - this.px, ev.z - this.pz);
    if (ev.kind === 'smoke_pop') {
      tacticalAudio.playSmokeHiss(dist);
      this.spawnParticles(ev.x, ev.y + 0.5, ev.z, 0xe2e8f0, 14, 5.2);
      return;
    }

    const isArtillery = ev.kind === 'artillery';
    tacticalAudio.playExplosion(dist, isArtillery);
    if (dist < 42) {
      const shakePower = (1 - dist / 42) * (isArtillery ? 0.48 : 0.34);
      this.cameraShake = Math.max(this.cameraShake, shakePower);
    }

    const group = new THREE.Group();
    group.position.set(ev.x, ev.y + 0.25, ev.z);

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 12),
      new THREE.MeshBasicMaterial({
        color: isArtillery ? 0xff4500 : 0xff7b1a,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.0, 28),
      new THREE.MeshBasicMaterial({
        color: isArtillery ? 0xfca5a5 : 0xfef08a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    group.add(flash, ring);
    this.scene.add(group);

    this.activeBlasts.push({
      group,
      flash,
      ring,
      createdAt: performance.now(),
      durationMs: isArtillery ? 760 : 580,
      maxRadius: Math.max(4.5, ev.radius * 0.72),
    });

    this.spawnParticles(ev.x, ev.y + 0.5, ev.z, 0xff6b1a, isArtillery ? 18 : 14, isArtillery ? 10.5 : 8.5);
    this.spawnParticles(ev.x, ev.y + 0.8, ev.z, 0x334155, 10, 6.2);
  }

  private spawnUavPulseRing(x: number, z: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, groundHeightAt(x, z, this.activeMapId) + 1.2, z);
    this.scene.add(mesh);
    this.uavPulses.push({
      mesh,
      createdAt: performance.now(),
      durationMs: 2200,
      maxRadius: 145,
    });
  }

  public swapActiveWeapon(): void {
    if (this.inLobby) return;
    tacticalAudio.unlock();
    const me = this.getLocalPlayerNet();
    if (!me || me.weapons.length < 2) return;
    const nextSlot = this.activeSlot === 0 ? 1 : 0;
    this.activeSlot = nextSlot;
    this.localReloadUntil = 0;
    this.sendWs({ type: 'switch_slot', slot: nextSlot });
    tacticalAudio.playWeaponSwitch();
    this.pushHud(true);
  }

  public swapWeaponSlotsOrder(): void {
    if (this.inLobby) return;
    tacticalAudio.unlock();
    const me = this.getLocalPlayerNet();
    if (!me || me.weapons.length < 2) return;
    this.activeSlot = this.activeSlot === 0 ? 1 : 0;
    this.localReloadUntil = 0;
    this.sendWs({ type: 'swap_slots' });
    tacticalAudio.playWeaponSwitch();
    this.pushHud(true);
  }

  private deployBarricade(): void {
    if (this.dropPhase !== 'landed') return;
    const me = this.getLocalPlayerNet();
    if (!me || !me.alive || me.inVehicleId || me.barricades <= 0) return;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const bx = THREE.MathUtils.clamp(this.px - sinY * 2.45, -236, 236);
    const bz = THREE.MathUtils.clamp(this.pz - cosY * 2.45, -236, 236);
    this.sendWs({
      type: 'deploy_barricade',
      x: bx,
      z: bz,
      yaw: this.yaw,
      skin: (this.lobbyAppearance.barricadeSkin || 'apex_ice') as BarricadeSkinId,
    });
    const localRig = this.playerRigs.get(this.localId);
    if (localRig) {
      localRig.geloAnimUntil = performance.now() + 440;
    }
    this.onMissionEvent?.({ type: 'gelo' });
    tacticalAudio.playIceDeploy();
  }

  private handleInteract(): void {
    const me = this.getLocalPlayerNet();
    if (!me || !me.alive) return;

    if (me.inVehicleId) {
      this.sendWs({ type: 'vehicle_toggle' });
      return;
    }

    // Prioritize nearby airdrop, then loot, then vehicle
    const nearby = this.findNearbyPrompt();
    if (!nearby) return;
    if (nearby.kind === 'airdrop') {
      this.sendWs({ type: 'loot_airdrop', airdropId: nearby.id });
      tacticalAudio.playPickup();
    } else if (nearby.kind === 'loot') {
      this.sendWs({ type: 'loot', lootId: nearby.id });
      tacticalAudio.playPickup();
      // Mira no chão: equipa na hora do pickup (o servidor confirma e
      // guarda na appearance). Trocar de arma mantém a mira equipada.
      const picked = (this.latestSnapshot.loot ?? this.cachedLoot).find((l) => l.id === nearby.id);
      if (picked && picked.kind === 'scope' && picked.scopeId) this.setScope(picked.scopeId);
    } else if (nearby.kind === 'vehicle') {
      this.sendWs({ type: 'vehicle_toggle', vehicleId: nearby.id });
    }
  }

  private findNearbyPrompt(): LocalHudState['nearbyPrompt'] {
    if (!this.latestSnapshot) return null;
    const me = this.getLocalPlayerNet();
    if (!me || !me.alive || me.inVehicleId) return null;

    for (const drop of this.latestSnapshot.airdrops || []) {
      if (!drop.landed || drop.opened) continue;
      const d = Math.hypot(drop.x - this.px, drop.z - this.pz);
      if (d < 4.6) {
        return { kind: 'airdrop', id: drop.id, label: 'Abrir Airdrop Tático' };
      }
    }

    let bestLoot: LootItemState | null = null;
    let bestLootDist = 3.6;
    // Loot pode vir omitido no snapshot (só muda quando pega algo): usa o cache.
    for (const item of this.latestSnapshot.loot ?? this.cachedLoot) {
      const d = Math.hypot(item.x - this.px, item.z - this.pz);
      if (d < bestLootDist) {
        bestLootDist = d;
        bestLoot = item;
      }
    }
    if (bestLoot) {
      return { kind: 'loot', id: bestLoot.id, label: `Pegar ${bestLoot.label}` };
    }

    for (const v of this.latestSnapshot.vehicles) {
      if (v.driverId || v.hp <= 0 || v.submerged) continue;
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      if (d < 4.2) {
        return { kind: 'vehicle', id: v.id, label: `Dirigir Veículo` };
      }
    }
    return null;
  }

  private sendWs(msg: object): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private getLocalPlayerNet(): PlayerNetState | null {
    if (!this.latestSnapshot || !this.localId) return null;
    return this.latestSnapshot.players.find((p) => p.id === this.localId) || null;
  }

  private syncWorldSnapshot(snap: MatchSnapshot): void {
    if (snap.mapId && snap.mapId !== this.activeMapId) {
      this.rebuildMapWorld(snap.mapId);
    }

    // 1. Sync Zone Cylinder
    this.zoneCylinder.position.set(snap.zone.centerX, 24, snap.zone.centerZ);
    this.zoneCylinder.scale.set(snap.zone.radius, 1, snap.zone.radius);

    // 2. Sync Players
    const activePlayerIds = new Set<string>();
    for (const p of snap.players) {
      activePlayerIds.add(p.id);
      let rig = this.playerRigs.get(p.id);
      if (!rig) {
        // Se o GLB falhar ao montar, cai para o procedural — o jogador
        // nunca fica sem rig (2026-12-11: sem isso, uma exceção aqui
        // abortava o sync inteiro e o jogador ficava invisível na partida).
        if (isCharacterGlbReady(p.appearance?.characterGlb ?? 'paratrooper')) {
          try {
            rig = createGlbCharacterModel(
              p.name,
              p.id === this.localId,
              p.isBot,
              this.textures.contactShadow,
              p.appearance,
              'combat',
              p.clanTag,
              p.clanColor
            );
          } catch (err) {
            console.error('[Apex] Falha ao montar o personagem GLB na partida — usando procedural', err);
            rig = undefined;
          }
        }
        if (!rig) {
          rig = createCharacterModel(
            p.name,
            p.id === this.localId,
            p.isBot,
            this.textures.contactShadow,
            p.appearance,
            'combat',
            p.clanTag,
            p.clanColor
          );
        }
        this.playerRigs.set(p.id, rig);
        this.scene.add(rig.group);
      } else if (p.id !== this.localId) {
        updateCharacterNameplate(rig, p.name, p.isBot, p.clanTag, p.clanColor);
      }
      rig.group.visible = p.alive; // dirigindo também aparece (sentado no banco)
      // Só troca a arma se houver uma no slot ativo: sem arma, o
      // personagem fica de mãos vazias (estilo Free Fire).
      const activeWeaponId = p.weapons[p.activeSlot]?.weaponId;
      if (activeWeaponId) {
        // Mira equipada (C: miras 1x–6x/AWM no chão): passa a mira atual
        // como 4º argumento — sem ela o modelo da arma perde a mira.
        const scopeId = p.id === this.localId
          ? this.activeScope
          : (p.appearance?.scopeId ?? rig.currentScopeId ?? 'red_dot');
        swapCharacterWeapon(rig, activeWeaponId, p.appearance?.weaponFinish ?? rig.currentFinish, scopeId);
      }

      if (p.id === this.localId && !this.victoryActive) {
        // Adota o slot ativo do servidor: quando o jogador pega uma 2ª
        // arma, o servidor a coloca no slot vazio e o ativa — sem isso o
        // 'state' do cliente (20 Hz) desfaria a troca na hora.
        if (p.activeSlot !== this.activeSlot) {
          this.activeSlot = p.activeSlot;
          this.localReloadUntil = 0;
        }
        // O servidor pode estar À FRENTE do cliente: adota a fase do
        // servidor (skydive → parachute → landed), senão o cliente fica
        // dessincronizado (bug 2026-12-09). Não há mais fase 'plane'.
        const phaseOrder: Record<DropPhase, number> = { plane: 0, skydive: 1, parachute: 2, landed: 3 };
        if (phaseOrder[p.dropPhase] > phaseOrder[this.dropPhase] && this.dropPhase !== 'landed') {
          this.px = p.x;
          this.py = p.y;
          this.pz = p.z;
          this.yaw = p.yaw;
          this.pitch = -0.42;
          this.pvx = 0;
          this.pvz = 0;
          this.crouching = false;
          this.sprinting = false;
          this.adsActive = false;
          if (p.dropPhase === 'skydive') {
            this.vy = -4;
            this.onGround = false;
            this.dropPhase = 'skydive';
            this.parachuteOpenAt = 0;
          } else if (p.dropPhase === 'parachute') {
            this.vy = -8.5;
            this.onGround = false;
            this.dropPhase = 'parachute';
            this.parachuteOpenAt = performance.now();
          } else if (p.dropPhase === 'landed') {
            this.vy = 0;
            this.onGround = true;
            this.dropPhase = 'landed';
          }
          this.pushHud(true);
        } else if (p.dropPhase === 'skydive' && this.dropPhase === 'landed') {
          const gY = groundHeightAt(p.x, p.z, this.activeMapId);
          if (p.y > gY + 12) {
            this.px = p.x;
            this.py = p.y;
            this.pz = p.z;
            this.yaw = p.yaw;
            this.pitch = -0.42;
            this.pvx = 0;
            this.pvz = 0;
            this.vy = -4;
            this.onGround = false;
            this.crouching = false;
            this.sprinting = false;
            this.adsActive = false;
            this.dropPhase = 'skydive';
            this.parachuteOpenAt = 0;
            this.pushHud(true);
          }
        } else if (p.inVehicleId) {
          this.px = p.x;
          this.py = p.y;
          this.pz = p.z;
        }
      }
    }
    const localPlayer = snap.players.find((p) => p.id === this.localId);
    if (!this.inLobby && snap.phase === 'finished' && localPlayer?.alive && !this.victoryActive) {
      this.victoryActive = true;
      this.victoryStartedAt = performance.now();
      this.victorySpinYaw = 0;
      this.victoryTargetSpinYaw = 0.22;
      this.lastVictoryBurstAt = 0;
      this.adsActive = false;
      this.mouseFireDown = false;
      this.mobileFireDown = false;
      this.pendingShot = false;
      if (localPlayer.inVehicleId) {
        const safePos = resolveCircleWallCollision(this.px + 2.8, this.pz + 1.8, 0.7, false, this.activeMapId);
        this.px = safePos.x;
        this.pz = safePos.z;
        this.py = groundHeightAt(this.px, this.pz, this.activeMapId);
      }
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      tacticalAudio.updateVehicleEngine(false, 0);
      tacticalAudio.playVictoryFanfare();
      this.spawnVictoryFireworks(true);
      this.pushHud(true);
    }
    for (const [id, rig] of this.playerRigs.entries()) {
      if (!activePlayerIds.has(id)) {
        this.scene.remove(rig.group);
        disposeCharacterRig(rig);
        this.playerRigs.delete(id);
      }
    }

    // 3. Sync Vehicles
    const activeVehicleIds = new Set<string>();
    for (const v of snap.vehicles) {
      activeVehicleIds.add(v.id);
      let rig = this.vehicleRigs.get(v.id);
      if (!rig) {
        rig = createVehicleModel(v.type, this.isSoftwareGl, this.textures.contactShadow);
        this.vehicleRigs.set(v.id, rig);
        this.scene.add(rig.group);
      }
    }
    for (const [id, rig] of this.vehicleRigs.entries()) {
      if (!activeVehicleIds.has(id)) {
        this.scene.remove(rig.group);
        disposeVehicleRig(rig);
        this.vehicleRigs.delete(id);
      }
    }

    // 4. Sync Deployable Ice Barricades ("TOPOX")
    const activeBarricadeIds = new Set<string>();
    for (const b of snap.barricades || []) {
      activeBarricadeIds.add(b.id);
      let bRig = this.barricadeMeshes.get(b.id);
      if (!bRig) {
        bRig = createBarricadeModel(b, this.textures);
        bRig.group.scale.set(0.78, 0.1, 0.78);
        this.barricadeMeshes.set(b.id, bRig);
        this.scene.add(bRig.group);
        this.spawnParticles(b.x, b.y + 0.8, b.z, 0x7dd3fc, 12, 5.2);
        const ownerRig = this.playerRigs.get(b.ownerId);
        if (ownerRig && performance.now() >= ownerRig.geloAnimUntil) {
          ownerRig.geloAnimUntil = performance.now() + 440;
        }
      }
      bRig.hpBarFill.scale.x = Math.max(0.02, b.hp / b.maxHp);
      bRig.hpBarFill.lookAt(this.camera.position);
    }
    for (const [id, bRig] of this.barricadeMeshes.entries()) {
      if (!activeBarricadeIds.has(id)) {
        this.spawnParticles(bRig.group.position.x, bRig.group.position.y + 1.0, bRig.group.position.z, 0xbae6fd, 14, 6.2);
        const dist = Math.hypot(bRig.group.position.x - this.px, bRig.group.position.z - this.pz);
        if (dist < 48) tacticalAudio.playIceShatter();
        this.scene.remove(bRig.group);
        disposeObject3D(bRig.group);
        this.barricadeMeshes.delete(id);
      }
    }

    // 5. Sync Tactical Calls / World Pings
    if (snap.calls) {
      for (const c of snap.calls) {
        this.upsertCallout(c);
      }
    }

    // 6. Sync Loot (with cached bob reference to avoid per-frame tree traversal)
    // O servidor só manda a lista quando ela muda: sem lista no snapshot,
    // mantém os meshes que já existem (otimização 2026-12-08).
    if (snap.loot) {
      this.cachedLoot = snap.loot;
      const activeLootIds = new Set<string>();
      for (const item of snap.loot) {
      activeLootIds.add(item.id);
      if (!this.lootMeshes.has(item.id)) {
        const mesh = createLootModel(item);
        this.lootMeshes.set(item.id, mesh);
        const bob = mesh.getObjectByName('lootBob');
        if (bob) this.lootBobs.set(item.id, bob);
        this.scene.add(mesh);
        this.freezeStatic(mesh, false);
      }
    }
      for (const [id, mesh] of this.lootMeshes.entries()) {
        if (!activeLootIds.has(id)) {
          this.scene.remove(mesh);
          disposeObject3D(mesh);
          this.lootMeshes.delete(id);
          this.lootBobs.delete(id);
        }
      }
    }

    // 6b. Sync Supply Helicopter & Airdrops
    if (snap.helicopter) {
      if (!this.airplaneRig) {
        this.airplaneRig = createAirplaneModel();
        this.airplaneRig.group.position.set(snap.helicopter.x, snap.helicopter.y, snap.helicopter.z);
        this.airplaneRig.group.rotation.y = snap.helicopter.yaw;
        this.scene.add(this.airplaneRig.group);
      }
    } else if (this.airplaneRig) {
      this.scene.remove(this.airplaneRig.group);
      disposeObject3D(this.airplaneRig.group);
      this.airplaneRig = null;
    }

    const activeDropIds = new Set<string>();
    for (const d of snap.airdrops || []) {
      activeDropIds.add(d.id);
      if (!this.airdropRigs.has(d.id)) {
        const rig = createAirdropModel();
        rig.group.position.set(d.x, d.y, d.z);
        this.airdropRigs.set(d.id, rig);
        this.scene.add(rig.group);
      }
    }
    for (const [id, rig] of this.airdropRigs.entries()) {
      if (!activeDropIds.has(id)) {
        this.scene.remove(rig.group);
        disposeObject3D(rig.group);
        this.airdropRigs.delete(id);
      }
    }

    // 7. Spawn Shot Tracers & Audio
    for (const shot of snap.shots) {
      if (this.seenShotIds.has(shot.id)) continue;
      this.seenShotIds.add(shot.id);
      if (this.seenShotIds.size > 300) {
        const first = this.seenShotIds.values().next().value;
        if (first) this.seenShotIds.delete(first);
      }
      this.spawnTracer(shot);
      if (shot.shooterId !== this.localId) {
        const dist = Math.hypot(shot.originX - this.px, shot.originZ - this.pz);
        tacticalAudio.playGunshot(shot.weaponId, dist);
      }
    }

    // 8. Sync In-Flight Grenades (Frag & Smoke)
    const activeGrenIds = new Set<string>();
    for (const g of snap.grenades || []) {
      activeGrenIds.add(g.id);
      let mesh = this.grenadeMeshes.get(g.id);
      if (!mesh) {
        mesh = createGrenadeProjectileModel(g.kind);
        mesh.position.set(g.x, g.y, g.z);
        this.grenadeMeshes.set(g.id, mesh);
        this.scene.add(mesh);
      }
    }
    for (const [id, mesh] of this.grenadeMeshes.entries()) {
      if (!activeGrenIds.has(id)) {
        this.scene.remove(mesh);
        disposeObject3D(mesh);
        this.grenadeMeshes.delete(id);
      }
    }

    // 9. Sync Tactical Smoke Clouds
    const activeSmokeIds = new Set<string>();
    for (const s of snap.smokeClouds || []) {
      activeSmokeIds.add(s.id);
      if (!this.smokeMeshes.has(s.id)) {
        const group = createSmokeCloudModel(s.radius);
        group.position.set(s.x, s.y, s.z);
        group.scale.setScalar(0.2);
        this.scene.add(group);
        this.smokeMeshes.set(s.id, {
          group,
          radius: s.radius,
          createdAt: s.createdAt,
          expiresAt: s.expiresAt,
        });
      }
    }
    for (const [id, entry] of this.smokeMeshes.entries()) {
      if (!activeSmokeIds.has(id)) {
        this.scene.remove(entry.group);
        disposeObject3D(entry.group);
        this.smokeMeshes.delete(id);
      }
    }

    // 10. Trigger Explosion & Artillery Blast Effects
    for (const ev of snap.explosions || []) {
      if (this.seenExplosionIds.has(ev.id)) continue;
      this.seenExplosionIds.add(ev.id);
      if (this.seenExplosionIds.size > 120) {
        const first = this.seenExplosionIds.values().next().value;
        if (first) this.seenExplosionIds.delete(first);
      }
      this.spawnExplosionEffect(ev);
    }

    // 11. Red Zone Warning Siren on fresh spawn
    if (snap.redZone) {
      if (this.lastRedZoneId !== snap.redZone.id) {
        this.lastRedZoneId = snap.redZone.id;
        tacticalAudio.playRedZoneSiren();
      }
    } else {
      this.lastRedZoneId = null;
    }
  }

  private spawnTracer(shot: ShotEvent): void {
    const start = _v1.set(shot.originX, shot.originY, shot.originZ);
    const end = _v2.set(shot.hitX, shot.hitY, shot.hitZ);
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;

    const tracerLen = Math.min(dist, 42);
    const mat = shot.weaponId === 'awm' ? this.tracerMatCyan : this.tracerMatAmber;
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.scale.set(1, 1, tracerLen);
    _v3.subVectors(end, start).normalize();
    mesh.position.copy(start).addScaledVector(_v3, tracerLen * 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);

    this.tracers.push({
      mesh,
      expiresAt: performance.now() + 85,
    });

    // Physical bullet impact: spark/ice/dust burst + knock nearby props & trees!
    const dirX = shot.hitX - shot.originX;
    const dirZ = shot.hitZ - shot.originZ;
    this.impulseTreesAround(shot.hitX, shot.hitZ, dirX, dirZ, 1.8, 3.2, false);
    for (const pr of this.physicsProps) {
      const dx = pr.x - shot.hitX;
      const dz = pr.z - shot.hitZ;
      if (dx * dx + dz * dz < (pr.radius + 0.8) ** 2) {
        const dLen = Math.hypot(dirX, dirZ) || 1;
        pr.vx += (dirX / dLen) * 6.5;
        pr.vz += (dirZ / dLen) * 6.5;
        pr.vy += 2.6;
        pr.vTiltX += (Math.random() - 0.5) * 9;
        pr.vTiltZ += (Math.random() - 0.5) * 9;
      }
    }
    this.spawnParticles(
      shot.hitX,
      shot.hitY,
      shot.hitZ,
      shot.hitBarricadeId
        ? 0x7dd3fc
        : shot.hitPlayerId
        ? 0xef4444
        : shot.hitWall
        ? 0xd6cfc2
        : 0xfef08a,
      shot.hitBarricadeId || shot.hitWall ? 6 : 4,
      shot.hitWall ? 5.6 : 4.8
    );

    if (shot.hitWall) {
      const impactDist = Math.hypot(shot.hitX - this.px, shot.hitZ - this.pz);
      tacticalAudio.playWallImpact(impactDist);
    }

    // Porta/janela quebrável no caminho do tiro (visual local; a
    // colisão de parede do servidor não muda).
    hitBreakableAlongShot(
      new THREE.Vector3(shot.originX, shot.originY, shot.originZ),
      new THREE.Vector3(shot.hitX, shot.hitY, shot.hitZ),
      WEAPONS[shot.weaponId]?.damage ?? 20
    );
    if (shot.hitBarricadeId) {
      const burst = spawnIceBurst(
        this.scene,
        new THREE.Vector3(shot.hitX, shot.hitY, shot.hitZ),
        14
      );
      let frames = 0;
      const tickBurst = () => {
        burst();
        if (++frames < 46) requestAnimationFrame(tickBurst);
      };
      requestAnimationFrame(tickBurst);
    }

    const shooterRig = this.playerRigs.get(shot.shooterId);
    if (shooterRig) {
      shooterRig.muzzleFlash.visible = true;
      setTimeout(() => {
        if (shooterRig) shooterRig.muzzleFlash.visible = false;
      }, 45);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.inLobby) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    this.keys.add(e.code);

    const b = this.pcControls.bindings;
    const me = this.getLocalPlayerNet();
    if (me && !me.alive && this.spectating) {
      if (e.code === b.spectatePrev || e.code === 'ArrowLeft') this.cycleSpectate(-1);
      else if (e.code === b.spectateNext || e.code === 'ArrowRight') this.cycleSpectate(1);
      return;
    }

    if (e.code === b.jump) this.triggerAction('jump');
    else if (e.code === b.crouch) this.triggerAction('crouch');
    else if (e.code === b.reload) this.triggerAction('reload');
    else if (e.code === b.interact) this.triggerAction('interact');
    else if (e.code === b.gelo) this.triggerAction('gelo');
    else if (e.code === b.armorPlate) this.triggerAction('armorPlate');
    else if (e.code === b.fragGrenade) this.triggerAction('frag');
    else if (e.code === b.smokeGrenade) this.triggerAction('smoke');
    else if (e.code === b.uavRadar) this.triggerAction('uav');
    else if (e.code === b.tacticalCall) this.sendTacticalCall('enemy', 'Inimigo avistado aqui!');
    else if (e.code === b.voiceMic) void this.toggleVoiceMic();
    else if (e.code === b.medkit) this.triggerAction('medkit');
    else if (e.code === b.slot1) this.triggerAction('slot0');
    else if (e.code === b.slot2) this.triggerAction('slot1');
    else if (e.code === b.swapWeapon) this.swapActiveWeapon();
    else if (e.code === b.cycleScope) this.cycleScope();
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.inLobby) return;
    if (this.pointerLocked || (e.buttons & 1 && this.controlScheme === 'emulator')) {
      const s = this.pcControls.mouseSensitivity;
      this.addLookDelta(e.movementX * s, e.movementY * s);
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.inLobby) return;
    tacticalAudio.unlock();
    if (this.controlScheme === 'emulator' && !this.pointerLocked) {
      this.requestPointerLock();
    }
    if (e.button === 0 && this.dropPhase === 'landed') {
      this.mouseFireDown = true;
      this.pendingShot = true;
    }
    if (e.button === 2 && this.dropPhase === 'landed') {
      this.adsActive = !this.adsActive;
      this.pushHud(true);
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.mouseFireDown = false;
  }

  private stepLocalPlayer(dt: number, now: number): void {
    const me = this.getLocalPlayerNet();
    if (!me || !me.alive || this.victoryActive || this.latestSnapshot?.phase === 'finished') {
      this.adsActive = false;
      this.mouseFireDown = false;
      this.mobileFireDown = false;
      this.pendingShot = false;
      this.pvx = 0;
      this.pvz = 0;
      tacticalAudio.updateVehicleEngine(false, 0);
      tacticalAudio.updateWindRush(false, 0);
      return;
    }

    const b = this.pcControls.bindings;

    // Airborne Skydive & Parachute Glide Physics (sem fase de avião: a
    // partida já começa em queda livre no céu)
    if (this.dropPhase !== 'landed') {
      this.adsActive = false;
      this.mouseFireDown = false;
      this.mobileFireDown = false;
      this.pendingShot = false;
      this.crouching = false;
      this.sprinting = false;
      tacticalAudio.updateVehicleEngine(false, 0);

      let inputFwd =
        (this.keys.has(b.moveForward) || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has(b.moveBack) || this.keys.has('ArrowDown') ? 1 : 0) -
        this.mobileMoveY - this.gamepadMoveY;
      let inputRight =
        (this.keys.has(b.moveRight) || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has(b.moveLeft) || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.mobileMoveX + this.gamepadMoveX;

      const len = Math.hypot(inputFwd, inputRight);
      if (len > 1) {
        inputFwd /= len;
        inputRight /= len;
      }

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      if (this.dropPhase === 'skydive') {
        const horizSpd = inputFwd > 0.15 ? 16 : 12.2;
        const targetVx = (-sinY * inputFwd + cosY * inputRight) * horizSpd;
        const targetVz = (-cosY * inputFwd - sinY * inputRight) * horizSpd;
        this.pvx = THREE.MathUtils.damp(this.pvx, targetVx, 4.4, dt);
        this.pvz = THREE.MathUtils.damp(this.pvz, targetVz, 4.4, dt);

        // Queda livre estilo Blood Strike: mais rápida que antes (-12.8) para
        // a descida não demorar — de 90 m até abrir o paraquedas são ~4 s.
        // velocidade terminal + arrasto (PHYS em apexUpgrade.ts)
        this.vy = parachuteStep(this.vy, 'skydive', inputFwd, dt);

        // Queda na terra (2026-12-10, pedido do Gilberto): durante a queda
        // o jogador não voa para o mar — se o próximo passo cair na água,
        // ele fica onde está (só na queda; depois de pousar, nadar segue
        // liberado). O servidor já faz o spawn nascer em terra.
        const prevPx = this.px, prevPz = this.pz;
        this.px = THREE.MathUtils.clamp(this.px + this.pvx * dt, -236, 236);
        this.pz = THREE.MathUtils.clamp(this.pz + this.pvz * dt, -236, 236);
        if (!isLandPoint(this.px, this.pz, this.activeMapId)) {
          this.px = prevPx;
          this.pz = prevPz;
        }
        this.py += this.vy * dt;

        if (Math.random() < 0.35) {
          this.spawnParticles(
            this.px + (Math.random() - 0.5) * 0.9,
            this.py + 0.6,
            this.pz + (Math.random() - 0.5) * 0.9,
            0xe2e8f0,
            1,
            2.4
          );
        }
        tacticalAudio.updateWindRush(true, Math.min(1, Math.abs(this.vy) / 18));

        const curG = groundHeightAt(this.px, this.pz, this.activeMapId);
        const surfY = WATER_LEVEL - curG > 0.65 ? WATER_LEVEL - 0.98 : curG;
        // Paraquedas abre sozinho aos 20 m do chão (Blood Strike) — antes
        // era 28 m e a descida de 80 m levava quase 1 minuto no teste ao vivo.
        if (this.py - surfY <= 20) {
          this.openParachute();
        }
      } else {
        const glideFwd = Math.abs(inputFwd) < 0.08 && Math.abs(inputRight) < 0.08 ? 0.45 : inputFwd;
        const horizSpd = glideFwd > 0.25 ? 13.0 : glideFwd < -0.2 ? 6.2 : 10.2;
        const targetVx = (-sinY * glideFwd + cosY * inputRight) * horizSpd;
        const targetVz = (-cosY * glideFwd - sinY * inputRight) * horizSpd;
        this.pvx = THREE.MathUtils.damp(this.pvx, targetVx, 3.8, dt);
        this.pvz = THREE.MathUtils.damp(this.pvz, targetVz, 3.8, dt);

        // Descida de paraquedas mais rápida (-8.5 m/s em vez de -6.1): do
        // alto do paraquedas até o chão são ~2,5 s, não quase 1 minuto.
        this.vy = parachuteStep(this.vy, 'parachute', inputFwd, dt);

        let nx = THREE.MathUtils.clamp(this.px + this.pvx * dt, -236, 236);
        let nz = THREE.MathUtils.clamp(this.pz + this.pvz * dt, -236, 236);
        // Queda na terra (2026-12-10): de paraquedas também não voa para
        // o mar — se o próximo passo cair na água, fica onde está.
        if (!isLandPoint(nx, nz, this.activeMapId)) {
          nx = this.px;
          nz = this.pz;
        }
        const curG = groundHeightAt(nx, nz, this.activeMapId);
        if (this.py - curG < 6.5) {
          const wallResolved = resolveCircleWallCollision(nx, nz, 0.45, false, this.activeMapId);
          nx = wallResolved.x;
          nz = wallResolved.z;
        }
        this.px = nx;
        this.pz = nz;
        this.py += this.vy * dt;

        tacticalAudio.updateWindRush(true, 0.34);

        const nextG = groundHeightAt(this.px, this.pz, this.activeMapId);
        const waterDepth = WATER_LEVEL - nextG;
        const isSwimming = waterDepth > 0.65;
        const surfY = isSwimming ? WATER_LEVEL - 0.98 : nextG;
        if (this.py <= surfY) {
          this.py = surfY;
          this.vy = 0;
          this.onGround = true;
          this.dropPhase = 'landed';
          tacticalAudio.updateWindRush(false, 0);
          this.spawnParticles(
            this.px,
            (isSwimming ? WATER_LEVEL : nextG) + 0.12,
            this.pz,
            isSwimming ? 0xe0f2fe : 0xd6c4a0,
            12,
            4.8
          );
          tacticalAudio.playFootstep(surfaceAt(this.px, this.pz, this.activeMapId), 0, true, false);
          this.pushHud(true);
        }
      }

      if (now - this.lastNetSendAt > 50) {
        this.lastNetSendAt = now;
        this.sendWs({
          type: 'state',
          x: this.px,
          y: this.py,
          z: this.pz,
          yaw: this.yaw,
          pitch: this.pitch,
          vx: this.pvx,
          vz: this.pvz,
          crouching: false,
          sprinting: false,
          activeSlot: this.activeSlot,
          dropPhase: this.dropPhase,
        });
      }
      return;
    }

    tacticalAudio.updateWindRush(false, 0);

    // Driving Vehicle
    if (me.inVehicleId) {
      this.adsActive = false;
      this.mouseFireDown = false;
      this.mobileFireDown = false;
      this.pendingShot = false;
      const fwd =
        (this.keys.has(b.moveForward) || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has(b.moveBack) || this.keys.has('ArrowDown') ? 1 : 0) -
        this.mobileMoveY - this.gamepadMoveY + this.vehicleTouchThrottle;
      const steer =
        (this.keys.has(b.moveRight) || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has(b.moveLeft) || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.mobileMoveX + this.gamepadMoveX + this.vehicleTouchSteer;
      const brake = this.keys.has(b.jump) || this.vehicleTouchBrake;

      if (now - this.lastNetSendAt > 50) {
        this.lastNetSendAt = now;
        this.sendWs({
          type: 'vehicle_drive',
          vehicleId: me.inVehicleId,
          throttle: THREE.MathUtils.clamp(fwd, -1, 1),
          steer: THREE.MathUtils.clamp(steer, -1, 1),
          brake,
        });
      }

      const veh = this.latestSnapshot?.vehicles.find((v) => v.id === me.inVehicleId);
      tacticalAudio.updateVehicleEngine(true, veh?.speed ?? 0);
      return;
    }

    tacticalAudio.updateVehicleEngine(false, 0);

    // On-Foot Movement with Physical Inertia, Tree Sway & Vehicle Separation
    let inputFwd =
      (this.keys.has(b.moveForward) || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has(b.moveBack) || this.keys.has('ArrowDown') ? 1 : 0) -
      this.mobileMoveY - this.gamepadMoveY;
    let inputRight =
      (this.keys.has(b.moveRight) || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has(b.moveLeft) || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.mobileMoveX + this.gamepadMoveX;

    const len = Math.hypot(inputFwd, inputRight);
    if (len > 1) {
      inputFwd /= len;
      inputRight /= len;
    }

    const curGroundY = groundHeightAt(this.px, this.pz, this.activeMapId);
    const curWaterDepth = WATER_LEVEL - curGroundY;
    const wasSwimming = curWaterDepth > 0.65;

    const mobileMag = Math.hypot(this.mobileMoveX + this.gamepadMoveX, this.mobileMoveY + this.gamepadMoveY);

    // Update active Tactical Slide momentum (downhill slopes preserve/boost speed!)
    if (this.sliding) {
      if (wasSwimming || !this.onGround || now >= this.slideUntil) {
        this.sliding = false;
        this.crouching = false;
      } else {
        const aheadG = groundHeightAt(
          this.px + this.slideDirX * 1.4,
          this.pz + this.slideDirZ * 1.4,
          this.activeMapId
        );
        const slopeDrop = curGroundY - aheadG;
        const tRemain = Math.max(0, (this.slideUntil - now) / 720);
        const slideSpeed = 4.8 + tRemain * 7.8 + Math.max(0, slopeDrop) * 4.5;
        this.pvx = THREE.MathUtils.damp(this.pvx, this.slideDirX * slideSpeed, 9, dt);
        this.pvz = THREE.MathUtils.damp(this.pvz, this.slideDirZ * slideSpeed, 9, dt);
        if (Math.random() < 0.55) {
          this.spawnParticles(this.px, curGroundY + 0.08, this.pz, 0xc2b280, 1, 2.2);
        }
      }
    }

    this.sprinting =
      !this.sliding &&
      (this.keys.has(b.sprint) || this.keys.has('ShiftRight') || mobileMag > 0.85) &&
      inputFwd > 0.2 &&
      !this.crouching &&
      !this.adsActive;

    if (!this.sliding) {
      const landSpeed = this.adsActive ? 3.0 : this.crouching ? 3.2 : this.sprinting ? 8.2 : 5.4;
      const speed = wasSwimming
        ? this.sprinting
          ? 4.6
          : 3.4
        : curWaterDepth > 0.15
        ? landSpeed * 0.84
        : landSpeed;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      // Forward in Three.js camera space is (-sinY, -cosY), right is (cosY, -sinY)
      const targetVx = (-sinY * inputFwd + cosY * inputRight) * speed;
      const targetVz = (-cosY * inputFwd - sinY * inputRight) * speed;
      const accelRate = wasSwimming
        ? 7.5
        : this.onGround
        ? 15
        : now < this.jumpPadBoostUntil
        ? 2.2
        : 5.5;
      this.pvx = THREE.MathUtils.damp(this.pvx, targetVx, accelRate, dt);
      this.pvz = THREE.MathUtils.damp(this.pvz, targetVz, accelRate, dt);
    }

    let nx = this.px + this.pvx * dt;
    let nz = this.pz + this.pvz * dt;

    // Separate gently from parked/moving vehicles
    if (this.latestSnapshot) {
      for (const v of this.latestSnapshot.vehicles) {
        const dx = nx - v.x;
        const dz = nz - v.z;
        const dist = Math.hypot(dx, dz);
        const minD = 1.65;
        if (dist < minD && dist > 0.001) {
          const push = minD - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        }
      }
    }

    const wallResolved = resolveCircleWallCollision(nx, nz, 0.45, false, this.activeMapId);
    const next = resolveCircleBarricades(
      wallResolved.x,
      wallResolved.z,
      0.45,
      this.latestSnapshot?.barricades || []
    );
    this.px = next.x;
    this.pz = next.z;

    // Check Jump Pad launch pads (Apex Legends-style high arc + mid-air parachute re-deploy!)
    if (now - this.lastJumpPadAt > 950 && !wasSwimming) {
      const pads = getMapJumpPads(this.activeMapId);
      for (const pad of pads) {
        const pd = Math.hypot(this.px - pad.x, this.pz - pad.z);
        const padY = groundHeightAt(pad.x, pad.z, this.activeMapId);
        if (pd < 1.95 && Math.abs(this.py - padY) < 1.35) {
          this.lastJumpPadAt = now;
          this.jumpPadBoostUntil = now + 4800;
          this.sliding = false;
          this.crouching = false;
          this.onGround = false;
          this.vy = 16.5;
          const lookX = -Math.sin(this.yaw);
          const lookZ = -Math.cos(this.yaw);
          this.pvx = lookX * 15.2;
          this.pvz = lookZ * 15.2;
          tacticalAudio.playJumpPad();
          this.spawnParticles(pad.x, padY + 0.4, pad.z, 0x22d3ee, 16, 7.2);
          this.sendWs({ type: 'jump_pad_launch', padId: pad.id });
          this.pushHud(true);
          break;
        }
      }
    }

    if (Math.hypot(this.pvx, this.pvz) > 1.2) {
      this.impulseTreesAround(this.px, this.pz, this.pvx, this.pvz, 1.35, 1.6 * dt * 12, false);
    }

    const groundY = groundHeightAt(this.px, this.pz, this.activeMapId);
    const waterDepth = WATER_LEVEL - groundY;
    const isSwimming = waterDepth > 0.65;
    if (isSwimming) {
      this.crouching = false;
      const surfaceFloatY = WATER_LEVEL - 0.98;
      if (!this.onGround && this.py > surfaceFloatY + 0.06) {
        this.vy = gravityStep(this.vy, dt, true); // água: empuxo (PHYS)
        this.py += this.vy * dt;
        if (this.py <= surfaceFloatY) {
          this.spawnParticles(this.px, WATER_LEVEL + 0.08, this.pz, 0xe0f2fe, 9, 4.2);
          this.py = surfaceFloatY;
          this.vy = 0;
          this.onGround = true;
        }
      } else {
        this.py = THREE.MathUtils.damp(this.py, surfaceFloatY, 8.5, dt);
        this.vy = 0;
        this.onGround = true;
      }
      if (Math.hypot(this.pvx, this.pvz) > 0.85) {
        if (Math.random() < 0.28) {
          this.spawnParticles(this.px, WATER_LEVEL + 0.05, this.pz, 0xe0f2fe, 2, 2.4);
        }
        if (now - this.lastSwimAudioAt > 460) {
          this.lastSwimAudioAt = now;
          tacticalAudio.playFootstep('water', 0, this.sprinting, false);
        }
      }
      this.localStepDist = 0;
    } else if (!this.onGround || this.py > groundY + 0.02) {
      this.vy = gravityStep(this.vy, dt); // gravidade única PHYS.gravity
      this.py += this.vy * dt;
      if (this.py <= groundY) {
        if (!this.onGround && this.vy < -3.5) {
          this.spawnParticles(
            this.px,
            groundY + 0.1,
            this.pz,
            waterDepth > 0.08 ? 0xe0f2fe : 0xc2b280,
            6,
            3.2
          );
          tacticalAudio.playFootstep(surfaceAt(this.px, this.pz, this.activeMapId), 0, true, false);
        }
        this.py = groundY;
        this.vy = 0;
        this.onGround = true;
        this.localStepDist = 0;
      }
    } else {
      this.py = groundY;
      const moveSpd = Math.hypot(this.pvx, this.pvz);
      if (moveSpd > 0.65) {
        this.localStepDist += moveSpd * dt;
        const stride = this.crouching ? 1.32 : this.sprinting ? 2.1 : 1.65;
        if (this.localStepDist >= stride) {
          this.localStepDist = 0;
          tacticalAudio.playFootstep(
            surfaceAt(this.px, this.pz, this.activeMapId),
            0,
            this.sprinting,
            this.crouching
          );
        }
      } else {
        this.localStepDist = 0.8;
      }
      if (waterDepth > 0.12 && moveSpd > 2.2 && Math.random() < 0.22) {
        this.spawnParticles(this.px, WATER_LEVEL + 0.05, this.pz, 0xe0f2fe, 1, 2.0);
      }
    }

    // Shooting (supports held fire AND quick single taps latched via pendingShot)
    const firing = this.mouseFireDown || this.mobileFireDown || this.gamepadFireDown || this.pendingShot;
    if (firing) this.sprinting = false; // atirar cancela o sprint
    const slot = me.weapons[this.activeSlot] || me.weapons[0];
    if (firing && slot) {
      if (now < this.localReloadUntil) {
        this.pendingShot = false;
      } else if (slot.ammo <= 0) {
        this.pendingShot = false;
        if (slot.reserve > 0 && now - this.lastAutoReloadAt > 1200) {
          this.lastAutoReloadAt = now;
          this.triggerAction('reload');
        }
      } else {
        const spec = WEAPONS[slot.weaponId];
        if (now - this.lastShotAt >= spec.fireRateMs) {
          this.lastShotAt = now;
          this.pendingShot = false;
          if (!spec.automatic) {
            this.mouseFireDown = false;
          }
          this.muzzleFlashUntil = now + 55;
          tacticalAudio.playGunshot(spec.id, 0);

          // Compute aim ray from center of camera & align cleanly around house walls
          _v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
          // Dispersão por postura: agachar/mirar fecha o grupo; pular, deslizar
          // ou correr abre o grupo (estilo Free Fire / Battle Royale).
          {
            const spreadMult =
              (this.crouching ? 0.7 : 1) *
              (this.adsActive ? 0.5 : 1) *
              (!this.onGround ? 2.2 : 1) *
              (this.sliding ? 1.8 : 1) *
              (this.sprinting || Math.hypot(this.pvx, this.pvz) > 4 ? 1.35 : 1);
            const spreadRad = spec.spread * spreadMult;
            if (spreadRad > 0) {
              _v2.crossVectors(_v1, _UP);
              if (_v2.lengthSq() < 1e-6) _v2.set(1, 0, 0);
              _v2.normalize();
              _v3.crossVectors(_v1, _v2).normalize();
              const a = Math.random() * Math.PI * 2;
              const r = spreadRad * Math.sqrt(Math.random());
              _v1.addScaledVector(_v2, Math.cos(a) * r).addScaledVector(_v3, Math.sin(a) * r).normalize();
            }
          }
          const eyeY = this.py + (this.crouching ? 1.15 : 1.56);
          if (!this.adsActive) {
            const camToEye = Math.hypot(
              this.camera.position.x - this.px,
              this.camera.position.y - eyeY,
              this.camera.position.z - this.pz
            );
            const camWallT = rayHouseStructureIntersect(
              this.camera.position.x,
              this.camera.position.y,
              this.camera.position.z,
              _v1.x,
              _v1.y,
              _v1.z,
              90,
              this.activeMapId
            );
            if (camWallT !== null && camWallT > camToEye + 0.45) {
              _v2.set(
                this.camera.position.x + _v1.x * camWallT - this.px,
                this.camera.position.y + _v1.y * camWallT - eyeY,
                this.camera.position.z + _v1.z * camWallT - this.pz
              ).normalize();
              _v1.copy(_v2);
            }
          }
          this.sendWs({
            type: 'shoot',
            originX: this.px,
            originY: eyeY,
            originZ: this.pz,
            dirX: _v1.x,
            dirY: _v1.y,
            dirZ: _v1.z,
            weaponId: spec.id,
          });
        }
      }
    } else {
      this.pendingShot = false;
    }

    // Send state at 20Hz
    if (now - this.lastNetSendAt > 50) {
      this.lastNetSendAt = now;
      this.sendWs({
        type: 'state',
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.yaw,
        pitch: this.pitch,
        vx: this.pvx,
        vz: this.pvz,
        crouching: this.crouching,
        sliding: this.sliding,
        sprinting: this.sprinting,
        activeSlot: this.activeSlot,
        dropPhase: this.dropPhase,
      });
    }
  }

  /** Banco do motorista (2026-12-11): posição do personagem sentado no
   *  veículo, seguindo o rig do carro (posição/rotação suavizadas).
   *  O modelo do carro olha para +Z local (rodas front em +Z, esquerda
   *  em +X); o personagem gira yaw+PI para olhar para a frente do
   *  carro. O Y deixa tronco/cabeça acima da linha da janela — os
   *  carros GLB são malha única opaca, então sentado "dentro" ele
   *  sumiria atrás da carroceria (era o defeito: rig escondido). */
  // NPC sólido também no DESENHO (2026-12-11): a posição do servidor já
  // é legal, mas a interpolação (damp) corta a esquina da parede e o
  // batente da porta — medido: 0,28% dos frames com o corpo até 0,30 m
  // dentro da parede. Resolve a posição renderizada contra parede e
  // gelo igual ao jogador, então o NPC nunca aparece atravessando.
  private resolveRenderedNpc(rig: { group: THREE.Group }) {
    const g = rig.group.position;
    const res = resolveCircleWallCollision(g.x, g.z, 0.45, false, this.activeMapId);
    g.x = res.x; g.z = res.z;
    const bars = this.latestSnapshot?.barricades || [];
    if (bars.length) {
      const rb = resolveCircleBarricades(g.x, g.z, 0.45, bars as never);
      g.x = rb.x; g.z = rb.z;
    }
  }

  private driverSeatTransform(p: PlayerNetState): { x: number; y: number; z: number; yaw: number; steer: number } | null {
    if (!p.inVehicleId) return null;
    const veh = this.latestSnapshot?.vehicles.find((v) => v.id === p.inVehicleId);
    const vRig = this.vehicleRigs.get(p.inVehicleId);
    const type = veh?.type ?? 'sedan';
    const seat: Record<string, { x: number; y: number; z: number }> = {
      suv: { x: 0.4, y: 0.34, z: 0.02 },
      sedan: { x: 0.38, y: 0.3, z: 0.02 },
      sport: { x: 0.38, y: 0.28, z: 0.0 },
      pickup: { x: 0.4, y: 0.4, z: 0.18 },
      jeep: { x: 0.46, y: 0.44, z: 0.12 },
      buggy: { x: 0, y: 0.22, z: -0.18 },
    };
    const off = seat[type] ?? seat.sedan;
    const vx = vRig ? vRig.group.position.x : veh?.x ?? p.x;
    const vy = vRig ? vRig.group.position.y : veh?.y ?? p.y;
    const vz = vRig ? vRig.group.position.z : veh?.z ?? p.z;
    const yaw = vRig ? vRig.group.rotation.y : veh?.yaw ?? p.yaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    return {
      x: vx + off.x * cos + off.z * sin,
      y: vy + off.y,
      z: vz - off.x * sin + off.z * cos,
      yaw,
      steer: veh?.steer ?? 0,
    };
  }

  /**
   * Pose do soldado GLB do GitHub: posiciona o grupo (igual ao procedural),
   * calcula o estado (velocidade, agachar, pulo, paraquedas, nado, vitória)
   * e deixa a animação com updateGlbCharacterPose (clips + offsets).
   */
  private updateGlbRig(rig: CharacterRig, p: PlayerNetState, isMe: boolean, dt: number, elapsed: number, now: number, skipPose = false): void {
    const tx = isMe ? this.px : p.x;
    const tz = isMe ? this.pz : p.z;
    const pGroundY = groundHeightAt(tx, tz, this.activeMapId);
    const ty = isMe
      ? this.py
      : (p.dropPhase || 'landed') === 'landed'
        ? p.y > pGroundY + 0.3
          ? p.y
          : pGroundY
        : p.y;
    const tyaw = isMe ? this.yaw : p.yaw;
    const isVictory = Boolean(
      !this.inLobby && this.victoryActive && isMe && p.alive && this.latestSnapshot?.phase === 'finished'
    );

    const seat = !isVictory && p.alive ? this.driverSeatTransform(p) : null;
    if (isVictory) {
      const vT = Math.max(0, (now - this.victoryStartedAt) / 1000);
      const stageY = groundHeightAt(this.px, this.pz, this.activeMapId) + 0.15;
      const leapPhase = Math.min(1, vT / 0.85);
      const leapY = leapPhase < 1 ? Math.sin(leapPhase * Math.PI) * 0.92 : 0;
      const leapEase = 1 - (1 - leapPhase) ** 3;
      const introSpin = leapPhase < 1 ? (1 - leapEase) * Math.PI * 2 : 0;
      this.victorySpinYaw = THREE.MathUtils.damp(this.victorySpinYaw, this.victoryTargetSpinYaw, 10, dt);
      rig.group.position.set(this.px, stageY + leapY, this.pz);
      rig.group.rotation.y = this.yaw + Math.PI + this.victorySpinYaw + introSpin;
    } else if (seat) {
      // Sentado no banco do motorista, seguindo o carro.
      rig.group.position.set(seat.x, seat.y, seat.z);
      rig.group.rotation.order = 'YXZ';
      rig.group.rotation.y = seat.yaw + Math.PI;
      rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 16, dt);
      rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 16, dt);
    } else {
      rig.group.position.x = isMe ? tx : THREE.MathUtils.damp(rig.group.position.x, tx, 14, dt);
      rig.group.position.y = isMe ? ty : THREE.MathUtils.damp(rig.group.position.y, ty, 14, dt);
      rig.group.position.z = isMe ? tz : THREE.MathUtils.damp(rig.group.position.z, tz, 14, dt);
      if (!isMe && (p.dropPhase || 'landed') === 'landed') this.resolveRenderedNpc(rig);
      rig.group.rotation.order = 'YXZ';
      rig.group.rotation.y = tyaw;
      rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 16, dt);
      rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 16, dt);
    }

    if (rig.nameSprite && !isMe) {
      const dx = tx - this.px;
      const dz = tz - this.pz;
      rig.nameSprite.visible = !seat && dx * dx + dz * dz < 60 * 60;
    }

    const pDropPhase: DropPhase = isMe ? this.dropPhase : p.dropPhase || 'landed';
    const vx = isMe ? this.pvx : p.vx;
    const vz = isMe ? this.pvz : p.vz;
    const spd = Math.hypot(vx, vz);
    const inSwimWater =
      pDropPhase === 'landed' &&
      groundHeightAt(tx, tz, this.activeMapId) < WATER_LEVEL - 0.6 &&
      ty <= WATER_LEVEL - 0.55;

    // LOD por distância: longe (nível 2) some sombra de contato/nome
    const lodDist = Math.hypot(tx - this.px, tz - this.pz);
    rig.shadowPlane.visible =
      !seat && pDropPhase === 'landed' && !inSwimWater && lodLevelForDistance(lodDist) < 2;
    // Mãos vazias na queda (estilo Free Fire) e sem arma na mão enquanto
    // o jogador não tiver nenhuma no slot ativo: a arma só aparece
    // depois de pousar E ter uma arma.
    const hasActiveWeaponGlb = isMe
      ? Boolean(this.getLocalPlayerNet()?.weapons[this.activeSlot]?.weaponId)
      : Boolean(p.weapons?.[p.activeSlot]?.weaponId);
    rig.weaponAnchor.visible = !seat && pDropPhase === 'landed' && hasActiveWeaponGlb;
    rig.parachute.visible = !seat && pDropPhase === 'parachute';
    if (pDropPhase === 'parachute') {
      rig.parachuteScale = THREE.MathUtils.damp(rig.parachuteScale, 1, 14, dt);
      rig.parachute.scale.setScalar(Math.max(0.05, rig.parachuteScale));
      rig.parachute.rotation.z = Math.sin(elapsed * 2.4 + tx * 0.2) * 0.06;
      rig.parachute.rotation.x = -0.06 + Math.cos(elapsed * 1.9 + tz * 0.2) * 0.04;
    } else {
      rig.parachute.visible = false;
      rig.parachuteScale = 0;
    }
    if (pDropPhase === 'skydive') {
      const diveAngle = spd > 4 ? -1.24 : -1.08;
      const bank = THREE.MathUtils.clamp((vx * Math.cos(tyaw) - vz * Math.sin(tyaw)) * -0.025, -0.35, 0.35);
      rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, diveAngle, 10, dt);
      rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, bank, 10, dt);
    }

    const isCrouching = !inSwimWater && (isMe ? this.crouching : p.crouching);
    const isSprinting = !inSwimWater && (isMe ? this.sprinting : p.sprinting) && !isCrouching && spd > 4.8;
    // Pose de queda livre / paraquedas: sem fase 'plane', não há pose parada
    // na rampa.
    const isAirborne = !inSwimWater && (isMe ? !this.onGround : p.y > groundHeightAt(p.x, p.z, this.activeMapId) + 0.3);
    const isFiring = isMe && (this.mouseFireDown || this.mobileFireDown || now < this.muzzleFlashUntil);
    const isGelo = !inSwimWater && now < rig.geloAnimUntil;
    const geloProgress = isGelo ? THREE.MathUtils.clamp(1 - (rig.geloAnimUntil - now) / 440, 0, 1) : 0;
    rig.geloProp.visible = !seat && isGelo && geloProgress < 0.72;
    if (isMe) {
      rig.muzzleFlash.visible = now < this.muzzleFlashUntil;
    }

    // Bot longe: pose/mixer em metade dos frames (posição continua
    // todo frame). O mixer de 31 personagens GLB todo frame é um dos
    // custos fixos de CPU no celular fraco.
    if (skipPose) return;

    // Passos dos bots (mesmo som do procedural).
    if (!isMe && spd > 0.35 && !isAirborne && pDropPhase === 'landed') {
      rig.walkPhase += dt * (isCrouching ? 6.5 : isSprinting ? 13.4 : 8.6);
      const stepIdx = Math.floor(rig.walkPhase / Math.PI);
      if (stepIdx !== rig.lastStepPhase) {
        rig.lastStepPhase = stepIdx;
        const distToMe = Math.hypot(tx - this.px, tz - this.pz);
        if (distToMe < 38) {
          tacticalAudio.playFootstep(surfaceAt(tx, tz, this.activeMapId), distToMe, isSprinting, isCrouching);
        }
      }
    }

    updateGlbCharacterPose(
      rig,
      {
        speed: seat ? 0 : spd,
        crouching: !seat && isCrouching,
        sprinting: !seat && isSprinting,
        sliding: !seat && (isMe ? this.sliding : !!p.sliding),
        airborne: !seat && isAirborne,
        aiming: !seat && (isMe ? this.adsActive : spd <= 0.35 || isFiring),
        firing: !seat && isFiring,
        gelo: !seat && isGelo,
        geloProgress,
        dropPhase: seat ? 'landed' : pDropPhase,
        swimming: !seat && inSwimWater,
        driving: Boolean(seat),
        steer: seat?.steer ?? 0,
        victory: isVictory,
        victoryEmote: this.victoryEmote,
        victoryT: isVictory ? Math.max(0, (now - this.victoryStartedAt) / 1000) : 0,
        elapsed,
      },
      dt
    );
  }

  private updateCameraAndActors(dt: number, now: number, elapsed: number): void {
    if (this.inLobby) {
      this.lobbyYaw = THREE.MathUtils.damp(this.lobbyYaw, this.lobbyTargetYaw, 10, dt);
      if (this.lobbyRig) {
        const lx = 1.6;
        const lz = 25.5;
        const ly = groundHeightAt(lx, lz) + 0.16;
        this.lobbyRig.group.position.set(lx, ly, lz);
        this.lobbyRig.group.rotation.y = Math.PI + this.lobbyYaw + Math.sin(elapsed * 0.55) * 0.06;
        if (this.lobbyRig.glb) {
          // Soldado GLB: Idle do próprio modelo (o torso procedural fica
          // escondido, então o ajuste de respiração não se aplica a ele).
          updateGlbCharacterPose(
            this.lobbyRig,
            {
              speed: 0, crouching: false, sprinting: false, sliding: false,
              airborne: false, aiming: false, firing: false, reloading: false,
              gelo: false, geloProgress: 0, dropPhase: 'landed', swimming: false,
              victory: false, victoryEmote: 'champion', victoryT: 0, elapsed,
            },
            dt
          );
        } else {
          this.lobbyRig.torso.position.y = 0.84 + Math.sin(elapsed * 2.2) * 0.012;
        }

        // Dirigível flutua devagar e o anel verde pulsa (lobby realista).
        if (this.lobbyBlimp) {
          this.lobbyBlimp.position.x = this.lobbyBlimpBaseX + Math.sin(elapsed * 0.07) * 2.0;
          this.lobbyBlimp.position.y = 12.5 + Math.sin(elapsed * 0.23) * 0.4;
        }
        if (this.lobbyGreenRingMat) {
          this.lobbyGreenRingMat.opacity = 0.75 + Math.sin(elapsed * 2.4) * 0.2;
        }

        // Frame hero character responsively — o operador tem que ficar
        // INTEIRO num vão livre, sem painel por cima (defeito 2026-12-09:
        // só as pernas apareciam; o resto ficava atrás dos cartões):
        // - PC (largura >= 1024, layout de 3 colunas): vão central entre
        //   a sala (470 px) e a coluna da direita (280 px). Com
        //   cam -0.70 / look -0.55 o operador projeta a ~57% da largura
        //   (vão: ~41–74% em 1280x800, ~51–68% em 1024x700) e da cabeça
        //   (31%) aos pés (68%) — medido por projeção com three.js.
        // - Celular (< 1024, o palco 3D é uma faixa transparente no topo,
        //   h-[54dvh]): operador centralizado (offset 0) e mais longe
        //   (4.2 m) para o corpo inteiro caber na faixa, em paisagem
        //   (900x450: cabeça 34%, pés 64%) e retrato (390x844).
        // - Passe Ruptura aberto: como antes, deslocado para a esquerda.
        const isPortrait = this.camera.aspect < 1.05;
        const isDesktopLobby = typeof window !== 'undefined' && window.innerWidth >= 1024;
        const camOffsetX = isPortrait ? 0 : this.lobbyPassMode ? 1.1 : isDesktopLobby ? -0.7 : 0;
        const lookOffsetX = isPortrait ? 0 : this.lobbyPassMode ? 1.0 : isDesktopLobby ? -0.55 : 0;
        const camDistZ = isPortrait ? 4.2 : this.lobbyPassMode ? 3.55 : isDesktopLobby ? 3.35 : 4.2;
        const camY = ly + (isPortrait ? 1.2 : 1.44);
        const lookY = ly + (isPortrait ? 0.65 : 1.12);

        this.camera.position.set(lx + camOffsetX, camY, lz + camDistZ);
        this.camera.lookAt(lx + lookOffsetX, lookY, lz);
      }
        this.sunLight.position.set(16, 26, 40);
      this.sunLight.target.position.set(1.6, 1, 25.5);
      this.sunLight.target.updateMatrixWorld();
      if (now - this.lastShadowAt > 250) {
        this.lastShadowAt = now;
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.stepTreeAndPropPhysics(dt, elapsed);
      return;
    }

    const me = this.getLocalPlayerNet();
    const isVictory = Boolean(
      !this.inLobby && this.victoryActive && me?.alive && this.latestSnapshot?.phase === 'finished'
    );

    if (isVictory) {
      const stage = this.ensureVictoryStage();
      const stageY = groundHeightAt(this.px, this.pz, this.activeMapId);
      stage.visible = true;
      stage.position.set(this.px, stageY, this.pz);
      if (this.victoryStageRing) {
        this.victoryStageRing.rotation.z = elapsed * 0.9;
        const pulse = 1 + Math.sin(elapsed * 3.8) * 0.05;
        this.victoryStageRing.scale.set(pulse, pulse, 1);
      }
      if (now - this.lastVictoryBurstAt > 780) {
        this.lastVictoryBurstAt = now;
        this.spawnVictoryFireworks(false);
      }
    } else if (this.victoryStageGroup) {
      this.victoryStageGroup.visible = false;
    }

    // Update all player character rigs + distance cull floating nameplates
    if (this.latestSnapshot) {
      for (const p of this.latestSnapshot.players) {
        const rig = this.playerRigs.get(p.id);
        if (!rig) continue;

        const isMe = p.id === this.localId;
        // Morto não anima nem desenha (antes o mixer GLB dos mortos
        // rodava todo frame à toa).
        if (!p.alive && !isMe) {
          rig.group.visible = false;
          continue;
        }
        // Corte por distância do nível (Leve 120 m, Equilibrado 170 m,
        // Alto 240 m, Ultra/Realista 300 m; mira ADS dobra o alcance
        // para o bot continuar visível na luneta). Longe assim o
        // personagem tem poucos pixels — não desenhar nem animar
        // corta draw calls e mixers. Referência = câmera (vale para
        // espectador também).
        let distSqToCam = 0;
        if (!isMe) {
          const cdx = p.x - this.camera.position.x;
          const cdz = p.z - this.camera.position.z;
          distSqToCam = cdx * cdx + cdz * cdz;
          const cullDist = this.characterCullDistance * (this.adsActive ? 2 : 1);
          if (distSqToCam > cullDist * cullDist) {
            rig.group.visible = false;
            continue;
          }
          rig.group.visible = true;
        }
        // Soldado GLB do GitHub: pose própria (clips Idle/Walk/Run + offsets),
        // sem passar pelo código de pose procedural.
        if (rig.glb) {
          const poseSkipDistance =
            this.quality === 'low'
              ? 40
              : this.quality === 'medium'
                ? 55
                : this.constrainedGraphics
                  ? 60
                  : 70;
          const skipPose =
            !isMe &&
            distSqToCam > poseSkipDistance * poseSkipDistance &&
            this.frameCount % 2 === 1;
          this.updateGlbRig(rig, p, isMe, dt, elapsed, now, skipPose);
          continue;
        }
        if (isMe && isVictory) {
          rig.group.visible = true;
          rig.muzzleFlash.visible = false;
          rig.geloProp.visible = false;

          const vT = Math.max(0, (now - this.victoryStartedAt) / 1000);
          const stageY = groundHeightAt(this.px, this.pz, this.activeMapId) + 0.15;
          const leapPhase = Math.min(1, vT / 0.85);
          const leapY = leapPhase < 1 ? Math.sin(leapPhase * Math.PI) * 0.92 : 0;
          const leapEase = 1 - (1 - leapPhase) ** 3;
          const introSpin = leapPhase < 1 ? (1 - leapEase) * Math.PI * 2 : 0;

          this.victorySpinYaw = THREE.MathUtils.damp(this.victorySpinYaw, this.victoryTargetSpinYaw, 10, dt);

          rig.group.position.set(this.px, stageY + leapY, this.pz);
          rig.group.rotation.y = this.yaw + Math.PI + this.victorySpinYaw + introSpin;

          let tLegL = 0.1;
          let tLegR = -0.14;
          let tKneeL = -0.08;
          let tKneeR = -0.12;
          let hipY = 0.84;
          let torsoX = 0.06;
          let torsoY = 0;
          let torsoZ = 0;
          let headX = -0.05;
          let headY = 0;
          let armLX = 2.65;
          let armLZ = 0.42;
          let armRX = 1.95;
          let armRZ = -0.32;
          let wRotX = -0.55;
          let wRotY = 0.18;
          let wRotZ = 0.12;

          if (leapPhase < 1) {
            // Mid-air celebratory leap
            tLegL = 0.55;
            tLegR = -0.22;
            tKneeL = -0.95;
            tKneeR = -0.65;
            armLX = 2.85;
            armLZ = 0.48;
            armRX = 2.45;
            armRZ = -0.45;
          } else if (this.victoryEmote === 'dance') {
            // Energetic Tactical Victory Dance groove
            const beat = vT * 5.2;
            const s = Math.sin(beat);
            const bounce = Math.abs(Math.cos(beat)) * 0.085;
            hipY = 0.78 + bounce;
            tLegL = 0.22 + s * 0.24;
            tLegR = 0.22 - s * 0.24;
            tKneeL = -0.42 - Math.max(0, -s) * 0.35;
            tKneeR = -0.42 - Math.max(0, s) * 0.35;
            torsoX = 0.05 + Math.sin(beat * 2) * 0.06;
            torsoY = Math.sin(beat * 0.5) * 0.28;
            torsoZ = s * 0.14;
            headX = -0.04;
            headY = -torsoY * 0.6;
            armLX = 2.05 + Math.sin(beat) * 0.75;
            armLZ = 0.38 + Math.cos(beat) * 0.22;
            armRX = 1.85 - Math.sin(beat) * 0.65;
            armRZ = -0.36 - Math.cos(beat) * 0.2;
            wRotX = -0.85;
            wRotY = 0.3;
            wRotZ = 0.2;
          } else if (this.victoryEmote === 'salute') {
            // Elite Champion Heroic Salute
            const breathe = Math.sin(vT * 2.4);
            hipY = 0.84 + breathe * 0.012;
            tLegL = 0.06;
            tLegR = -0.1;
            tKneeL = -0.05;
            tKneeR = -0.08;
            torsoX = 0.05;
            torsoY = -0.14;
            torsoZ = 0;
            headX = -0.06;
            headY = 0.14;
            armLX = 2.25 + breathe * 0.04;
            armLZ = -0.24;
            armRX = 1.48;
            armRZ = -0.22;
            wRotX = -1.1;
            wRotY = 0.45;
            wRotZ = 0.22;
          } else {
            // Default: Champion Fist-Pump & Weapon Raise
            const pump = Math.sin(vT * 5.8);
            const groove = Math.sin(vT * 2.9);
            hipY = 0.83 + Math.abs(pump) * 0.032;
            tLegL = 0.12 + groove * 0.05;
            tLegR = -0.16 - groove * 0.05;
            tKneeL = -0.12;
            tKneeR = -0.14;
            torsoX = 0.09;
            torsoY = groove * 0.14;
            torsoZ = groove * 0.04;
            headX = -0.1 + pump * 0.04;
            headY = -groove * 0.12;
            armLX = 2.68 + pump * 0.34;
            armLZ = 0.45 + Math.cos(vT * 5.8) * 0.14;
            armRX = 1.98 + groove * 0.16;
            armRZ = -0.34;
            wRotX = -0.55;
            wRotY = 0.15;
            wRotZ = 0.12;
          }

          rig.legL.position.y = THREE.MathUtils.damp(rig.legL.position.y, hipY, 16, dt);
          rig.legR.position.y = THREE.MathUtils.damp(rig.legR.position.y, hipY, 16, dt);
          rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, hipY, 16, dt);
          rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, tLegL, 16, dt);
          rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, tLegR, 16, dt);
          rig.kneeL.rotation.x = THREE.MathUtils.damp(rig.kneeL.rotation.x, tKneeL, 16, dt);
          rig.kneeR.rotation.x = THREE.MathUtils.damp(rig.kneeR.rotation.x, tKneeR, 16, dt);
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoX, 14, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoY, 14, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, torsoZ, 14, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headX, 14, dt);
          rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headY, 14, dt);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, armLX, 16, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, armLZ, 16, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, armRX, 16, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, armRZ, 16, dt);
          rig.weaponAnchor.rotation.set(
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.x, wRotX, 14, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.y, wRotY, 14, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.z, wRotZ, 14, dt)
          );
          continue;
        }

        if (!p.alive) continue;
        const procSeat = this.driverSeatTransform(p);
        if (procSeat) {
          // Procedural dirigindo: sentado no banco, mãos no volante.
          rig.group.visible = true;
          rig.group.position.set(procSeat.x, procSeat.y, procSeat.z);
          rig.group.rotation.order = 'YXZ';
          rig.group.rotation.y = procSeat.yaw + Math.PI;
          rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 16, dt);
          rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 16, dt);
          rig.shadowPlane.visible = false;
          rig.weaponAnchor.visible = false;
          rig.parachute.visible = false;
          rig.geloProp.visible = false;
          rig.muzzleFlash.visible = false;
          if (rig.nameSprite) rig.nameSprite.visible = false;
          const hipY = 0.56;
          rig.legL.position.y = THREE.MathUtils.damp(rig.legL.position.y, hipY, 16, dt);
          rig.legR.position.y = THREE.MathUtils.damp(rig.legR.position.y, hipY, 16, dt);
          rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, hipY, 16, dt);
          rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, 1.25, 16, dt);
          rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, 1.25, 16, dt);
          rig.kneeL.rotation.x = THREE.MathUtils.damp(rig.kneeL.rotation.x, -1.3, 16, dt);
          rig.kneeR.rotation.x = THREE.MathUtils.damp(rig.kneeR.rotation.x, -1.3, 16, dt);
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.1, 14, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 14, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, -procSeat.steer * 0.08, 14, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.05, 14, dt);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 0.95, 16, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 0.95, 16, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.3 + procSeat.steer * 0.15, 16, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.3 + procSeat.steer * 0.15, 16, dt);
          continue;
        }

        const tx = isMe ? this.px : p.x;
        const tz = isMe ? this.pz : p.z;
        // Segurança anti-flutuar: NPC no chão fica no chão exato do terreno.
        // Só mantém o y do servidor quando ele está claramente no ar (pulo).
        const pGroundY = groundHeightAt(tx, tz, this.activeMapId);
        const ty = isMe
          ? this.py
          : (p.dropPhase || 'landed') === 'landed'
            ? p.y > pGroundY + 0.3
              ? p.y
              : pGroundY
            : p.y;
        const tyaw = isMe ? this.yaw : p.yaw;

        rig.group.position.x = isMe ? tx : THREE.MathUtils.damp(rig.group.position.x, tx, 14, dt);
        rig.group.position.y = isMe ? ty : THREE.MathUtils.damp(rig.group.position.y, ty, 14, dt);
        rig.group.position.z = isMe ? tz : THREE.MathUtils.damp(rig.group.position.z, tz, 14, dt);
        if (!isMe && (p.dropPhase || 'landed') === 'landed') this.resolveRenderedNpc(rig);
        rig.group.rotation.order = 'YXZ';
        rig.group.rotation.y = tyaw;

        if (rig.nameSprite && !isMe) {
          const dx = tx - this.px;
          const dz = tz - this.pz;
          rig.nameSprite.visible = dx * dx + dz * dz < 60 * 60;
        }

        const pDropPhase: DropPhase = isMe ? this.dropPhase : p.dropPhase || 'landed';
        const vx = isMe ? this.pvx : p.vx;
        const vz = isMe ? this.pvz : p.vz;
        const spd = Math.hypot(vx, vz);
        const inSwimWater =
          pDropPhase === 'landed' &&
          groundHeightAt(tx, tz, this.activeMapId) < WATER_LEVEL - 0.6 &&
          ty <= WATER_LEVEL - 0.55;

        rig.shadowPlane.visible = pDropPhase === 'landed' && !inSwimWater;
        // Mãos vazias na queda (estilo Free Fire) e sem arma na mão enquanto
        // o jogador não tiver nenhuma no slot ativo: a arma só aparece
        // depois de pousar E ter uma arma.
        const hasActiveWeaponProc = isMe
          ? Boolean(this.getLocalPlayerNet()?.weapons[this.activeSlot]?.weaponId)
          : Boolean(p.weapons?.[p.activeSlot]?.weaponId);
        rig.weaponAnchor.visible = pDropPhase === 'landed' && hasActiveWeaponProc;

        if (pDropPhase === 'skydive') {
          rig.parachute.visible = false;
          rig.parachuteScale = 0;
          rig.geloProp.visible = false;
          rig.muzzleFlash.visible = false;

          const diveAngle = spd > 4 ? -1.24 : -1.08;
          const bank = THREE.MathUtils.clamp((vx * Math.cos(tyaw) - vz * Math.sin(tyaw)) * -0.025, -0.35, 0.35);
          rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, diveAngle, 10, dt);
          rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, bank, 10, dt);

          const flutter = Math.sin(elapsed * 16 + tx * 0.4);
          rig.legL.position.y = THREE.MathUtils.damp(rig.legL.position.y, 0.84, 14, dt);
          rig.legR.position.y = THREE.MathUtils.damp(rig.legR.position.y, 0.84, 14, dt);
          rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, 0.84, 14, dt);
          rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, 0.28 + flutter * 0.08, 14, dt);
          rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, 0.28 - flutter * 0.08, 14, dt);
          rig.kneeL.rotation.x = THREE.MathUtils.damp(rig.kneeL.rotation.x, -0.45 + flutter * 0.14, 14, dt);
          rig.kneeR.rotation.x = THREE.MathUtils.damp(rig.kneeR.rotation.x, -0.45 - flutter * 0.14, 14, dt);
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.08, 12, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 12, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, 0, 12, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.72, 12, dt);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 0.42 + flutter * 0.06, 14, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 1.08, 14, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 0.42 - flutter * 0.06, 14, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -1.08, 14, dt);

          if (!isMe && Math.random() < 0.14) {
            this.spawnParticles(tx, ty + 0.7, tz, 0xe2e8f0, 1, 2.0);
          }
          continue;
        }

        if (pDropPhase === 'parachute') {
          rig.parachute.visible = true;
          rig.parachuteScale = THREE.MathUtils.damp(rig.parachuteScale, 1, 14, dt);
          rig.parachute.scale.setScalar(Math.max(0.05, rig.parachuteScale));
          rig.parachute.rotation.z = Math.sin(elapsed * 2.4 + tx * 0.2) * 0.06;
          rig.parachute.rotation.x = -0.06 + Math.cos(elapsed * 1.9 + tz * 0.2) * 0.04;
          rig.geloProp.visible = false;
          rig.muzzleFlash.visible = false;

          const glideBank = THREE.MathUtils.clamp((vx * Math.cos(tyaw) - vz * Math.sin(tyaw)) * -0.02, -0.22, 0.22);
          rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, -0.14, 10, dt);
          rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, glideBank, 10, dt);

          const hangSwing = Math.sin(elapsed * 3.1 + tz * 0.2) * 0.09;
          rig.legL.position.y = THREE.MathUtils.damp(rig.legL.position.y, 0.84, 14, dt);
          rig.legR.position.y = THREE.MathUtils.damp(rig.legR.position.y, 0.84, 14, dt);
          rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, 0.84, 14, dt);
          rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, 0.3 + hangSwing, 12, dt);
          rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, 0.12 - hangSwing, 12, dt);
          rig.kneeL.rotation.x = THREE.MathUtils.damp(rig.kneeL.rotation.x, -0.48, 12, dt);
          rig.kneeR.rotation.x = THREE.MathUtils.damp(rig.kneeR.rotation.x, -0.34, 12, dt);
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.08, 12, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 12, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, 0, 12, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.14, 12, dt);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 2.55, 14, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.28, 14, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 2.55, 14, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.28, 14, dt);
          continue;
        }

        rig.parachute.visible = false;
        rig.parachuteScale = 0;
        rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 16, dt);
        rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 16, dt);

        // Articulated Walk, Sprint, Crouch, Swim, Jump & Ice Deploy Animations
        const isCrouching = !inSwimWater && (isMe ? this.crouching : p.crouching);
        const isSprinting = !inSwimWater && (isMe ? this.sprinting : p.sprinting) && !isCrouching && spd > 4.8;
        const isAirborne = !inSwimWater && (isMe ? !this.onGround : p.y > groundHeightAt(p.x, p.z, this.activeMapId) + 0.3);
        const isFiring = isMe && (this.mouseFireDown || this.mobileFireDown || now < this.muzzleFlashUntil);
        const isGelo = !inSwimWater && now < rig.geloAnimUntil;
        const geloProgress = isGelo ? THREE.MathUtils.clamp(1 - (rig.geloAnimUntil - now) / 440, 0, 1) : 0;

        if (inSwimWater) {
          rig.walkPhase += dt * (spd > 0.35 ? 10.5 : 4.2);
          const stroke = Math.sin(rig.walkPhase);
          const strokeCos = Math.cos(rig.walkPhase);
          const kick = Math.sin(rig.walkPhase * 2.2);
          const swimHipY = 0.84 + strokeCos * 0.04;

          rig.legL.position.y = THREE.MathUtils.damp(rig.legL.position.y, swimHipY, 14, dt);
          rig.legR.position.y = THREE.MathUtils.damp(rig.legR.position.y, swimHipY, 14, dt);
          rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, swimHipY, 14, dt);

          rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, -0.95 + kick * 0.36, 14, dt);
          rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, -0.95 - kick * 0.36, 14, dt);
          rig.kneeL.rotation.x = THREE.MathUtils.damp(rig.kneeL.rotation.x, -0.25 - Math.max(0, kick) * 0.35, 14, dt);
          rig.kneeR.rotation.x = THREE.MathUtils.damp(rig.kneeR.rotation.x, -0.25 - Math.max(0, -kick) * 0.35, 14, dt);

          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -1.04 + strokeCos * 0.06, 12, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, stroke * 0.16, 12, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, stroke * 0.22, 12, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.86, 14, dt);

          rig.geloProp.visible = false;
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 2.25 + stroke * 1.05, 14, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.42 + strokeCos * 0.22, 14, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 2.25 - stroke * 1.05, 14, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.42 - strokeCos * 0.22, 14, dt);
          rig.weaponAnchor.rotation.set(
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.x, -0.28, 12, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.y, 1.15, 12, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.z, 0.45, 12, dt)
          );

          if (!isMe && spd > 0.5 && Math.random() < 0.18) {
            this.spawnParticles(tx, WATER_LEVEL + 0.06, tz, 0xe0f2fe, 1, 2.2);
          }
          if (isMe) {
            rig.muzzleFlash.visible = now < this.muzzleFlashUntil;
          }
          continue;
        }

        let tLegL = 0.04;
        let tLegR = -0.04;
        let tKneeL = -0.06;
        let tKneeR = -0.06;
        let bobY = 0;

        if (isAirborne) {
          tLegL = 0.46;
          tKneeL = -0.82;
          tLegR = -0.16;
          tKneeR = -0.45;
        } else if (spd > 0.35) {
          rig.walkPhase += dt * (isCrouching ? 6.5 : isSprinting ? 13.4 : 8.6);
          if (!isMe) {
            const stepIdx = Math.floor(rig.walkPhase / Math.PI);
            if (stepIdx !== rig.lastStepPhase) {
              rig.lastStepPhase = stepIdx;
              const distToMe = Math.hypot(tx - this.px, tz - this.pz);
              if (distToMe < 38) {
                tacticalAudio.playFootstep(surfaceAt(tx, tz, this.activeMapId), distToMe, isSprinting, isCrouching);
              }
            }
          }
          const s = Math.sin(rig.walkPhase);
          const c = Math.cos(rig.walkPhase);

          if (isCrouching) {
            tLegL = 0.88 + s * 0.36;
            tLegR = 0.88 - s * 0.36;
            tKneeL = -1.52 - Math.max(0, c) * 0.24;
            tKneeR = -1.52 - Math.max(0, -c) * 0.24;
            bobY = Math.abs(s) * 0.025;
          } else if (isSprinting) {
            tLegL = s * 0.92;
            tLegR = -s * 0.92;
            tKneeL = -0.14 - Math.max(0, -s * 0.65 + c * 0.65) * 0.85;
            tKneeR = -0.14 - Math.max(0, s * 0.65 - c * 0.65) * 0.85;
            bobY = Math.abs(s) * 0.072;
          } else {
            tLegL = s * 0.54;
            tLegR = -s * 0.54;
            tKneeL = -0.08 - Math.max(0, -s * 0.45 + c * 0.45) * 0.65;
            tKneeR = -0.08 - Math.max(0, s * 0.45 - c * 0.45) * 0.65;
            bobY = Math.abs(s) * 0.036;
          }
        } else if (isCrouching) {
          tLegL = 0.88;
          tLegR = 0.84;
          tKneeL = -1.54;
          tKneeR = -1.5;
          bobY = Math.sin(elapsed * 2.2) * 0.006;
        } else {
          bobY = Math.sin(elapsed * 2.2) * 0.01;
        }

        const baseHipY = (isCrouching ? 0.58 : 0.84) - (isGelo ? Math.sin(geloProgress * Math.PI) * 0.1 : 0);
        const targetHipY = baseHipY + bobY;

        rig.legL.position.y = THREE.MathUtils.damp(rig.legL.position.y, targetHipY, 18, dt);
        rig.legR.position.y = THREE.MathUtils.damp(rig.legR.position.y, targetHipY, 18, dt);
        rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, targetHipY, 18, dt);

        rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, tLegL, 18, dt);
        rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, tLegR, 18, dt);
        rig.kneeL.rotation.x = THREE.MathUtils.damp(rig.kneeL.rotation.x, tKneeL, 18, dt);
        rig.kneeR.rotation.x = THREE.MathUtils.damp(rig.kneeR.rotation.x, tKneeR, 18, dt);

        const moveSwing = spd > 0.35 && !isAirborne ? Math.sin(rig.walkPhase) : 0;
        const moveCos = spd > 0.35 && !isAirborne ? Math.cos(rig.walkPhase) : 0;
        const tTorsoX = isGelo
          ? -0.28 * Math.sin(geloProgress * Math.PI)
          : isCrouching
          ? -0.16
          : isSprinting
          ? -0.24
          : spd > 0.35
          ? -0.06
          : 0;
        const tTorsoY = -moveSwing * (isSprinting ? 0.11 : 0.045);
        const tTorsoZ = moveCos * (isSprinting ? 0.035 : 0.016);

        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, tTorsoX, 16, dt);
        rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, tTorsoY, 14, dt);
        rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, tTorsoZ, 14, dt);
        rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -tTorsoX * 0.85, 16, dt);

        if (isGelo) {
          rig.geloProp.visible = geloProgress < 0.72;
          const armLTargetX =
            geloProgress < 0.42
              ? THREE.MathUtils.lerp(1.08, 2.05, geloProgress / 0.42)
              : THREE.MathUtils.lerp(2.05, 0.55, (geloProgress - 0.42) / 0.58);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, armLTargetX, 24, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.14, 20, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 1.05, 18, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.22, 18, dt);
          rig.weaponAnchor.rotation.set(
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.x, -0.95, 16, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.y, 0.3, 16, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.z, 0.22, 16, dt)
          );
        } else if (isSprinting && !isFiring && !(isMe && this.adsActive)) {
          rig.geloProp.visible = false;
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 0.96 + moveSwing * 0.18, 16, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.34, 16, dt);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 1.06 - moveSwing * 0.22, 16, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.52, 16, dt);
          rig.weaponAnchor.rotation.set(
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.x, -0.78, 14, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.y, 0.72, 14, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.z, 0.3, 14, dt)
          );
        } else {
          rig.geloProp.visible = false;
          const armBob = spd > 0.35 ? moveSwing * 0.05 : 0;
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, 1.25 + armBob, 20, dt);
          rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.16, 20, dt);
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 1.08 - armBob, 20, dt);
          rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.58, 20, dt);
          rig.weaponAnchor.rotation.set(
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.x, -1.25, 20, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.y, 0.08, 20, dt),
            THREE.MathUtils.damp(rig.weaponAnchor.rotation.z, 0.16, 20, dt)
          );
        }

        if (isMe) {
          rig.muzzleFlash.visible = now < this.muzzleFlashUntil;
        }
      }

      // Smooth ice barricade pop-up animation
      for (const bRig of this.barricadeMeshes.values()) {
        const age = now - bRig.spawnedAt;
        if (age < 240) {
          const t = THREE.MathUtils.clamp(age / 190, 0, 1);
          const ease = 1 - (1 - t) ** 3;
          const sx = 0.78 + 0.22 * ease;
          const sy = 0.1 + 0.9 * ease;
          bRig.group.scale.set(sx, sy, sx);
        } else if (bRig.group.scale.y !== 1) {
          bRig.group.scale.set(1, 1, 1);
        }
      }

      // Update vehicle rigs + terrain slope alignment + suspension pitch & roll
      for (const v of this.latestSnapshot.vehicles) {
        const vRig = this.vehicleRigs.get(v.id);
        if (!vRig) continue;
        vRig.group.position.x = THREE.MathUtils.damp(vRig.group.position.x, v.x, 12, dt);
        // Carro no chão exato do terreno (o y do servidor já vem certo,
        // mas isto corrige qualquer snapshot antigo/flutuante).
        const vGroundY = v.submerged ? v.y : groundHeightAt(v.x, v.z, this.activeMapId);
        vRig.group.position.y = THREE.MathUtils.damp(vRig.group.position.y, vGroundY, 12, dt);
        vRig.group.position.z = THREE.MathUtils.damp(vRig.group.position.z, v.z, 12, dt);

        // Smooth angular interpolation
        let dYaw = v.yaw - vRig.group.rotation.y;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        vRig.group.rotation.y += dYaw * Math.min(1, 12 * dt);

        // Terrain slope pitch + lateral lean + acceleration squat/brake dive
        const sinV = Math.sin(vRig.group.rotation.y);
        const cosV = Math.cos(vRig.group.rotation.y);
        const hF = groundHeightAt(v.x + sinV * 1.4, v.z + cosV * 1.4, this.activeMapId);
        const hB = groundHeightAt(v.x - sinV * 1.4, v.z - cosV * 1.4, this.activeMapId);
        const hL = groundHeightAt(v.x + cosV * 0.9, v.z - sinV * 0.9, this.activeMapId);
        const hR = groundHeightAt(v.x - cosV * 0.9, v.z + sinV * 0.9, this.activeMapId);
        const slopePitch = Math.atan2(hB - hF, 2.8);
        const slopeRoll = Math.atan2(hR - hL, 1.8);

        const prevSpd = this.vehiclePrevSpeed.get(v.id) ?? v.speed;
        const accel = THREE.MathUtils.clamp((v.speed - prevSpd) / Math.max(dt, 0.016), -25, 25);
        this.vehiclePrevSpeed.set(v.id, v.speed);

        const targetChassisPitch =
          (v.submerged ? 0.24 : slopePitch) - accel * 0.0045;
        const targetChassisRoll =
          (v.submerged ? Math.sin(elapsed * 2.4 + v.x) * 0.09 : slopeRoll) +
          v.steer * Math.min(1, Math.abs(v.speed) / 10) * 0.095;
        vRig.chassis.rotation.x = THREE.MathUtils.damp(vRig.chassis.rotation.x, targetChassisPitch, 10, dt);
        vRig.chassis.rotation.z = THREE.MathUtils.damp(vRig.chassis.rotation.z, targetChassisRoll, 10, dt);

        if (v.submerged && Math.random() < 0.22) {
          this.spawnParticles(v.x + sinV * 0.8, WATER_LEVEL + 0.05, v.z + cosV * 0.8, 0xe0f2fe, 2, 2.2);
        }

        // Moving vehicle knocks trees & emits dust
        if (Math.abs(v.speed) > 1.8) {
          this.impulseTreesAround(
            v.x,
            v.z,
            sinV * v.speed,
            cosV * v.speed,
            2.1,
            Math.abs(v.speed) * 0.85,
            Math.abs(v.speed) > 8.2
          );
          if (!v.submerged && Math.abs(v.speed) > 7.5 && Math.random() < 0.35) {
            this.spawnParticles(v.x - sinV * 1.6, v.y + 0.15, v.z - cosV * 1.6, 0xb8a88a, 1, 2.5);
          }
        }

        // Spin & steer wheels
        const wheelSpin = v.speed * dt * 2.2;
        for (const w of vRig.wheels) w.rotation.x += wheelSpin;
        for (const sp of vRig.frontSteerPivots) sp.rotation.y = -v.steer * 0.42;

        // Dano visual do veículo novo (amassado/vidro) + luz de freio
        const upgradeVehicle = vRig.group.userData.upgradeVehicle as VehicleVisualRig | undefined;
        if (upgradeVehicle) {
          upgradeVehicle.setDamage(1 - Math.max(0, v.hp) / Math.max(1, v.maxHp));
          upgradeVehicle.brakeMat.emissiveIntensity = accel < -2.2 ? 2.4 : 0.35;
        }

        // Show HP bar if damaged
        const damaged = v.hp < v.maxHp;
        vRig.hpBarFill.visible = damaged;
        vRig.hpBarFill.scale.x = Math.max(0.01, v.hp / v.maxHp);
        vRig.hpBarFill.lookAt(this.camera.position);
      }

      // Animate Airplane (avião de verdade, sem rotor de helicóptero)
      const heli = this.latestSnapshot.helicopter;
      if (heli && this.airplaneRig) {
        this.airplaneRig.group.position.x = THREE.MathUtils.damp(
          this.airplaneRig.group.position.x,
          heli.x,
          10,
          dt
        );
        this.airplaneRig.group.position.y = heli.y + Math.sin(elapsed * 2.2) * 0.35;
        this.airplaneRig.group.position.z = THREE.MathUtils.damp(
          this.airplaneRig.group.position.z,
          heli.z,
          10,
          dt
        );
        this.airplaneRig.group.rotation.y = heli.yaw;
        this.airplaneRig.body.rotation.x = 0.03;
        this.airplaneRig.body.rotation.z = Math.sin(elapsed * 0.9) * 0.02;
        this.airplaneRig.beacon.visible = Math.sin(elapsed * 12) > 0;
        const heliDist = Math.hypot(heli.x - this.px, heli.z - this.pz);
        tacticalAudio.updateHelicopter(true, heliDist);
      } else {
        tacticalAudio.updateHelicopter(false, 999);
      }

      // Animate Parachute Airdrops & Orange Smoke Beacon
      for (const drop of this.latestSnapshot.airdrops || []) {
        const aRig = this.airdropRigs.get(drop.id);
        if (!aRig) continue;
        aRig.group.position.x = drop.x;
        aRig.group.position.y = THREE.MathUtils.damp(aRig.group.position.y, drop.y, 12, dt);
        aRig.group.position.z = drop.z;
        aRig.parachute.visible = !drop.landed;
        if (!drop.landed) {
          aRig.group.rotation.z = Math.sin(elapsed * 2.1 + drop.x) * 0.08;
          aRig.group.rotation.x = Math.cos(elapsed * 1.7 + drop.z) * 0.06;
        } else {
          aRig.group.rotation.set(0, 0, 0);
        }
        const activeCrate = drop.landed && !drop.opened;
        aRig.flareBeam.visible = activeCrate;
        aRig.flareRing.visible = activeCrate;
        if (activeCrate && Math.random() < 0.22) {
          this.spawnParticles(drop.x, drop.y + 1.35, drop.z, 0xf97316, 1, 2.8);
        }
      }
    }

    this.stepTreeAndPropPhysics(dt, elapsed);

    // Loot bob animation + distance culling (tabela PERF_TIERS — antes
    // era 95 m fixo, ignorando o nível; agora Leve 60 m, Médio 90 m,
    // Alto sem corte). Só o desenho some; pegar loot não depende disso.
    const bobSpin = elapsed * 1.6;
    const bobLift = 0.36 + Math.sin(elapsed * 2.8) * 0.08;
    const lootCullSq = this.lootCullDistance * this.lootCullDistance;
    // Loot (visibilidade + balanço) em frames alternados no celular
    // fraco e nos níveis baixos: são ~200 meshes varridos por frame.
    const lootEveryFrame =
      !this.constrainedGraphics &&
      this.quality !== 'low' &&
      this.quality !== 'medium';
    if (lootEveryFrame || this.frameCount % 2 === 0) {
      for (const [id, mesh] of this.lootMeshes.entries()) {
        const dx = mesh.position.x - this.px;
        const dz = mesh.position.z - this.pz;
        const inRange = dx * dx + dz * dz < lootCullSq;
        mesh.visible = inRange;
        if (!inRange) continue;
        const bob = this.lootBobs.get(id);
        if (bob) {
          bob.rotation.y = bobSpin;
          bob.position.y = bobLift;
        }
      }
    }

    // Animate & expire 3D callout ping beacons
    const nowWall = Date.now();
    for (const [id, marker] of this.pingMarkers.entries()) {
      if (nowWall >= marker.expiresAt) {
        this.scene.remove(marker.group);
        disposeObject3D(marker.group);
        this.pingMarkers.delete(id);
      } else {
        const d = marker.group.getObjectByName('pingDiamond');
        if (d) {
          d.rotation.y = elapsed * 2.6;
          d.position.y = 3.2 + Math.sin(elapsed * 4) * 0.25;
        }
      }
    }

    // Clean up expired tracers (shared geo/mat, zero GPU buffer free)
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      if (now >= this.tracers[i].expiresAt) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers.splice(i, 1);
      }
    }

    // Animate Jump Pads pulsing lift rings
    for (let i = 0; i < this.jumpPadRigs.length; i++) {
      const jp = this.jumpPadRigs[i];
      const phase = (elapsed * 1.45 + i * 0.27) % 1;
      jp.energyRing.position.y = 0.34 + phase * 2.1;
      const rScale = 1.0 - phase * 0.28;
      jp.energyRing.scale.setScalar(rScale);
      const rMat = jp.energyRing.material as THREE.MeshBasicMaterial;
      rMat.opacity = (1 - phase) * 0.78;
    }

    // Interpolate in-flight grenades & blink fuse LED
    if (this.latestSnapshot?.grenades) {
      for (const g of this.latestSnapshot.grenades) {
        const mesh = this.grenadeMeshes.get(g.id);
        if (!mesh) continue;
        mesh.position.x = THREE.MathUtils.damp(mesh.position.x, g.x, 22, dt);
        mesh.position.y = THREE.MathUtils.damp(mesh.position.y, g.y, 22, dt);
        mesh.position.z = THREE.MathUtils.damp(mesh.position.z, g.z, 22, dt);
        mesh.rotation.x += dt * 7;
        mesh.rotation.z += dt * 5.5;
        const led = mesh.getObjectByName('grenadeLed');
        if (led) {
          const remain = Math.max(0.05, (g.detonateAt - nowWall) / 1000);
          const blinkHz = remain < 0.7 ? 16 : 6;
          led.visible = Math.sin(elapsed * blinkHz * Math.PI * 2) > 0;
        }
      }
    }

    // Animate volumetric tactical Smoke Clouds (bloom in, billow, fade out)
    for (const s of this.smokeMeshes.values()) {
      const age = Math.max(0, (nowWall - s.createdAt) / 1000);
      const remain = Math.max(0, (s.expiresAt - nowWall) / 1000);
      const bloom = Math.min(1, 0.25 + age * 0.85);
      const fade = Math.min(1, remain / 2.2);
      s.group.scale.setScalar(bloom);
      s.group.rotation.y += dt * 0.14;
      s.group.children.forEach((child) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshLambertMaterial;
        if (mat) mat.opacity = 0.82 * fade;
      });
    }

    // Animate active frag/artillery explosions
    for (let i = this.activeBlasts.length - 1; i >= 0; i--) {
      const b = this.activeBlasts[i];
      const t = (now - b.createdAt) / b.durationMs;
      if (t >= 1) {
        this.scene.remove(b.group);
        disposeObject3D(b.group);
        this.activeBlasts.splice(i, 1);
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        b.flash.scale.setScalar(0.6 + ease * b.maxRadius * 0.62);
        (b.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.88);
        b.ring.scale.setScalar(0.8 + ease * b.maxRadius * 1.45);
        (b.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.85);
      }
    }

    // Animate 3D Red Zone Artillery Cylinder & Ground Ring
    const rz = this.latestSnapshot?.redZone ?? null;
    if (rz && !this.inLobby) {
      if (!this.redZoneGroup) {
        this.redZoneGroup = new THREE.Group();
        this.redZoneCylinder = new THREE.Mesh(
          new THREE.CylinderGeometry(1, 1, 70, 40, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xef4444,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.11,
            depthWrite: false,
          })
        );
        this.redZoneCylinder.position.y = 32;
        this.redZoneRing = new THREE.Mesh(
          new THREE.RingGeometry(0.95, 1.0, 48),
          new THREE.MeshBasicMaterial({
            color: 0xf87171,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
          })
        );
        this.redZoneRing.rotation.x = -Math.PI / 2;
        this.redZoneRing.position.y = 0.4;
        this.redZoneGroup.add(this.redZoneCylinder, this.redZoneRing);
        this.scene.add(this.redZoneGroup);
      }
      this.redZoneGroup.visible = true;
      const rzY = groundHeightAt(rz.x, rz.z, this.activeMapId);
      this.redZoneGroup.position.set(rz.x, rzY, rz.z);
      this.redZoneCylinder!.scale.set(rz.radius, 1, rz.radius);
      this.redZoneRing!.scale.setScalar(rz.radius);
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * (rz.phase === 'bombing' ? 7 : 3.2));
      (this.redZoneCylinder!.material as THREE.MeshBasicMaterial).opacity =
        rz.phase === 'bombing' ? 0.12 + pulse * 0.09 : 0.07 + pulse * 0.05;
      (this.redZoneRing!.material as THREE.MeshBasicMaterial).opacity = 0.45 + pulse * 0.4;
    } else if (this.redZoneGroup) {
      this.redZoneGroup.visible = false;
    }

    // Periodic UAV sonar sweep pulse while player's UAV is active
    if (me && me.alive && me.uavUntil > nowWall && now - this.lastUavAutoPingAt > 3600) {
      this.lastUavAutoPingAt = now;
      this.spawnUavPulseRing(this.px, this.pz);
      tacticalAudio.playUavPing();
    }
    for (let i = this.uavPulses.length - 1; i >= 0; i--) {
      const up = this.uavPulses[i];
      const t = (now - up.createdAt) / up.durationMs;
      if (t >= 1) {
        this.scene.remove(up.mesh);
        up.mesh.geometry.dispose();
        (up.mesh.material as THREE.Material).dispose();
        this.uavPulses.splice(i, 1);
      } else {
        up.mesh.scale.setScalar(2 + t * up.maxRadius);
        (up.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.65;
      }
    }

    // Decay explosion camera shake smoothly
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 8.5, dt);

    // Camera positioning: Victory Celebration Showcase OR Spectator Mode OR Driving Chase Cam OR TPS Shoulder Cam
    const specTarget =
      !me?.alive && this.spectating
        ? (this.latestSnapshot?.players.find((p) => p.id === this.spectateTargetId && p.alive) ||
            this.pickValidSpectateTarget(1))
        : null;

    if (isVictory) {
      const stageY = groundHeightAt(this.px, this.pz, this.activeMapId) + 0.15;
      const isPortrait = this.camera.aspect < 1.05;
      const camDist = isPortrait ? 4.1 : 3.35;
      const orbitAngle = this.yaw + Math.sin(elapsed * 0.42) * 0.24;
      _camDesired.set(
        this.px - Math.sin(orbitAngle) * camDist,
        stageY + (isPortrait ? 1.45 : 1.32),
        this.pz - Math.cos(orbitAngle) * camDist
      );
      const minG = groundHeightAt(_camDesired.x, _camDesired.z, this.activeMapId) + 0.45;
      if (_camDesired.y < minG) _camDesired.y = minG;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 8, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 8, dt);

      _camTarget.set(this.px, stageY + 1.05, this.pz);
      this.camera.lookAt(_camTarget);
      if (Math.abs(this.camera.fov - 56) > 0.15) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 56, 7, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (specTarget) {
      if (specTarget.inVehicleId) {
        const vRig = this.vehicleRigs.get(specTarget.inVehicleId);
        const veh = this.latestSnapshot?.vehicles.find((v) => v.id === specTarget.inVehicleId);
        const vx = vRig ? vRig.group.position.x : specTarget.x;
        const vy = vRig ? vRig.group.position.y : specTarget.y;
        const vz = vRig ? vRig.group.position.z : specTarget.z;
        const vYaw = veh ? veh.yaw : specTarget.yaw;

        _camDesired.set(vx - Math.sin(vYaw) * 8.2, vy + 3.4, vz - Math.cos(vYaw) * 8.2);
        const terrainH = groundHeightAt(_camDesired.x, _camDesired.z, this.activeMapId) + 1.1;
        if (_camDesired.y < terrainH) _camDesired.y = terrainH;

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 9, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 9, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 9, dt);
        _camTarget.set(vx, vy + 1.4, vz);
        this.camera.lookAt(_camTarget);
      } else {
        const rig = this.playerRigs.get(specTarget.id);
        const sx = rig ? rig.group.position.x : specTarget.x;
        const sy = rig ? rig.group.position.y : specTarget.y;
        const sz = rig ? rig.group.position.z : specTarget.z;
        const sinY = Math.sin(specTarget.yaw);
        const cosY = Math.cos(specTarget.yaw);

        _camDesired.set(
          sx + sinY * 3.8 + cosY * 0.65,
          sy + 2.2,
          sz + cosY * 3.8 - sinY * 0.65
        );
        const minG = groundHeightAt(_camDesired.x, _camDesired.z, this.activeMapId) + 0.5;
        if (_camDesired.y < minG) _camDesired.y = minG;

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 12, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 12, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 12, dt);
        _camTarget.set(sx - sinY * 14, sy + 1.45, sz - cosY * 14);
        this.camera.lookAt(_camTarget);
      }
      if (Math.abs(this.camera.fov - 72) > 0.2) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 10, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (me?.inVehicleId) {
      const vRig = this.vehicleRigs.get(me.inVehicleId);
      const veh = this.latestSnapshot?.vehicles.find((v) => v.id === me.inVehicleId);
      const vx = vRig ? vRig.group.position.x : this.px;
      const vy = vRig ? vRig.group.position.y : this.py;
      const vz = vRig ? vRig.group.position.z : this.pz;
      const vYaw = veh ? veh.yaw : 0;

      const camBack = 7.8;
      const camUp = 3.2;
      _camDesired.set(
        vx - Math.sin(vYaw) * camBack,
        vy + camUp,
        vz - Math.cos(vYaw) * camBack
      );
      const terrainH = groundHeightAt(_camDesired.x, _camDesired.z, this.activeMapId) + 1.1;
      if (_camDesired.y < terrainH) _camDesired.y = terrainH;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 9, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 9, dt);

      _camTarget.set(vx + Math.sin(vYaw) * 4, vy + 1.4, vz + Math.cos(vYaw) * 4);
      this.camera.lookAt(_camTarget);

      const speedFov = 72 + Math.min(14, Math.abs(veh?.speed ?? 0) * 0.45);
      if (Math.abs(this.camera.fov - speedFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, speedFov, 7, dt);
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Tactical Third-Person Over-the-Shoulder Camera, Aerial Drop Chase Cam & First-Person Optical Scope ADS
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);
      const isDropping = this.dropPhase !== 'landed';

      const eyeY =
        this.py +
        (isDropping
          ? this.dropPhase === 'parachute'
            ? 2.2
            : 1.3
          : this.sliding
          ? 0.88
          : this.crouching
          ? 1.15
          : 1.56);
      const camDist = isDropping
        ? this.dropPhase === 'skydive'
          ? 5.2
          : 6.1
        : this.adsActive
        ? 0.08
        : this.sliding
        ? 3.85
        : 3.55;
      const shoulderOffset = isDropping || this.adsActive ? 0 : 0.72;

      _camDesired.set(
        this.px + sinY * cosP * camDist + cosY * shoulderOffset,
        eyeY - sinP * camDist + (this.adsActive ? 0 : isDropping ? 0.85 : 0.35),
        this.pz + cosY * cosP * camDist - sinY * shoulderOffset
      );

      const minGround = Math.max(groundHeightAt(_camDesired.x, _camDesired.z, this.activeMapId), WATER_LEVEL - 0.05) + 0.45;
      if (_camDesired.y < minGround) _camDesired.y = minGround;

      const camDamp = isDropping ? 14 : 24;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, camDamp, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, camDamp, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, camDamp, dt);

      if (this.cameraShake > 0.008) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.85;
        this.camera.position.z += (Math.random() - 0.5) * this.cameraShake;
      }

      _camTarget.set(
        this.px - sinY * cosP * 24 + cosY * (isDropping || this.adsActive ? 0 : 0.25),
        eyeY + sinP * 24,
        this.pz - cosY * cosP * 24 - sinY * (isDropping || this.adsActive ? 0 : 0.25)
      );
      this.camera.lookAt(_camTarget);

      // Subtle dynamic roll tilt during tactical slide
      const targetRoll = this.sliding && !this.adsActive ? -0.075 : 0;
      this.slideRoll = THREE.MathUtils.damp(this.slideRoll, targetRoll, 12, dt);
      if (Math.abs(this.slideRoll) > 0.001) {
        this.camera.rotateZ(this.slideRoll);
      }

      // Hide local rig in optical Scope ADS so helmet/model never blocks the glass
      const localRig = this.playerRigs.get(this.localId);
      const activeWeapon = me?.weapons[this.activeSlot]?.weaponId || 'm416';
      const scopeFov =
        this.activeScope === 'red_dot' && activeWeapon === 'awm'
          ? 34
          : SCOPES[this.activeScope].adsFov;
      const targetFov = isDropping
        ? this.dropPhase === 'skydive'
          ? 82
          : 76
        : this.adsActive
        ? scopeFov
        : this.sliding
        ? 83
        : this.sprinting
        ? 78
        : 74;
      if (localRig) {
        localRig.group.visible = Boolean(me?.alive && (!this.adsActive || isDropping));
        localRig.torso.rotation.x = THREE.MathUtils.damp(
          localRig.torso.rotation.x,
          this.sliding ? -0.42 : 0,
          14,
          dt
        );
      }
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        // Zoom suave da mira (sem tremida): transição de FOV amortecida
        this.camera.fov = smoothScopeFov(this.camera.fov, targetFov, dt, this.adsActive);
        this.camera.updateProjectionMatrix();
      }
    }

    // Atualização de sombra limitada por nível (tabela PERF_TIERS:
    // Alto ~8 Hz, Médio 250 ms) para economizar GPU — sombras só são
    // redesenhadas quando o jogador anda ≥ 2,2 m ou passa o intervalo.
    const moveSq = (this.px - this.lastShadowX) ** 2 + (this.pz - this.lastShadowZ) ** 2;
    if (this.renderer.shadowMap.enabled && (moveSq > this.shadowMoveThresholdSq || now - this.lastShadowAt > this.shadowUpdateMs)) {
      this.lastShadowX = this.px;
      this.lastShadowZ = this.pz;
      this.lastShadowAt = now;
      this.sunLight.position.set(
        this.px + this.sunDir.x * 125,
        Math.max(30, this.sunDir.y * 125),
        this.pz + this.sunDir.z * 125
      );
      this.sunLight.target.position.set(this.px, 0, this.pz);
      // Snap da sombra ao texel (anti-flicker, 2026-12-11): a câmera de
      // sombra segue o jogador; sem snap, cada redesenho desloca o mapa
      // de sombra por uma fração de texel e TODAS as superfícies
      // sombreadas tremem/piscam ("todas as estruturas piscando" no
      // Moto G9). O deslocamento é aplicado igual na luz e no alvo, em
      // múltiplos inteiros do texel no espaço da câmera de sombra.
      const shadowCam = this.sunLight.shadow.camera;
      const texelSize = (shadowCam.right - shadowCam.left) / this.sunLight.shadow.mapSize.width;
      if (texelSize > 0) {
        const eye = this.sunLight.position;
        const tgt = this.sunLight.target.position;
        const toLight = new THREE.Matrix4()
          .lookAt(eye, tgt, new THREE.Vector3(0, 1, 0))
          .invert();
        const lp = tgt.clone().applyMatrix4(toLight);
        lp.x = Math.round(lp.x / texelSize) * texelSize;
        lp.y = Math.round(lp.y / texelSize) * texelSize;
        const snapped = lp.applyMatrix4(toLight.clone().invert());
        eye.x += snapped.x - tgt.x;
        eye.y += snapped.y - tgt.y;
        eye.z += snapped.z - tgt.z;
        tgt.copy(snapped);
      }
      this.sunLight.target.updateMatrixWorld();
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private stepTreeAndPropPhysics(dt: number, elapsed: number): void {
    const refX = this.inLobby ? 1.6 : this.px;
    const refZ = this.inLobby ? 25.5 : this.pz;
    const stiffness = 26;
    const damping = 5.4;
    // Balanço de árvore/palmeira em frames alternados (Leve a cada 3,
    // celular fraco/Equilibrado a cada 2): recalcular matrizes e
    // reenviar os buffers instanciados inteiros todo frame é custo
    // fixo de CPU/GPU. O dt acumulado mantém a física igual.
    const swayStep =
      this.quality === 'low'
        ? 3
        : this.constrainedGraphics || this.quality === 'medium'
          ? 2
          : 1;
    const doSway = this.frameCount % swayStep === 0;
    const treeDt = dt * swayStep;

    // 1. Canopy Trees (Wind sway + collision spring + vehicle knockdown)
    if (doSway && this.trunkInst && this.crownInst) {
      let anyTreeUpdated = false;
      const clusterOffsets: [number, number, number, number][] = [
        [0, 4.1, 0, 1.15],
        [0.65, 3.55, 0.45, 0.85],
        [-0.55, 3.7, -0.45, 0.88],
      ];

      for (let i = 0; i < this.canopyTrees.length; i++) {
        const t = this.canopyTrees[i];
        const dx = t.x - refX;
        const dz = t.z - refZ;
        const near = dx * dx + dz * dz < this.treeSwayDistance * this.treeSwayDistance;
        const moving =
          Math.abs(this.canopyVelX[i]) > 0.002 ||
          Math.abs(this.canopyVelZ[i]) > 0.002 ||
          Math.abs(this.canopyTiltX[i]) > 0.002 ||
          Math.abs(this.canopyTiltZ[i]) > 0.002;
        if (!near && !moving) continue;

        anyTreeUpdated = true;
        const windX = Math.sin(elapsed * 1.45 + t.x * 0.13 + t.z * 0.07) * 0.026 * this.weatherWindMult;
        const windZ = Math.cos(elapsed * 1.15 + t.z * 0.11) * 0.022 * this.weatherWindMult;

        if (this.canopyFallen[i]) {
          // Fallen tree collapses smoothly onto ground
          const curMag = Math.hypot(this.canopyTiltX[i], this.canopyTiltZ[i]);
          if (curMag < 1.36) {
            if (curMag < 0.01) {
              this.canopyTiltX[i] = 0.04;
            }
            const push = (1.38 - curMag) * 14 * treeDt;
            const norm = Math.hypot(this.canopyTiltX[i], this.canopyTiltZ[i]) || 1;
            this.canopyVelX[i] += (this.canopyTiltX[i] / norm) * push;
            this.canopyVelZ[i] += (this.canopyTiltZ[i] / norm) * push;
          }
          this.canopyVelX[i] *= Math.max(0, 1 - 4.5 * treeDt);
          this.canopyVelZ[i] *= Math.max(0, 1 - 4.5 * treeDt);
          this.canopyTiltX[i] += this.canopyVelX[i] * treeDt;
          this.canopyTiltZ[i] += this.canopyVelZ[i] * treeDt;
        } else {
          const ax = -stiffness * (this.canopyTiltX[i] - windX) - damping * this.canopyVelX[i];
          const az = -stiffness * (this.canopyTiltZ[i] - windZ) - damping * this.canopyVelZ[i];
          this.canopyVelX[i] += ax * treeDt;
          this.canopyVelZ[i] += az * treeDt;
          this.canopyTiltX[i] = THREE.MathUtils.clamp(this.canopyTiltX[i] + this.canopyVelX[i] * treeDt, -0.65, 0.65);
          this.canopyTiltZ[i] = THREE.MathUtils.clamp(this.canopyTiltZ[i] + this.canopyVelZ[i] * treeDt, -0.65, 0.65);
        }

        const tx = this.canopyTiltX[i];
        const tz = this.canopyTiltZ[i];
        const baseY = this.canopyBaseY[i];

        _dummy.position.set(t.x, baseY, t.z);
        _dummy.rotation.set(tx, 0, tz);
        _dummy.scale.setScalar(t.scale);
        _dummy.updateMatrix();
        this.trunkInst.setMatrixAt(i, _dummy.matrix);

        const yaw = (i * 1.9) % (Math.PI * 2);
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cx = Math.cos(tx);
        const sx = Math.sin(tx);
        const cz = Math.cos(tz);
        const sz = Math.sin(tz);

        for (let cIdx = 0; cIdx < 3; cIdx++) {
          const [ox, oy, oz, cScale] = clusterOffsets[cIdx];
          const lx = (ox * cosY - oz * sinY) * t.scale;
          const ly = oy * t.scale;
          const lz = (ox * sinY + oz * cosY) * t.scale;
          const x1 = lx * cz - ly * sz;
          const y1 = lx * sz + ly * cz;
          const y2 = y1 * cx - lz * sx;
          const z2 = y1 * sx + lz * cx;

          _dummy.position.set(t.x + x1, baseY + y2, t.z + z2);
          _dummy.rotation.set(tx + cIdx * 0.5, yaw + cIdx, tz + cIdx * 0.3);
          _dummy.scale.set(
            t.scale * cScale * 1.08,
            t.scale * cScale * (t.kind === 'pine' ? 1.35 : 0.86),
            t.scale * cScale
          );
          _dummy.updateMatrix();
          this.crownInst.setMatrixAt(i * 3 + cIdx, _dummy.matrix);
        }
      }
      if (anyTreeUpdated) {
        this.trunkInst.instanceMatrix.needsUpdate = true;
        this.crownInst.instanceMatrix.needsUpdate = true;
      }
    }

    // 2. Coastal Palm Trees (breeze sway + flexible trunk + fronds)
    if (doSway && this.palmTrunkInst && this.frondInst) {
      let anyPalmUpdated = false;
      for (let i = 0; i < this.palms.length; i++) {
        const p = this.palms[i];
        const dx = p.x - refX;
        const dz = p.z - refZ;
        const palmSway = this.treeSwayDistance + 12;
        const near = dx * dx + dz * dz < palmSway * palmSway;
        const moving = Math.abs(this.palmVelX[i]) > 0.002 || Math.abs(this.palmVelZ[i]) > 0.002;
        if (!near && !moving) continue;

        anyPalmUpdated = true;
        const baseTilt = ((i % 5) - 2) * 0.04;
        const windX = baseTilt + Math.sin(elapsed * 1.85 + p.x * 0.1) * 0.045 * this.weatherWindMult;
        const windZ = baseTilt * 0.7 + Math.cos(elapsed * 1.55 + p.z * 0.1) * 0.04 * this.weatherWindMult;

        if (this.palmFallen[i]) {
          const curMag = Math.hypot(this.palmTiltX[i], this.palmTiltZ[i]);
          if (curMag < 1.36) {
            if (curMag < 0.01) this.palmTiltX[i] = 0.05;
            const push = (1.38 - curMag) * 15 * treeDt;
            const norm = Math.hypot(this.palmTiltX[i], this.palmTiltZ[i]) || 1;
            this.palmVelX[i] += (this.palmTiltX[i] / norm) * push;
            this.palmVelZ[i] += (this.palmTiltZ[i] / norm) * push;
          }
          this.palmVelX[i] *= Math.max(0, 1 - 4.2 * treeDt);
          this.palmVelZ[i] *= Math.max(0, 1 - 4.2 * treeDt);
          this.palmTiltX[i] += this.palmVelX[i] * treeDt;
          this.palmTiltZ[i] += this.palmVelZ[i] * treeDt;
        } else {
          const ax = -22 * (this.palmTiltX[i] - windX) - 4.6 * this.palmVelX[i];
          const az = -22 * (this.palmTiltZ[i] - windZ) - 4.6 * this.palmVelZ[i];
          this.palmVelX[i] += ax * treeDt;
          this.palmVelZ[i] += az * treeDt;
          this.palmTiltX[i] = THREE.MathUtils.clamp(this.palmTiltX[i] + this.palmVelX[i] * treeDt, -0.7, 0.7);
          this.palmTiltZ[i] = THREE.MathUtils.clamp(this.palmTiltZ[i] + this.palmVelZ[i] * treeDt, -0.7, 0.7);
        }

        const tx = this.palmTiltX[i];
        const tz = this.palmTiltZ[i];
        const baseY = this.palmBaseY[i];

        _dummy.position.set(p.x, baseY, p.z);
        _dummy.rotation.set(tx, 0, tz);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        this.palmTrunkInst.setMatrixAt(i, _dummy.matrix);

        const ly = 5.1 * p.scale;
        const x1 = -ly * Math.sin(tz);
        const y1 = ly * Math.cos(tz);
        const y2 = y1 * Math.cos(tx);
        const z2 = y1 * Math.sin(tx);
        const flutter = Math.sin(elapsed * 3.1 + i) * 0.06;

        for (let f = 0; f < 5; f++) {
          const ang = (f / 5) * Math.PI * 2 + i;
          _dummy.position.set(p.x + x1, baseY + y2, p.z + z2);
          _dummy.rotation.set(0.32 + tx * 0.65 + flutter, ang, tz * 0.65);
          _dummy.scale.setScalar(p.scale);
          _dummy.updateMatrix();
          this.frondInst.setMatrixAt(i * 5 + f, _dummy.matrix);
        }
      }
      if (anyPalmUpdated) {
        this.palmTrunkInst.instanceMatrix.needsUpdate = true;
        this.frondInst.instanceMatrix.needsUpdate = true;
      }
    }

    // 3. Movable World Props (Barrels, Crates, Cones) rigid-body kinematics
    let barrelDirty = false;
    let crateDirty = false;
    let coneDirty = false;
    for (const pr of this.physicsProps) {
      if (!this.inLobby) {
        // Player push impulse
        const pdx = pr.x - this.px;
        const pdz = pr.z - this.pz;
        const pMin = pr.radius + 0.5;
        const pDistSq = pdx * pdx + pdz * pdz;
        if (pDistSq < pMin * pMin && pDistSq > 0.0001) {
          const d = Math.sqrt(pDistSq);
          const nx = pdx / d;
          const nz = pdz / d;
          const relSpd = Math.max(2.6, Math.hypot(this.pvx, this.pvz));
          pr.vx += nx * relSpd * 1.15;
          pr.vz += nz * relSpd * 1.15;
          pr.vy = Math.max(pr.vy, 1.4);
          pr.vTiltX += nz * 4.5;
          pr.vTiltZ -= nx * 4.5;
        }

        // Vehicles ramming props
        if (this.latestSnapshot) {
          for (const v of this.latestSnapshot.vehicles) {
            if (Math.abs(v.speed) < 0.8) continue;
            const vdx = pr.x - v.x;
            const vdz = pr.z - v.z;
            const vMin = pr.radius + 1.55;
            const vDistSq = vdx * vdx + vdz * vdz;
            if (vDistSq < vMin * vMin && vDistSq > 0.0001) {
              const d = Math.sqrt(vDistSq);
              const nx = vdx / d;
              const nz = vdz / d;
              const launch = Math.max(6, Math.abs(v.speed) * 1.25);
              pr.vx = nx * launch + Math.sin(v.yaw) * v.speed * 0.5;
              pr.vz = nz * launch + Math.cos(v.yaw) * v.speed * 0.5;
              pr.vy = Math.min(8.5, 2.5 + Math.abs(v.speed) * 0.25);
              pr.vTiltX += (Math.random() - 0.5) * 14;
              pr.vTiltZ += (Math.random() - 0.5) * 14;
              this.spawnParticles(pr.x, pr.y + 0.2, pr.z, 0xfbbf24, 3, 4.0);
            }
          }
        }
      }

      const active =
        Math.abs(pr.vx) > 0.02 ||
        Math.abs(pr.vy) > 0.02 ||
        Math.abs(pr.vz) > 0.02 ||
        Math.abs(pr.vTiltX) > 0.02 ||
        Math.abs(pr.vTiltZ) > 0.02;

      if (active) {
        pr.vy = gravityStep(pr.vy, dt);
        const nextX = pr.x + pr.vx * dt;
        const nextZ = pr.z + pr.vz * dt;
        const res = resolveCircleWallCollision(nextX, nextZ, pr.radius, false, this.activeMapId);
        if (Math.abs(res.x - nextX) > 0.01) pr.vx *= -0.45;
        if (Math.abs(res.z - nextZ) > 0.01) pr.vz *= -0.45;
        pr.x = res.x;
        pr.z = res.z;
        pr.y += pr.vy * dt;

        const floorY = groundHeightAt(pr.x, pr.z, this.activeMapId) + pr.halfH;
        if (pr.y <= floorY) {
          pr.y = floorY;
          if (pr.vy < -1.8) {
            pr.vy = -pr.vy * 0.38;
          } else {
            pr.vy = 0;
          }
          const drag = Math.max(0, 1 - 5.2 * dt);
          pr.vx *= drag;
          pr.vz *= drag;
        }

        pr.tiltX += pr.vTiltX * dt;
        pr.tiltZ += pr.vTiltZ * dt;
        pr.vTiltX *= Math.max(0, 1 - 4.2 * dt);
        pr.vTiltZ *= Math.max(0, 1 - 4.2 * dt);
        if (Math.abs(pr.vx) < 0.03) pr.vx = 0;
        if (Math.abs(pr.vz) < 0.03) pr.vz = 0;

        // Prop escondido pelo culling de desempenho: a física continua,
        // mas a matriz (escala 0) não é sobrescrita — ele reaparece no
        // próximo passo de cullFarProps se o jogador se aproximar.
        if (!pr.culled) {
          _dummy.position.set(pr.x, pr.y, pr.z);
          _dummy.rotation.set(pr.tiltX, pr.yaw, pr.tiltZ);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          if (pr.kind === 'barrel' && this.barrelInst) {
            this.barrelInst.setMatrixAt(pr.instIdx, _dummy.matrix);
            barrelDirty = true;
          } else if (pr.kind === 'crate' && this.crateInst) {
            this.crateInst.setMatrixAt(pr.instIdx, _dummy.matrix);
            crateDirty = true;
          } else if (pr.kind === 'cone' && this.coneInst) {
            this.coneInst.setMatrixAt(pr.instIdx, _dummy.matrix);
            coneDirty = true;
          }
        }
      }
    }
    if (barrelDirty && this.barrelInst) this.barrelInst.instanceMatrix.needsUpdate = true;
    if (crateDirty && this.crateInst) this.crateInst.instanceMatrix.needsUpdate = true;
    if (coneDirty && this.coneInst) this.coneInst.instanceMatrix.needsUpdate = true;

    // 4. Pooled 3D Debris / Spark / Leaf Particles
    let particlesDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy = gravityStep(p.vy, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const gY = groundHeightAt(p.x, p.z, this.activeMapId) + 0.06;
      if (p.y < gY) {
        p.y = gY;
        p.vy = -p.vy * 0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const s = p.size * (p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
    }
    if (particlesDirty) {
      this.particleInst.instanceMatrix.needsUpdate = true;
    }
  }

  private pushHud(force = false): void {
    const now = performance.now();
    // HUD React a ~9 Hz na partida (era ~13 Hz): cada push re-renderiza
    // o GameHud inteiro + minimapa no celular fraco. Eventos
    // importantes usam pushHud(true) e não esperam.
    if (!force && now - this.lastHudPushAt < (this.inLobby ? 75 : 110)) return;
    this.lastHudPushAt = now;

    if (now - this.lastNearbyCheckAt > 120 || force) {
      this.lastNearbyCheckAt = now;
      this.cachedNearbyPrompt = this.findNearbyPrompt();
    }

    const snap = this.latestSnapshot;
    const me = this.getLocalPlayerNet();
    const veh = me?.inVehicleId ? snap?.vehicles.find((v) => v.id === me.inVehicleId) : null;

    const outsideZone = snap && me
      ? Math.hypot(this.px - snap.zone.centerX, this.pz - snap.zone.centerZ) > snap.zone.radius
      : false;

    const specPlayer =
      !me?.alive && this.spectating && snap
        ? snap.players.find((p) => p.id === this.spectateTargetId && p.alive) ||
          snap.players.find((p) => p.alive && p.id !== this.localId) ||
          null
        : null;

    const leaderboard = (snap?.players || [])
      .slice()
      .sort((a, b) => b.kills - a.kills || (a.alive === b.alive ? 0 : a.alive ? -1 : 1))
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        name: p.name,
        clanTag: p.clanTag ?? null,
        clanColor: p.clanColor ?? null,
        kills: p.kills,
        alive: p.alive,
        isBot: p.isBot,
        isLocal: p.id === this.localId,
      }));

    const nowWall = Date.now();
    this.callFeed = this.callFeed.filter((c) => c.expiresAt > nowWall);

    const talkingNames = (snap?.players || [])
      .filter((p) => this.talkingIds.includes(p.id))
      .map((p) => p.name);

    const groundY = groundHeightAt(this.px, this.pz, this.activeMapId);
    const surfY = WATER_LEVEL - groundY > 0.65 ? WATER_LEVEL - 0.98 : groundY;
    const altitude = this.dropPhase === 'landed' ? 0 : Math.max(0, Math.round(this.py - surfY));
    const dropSpeedKmh =
      this.dropPhase === 'landed'
        ? 0
        : Math.round(Math.hypot(this.pvx, this.vy, this.pvz) * 3.6);

    this.onHudUpdate({
      connected: Boolean(this.ws && this.ws.readyState === WebSocket.OPEN),
      inLobby: this.inLobby,
      characterGlbFailed:
        isCharacterGlbFailed(this.lobbyAppearance.characterGlb ?? 'paratrooper'),
      pointerLocked: this.pointerLocked,
      playerId: this.localId,
      playerName: me?.name ?? '',
      alive: me?.alive ?? true,
      dropPhase: this.dropPhase,
      altitude,
      dropSpeedKmh,
      hp: Math.round(me?.hp ?? 100),
      maxHp: me?.maxHp ?? 100,
      armor: Math.round(me?.armor ?? 0),
      maxArmor: me?.maxArmor ?? 50,
      armorPlates: me?.armorPlates ?? 0,
      evoTier: (me?.evoTier ?? 1) as EvoShieldTier,
      vestLevel: me?.vestLevel ?? 0,
      helmetLevel: me?.helmetLevel ?? 0,
      damageDealt: me?.damageDealt ?? 0,
      evoNextDamage:
        EVO_SHIELD_TIERS.find((t) => t.tier === ((me?.evoTier ?? 1) + 1))?.minDamage ?? null,
      sliding: this.sliding,
      canRedeployChute: Boolean(
        this.dropPhase === 'landed' &&
          !this.onGround &&
          now < this.jumpPadBoostUntil &&
          this.py - groundY > 5.5
      ),
      kills: me?.kills ?? 0,
      streak: me?.streak ?? 0,
      medkits: me?.medkits ?? 0,
      barricades: me?.barricades ?? 0,
      fragGrenades: me?.fragGrenades ?? 0,
      smokeGrenades: me?.smokeGrenades ?? 0,
      uavCharges: me?.uavCharges ?? 0,
      uavActive: Boolean(me && me.uavUntil > nowWall),
      uavSecondsLeft: me && me.uavUntil > nowWall ? Math.ceil((me.uavUntil - nowWall) / 1000) : 0,
      activeSlot: this.activeSlot,
      weapons: me?.weapons ?? [],
      reloading: performance.now() < this.localReloadUntil,
      inVehicleId: me?.inVehicleId ?? null,
      vehicleName: veh ? (veh.type === 'suv' ? 'SUV Blindado' : veh.type === 'sedan' ? 'Interceptor GT' : veh.type === 'buggy' ? 'Buggy Duna' : 'Jipe Militar') : null,
      vehicleSpeedKmh: veh ? Math.round(Math.abs(veh.speed) * 3.6) : 0,
      vehicleHp: Math.round(veh?.hp ?? 0),
      vehicleMaxHp: veh?.maxHp ?? 1,
      nearbyPrompt: this.dropPhase === 'landed' ? this.cachedNearbyPrompt : null,
      aliveCount: snap?.aliveCount ?? 0,
      totalCount: snap?.totalCount ?? 0,
      teamMode: snap?.teamMode ?? 'solo',
      mapId: snap?.mapId || this.activeMapId,
      phase: snap?.phase ?? 'active',
      winnerName: snap?.winnerName ?? null,
      winnerClanTag: snap?.winnerClanTag ?? null,
      winnerClanColor: snap?.winnerClanColor ?? null,
      victoryEmote: this.victoryEmote,
      zonePhase: snap?.zone.phase ?? 1,
      zoneShrinking: snap?.zone.shrinking ?? false,
      zoneNextIn: Math.ceil(snap?.zone.nextShrinkIn ?? 25),
      outsideZone,
      killFeed: snap?.killFeed ?? [],
      leaderboard,
      lastKillBanner:
        this.lastKillBanner && now - this.lastKillBanner.at < 3250 ? this.lastKillBanner : null,
      crystalBonusBanner:
        this.crystalBonusBanner && now - this.crystalBonusBanner.at < 3600
          ? this.crystalBonusBanner
          : null,
      callFeed: this.callFeed,
      spectating: Boolean(!me?.alive && this.spectating && snap?.phase === 'active'),
      spectateTarget: specPlayer
        ? {
            id: specPlayer.id,
            name: specPlayer.name,
            clanTag: specPlayer.clanTag ?? null,
            clanColor: specPlayer.clanColor ?? null,
            hp: Math.round(specPlayer.hp),
            maxHp: specPlayer.maxHp,
            armor: Math.round(specPlayer.armor),
            kills: specPlayer.kills,
            weaponName: WEAPONS[specPlayer.weapons[specPlayer.activeSlot]?.weaponId || 'm416'].name,
            isBot: specPlayer.isBot,
          }
        : null,
      hitmarkerAt: this.hitmarkerAt,
      hitKilled: this.hitKilled,
      hitHeadshot: this.hitHeadshot,
      hitShieldBreak: this.hitShieldBreak,
      damagePopups: (this.damagePopups = this.damagePopups.filter((d) => now - d.at < 1050)),
      damageFlashAt: this.damageFlashAt,
      minimapPlayers: (snap?.players || [])
        .filter((p) => p.alive)
        .map((p) => ({
          x: p.id === this.localId ? this.px : p.x,
          z: p.id === this.localId ? this.pz : p.z,
          yaw: p.id === this.localId ? this.yaw : p.yaw,
          isLocal: p.id === this.localId || (specPlayer ? p.id === specPlayer.id : false),
          isTeammate: Boolean(
            me?.teamId && p.teamId && me.teamId === p.teamId && p.id !== this.localId
          ),
          parachuting: Boolean(p.dropPhase && p.dropPhase !== 'landed'),
        })),
      minimapVehicles: (snap?.vehicles || []).map((v) => ({ x: v.x, z: v.z })),
      minimapBarricades: (snap?.barricades || []).map((b) => ({ x: b.x, z: b.z })),
      minimapCalls: this.callFeed.map((c) => ({ x: c.x, z: c.z, callType: c.callType })),
      minimapHelicopter: snap?.helicopter
        ? { x: snap.helicopter.x, z: snap.helicopter.z, yaw: snap.helicopter.yaw }
        : null,
      minimapAirdrops: (snap?.airdrops || []).map((d) => ({
        x: d.x,
        z: d.z,
        landed: d.landed,
        opened: d.opened,
      })),
      minimapJumpPads: getMapJumpPads(snap?.mapId || this.activeMapId).map((jp) => ({
        x: jp.x,
        z: jp.z,
      })),
      minimapUavEnemies:
        me && me.uavUntil > nowWall && snap
          ? snap.players
              .filter((p) => {
                if (!p.alive || p.id === this.localId) return false;
                if (me.teamId && p.teamId && me.teamId === p.teamId) return false;
                return Math.hypot(p.x - this.px, p.z - this.pz) <= 155;
              })
              .map((p) => ({ x: p.x, z: p.z }))
          : [],
      redZone: snap?.redZone ?? null,
      inRedZone: Boolean(
        snap?.redZone &&
          Math.hypot(this.px - snap.redZone.x, this.pz - snap.redZone.z) <= snap.redZone.radius
      ),
      shelteredFromRedZone: Boolean(
        snap?.redZone && isPointUnderHouseRoof(this.px, this.py, this.pz, this.activeMapId)
      ),
      evoUpgradeBanner:
        this.evoUpgradeBanner && now - this.evoUpgradeBanner.at < 3800
          ? this.evoUpgradeBanner
          : null,
      playerPos: { x: this.px, z: this.pz },
      zoneInfo: {
        x: snap?.zone.centerX ?? 0,
        z: snap?.zone.centerZ ?? 0,
        r: snap?.zone.radius ?? 215,
        tx: snap?.zone.targetCenterX ?? 0,
        tz: snap?.zone.targetCenterZ ?? 0,
        tr: snap?.zone.targetRadius ?? 135,
      },
      fps: this.currentFps,
      effectiveQuality: this.quality,
      graphicsDynamicScale: this.dynamicScale,
      isSoftwareGl: this.isSoftwareGl,
      adsActive: this.dropPhase === 'landed' ? this.adsActive : false,
      activeScope: this.activeScope,
      playerYaw: this.yaw,
      scopeTarget: (() => {
        if (this.dropPhase !== 'landed' || !this.adsActive || !me?.alive || me.inVehicleId || !snap) return null;
        _v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        const eyeY = this.py + (this.crouching ? 1.15 : 1.56);
        let bestDot = 0.9945;
        let best: {
          name: string;
          clanTag?: string | null;
          clanColor?: string | null;
          distance: number;
          headshot: boolean;
        } | null = null;
        for (const p of snap.players) {
          if (!p.alive || p.id === this.localId) continue;
          if (me.teamId && p.teamId && me.teamId === p.teamId) continue;
          const dx = p.x - this.px;
          const dz = p.z - this.pz;
          const chestY = p.y + (p.crouching ? 0.85 : 1.15) - eyeY;
          const headY = p.y + (p.crouching ? 1.25 : 1.62) - eyeY;
          const distChest = Math.hypot(dx, chestY, dz);
          if (distChest < 1 || distChest > 270) continue;
          const dotChest = (dx * _v1.x + chestY * _v1.y + dz * _v1.z) / distChest;
          const distHead = Math.hypot(dx, headY, dz);
          const dotHead = (dx * _v1.x + headY * _v1.y + dz * _v1.z) / distHead;
          const maxDot = Math.max(dotChest, dotHead);
          if (maxDot > bestDot) {
            const blockedByWall =
              rayHouseStructureIntersect(
                this.px,
                eyeY,
                this.pz,
                dx / distChest,
                chestY / distChest,
                dz / distChest,
                distChest - 0.35,
                this.activeMapId
              ) !== null;
            if (blockedByWall) continue;
            bestDot = maxDot;
            best = {
              name: p.name,
              clanTag: p.clanTag ?? null,
              clanColor: p.clanColor ?? null,
              distance: Math.round(distChest),
              headshot: dotHead >= dotChest && dotHead > 0.9985,
            };
          }
        }
        return best;
      })(),
      micEnabled: this.voiceCall.isMicEnabled(),
      micAvailable: this.voiceCall.isMicAvailable(),
      micError: this.micError,
      speakerEnabled: this.voiceCall.isSpeakerEnabled(),
      talkingNames,
      voicePeerCount: this.voicePeerIds.length,
      weather: this.inLobby
        ? { type: 'clear', intensity: 0, nextChangeIn: 45, locked: false }
        : snap?.weather ?? this.currentWeather,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      if (!this.isSoftwareGl && this.targetFps < 200) {
        const minInterval = 1000 / this.targetFps - 1.5;
        if (now - this.lastRenderAt < minInterval) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      this.lastRenderAt = now;

      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;
      this.frameCount += 1;

      // FPS de verdade (tempo real): antes somava o dt TRAVADO em
      // 0,05 s — qualquer frame mais lento que 50 ms contava como
      // 50 ms, então o contador nunca descia de exatamente 20 FPS
      // (o "20 FPS" fixo do vídeo, mesmo a ~13 FPS reais). Agora conta
      // frames renderizados numa janela de 500 ms de relógio.
      if (this.fpsWindowStartAt === 0) this.fpsWindowStartAt = now;
      this.fpsFrames += 1;
      if (now - this.fpsWindowStartAt >= 500) {
        this.currentFps = Math.round(
          (this.fpsFrames * 1000) / (now - this.fpsWindowStartAt)
        );
        this.fpsWindowStartAt = now;
        this.fpsFrames = 0;
      }

      // Auto FPS (2026-12-11, dois pedidos do Gilberto):
      // 1) "no ultra fica travando" — resgate rápido de RESOLUÇÃO:
      //    janela de 500 ms, emergência (< emergencyFps) corta a
      //    escala dinâmica já após 600 ms, proporcional ao FPS.
      // 2) "quando eu escolho eles volta pra baixo DMS" — a escolha
      //    tem que FICAR: a versão anterior descia de DEGRAU após
      //    só 2 janelas (1 s) no piso em emergência; Ultra a 15 FPS
      //    despencava até o Leve em ~5 s (simulação em
      //    hidden_files/graficos-saturacao/simulate.mjs). Agora:
      //    - banda morta: FPS jogável (>= 80% do alvo) não mexe em
      //      nada — Ultra a 25 FPS fica em escala cheia;
      //    - fora de emergência, a escala só desce devagar e até
      //      um piso suave de 0,75 (adapta DENTRO do nível escolhido);
      //    - MANUAL É ABSOLUTO (3ª iteração, 21:18: "ainda volta pra
      //      baixo sozinho"): no manual NUNCA desce de nível — o FPS
      //      real dele em Alto/Ultra é ~10-15 sustentado, então a
      //      "emergência sustentada" da correção anterior disparava
      //      por desenho. Só o modo Auto desce de degrau (emergência
      //      sustentada no piso + cooldown de 25 s);
      //    - no manual a resolução dinâmica é gentil e com piso alto
      //      (0,82 suave / 0,72 emergência) para não ler como queda;
      //    - recuperação do degrau alcançável no Moto G9 (antes
      //      exigia 50 FPS: uma vez embaixo, nunca voltava).
      // No lobby nunca degrada (bug antigo do seletor revertendo).
      if (this.inLobby || !this.autoOptimize || this.isSoftwareGl) {
        this.lastOptCheckAt = 0;
        this.optCheckFrames = 0;
      } else if (now < this.emergencyGraceUntil) {
        this.lastOptCheckAt = 0;
        this.optCheckFrames = 0;
      } else {
        if (this.lastOptCheckAt === 0) this.lastOptCheckAt = now;
        this.optCheckFrames += 1;
        if (now - this.lastOptCheckAt >= 500) {
          const windowSec = (now - this.lastOptCheckAt) / 1000;
          const avgFps = this.optCheckFrames / windowSec;
          this.lastOptCheckAt = now;
          this.optCheckFrames = 0;
          const profile = graphicsProfileFor(
            this.quality,
            this.constrainedGraphics
          );
          const desiredFps = Math.min(
            profile.targetFps,
            Math.max(24, this.targetFps * 0.9)
          );
          const emergencyFps = Math.min(profile.emergencyFps, desiredFps - 4);
          const inNormalGrace = now < this.degradeGraceUntil;
          const isEmergency = avgFps < emergencyFps;

          if (inNormalGrace && !isEmergency) {
            // Escolha manual ainda "valendo" para o jogador ver o
            // nível clicado; só emergência interrompe a carência.
            this.floorLowFpsWindows = 0;
            this.goodFpsWindows = 0;
            this.recoveryWindows = 0;
          } else if (!isEmergency && avgFps >= desiredFps * 0.8) {
            // Banda morta: abaixo do alvo mas jogável (ex.: Ultra a
            // 25 FPS mirando 30) — respeita a escolha, não borra a
            // tela nem desce de nível. Só recupera escala se houver
            // folga de verdade (abaixo).
            this.floorLowFpsWindows = 0;
            if (
              this.dynamicScale < 1.0 &&
              avgFps >= desiredFps * 0.95
            ) {
              this.goodFpsWindows += 1;
              if (this.goodFpsWindows >= 4) {
                this.goodFpsWindows = 0;
                this.dynamicScale = Math.min(
                  1.0,
                  +(this.dynamicScale + 0.04).toFixed(2)
                );
                this.applyResolutionAndQuality();
                this.pushHud(true);
              }
            } else {
              this.goodFpsWindows = 0;
            }
            this.recoveryWindows = 0;
          } else if (avgFps < desiredFps) {
            this.goodFpsWindows = 0;
            this.recoveryWindows = 0;
            // Piso suave fora de emergência: adapta dentro do nível
            // escolhido sem borrar demais; o piso duro do perfil só
            // vale travando de verdade.
            const effectiveFloor = this.manualQuality
              ? isEmergency
                ? MANUAL_DYNAMIC_SCALE_HARD_FLOOR
                : MANUAL_DYNAMIC_SCALE_SOFT_FLOOR
              : isEmergency
                ? profile.dynamicScaleFloor
                : Math.max(profile.dynamicScaleFloor, 0.75);
            if (this.dynamicScale > effectiveFloor + 0.001) {
              // Corte proporcional: emergência = corte grande já na
              // primeira janela (10 FPS mirando 30 → escala ×0,62);
              // fora de emergência, corte gentil (mín. ×0,88/janela).
              const ratio = Math.sqrt(Math.max(1, avgFps) / desiredFps);
              // Manual: passos gentis (emergência x0,85/janela chega ao
              // piso 0,72 em ~1 s — resgata sem congelar e sem borrar
              // de uma vez; fora de emergência x0,95). Auto: como antes.
              const minStep = this.manualQuality
                ? isEmergency
                  ? 0.85
                  : 0.95
                : isEmergency
                  ? 0.62
                  : 0.88;
              const step = Math.min(0.97, Math.max(minStep, ratio));
              this.dynamicScale = Math.max(
                effectiveFloor,
                +(this.dynamicScale * step).toFixed(2)
              );
              this.floorLowFpsWindows = 0;
              this.applyResolutionAndQuality();
              this.pushHud(true);
            } else if (!this.manualQuality && this.quality !== 'low') {
              // No piso duro e AINDA em emergência real sustentada:
              // só então desce UM degrau — < 14 FPS por 10 s
              // seguidos (20 janelas) ou < 9 FPS por 3 s (6 janelas),
              // e no máximo uma descida a cada 25 s. FPS jogável
              // (15–25) nunca tira o jogador do nível que ele escolheu.
              const hardEmergencyFps = Math.min(
                14,
                profile.emergencyFps - 4
              );
              if (avgFps < hardEmergencyFps) {
                this.floorLowFpsWindows += 1;
                const neededWindows = avgFps < 9 ? 6 : 20;
                if (
                  this.floorLowFpsWindows >= neededWindows &&
                  now - this.lastTierDropAt >= 25000
                ) {
                  this.lastTierDropAt = now;
                  this.applyEffectiveQuality(
                    lowerGraphicsQuality(this.quality)
                  );
                }
              } else {
                this.floorLowFpsWindows = 0;
              }
            } else {
              this.floorLowFpsWindows = 0;
            }
          } else {
            this.floorLowFpsWindows = 0;
            // Recuperação da escala com folga sustentada.
            if (
              this.dynamicScale < 1.0 &&
              avgFps >= desiredFps * 1.08
            ) {
              this.goodFpsWindows += 1;
              if (this.goodFpsWindows >= 3) {
                this.goodFpsWindows = 0;
                this.dynamicScale = Math.min(
                  1.0,
                  +(this.dynamicScale + 0.04).toFixed(2)
                );
                this.applyResolutionAndQuality();
                this.pushHud(true);
              }
            } else {
              this.goodFpsWindows = 0;
            }
            // Recuperação do degrau: folga sustentada acima do alvo
            // do nível atual e escala quase cheia. Antes exigia
            // 50 FPS — inalcançável no Moto G9, então uma descida
            // era para a partida inteira ("volta pra baixo" e fica).
            if (
              !this.manualQuality &&
              this.quality !== this.chosenQuality &&
              this.dynamicScale >= 0.9 &&
              avgFps >= desiredFps + 8 &&
              now - this.lastTierDropAt >= 20000
            ) {
              this.recoveryWindows += 1;
              if (this.recoveryWindows >= 12) {
                this.applyEffectiveQuality(
                  higherGraphicsQualityToward(this.quality, this.chosenQuality)
                );
              }
            } else {
              this.recoveryWindows = 0;
            }
          }
        }
      }

      // Culling de props pequenos por nível (no máximo 2×/s, ver cullFarProps).
      this.cullFarProps(now);

      if (!this.inLobby) {
        this.pollGamepad(dt);
        this.stepLocalPlayer(dt, now);
      }
      this.stepWeatherVisuals(dt, now, elapsed);
      this.updateCameraAndActors(dt, now, elapsed);
      this.skyUniforms.uTime.value = elapsed;
      this.oceanMesh.position.y = WATER_LEVEL + Math.sin(elapsed * 1.1) * 0.08;

      this.renderer.render(this.scene, this.camera);
      this.pushHud(false);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    window.removeEventListener('resize', this.onResizeBound);

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.voiceCall.dispose();
    tacticalAudio.updateVehicleEngine(false, 0);
    tacticalAudio.updateHelicopter(false, 999);
    tacticalAudio.updateWindRush(false, 0);
    tacticalAudio.updateWeatherAudio('clear', false, false);
    tacticalHaptics.cancel();
    this.tracerGeo.dispose();
    this.tracerMatAmber.dispose();
    this.tracerMatCyan.dispose();
    if (this.rainLines) {
      this.scene.remove(this.rainLines);
      this.rainLines.geometry.dispose();
      this.rainMat.dispose();
    }
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      this.weatherPointMat.dispose();
      this.weatherPointTex.dispose();
    }
    if (this.airplaneRig) {
      this.scene.remove(this.airplaneRig.group);
      disposeObject3D(this.airplaneRig.group);
      this.airplaneRig = null;
    }
    for (const ad of this.airdropRigs.values()) {
      this.scene.remove(ad.group);
      disposeObject3D(ad.group);
    }
    this.airdropRigs.clear();
    for (const gm of this.grenadeMeshes.values()) {
      this.scene.remove(gm);
      disposeObject3D(gm);
    }
    this.grenadeMeshes.clear();
    for (const sm of this.smokeMeshes.values()) {
      this.scene.remove(sm.group);
      disposeObject3D(sm.group);
    }
    this.smokeMeshes.clear();
    for (const bl of this.activeBlasts) {
      this.scene.remove(bl.group);
      disposeObject3D(bl.group);
    }
    this.activeBlasts = [];
    for (const up of this.uavPulses) {
      this.scene.remove(up.mesh);
      up.mesh.geometry.dispose();
      (up.mesh.material as THREE.Material).dispose();
    }
    this.uavPulses = [];
    if (this.redZoneGroup) {
      this.scene.remove(this.redZoneGroup);
      disposeObject3D(this.redZoneGroup);
      this.redZoneGroup = null;
      this.redZoneCylinder = null;
      this.redZoneRing = null;
    }
    if (this.victoryStageGroup) {
      this.scene.remove(this.victoryStageGroup);
      disposeObject3D(this.victoryStageGroup);
      this.victoryStageGroup = null;
      this.victoryStageRing = null;
    }
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.pmremGenerator?.dispose();
    if (this.skyMesh) {
      this.scene.remove(this.skyMesh);
      this.skyMesh.geometry.dispose();
      this.skyMesh.material.dispose();
    }
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
