export type WeaponId = 'p18c' | 'm416' | 'akm' | 'vector' | 'spas12' | 'awm';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'Pistola' | 'Rifle' | 'Submetralhadora' | 'Escopeta' | 'Sniper';
  damage: number;
  fireRateMs: number;
  magSize: number;
  reloadMs: number;
  range: number;
  spread: number;
  pellets: number;
  adsFov: number;
  automatic: boolean;
  color: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  p18c: {
    id: 'p18c',
    name: 'P18C Tática',
    category: 'Pistola',
    damage: 18,
    fireRateMs: 180,
    magSize: 15,
    reloadMs: 1350,
    range: 85,
    spread: 0.018,
    pellets: 1,
    adsFov: 58,
    automatic: false,
    color: '#94a3b8',
  },
  m416: {
    id: 'm416',
    name: 'M416 Carabina',
    category: 'Rifle',
    damage: 25,
    fireRateMs: 95,
    magSize: 30,
    reloadMs: 1900,
    range: 175,
    spread: 0.014,
    pellets: 1,
    adsFov: 48,
    automatic: true,
    color: '#f59e0b',
  },
  akm: {
    id: 'akm',
    name: 'AKM 7.62',
    category: 'Rifle',
    damage: 34,
    fireRateMs: 120,
    magSize: 30,
    reloadMs: 2100,
    range: 165,
    spread: 0.022,
    pellets: 1,
    adsFov: 48,
    automatic: true,
    color: '#ef4444',
  },
  vector: {
    id: 'vector',
    name: 'Vector .45',
    category: 'Submetralhadora',
    damage: 17,
    fireRateMs: 62,
    magSize: 28,
    reloadMs: 1550,
    range: 105,
    spread: 0.026,
    pellets: 1,
    adsFov: 52,
    automatic: true,
    color: '#38bdf8',
  },
  spas12: {
    id: 'spas12',
    name: 'SPAS-12 Tática',
    category: 'Escopeta',
    damage: 17,
    fireRateMs: 680,
    magSize: 8,
    reloadMs: 2200,
    range: 42,
    spread: 0.085,
    pellets: 6,
    adsFov: 56,
    automatic: false,
    color: '#fb923c',
  },
  awm: {
    id: 'awm',
    name: 'AWM .338 Magnum',
    category: 'Sniper',
    damage: 88,
    fireRateMs: 1250,
    magSize: 5,
    reloadMs: 2600,
    range: 280,
    spread: 0.002,
    pellets: 1,
    adsFov: 24,
    automatic: false,
    color: '#10b981',
  },
};

export type VehicleType = 'suv' | 'sedan' | 'buggy' | 'jeep' | 'sport' | 'pickup';

export interface VehicleSpec {
  type: VehicleType;
  name: string;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  maxHp: number;
  length: number;
  width: number;
  primaryColor: number;
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  suv: {
    type: 'suv',
    name: 'SUV Blindado',
    maxSpeed: 10.4,
    accel: 8.0,
    turnSpeed: 2.3,
    maxHp: 600,
    length: 4.5,
    width: 2.05,
    primaryColor: 0x3f4a3c,
  },
  sedan: {
    type: 'sedan',
    name: 'Interceptor GT',
    maxSpeed: 11.1,
    accel: 8.8,
    turnSpeed: 2.5,
    maxHp: 420,
    length: 4.3,
    width: 1.9,
    primaryColor: 0x991b1b,
  },
  buggy: {
    type: 'buggy',
    name: 'Buggy Duna',
    maxSpeed: 10.8,
    accel: 9.6,
    turnSpeed: 2.9,
    maxHp: 340,
    length: 3.6,
    width: 1.95,
    primaryColor: 0xd97706,
  },
  jeep: {
    type: 'jeep',
    name: 'Jipe Militar',
    maxSpeed: 10.0,
    accel: 7.6,
    turnSpeed: 2.4,
    maxHp: 650,
    length: 4.1,
    width: 2.0,
    primaryColor: 0x475569,
  },
  // Novos veículos (2026-12-09, Kenney Car Kit 3.1, CC0 — ver models.ts):
  // 'sport' = sedan esportivo com aerofólio, o mais rápido do jogo;
  // 'pickup' = caminhonete, blindagem média.
  sport: {
    type: 'sport',
    name: 'Esportivo GT',
    maxSpeed: 12.2,
    accel: 9.4,
    turnSpeed: 2.6,
    maxHp: 380,
    length: 4.3,
    width: 1.9,
    primaryColor: 0xdc2626,
  },
  pickup: {
    type: 'pickup',
    name: 'Caminhonete',
    maxSpeed: 10.6,
    accel: 8.2,
    turnSpeed: 2.4,
    maxHp: 560,
    length: 4.4,
    width: 2.0,
    primaryColor: 0x365314,
  },
};

