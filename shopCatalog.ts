import type {
  BackpackStyle,
  BarricadeSkinId,
  CharacterAppearance,
  HelmetStyle,
  MaskStyle,
  WeaponFinish,
} from './protocol.ts';
import {
  DEFAULT_MISSION_PROGRESS,
  MISSION_DEFINITIONS,
  type MissionProgressMap,
} from './battlePass.ts';

export type ShopCategory = 'roupas' | 'skins' | 'barricadas';

export type ShopCurrency = 'coins' | 'crystals';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  price: number;
  currency?: ShopCurrency;
  previewHex: string;
  accentHex?: string;
  patch: Partial<CharacterAppearance>;
  /** Patente mínima da Ranqueada para comprar/equipar (ex.: 'Mestre').
   *  Itens com rankRequired NÃO podem ser comprados antes de alcançar a
   *  patente — é o caso da Blusa TOPOX. */
  rankRequired?: string;
  rankRequiredPoints?: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  // --- ROUPAS & EQUIPAMENTOS ---
  // --- BLUSA TOPOX — recompensa da Ranqueada TOPOX (Mestre)
  // Camisa de time PRETA COM VERMELHO, manga curta, sem capuz, igual à
  // imagem de referência do Gilberto (2026-12-09): listras de garra
  // vermelhas, emblema do "A" com asas/chamas e a palavra MESTRE no peito
  // (o nome é MESTRE, em português). Desbloqueia GRÁTIS ao
  // alcançar a patente Mestre (1500 PR, Temporada 01) — não é vendida por
  // Ouro nem por Dimas. O desenho do peito vai no personagem pelo selo
  // (chestBadge: 'apex_text'); o traje preto/vermelho vale no personagem
  // procedural (o capuz do Rogue é parte do modelo GLB e não sai).
  {
    id: 'outfit_apex_master',
    category: 'roupas',
    name: 'Blusa TOPOX',
    description: 'Recompensa da Ranqueada TOPOX: desbloqueia grátis ao alcançar a patente Mestre (1500 PR). Camisa de time preta com vermelho, manga curta, sem capuz — listras de garra, emblema do "A" com asas e MESTRE no peito.',
    price: 0,
    previewHex: '#dc2626',
    accentHex: '#17181c',
    rankRequired: 'Mestre',
    rankRequiredPoints: 1500,
    patch: {
      helmetStyle: 'comms_cap',
      helmetColor: '#17181c',
      visorColor: '#dc2626',
      maskStyle: 'full_balaclava',
      scarfColor: '#dc2626',
      suitColor: '#17181c',
      vestColor: '#dc2626',
      gloveColor: '#111827',
      backpackStyle: 'assault',
      chestBadge: 'apex_text',
    },
  },
  {
    id: 'outfit_default',
    category: 'roupas',
    name: 'Operador Deserto',
    description: 'Uniforme padrão do TOPOX com colete âmbar.',
    price: 0,
    previewHex: '#baa382',
    accentHex: '#c4832b',
    patch: {
      helmetStyle: 'tactical_nvg',
      helmetColor: '#d6c4a0',
      visorColor: '#1a3b5c',
      maskStyle: 'v_respirator',
      scarfColor: '#d94e28',
      suitColor: '#baa382',
      vestColor: '#c4832b',
      gloveColor: '#c87d2e',
      backpackStyle: 'assault',
    },
  },
  {
    id: 'outfit_apex_crystal',
    category: 'roupas',
    name: 'Guardião Cristalino',
    description: 'Exclusivo Diamantes: armadura ártica ciano-obsidiana com visor prismático.',
    price: 90,
    currency: 'crystals',
    previewHex: '#0f172a',
    accentHex: '#22d3ee',
    patch: {
      helmetStyle: 'heavy_visor',
      helmetColor: '#1e242b',
      visorColor: '#0284c7',
      maskStyle: 'full_balaclava',
      scarfColor: '#0284c7',
      suitColor: '#1e3a5f',
      vestColor: '#1a1e24',
      gloveColor: '#cbb692',
      backpackStyle: 'assault',
    },
  },
  {
    id: 'outfit_void_monarch',
    category: 'roupas',
    name: 'Monarca do Vazio',
    description: 'Exclusivo Diamantes: traje lendário com visão noturna dupla e ouro real.',
    price: 160,
    currency: 'crystals',
    previewHex: '#312e81',
    accentHex: '#f59e0b',
    patch: {
      helmetStyle: 'dual_nvg',
      helmetColor: '#1e242b',
      visorColor: '#d97706',
      maskStyle: 'v_respirator',
      scarfColor: '#dc2626',
      suitColor: '#28303b',
      vestColor: '#c4832b',
      gloveColor: '#171717',
      backpackStyle: 'radio',
    },
  },
  {
    id: 'outfit_cyber',
    category: 'roupas',
    name: 'Cyber Neon Tático',
    description: 'Armadura noturna escura com visor ciano e lenço neon.',
    price: 350,
    previewHex: '#1e242b',
    accentHex: '#06b6d4',
    patch: {
      helmetStyle: 'dual_nvg',
      helmetColor: '#1e242b',
      visorColor: '#0284c7',
      maskStyle: 'v_respirator',
      scarfColor: '#f97316',
      suitColor: '#28303b',
      vestColor: '#1a1e24',
      gloveColor: '#c87d2e',
      backpackStyle: 'radio',
    },
  },
  {
    id: 'outfit_arctic',
    category: 'roupas',
    name: 'Fantasma Ártico',
    description: 'Camuflagem branca polar com lente azul glacial.',
    price: 300,
    previewHex: '#e2e8f0',
    accentHex: '#38bdf8',
    patch: {
      helmetStyle: 'heavy_visor',
      helmetColor: '#e2e8f0',
      visorColor: '#0284c7',
      maskStyle: 'full_balaclava',
      scarfColor: '#0284c7',
      suitColor: '#cbd5e1',
      vestColor: '#475569',
      gloveColor: '#171717',
      backpackStyle: 'compact',
    },
  },
  {
    id: 'outfit_crimson',
    category: 'roupas',
    name: 'Fênix Carmesim',
    description: 'Conjunto elite vermelho rubi com viseira dourada.',
    price: 420,
    previewHex: '#991b1b',
    accentHex: '#f59e0b',
    patch: {
      helmetStyle: 'tactical_nvg',
      helmetColor: '#991b1b',
      visorColor: '#d97706',
      maskStyle: 'v_respirator',
      scarfColor: '#dc2626',
      suitColor: '#28303b',
      vestColor: '#881337',
      gloveColor: '#991b1b',
      backpackStyle: 'assault',
    },
  },
  {
    id: 'outfit_jungle',
    category: 'roupas',
    name: 'Comando Selva',
    description: 'Farda verde oliva de reconhecimento com visor esmeralda.',
    price: 250,
    previewHex: '#4a5d46',
    accentHex: '#10b981',
    patch: {
      helmetStyle: 'comms_cap',
      helmetColor: '#4a5d46',
      visorColor: '#059669',
      maskStyle: 'open_jaw',
      scarfColor: '#4d7c0f',
      suitColor: '#3f523a',
      vestColor: '#3b4a36',
      gloveColor: '#171717',
      backpackStyle: 'radio',
    },
  },
  {
    id: 'gear_dual_nvg',
    category: 'roupas',
    name: 'Capacete NVG Duplo',
    description: 'Módulo de visão noturna dupla para qualquer traje.',
    price: 180,
    previewHex: '#475569',
    accentHex: '#38bdf8',
    patch: { helmetStyle: 'dual_nvg' as HelmetStyle },
  },
  {
    id: 'gear_balaclava',
    category: 'roupas',
    name: 'Máscara Balaclava Pro',
    description: 'Proteção facial fechada de operações especiais.',
    price: 150,
    previewHex: '#1f2937',
    accentHex: '#f59e0b',
    patch: { maskStyle: 'full_balaclava' as MaskStyle },
  },
  {
    id: 'gear_radio_pack',
    category: 'roupas',
    name: 'Mochila Rádio Tático',
    description: 'Mochila militar com antena de longa distância.',
    price: 160,
    previewHex: '#3b4a36',
    accentHex: '#22c55e',
    patch: { backpackStyle: 'radio' as BackpackStyle },
  },

  // --- SKINS DE ARMAS ---
  {
    id: 'skin_classic',
    category: 'skins',
    name: 'Preto Tático',
    description: 'Acabamento militar fosco padrão de fábrica.',
    price: 0,
    previewHex: '#26323d',
    accentHex: '#64748b',
    patch: { weaponFinish: 'classic' as WeaponFinish },
  },
  {
    id: 'skin_crystal',
    category: 'skins',
    name: 'Prisma Ápex Ciano',
    description: 'Exclusivo Diamantes: liga escura de alta refletância com núcleo ciano.',
    price: 75,
    currency: 'crystals',
    previewHex: '#0f172a',
    accentHex: '#22d3ee',
    patch: { weaponFinish: 'crystal' as WeaponFinish },
  },
  {
    id: 'skin_gold',
    category: 'skins',
    name: 'Ouro Real',
    description: 'Receptor metálico dourado de alto prestígio.',
    price: 320,
    previewHex: '#d99b26',
    accentHex: '#fef08a',
    patch: { weaponFinish: 'gold' as WeaponFinish },
  },
  {
    id: 'skin_cobalt',
    category: 'skins',
    name: 'Azul Cobalto',
    description: 'Pintura anodizada azul metálico esportivo.',
    price: 200,
    previewHex: '#0284c7',
    accentHex: '#7dd3fc',
    patch: { weaponFinish: 'cobalt' as WeaponFinish },
  },
  {
    id: 'skin_crimson',
    category: 'skins',
    name: 'Carmesim Sangue',
    description: 'Chassi escuro com detalhes em vermelho vivo.',
    price: 240,
    previewHex: '#b91c1c',
    accentHex: '#fca5a5',
    patch: { weaponFinish: 'crimson' as WeaponFinish },
  },
  {
    id: 'skin_arctic',
    category: 'skins',
    name: 'Branco Ártico',
    description: 'Revestimento branco glacial de alta visibilidade.',
    price: 200,
    previewHex: '#e2e8f0',
    accentHex: '#94a3b8',
    patch: { weaponFinish: 'arctic' as WeaponFinish },
  },
  {
    id: 'skin_emerald',
    category: 'skins',
    name: 'Esmeralda Tática',
    description: 'Liga verde esmeralda com brilho metálico.',
    price: 280,
    previewHex: '#059669',
    accentHex: '#6ee7b7',
    patch: { weaponFinish: 'emerald' as WeaponFinish },
  },
  {
    id: 'skin_cyber',
    category: 'skins',
    name: 'Ciber Violeta',
    description: 'Edição futurista roxo neon metálico.',
    price: 360,
    previewHex: '#7c3aed',
    accentHex: '#ddd6fe',
    patch: { weaponFinish: 'cyber' as WeaponFinish },
  },
  {
    id: 'skin_ruptura_violet',
    category: 'skins',
    name: 'Rifle Ruptura Violeta',
    description: 'Skin mítica do Passe Ruptura em obsidiana e roxo neon — agora também na Loja.',
    price: 400,
    currency: 'crystals',
    previewHex: '#140d26',
    accentHex: '#a855f7',
    patch: { weaponFinish: 'ruptura_violet' as WeaponFinish },
  },

  // --- BARRICADAS DE GELO (COM TEXTURA TOPOX) ---
  {
    id: 'gelo_apex',
    category: 'barricadas',
    name: 'Gelo TOPOX',
    description: 'Barricada de gelo azul cristalino com selo TOPOX.',
    price: 0,
    previewHex: '#38bdf8',
    accentHex: '#e0f2fe',
    patch: { barricadeSkin: 'apex_ice' as BarricadeSkinId },
  },
  {
    id: 'gelo_crystal',
    category: 'barricadas',
    name: 'Gelo Prisma Ápex',
    description: 'Exclusivo Diamantes: muralha cristalizada turquesa com brilho neon.',
    price: 70,
    currency: 'crystals',
    previewHex: '#06b6d4',
    accentHex: '#cffafe',
    patch: { barricadeSkin: 'crystal_ice' as BarricadeSkinId },
  },
  {
    id: 'gelo_ruby',
    category: 'barricadas',
    name: 'Gelo Rubi APEX',
    description: 'Barricada vermelha flamejante estampada TOPOX.',
    price: 220,
    previewHex: '#ef4444',
    accentHex: '#fecaca',
    patch: { barricadeSkin: 'ruby_ice' as BarricadeSkinId },
  },
  {
    id: 'gelo_gold',
    category: 'barricadas',
    name: 'Gelo Ouro APEX',
    description: 'Escudo de gelo dourado campeão com emblema TOPOX.',
    price: 340,
    previewHex: '#f59e0b',
    accentHex: '#fef08a',
    patch: { barricadeSkin: 'gold_ice' as BarricadeSkinId },
  },
  {
    id: 'gelo_obsidian',
    category: 'barricadas',
    name: 'Gelo Obsidiana APEX',
    description: 'Muralha violeta escura reforçada com logo TOPOX.',
    price: 380,
    previewHex: '#8b5cf6',
    accentHex: '#c4b5fd',
    patch: { barricadeSkin: 'obsidian_ice' as BarricadeSkinId },
  },
];