export type MsiResolutionId = 'auto' | 'msi_fhd' | 'msi_qhd' | 'msi_hd_plus' | 'msi_hd';

export interface MsiResolutionPreset {
  id: MsiResolutionId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  dpiLabel: string;
}

export const MSI5_RESOLUTIONS: MsiResolutionPreset[] = [
  { id: 'msi_fhd', label: 'MSI 5 · 1920×1080 (FHD)', shortLabel: '1080p FHD', width: 1920, height: 1080, dpiLabel: '320 DPI' },
  { id: 'msi_qhd', label: 'MSI 5 · 2560×1440 (2K QHD)', shortLabel: '1440p QHD', width: 2560, height: 1440, dpiLabel: '480 DPI' },
  { id: 'msi_hd_plus', label: 'MSI 5 · 1600×900 (HD+)', shortLabel: '900p HD+', width: 1600, height: 900, dpiLabel: '240 DPI' },
  { id: 'msi_hd', label: 'MSI 5 · 1280×720 (HD)', shortLabel: '720p HD', width: 1280, height: 720, dpiLabel: '240 DPI' },
  { id: 'auto', label: 'Tela Cheia Responsiva', shortLabel: 'Auto', width: 0, height: 0, dpiLabel: 'Nativo' },
];

export type GraphicsQuality = 'realistic' | 'ultra' | 'high' | 'medium' | 'low';
export type ControlScheme = 'emulator' | 'mobile';
export type TargetFps = 60 | 120 | 200 | 240;

export interface FpsPreset {
  value: TargetFps;
  label: string;
  tag: string;
}

export const FPS_PRESETS: FpsPreset[] = [
  { value: 60, label: '60 FPS', tag: 'Padrão' },
  { value: 120, label: '120 FPS', tag: 'Fluido' },
  { value: 200, label: '200 FPS', tag: 'Competitivo' },
  { value: 240, label: '240+ FPS', tag: 'Máximo' },
];

export interface WeaponSlotState {
  weaponId: WeaponId;
  ammo: number;
  reserve: number;
}

export type HelmetStyle = 'tactical_nvg' | 'dual_nvg' | 'comms_cap' | 'heavy_visor';
export type MaskStyle = 'v_respirator' | 'full_balaclava' | 'open_jaw';
export type BackpackStyle = 'assault' | 'radio' | 'compact' | 'none';
export type WeaponFinish =
  | 'classic'
  | 'gold'
  | 'cobalt'
  | 'crimson'
  | 'arctic'
  | 'emerald'
  | 'cyber'
  | 'crystal'
  | 'ruptura_violet'
  | 'ruptura_cyan';
export type BarricadeSkinId =
  | 'apex_ice'
  | 'ruby_ice'
  | 'gold_ice'
  | 'obsidian_ice'
  | 'crystal_ice'
  | 'ruptura_ice'
  | 'mestre_ice';
// Skin de paraquedas (Passe Ruptura: Paraquedas Mestre, nível 25).
export type ParachuteSkinId = 'classic' | 'mestre';
// Tema do personagem (Passe Ruptura: Personagem Mestre, nível 30) —
// 'mestre' aplica o visual Mestre (emblema TOPOX no peito +
// botas pretas de sola vermelha) no personagem humano escolhido —
// desde 11/12/2026 NÃO troca mais para o Rogue (removido do Operador).
export type OutfitTheme = 'default' | 'mestre';
export type VictoryEmoteId = 'champion' | 'dance' | 'salute';
export type ScopeId =
  | 'scope_1x'
  | 'red_dot'
  | 'scope_2x'
  | 'scope_3x'
  | 'scope_4x'
  | 'scope_5x'
  | 'scope_6x'
  | 'scope_thermal'
  | 'scope_awm';
export type DropPhase = 'plane' | 'skydive' | 'parachute' | 'landed';

// Modos de equipe (2026-12-09, GitHub: surviv-io-clone Solo/Duo/Trio/Squad
// + overrun 2v2v2v2/4v4): o modo e um pacote de regras - tamanho do time,
// quem pode machucar quem e o que termina a partida — não um jogo separado.
export type TeamMode = 'solo' | 'duo' | 'trio' | 'squad';
// 30 BOTS EM TODOS OS MODOS (2026-12-09): Solo 31 FFA, Dupla 16 times de 2
// (32 jogadores), Trio 10 times de 3 (30 jogadores), Esquadrão 8 times de 4
// (32 jogadores). Vitória = último time em pé.
export const TEAM_MODES: { id: TeamMode; label: string; short: string; size: number; desc: string }[] = [
  { id: 'solo', label: 'Solo', short: 'SOLO', size: 1, desc: 'Você contra 30 bots — 31 jogadores, último em pé vence' },
  { id: 'duo', label: 'Dupla', short: '16×2', size: 2, desc: 'Você + 1 bot · 16 times de 2 (32 jogadores)' },
  { id: 'trio', label: 'Trio', short: '10×3', size: 3, desc: 'Você + 2 bots · 10 times de 3 (30 jogadores)' },
  { id: 'squad', label: 'Esquadrão', short: '8×4', size: 4, desc: 'Você + 3 bots · 8 times de 4 (32 jogadores)' },
];
export const TEAM_MODE_SIZE: Record<TeamMode, number> = { solo: 1, duo: 2, trio: 3, squad: 4 };
export type MapId = 'ilha_aurora' | 'canyon_rubro';

export interface MapInfo {
  id: MapId;
  name: string;
  subtitle: string;
  badge: string;
  description: string;
  accentHex: string;
}

export const MAP_ORDER: MapId[] = ['ilha_aurora', 'canyon_rubro'];

export const MAPS: Record<MapId, MapInfo> = {
  ilha_aurora: {
    id: 'ilha_aurora',
    name: 'Ilha Aurora',
    subtitle: 'Costa Tropical · 7 Compostos',
    badge: 'Clássico',
    description: 'Ilha costeira verdejante com vilas, torres de rádio, estradas asfaltadas e praias abertas.',
    accentHex: '#10b981',
  },
  canyon_rubro: {
    id: 'canyon_rubro',
    name: 'Cânion Rubro',
    subtitle: 'Deserto & Oásis · 7 Bases',
    badge: 'NOVO MAPA',
    description: 'Desfiladeiro de arenito vermelho, platôs elevados, canal de oásis central, refinaria e forte militar.',
    accentHex: '#f97316',
  },
};

export interface ScopeSpec {
  id: ScopeId;
  name: string;
  shortLabel: string;
  zoomLabel: string;
  adsFov: number;
  sensMultiplier: number;
  accentHex: string;
  description: string;
}

export const SCOPE_ORDER: ScopeId[] = [
  'scope_1x',
  'red_dot',
  'scope_2x',
  'scope_3x',
  'scope_4x',
  'scope_5x',
  'scope_6x',
  'scope_thermal',
  'scope_awm',
];