export interface PlayerStoreProfile {
  coins: number;
  crystals: number;
  lastCrystalClaimDay: string;
  unlockedIds: string[];
  totalKills: number;
  totalWins: number;
  passXp: number;
  passPremium: boolean;
  claimedFreeLevels: number[];
  claimedPremiumLevels: number[];
  dailyMissionProgress: MissionProgressMap;
  seasonMissionProgress: MissionProgressMap;
  claimedMissionIds: string[];
  lastMissionResetDay: string;
  /** Ranqueada (Temporada 01, contra bots): pontos guardados no navegador. */
  rankedPoints: number;
  rankedMatches: number;
  rankedWins: number;
  /** Melhor patente já alcançada (rótulo, ex.: "Mestre"). */
  rankedBestTier: string;
}

export const STORE_STORAGE_KEY = 'apex_drop_br_store_v1';

export const DEFAULT_STORE_PROFILE: PlayerStoreProfile = {
  coins: 450,
  crystals: 120,
  lastCrystalClaimDay: '',
  unlockedIds: ['outfit_default', 'skin_classic', 'gelo_apex'],
  totalKills: 0,
  totalWins: 0,
  passXp: 0,
  passPremium: false,
  claimedFreeLevels: [],
  claimedPremiumLevels: [],
  dailyMissionProgress: { ...DEFAULT_MISSION_PROGRESS },
  seasonMissionProgress: { ...DEFAULT_MISSION_PROGRESS },
  claimedMissionIds: [],
  lastMissionResetDay: '',
  rankedPoints: 0,
  rankedMatches: 0,
  rankedWins: 0,
  rankedBestTier: 'Bronze I',
};