export const SCOPES: Record<ScopeId, ScopeSpec> = {
  scope_1x: {
    id: 'scope_1x',
    name: 'Mira 1x Leve',
    shortLabel: 'Mira 1x',
    zoomLabel: '1.0x',
    adsFov: 58,
    sensMultiplier: 0.85,
    accentHex: '#f8fafc',
    description: 'Lente 1x leve sem zoom, mira rápida de perto com visor aberto.',
  },
  red_dot: {
    id: 'red_dot',
    name: 'Red Dot Holográfica',
    shortLabel: 'Red Dot',
    zoomLabel: '1.3x',
    adsFov: 52,
    sensMultiplier: 0.72,
    accentHex: '#ef4444',
    description: 'Moldura aberta octogonal com ponto laser vermelho e aura de calor em curta distância.',
  },
  scope_2x: {
    id: 'scope_2x',
    name: 'Mira 2x Ciano Tática',
    shortLabel: 'Mira 2x',
    zoomLabel: '2.0x',
    adsFov: 38,
    sensMultiplier: 0.56,
    accentHex: '#22d3ee',
    description: 'Tubo cilíndrico com torre de ajuste superior e retículo circular ciano brilhante.',
  },
  scope_3x: {
    id: 'scope_3x',
    name: 'Mira 3x Caçadora',
    shortLabel: 'Mira 3x',
    zoomLabel: '3.0x',
    adsFov: 30,
    sensMultiplier: 0.45,
    accentHex: '#22c55e',
    description: 'Luneta 3x com retículo verde em cruz e torres de ajuste laterais.',
  },
  scope_4x: {
    id: 'scope_4x',
    name: 'Mira 4x Mil-Dot Sniper',
    shortLabel: 'Mira 4x',
    zoomLabel: '4.0x',
    adsFov: 25,
    sensMultiplier: 0.38,
    accentHex: '#f59e0b',
    description: 'Luneta de precisão com torres duplas, régua Mil-Dot graduada e marcador de distância.',
  },
  scope_5x: {
    id: 'scope_5x',
    name: 'Mira 5x Dourada',
    shortLabel: 'Mira 5x',
    zoomLabel: '5.0x',
    adsFov: 21,
    sensMultiplier: 0.32,
    accentHex: '#eab308',
    description: 'Luneta 5x de longo alcance com retículo dourado Mil-Dot e lente grande.',
  },
  scope_6x: {
    id: 'scope_6x',
    name: 'Mira 6x Precisão',
    shortLabel: 'Mira 6x',
    zoomLabel: '6.0x',
    adsFov: 18,
    sensMultiplier: 0.28,
    accentHex: '#a855f7',
    description: 'Óptica 6x de precisão com zoom forte e retículo violeta graduado.',
  },
  scope_thermal: {
    id: 'scope_thermal',
    name: 'Mira 6x Térmica Ruptura',
    shortLabel: '6x Térmica',
    zoomLabel: '6.0x',
    adsFov: 18,
    sensMultiplier: 0.28,
    accentHex: '#a855f7',
    description: 'Óptica digital Ruptura com telemetria ao vivo, trava térmica de alvo e alcance estendido.',
  },
  scope_awm: {
    id: 'scope_awm',
    name: 'Mira AWM 8x',
    shortLabel: 'Mira AWM',
    zoomLabel: '8.0x',
    adsFov: 13,
    sensMultiplier: 0.22,
    accentHex: '#ef4444',
    description: 'Luneta 8x da AWM com tubo longo, para-sol e retículo vermelho de precisão extrema.',
  },
};

export interface CharacterAppearance {
  helmetStyle: HelmetStyle;
  helmetColor: string;
  visorColor: string;
  maskStyle: MaskStyle;
  scarfColor: string;
  suitColor: string;
  vestColor: string;
  gloveColor: string;
  backpackStyle: BackpackStyle;
  holsters: boolean;
  weaponFinish: WeaponFinish;
  previewWeapon: WeaponId;
  barricadeSkin: BarricadeSkinId;
  parachuteSkin: ParachuteSkinId;
  outfitTheme: OutfitTheme;
  scopeId?: ScopeId;
  /** Selo no peito do Rogue (ex.: 'apex_text' = "TOPOX" da Blusa
   *  TOPOX, recompensa da Ranqueada). Opcional: não quebra saves. */
  chestBadge?: 'apex_text';
  /** Modelo 3D do personagem (2026-12-09, designs do GitHub, CC0;
   *  2026-12-10, vinish.dev, CC BY 4.0 — ver models.ts para fonte/
   *  licença): 'paratrooper' = Paraquedista vinish (PADRÃO desde
   *  10/12/2026, escolha do Gilberto na prévia); 'medic' = Médica de
   *  Combate vinish; 'infantry' = Soldado de Infantaria vinish
   *  (enviado pelo Gilberto em 10/12/2026). Desde 11/12/2026 SÓ
   *  esses 3 podem ser escolhidos no Operador (pedido do Gilberto):
   *  'human' (Soldado Mixamo), 'rogue' (Rogue de capuz KayKit),
   *  'barbarian' (Bárbaro KayKit) e 'mage' (Mago KayKit) saíram da
   *  lista — os ids continuam no tipo/registro por compatibilidade,
   *  mas ninguém mais usa. Opcional: saves antigos sem o campo caem
   *  no padrão (Paraquedista). Bots usam um dos 3 humanos. */
  characterGlb?: CharacterGlbId;
}

/** IDs dos modelos 3D de personagem (ver models.ts para fonte/licença). */
export type CharacterGlbId = 'rogue' | 'barbarian' | 'mage' | 'human' | 'paratrooper' | 'medic' | 'infantry';

/** Personagens que o jogador pode escolher no Operador (2026-12-11,
 *  pedido do Gilberto): só os 3 humanos realistas. Rogue, Soldado
 *  (Mixamo), Bárbaro e Mago saíram da lista — os arquivos GLB deles
 *  continuam no jogo, mas ninguém mais usa. */
export const PLAYABLE_CHARACTER_GLBS: readonly CharacterGlbId[] = [
  'paratrooper',
  'medic',
  'infantry',
] as const;

/** Migra uma seleção salva: id removido (ou ausente) vira Paraquedista. */
export function normalizeCharacterGlb(id?: CharacterGlbId | null): CharacterGlbId {
  return id === 'paratrooper' || id === 'medic' || id === 'infantry' ? id : 'paratrooper';
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  // Operador padrão escuro (2026-12-09, referência do Gilberto): moletom
  // preto, boné, máscara e detalhe verde — vale para o procedural quando
  // o Rogue GLB não carregou e para bots sem skin.
  helmetStyle: 'comms_cap',
  helmetColor: '#17181c',
  visorColor: '#22c55e',
  maskStyle: 'full_balaclava',
  scarfColor: '#22c55e',
  suitColor: '#17181c',
  vestColor: '#1f2937',
  gloveColor: '#111827',
  backpackStyle: 'assault',
  holsters: true,
  weaponFinish: 'classic',
  previewWeapon: 'm416',
  barricadeSkin: 'apex_ice',
  parachuteSkin: 'classic',
  outfitTheme: 'default',
  scopeId: 'red_dot',
  // Personagem padrão: Paraquedista (vinish.dev, CC BY 4.0) — escolha do
  // Gilberto na prévia em 10/12/2026. Saves antigos sem o campo caem aqui.
  characterGlb: 'paratrooper',
};

export type EvoShieldTier = 1 | 2 | 3 | 4;

export interface EvoShieldSpec {
  tier: EvoShieldTier;
  name: string;
  maxArmor: number;
  minDamage: number;
  hex: string;
}

export const EVO_SHIELD_TIERS: EvoShieldSpec[] = [
  { tier: 1, name: 'Comum', maxArmor: 50, minDamage: 0, hex: '#94a3b8' },
  { tier: 2, name: 'Raro', maxArmor: 75, minDamage: 120, hex: '#38bdf8' },
  { tier: 3, name: 'Épico', maxArmor: 100, minDamage: 280, hex: '#a855f7' },
  { tier: 4, name: 'Mítico', maxArmor: 125, minDamage: 500, hex: '#f43f5e' },
];

// Proteção real (não só visual): colete reduz dano no corpo,
// capacete reduz o bônus de headshot. Nível 0 = sem proteção.
// Escudo EVO (armor) absorve o dano antes do HP.
export const VEST_DAMAGE_REDUCTION = [0, 0.15, 0.25, 0.35];
export const HELMET_HEADSHOT_REDUCTION = [0, 0.2, 0.35, 0.5];

export function getEvoShieldSpec(damageDealt: number): EvoShieldSpec {
  let current = EVO_SHIELD_TIERS[0];
  for (const spec of EVO_SHIELD_TIERS) {
    if (damageDealt >= spec.minDamage) current = spec;
  }
  return current;
}

export interface PlayerNetState {
  id: string;
  name: string;
  isBot: boolean;
  alive: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorPlates: number;
  evoTier: EvoShieldTier;
  vestLevel: number; // 0 = sem colete, 1/2/3 = reduz dano no corpo
  helmetLevel: number; // 0 = sem capacete, 1/2/3 = reduz dano de headshot
  damageDealt: number;
  crouching: boolean;
  sliding?: boolean;
  sprinting: boolean;
  inVehicleId: string | null;
  activeSlot: number;
  weapons: WeaponSlotState[];
  medkits: number;
  barricades: number;
  fragGrenades: number;
  smokeGrenades: number;
  uavCharges: number;
  uavUntil: number;
  kills: number;
  streak: number;
  reloadingUntil: number;
  teamId?: string | null;
  clanId?: string | null;
  clanName?: string;
  clanTag?: string;
  clanColor?: string;
  dropPhase?: DropPhase;
  appearance: CharacterAppearance;
}

export interface VehicleNetState {
  id: string;
  type: VehicleType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  hp: number;
  maxHp: number;
  driverId: string | null;
  submerged?: boolean;
}

export interface HelicopterState {
  id: string;
  kind?: 'plane' | 'supply'; // 'plane' = avião da queda inicial; 'supply' = avião do airdrop
  x: number;
  y: number;
  z: number;
  yaw: number;
  dropX: number;
  dropZ: number;
  dropped: boolean;
}

export interface AirdropState {
  id: string;
  x: number;
  y: number;
  z: number;
  landed: boolean;
  opened: boolean;
  createdAt: number;
  lootLabel: string;
}