export function todayDayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function sanitizeMissionMap(raw: unknown): MissionProgressMap {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Partial<MissionProgressMap>;
  return {
    daily_login: 1,
    matches: typeof rec.matches === 'number' && Number.isFinite(rec.matches) ? Math.max(0, rec.matches) : 0,
    kills: typeof rec.kills === 'number' && Number.isFinite(rec.kills) ? Math.max(0, rec.kills) : 0,
    headshots: typeof rec.headshots === 'number' && Number.isFinite(rec.headshots) ? Math.max(0, rec.headshots) : 0,
    airdrops: typeof rec.airdrops === 'number' && Number.isFinite(rec.airdrops) ? Math.max(0, rec.airdrops) : 0,
    barricades: typeof rec.barricades === 'number' && Number.isFinite(rec.barricades) ? Math.max(0, rec.barricades) : 0,
    wins: typeof rec.wins === 'number' && Number.isFinite(rec.wins) ? Math.max(0, rec.wins) : 0,
  };
}

export function loadStoreProfile(): PlayerStoreProfile {
  const today = todayDayKey();
  try {
    const raw = localStorage.getItem(STORE_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STORE_PROFILE,
        dailyMissionProgress: { ...DEFAULT_MISSION_PROGRESS },
        seasonMissionProgress: { ...DEFAULT_MISSION_PROGRESS },
        lastMissionResetDay: today,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerStoreProfile>;
    const unlocked = new Set<string>([
      ...DEFAULT_STORE_PROFILE.unlockedIds,
      ...(Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : []),
    ]);

    const sameDay = parsed.lastMissionResetDay === today;
    const dailyMissionIds = new Set(
      MISSION_DEFINITIONS.filter((m) => m.scope === 'diaria').map((m) => m.id)
    );
    const rawClaimedMissions = Array.isArray(parsed.claimedMissionIds) ? parsed.claimedMissionIds : [];
    const claimedMissions = sameDay
      ? rawClaimedMissions
      : rawClaimedMissions.filter((id) => !dailyMissionIds.has(id));

    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, parsed.coins) : 450,
      crystals:
        typeof parsed.crystals === 'number' && Number.isFinite(parsed.crystals)
          ? Math.max(0, parsed.crystals)
          : DEFAULT_STORE_PROFILE.crystals,
      lastCrystalClaimDay:
        typeof parsed.lastCrystalClaimDay === 'string' ? parsed.lastCrystalClaimDay : '',
      unlockedIds: Array.from(unlocked),
      totalKills: typeof parsed.totalKills === 'number' ? Math.max(0, parsed.totalKills) : 0,
      totalWins: typeof parsed.totalWins === 'number' ? Math.max(0, parsed.totalWins) : 0,
      passXp: typeof parsed.passXp === 'number' && Number.isFinite(parsed.passXp) ? Math.max(0, parsed.passXp) : 0,
      passPremium: Boolean(parsed.passPremium),
      claimedFreeLevels: Array.isArray(parsed.claimedFreeLevels)
        ? parsed.claimedFreeLevels.filter((n): n is number => typeof n === 'number')
        : [],
      claimedPremiumLevels: Array.isArray(parsed.claimedPremiumLevels)
        ? parsed.claimedPremiumLevels.filter((n): n is number => typeof n === 'number')
        : [],
      dailyMissionProgress: sameDay
        ? sanitizeMissionMap(parsed.dailyMissionProgress)
        : { ...DEFAULT_MISSION_PROGRESS },
      seasonMissionProgress: sanitizeMissionMap(parsed.seasonMissionProgress),
      claimedMissionIds: claimedMissions,
      lastMissionResetDay: today,
      rankedPoints:
        typeof parsed.rankedPoints === 'number' && Number.isFinite(parsed.rankedPoints)
          ? Math.max(0, Math.floor(parsed.rankedPoints))
          : 0,
      rankedMatches:
        typeof parsed.rankedMatches === 'number' && Number.isFinite(parsed.rankedMatches)
          ? Math.max(0, Math.floor(parsed.rankedMatches))
          : 0,
      rankedWins:
        typeof parsed.rankedWins === 'number' && Number.isFinite(parsed.rankedWins)
          ? Math.max(0, Math.floor(parsed.rankedWins))
          : 0,
      rankedBestTier:
        typeof parsed.rankedBestTier === 'string' && parsed.rankedBestTier ? parsed.rankedBestTier : 'Bronze I',
    };
  } catch {
    return {
      ...DEFAULT_STORE_PROFILE,
      dailyMissionProgress: { ...DEFAULT_MISSION_PROGRESS },
      seasonMissionProgress: { ...DEFAULT_MISSION_PROGRESS },
      lastMissionResetDay: today,
    };
  }
}

export function saveStoreProfile(profile: PlayerStoreProfile): void {
  try {
    localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