export interface BarricadeState {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  skin: BarricadeSkinId;
  createdAt: number;
}

export type CallType = 'enemy' | 'cover' | 'vehicle' | 'zone' | 'loot';

export interface CalloutEvent {
  id: string;
  senderId: string;
  senderName: string;
  senderClanTag?: string;
  senderClanColor?: string;
  callType: CallType;
  text: string;
  x: number;
  y: number;
  z: number;
  expiresAt: number;
}

export type LootKind =
  | 'weapon'
  | 'medkit'
  | 'armor'
  | 'vest'
  | 'helmet'
  | 'ammo'
  | 'gelo'
  | 'frag'
  | 'smoke'
  | 'uav'
  | 'scope'
  | 'deathbox';

export interface LootItemState {
  id: string;
  kind: LootKind;
  weaponId?: WeaponId;
  scopeId?: ScopeId; // mira equipável (kind 'scope')
  level?: number; // nível do colete/capacete (1/2/3)
  x: number;
  y: number;
  z: number;
  label: string;
}

export type GrenadeKind = 'frag' | 'smoke';

export interface GrenadeNetState {
  id: string;
  kind: GrenadeKind;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  detonateAt: number;
}

export interface SmokeCloudState {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  createdAt: number;
  expiresAt: number;
}

export interface ExplosionEvent {
  id: string;
  kind: 'frag' | 'artillery' | 'smoke_pop';
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface RedZoneState {
  id: string;
  x: number;
  z: number;
  radius: number;
  phase: 'warning' | 'bombing';
  secondsLeft: number;
}

export interface ZoneState {
  phase: number;
  centerX: number;
  centerZ: number;
  radius: number;
  targetCenterX: number;
  targetCenterZ: number;
  targetRadius: number;
  nextShrinkIn: number;
  shrinking: boolean;
  damagePerSec: number;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  killerClanTag?: string;
  killerClanColor?: string;
  victim: string;
  victimClanTag?: string;
  victimClanColor?: string;
  weapon: string;
  timestamp: number;
  headshot?: boolean;
  distance?: number;
  streak?: number;
  multiKill?: number;
  firstBlood?: boolean;
}

export type KillEffectStyle = 'imperial' | 'rubro' | 'cristal' | 'fenix';

export interface KillEffectStyleSpec {
  id: KillEffectStyle;
  name: string;
  subtitle: string;
  primaryHex: string;
  secondaryHex: string;
  headshotHex: string;
}

export const KILL_EFFECT_STYLES: KillEffectStyleSpec[] = [
  {
    id: 'imperial',
    name: 'Imperial',
    subtitle: 'Crânio dourado com asas',
    primaryHex: '#f59e0b',
    secondaryHex: '#fde68a',
    headshotHex: '#ef4444',
  },
  {
    id: 'rubro',
    name: 'Fúria Rubra',
    subtitle: 'Clássico modificado',
    primaryHex: '#f43f5e',
    secondaryHex: '#fda4af',
    headshotHex: '#ff1e42',
  },
  {
    id: 'cristal',
    name: 'Ciber Cristal',
    subtitle: 'Prisma glacial néon',
    primaryHex: '#22d3ee',
    secondaryHex: '#bae6fd',
    headshotHex: '#fb7185',
  },
  {
    id: 'fenix',
    name: 'Fênix Solar',
    subtitle: 'Elmo esmeralda e ouro',
    primaryHex: '#10b981',
    secondaryHex: '#fcd34d',
    headshotHex: '#f97316',
  },
];

export type WeatherType = 'clear' | 'rain' | 'fog' | 'sandstorm';

export interface WeatherState {
  type: WeatherType;
  intensity: number;
  nextChangeIn: number;
  locked?: boolean;
}

export interface ShotEvent {
  id: string;
  shooterId: string;
  weaponId: WeaponId;
  originX: number;
  originY: number;
  originZ: number;
  hitX: number;
  hitY: number;
  hitZ: number;
  hitPlayerId?: string;
  hitBarricadeId?: string;
  hitWall?: boolean;
}

export interface MatchSnapshot {
  tick: number;
  roomId: string;
  mapId: MapId;
  teamMode?: TeamMode;
  phase: 'active' | 'finished';
  winnerName: string | null;
  winnerClanTag?: string;
  winnerClanColor?: string;
  aliveCount: number;
  totalCount: number;
  players: PlayerNetState[];
  vehicles: VehicleNetState[];
  barricades: BarricadeState[];
  // O servidor só manda o loot quando ele muda (otimização 2026-12-08):
  // sem mudança, o cliente mantém a lista que já tem.
  loot?: LootItemState[];
  helicopter: HelicopterState | null;
  airdrops: AirdropState[];
  grenades: GrenadeNetState[];
  smokeClouds: SmokeCloudState[];
  explosions: ExplosionEvent[];
  redZone: RedZoneState | null;
  zone: ZoneState;
  weather: WeatherState;
  killFeed: KillFeedEntry[];
  shots: ShotEvent[];
  calls: CalloutEvent[];
}

export type LobbyPlayerStatus = 'lobby' | 'in_match';

export type ClanMemberRole = 'leader' | 'member';

export const MAX_CLAN_MEMBERS = 12;

export const CLAN_COLORS: { label: string; hex: string }[] = [
  { label: 'Ouro', hex: '#f59e0b' },
  { label: 'Ciano', hex: '#22d3ee' },
  { label: 'Rubi', hex: '#f43f5e' },
  { label: 'Esmeralda', hex: '#10b981' },
  { label: 'Violeta', hex: '#a855f7' },
  { label: 'Laranja', hex: '#fb923c' },
];

export interface ClanMember {
  uid: string;
  name: string;
  role: ClanMemberRole;
  joinedAt: number;
  online: boolean;
  status: LobbyPlayerStatus | 'offline';
  helmetColor: string;
  suitColor: string;
}

export interface ClanState {
  id: string;
  name: string;
  tag: string;
  color: string;
  leaderUid: string;
  createdAt: number;
  members: ClanMember[];
}

export interface ClanInvite {
  id: string;
  clanId: string;
  clanName: string;
  clanTag: string;
  clanColor: string;
  fromUid: string;
  fromName: string;
  memberCount: number;
  createdAt: number;
}

export function formatNameWithClan(name: string, clanTag?: string | null): string {
  const cleanTag = (clanTag || '').trim();
  return cleanTag ? `[${cleanTag}] ${name}` : name;
}

export interface OnlinePlayerInfo {
  uid: string;
  name: string;
  status: LobbyPlayerStatus;
  roomId: string;
  squadId: string | null;
  helmetColor: string;
  suitColor: string;
  clanId?: string | null;
  clanName?: string | null;
  clanTag?: string | null;
  clanColor?: string | null;
}

export interface SquadMember {
  uid: string;
  name: string;
  ready: boolean;
  isLeader: boolean;
  helmetColor: string;
  suitColor: string;
  clanTag?: string | null;
  clanColor?: string | null;
}

export interface SquadState {
  id: string;
  leaderUid: string;
  roomId: string;
  mapId: MapId;
  members: SquadMember[];
}

export interface SquadInvite {
  id: string;
  squadId: string;
  fromUid: string;
  fromName: string;
  roomId: string;
  memberCount: number;
  createdAt: number;
}

export type ClientMessage =
  | {
      type: 'lobby_register';
      uid: string;
      name: string;
      status: LobbyPlayerStatus;
      roomId: string;
      mapId?: MapId;
      helmetColor: string;
      suitColor: string;
    }
  | {
      type: 'lobby_invite';
      targetUid: string;
      roomId: string;
    }
  | {
      type: 'lobby_invite_respond';
      inviteId: string;
      accept: boolean;
    }
  | {
      type: 'lobby_squad_leave';
    }
  | {
      type: 'lobby_squad_kick';
      targetUid: string;
    }
  | {
      type: 'lobby_squad_ready';
      ready: boolean;
    }
  | {
      type: 'lobby_squad_room';
      roomId: string;
    }
  | {
      type: 'lobby_squad_map';
      mapId: MapId;
    }
  | {
      type: 'lobby_squad_launch';
    }
  | {
      type: 'clan_create';
      name: string;
      tag: string;
      color: string;
    }
  | {
      type: 'clan_invite';
      targetUid: string;
    }
  | {
      type: 'clan_invite_respond';
      inviteId: string;
      accept: boolean;
    }
  | {
      type: 'clan_leave';
    }
  | {
      type: 'clan_kick';
      targetUid: string;
    }
  | {
      type: 'clan_disband';
    }
  | {
      type: 'join';
      name: string;
      roomId: string;
      mapId?: MapId;
      uid?: string;
      teamId?: string | null;
      teamMode?: TeamMode;
      appearance?: CharacterAppearance;
    }
  | {
      type: 'state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      vx: number;
      vz: number;
      crouching: boolean;
      sliding?: boolean;
      sprinting: boolean;
      activeSlot: number;
      dropPhase?: DropPhase;
    }
  | {
      type: 'shoot';
      originX: number;
      originY: number;
      originZ: number;
      dirX: number;
      dirY: number;
      dirZ: number;
      weaponId: WeaponId;
    }
  | {
      type: 'jump_from_plane';
    }
  | {
      type: 'reload';
    }
  | {
      type: 'switch_slot';
      slot: number;
    }
  | {
      type: 'swap_slots';
    }
  | {
      type: 'use_medkit';
    }
  | {
      type: 'use_armor_plate';
    }
  | {
      type: 'throw_grenade';
      kind: GrenadeKind;
      originX: number;
      originY: number;
      originZ: number;
      dirX: number;
      dirY: number;
      dirZ: number;
    }
  | {
      type: 'activate_uav';
    }
  | {
      type: 'jump_pad_launch';
      padId: string;
    }
  | {
      type: 'deploy_barricade';
      x: number;
      z: number;
      yaw: number;
      skin?: BarricadeSkinId;
    }
  | {
      type: 'tactical_call';
      callType: CallType;
      text: string;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'voice_state';
      talking: boolean;
      micEnabled: boolean;
    }
  | {
      type: 'rtc_signal';
      targetId: string;
      signal: {
        sdp?: { type: string; sdp?: string };
        candidate?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
      };
    }
  | {
      type: 'loot';
      lootId: string;
    }
  | {
      type: 'loot_airdrop';
      airdropId: string;
    }
  | {
      type: 'vehicle_toggle';
      vehicleId?: string;
    }
  | {
      type: 'vehicle_drive';
      vehicleId: string;
      throttle: number;
      steer: number;
      brake: boolean;
    }
  | {
      type: 'set_weather';
      weather: WeatherType | 'dynamic';
    }
  | {
      type: 'respawn_match';
    };

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      roomId: string;
      mapId: MapId;
      snapshot: MatchSnapshot;
      peerIds: string[];
    }
  | {
      type: 'snapshot';
      snapshot: MatchSnapshot;
    }
  | {
      type: 'hit_confirm';
      damage: number;
      killed: boolean;
      victimName: string;
      victimClanTag?: string;
      victimClanColor?: string;
      weaponName?: string;
      headshot?: boolean;
      distance?: number;
      streak?: number;
      multiKill?: number;
      totalKills?: number;
      firstBlood?: boolean;
      shieldBreak?: boolean;
      armorAbsorbed?: number;
      hitX?: number;
      hitY?: number;
      hitZ?: number;
      coinsEarned?: number;
      crystalsEarned?: number;
    }
  | {
      type: 'damaged';
      amount: number;
      fromX: number;
      fromZ: number;
    }
  | {
      type: 'call_event';
      call: CalloutEvent;
    }
  | {
      type: 'voice_peers';
      talkingIds: string[];
      activePeerIds: string[];
    }
  | {
      type: 'rtc_signal';
      fromId: string;
      fromName: string;
      signal: {
        sdp?: { type: string; sdp?: string };
        candidate?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
      };
    }
  | {
      type: 'match_reward';
      coinsEarned: number;
      crystalsEarned?: number;
      reason: string;
    }
  | {
      type: 'airdrop_reward';
      crystalsEarned: number;
      weaponName: string;
    }
  | {
      type: 'ranked_result';
      placement: number;
      totalPlayers: number;
      kills: number;
      win: boolean;
      teamMode: string;
      pointsDelta: number;
      placementPoints: number;
      killPoints: number;
      winBonus: number;
    }
  | {
      type: 'evo_upgrade';
      tier: EvoShieldTier;
      tierName: string;
      maxArmor: number;
      hex: string;
    }
  | {
      type: 'uav_pulse';
      ownerId: string;
      x: number;
      z: number;
      expiresAt: number;
    }
  | {
      type: 'lobby_state';
      selfUid: string;
      onlinePlayers: OnlinePlayerInfo[];
      squad: SquadState | null;
      incomingInvites: SquadInvite[];
      clan: ClanState | null;
      incomingClanInvites: ClanInvite[];
      notice?: string;
    }
  | {
      type: 'lobby_error';
      message: string;
    }
  | {
      type: 'squad_launch';
      roomId: string;
      squadId: string;
      mapId: MapId;
    }
  | {
      type: 'banned';
      reason: string;
      bannedName?: string;
    };
