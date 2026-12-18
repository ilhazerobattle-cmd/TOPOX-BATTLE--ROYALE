import type { CharacterAppearance, VictoryEmoteId } from './protocol.ts';

export const PASS_SEASON_NAME = 'PASSE RUPTURA';
export const PASS_SEASON_SUBTITLE = 'TEMPORADA 01';
export const PASS_SEASON_DAYS_LEFT = 30;
export const PASS_PRICE_DIAMONDS = 900;
export const LEVEL_BUY_PRICE_DIAMONDS = 100;
export const XP_PER_LEVEL = 1000;
export const MAX_PASS_LEVEL = 30;

export type PassRewardKind =
  | 'coins'
  | 'diamonds'
  | 'cosmetic'
  | 'emote';

export type PassRewardVisual =
  | 'coins'
  | 'diamonds'
  | 'cap'
  | 'outfit_violet'
  | 'outfit_cyan'
  | 'helmet_violet'
  | 'mask'
  | 'backpack'
  | 'gelo_ruptura'
  | 'gelo_mestre'
  | 'paraquedas_mestre'
  | 'personagem_mestre'
  | 'weapon_cyan'
  | 'weapon_violet'
  | 'emote';

export interface PassReward {
  id: string;
  kind: PassRewardKind;
  label: string;
  sublabel: string;
  amount?: number;
  cosmeticId?: string;
  cosmeticPatch?: Partial<CharacterAppearance>;
  emoteId?: VictoryEmoteId;
  visual: PassRewardVisual;
  accentHex: string;
  rarity: 'comum' | 'raro' | 'epico' | 'lendario';
}

export interface PassTier {
  level: number;
  featured?: boolean;
  free: PassReward;
  premium: PassReward;
}

export interface PassCosmeticEntry {
  id: string;
  name: string;
  category: 'roupas' | 'skins' | 'barricadas' | 'emotes';
  description: string;
  previewHex: string;
  accentHex: string;
  patch: Partial<CharacterAppearance>;
}

export const PASS_COSMETICS: PassCosmeticEntry[] = [
  {
    id: 'ruptura_cap',
    name: 'Boné Ruptura',
    category: 'roupas',
    description: 'Boné tático preto com emblema da Coroa Ruptura e visor roxo.',
    previewHex: '#18181b',
    accentHex: '#a855f7',
    patch: {
      helmetStyle: 'comms_cap',
      helmetColor: '#1e242b',
      visorColor: '#7c3aed',
    },
  },
  {
    id: 'ruptura_outfit_violet',
    name: 'Traje Ruptura Violeta',
    category: 'roupas',
    description: 'Uniforme lendário da Temporada 01 em obsidiana e neon violeta.',
    previewHex: '#140d26',
    accentHex: '#a855f7',
    patch: {
      helmetStyle: 'comms_cap',
      helmetColor: '#1e242b',
      visorColor: '#a855f7',
      maskStyle: 'v_respirator',
      scarfColor: '#7c3aed',
      suitColor: '#171724',
      vestColor: '#3b0764',
      gloveColor: '#a855f7',
      backpackStyle: 'assault',
    },
  },
  {
    id: 'ruptura_outfit_cyan',
    name: 'Jaqueta Ruptura Ciano',
    category: 'roupas',
    description: 'Jaqueta tática escura com detalhes de energia ciano da Ruptura.',
    previewHex: '#0f172a',
    accentHex: '#06b6d4',
    patch: {
      helmetStyle: 'tactical_nvg',
      helmetColor: '#1e242b',
      visorColor: '#0284c7',
      maskStyle: 'v_respirator',
      scarfColor: '#0284c7',
      suitColor: '#162238',
      vestColor: '#1a1e24',
      gloveColor: '#38bdf8',
      backpackStyle: 'compact',
    },
  },
  {
    id: 'ruptura_helmet_roxa',
    name: 'Capacete Ruptura Roxa',
    category: 'roupas',
    description: 'Armadura facial blindada com olhos prismáticos violeta.',
    previewHex: '#1e1b4b',
    accentHex: '#c084fc',
    patch: {
      helmetStyle: 'heavy_visor',
      helmetColor: '#1e242b',
      visorColor: '#9333ea',
      maskStyle: 'full_balaclava',
    },
  },
  {
    id: 'ruptura_mask_sombra',
    name: 'Balaclava Ruptura',
    category: 'roupas',
    description: 'Máscara fechada furtiva de operações Ruptura.',
    previewHex: '#0f172a',
    accentHex: '#a855f7',
    patch: {
      maskStyle: 'full_balaclava',
      scarfColor: '#6d28d9',
    },
  },
  {
    id: 'ruptura_backpack_nvg',
    name: 'Mochila Núcleo Ruptura',
    category: 'roupas',
    description: 'Mochila tática com rádio de alta frequência da Temporada 01.',
    previewHex: '#1e1b4b',
    accentHex: '#38bdf8',
    patch: {
      backpackStyle: 'radio',
    },
  },
  {
    id: 'gelo_ruptura',
    name: 'Gelo Ruptura Violeta',
    category: 'barricadas',
    description: 'Barricada cristalina violeta Ruptura com selo TOPOX.',
    previewHex: '#7e22ce',
    accentHex: '#f5d0fe',
    patch: {
      barricadeSkin: 'ruptura_ice',
    },
  },
  // --- RECOMPENSAS MESTRE (referências do Gilberto, 2026-12-09) ---
  {
    id: 'mestre_gelo',
    name: 'Gelo Mestre',
    category: 'barricadas',
    description: 'Barricada de gelo Mestre: cristal preto e vermelho com brasa e selo TOPOX.',
    previewHex: '#450a0a',
    accentHex: '#ef4444',
    patch: {
      barricadeSkin: 'mestre_ice',
    },
  },
  {
    id: 'mestre_paraquedas',
    name: 'Paraquedas Mestre',
    category: 'skins',
    description: 'Paraquedas Mestre preto e vermelho com o emblema TOPOX.',
    previewHex: '#0f0f12',
    accentHex: '#dc2626',
    patch: {
      parachuteSkin: 'mestre',
    },
  },
  {
    id: 'personagem_mestre',
    name: 'Personagem Mestre',
    category: 'roupas',
    description: 'Visual Mestre no seu personagem: emblema TOPOX no peito, botas pretas de sola vermelha e traje preto e vermelho. Recompensa final do passe.',
    previewHex: '#1a0505',
    accentHex: '#ef4444',
    patch: {
      // 2026-12-11: o Mestre NÃO troca mais o personagem para o Rogue
      // (removido do Operador) — o visual Mestre (models.ts:
      // outfitTheme === 'mestre') agora veste o humano escolhido no
      // Operador: emblema Mestre no peito + botas pretas de sola
      // vermelha. Sem caveira/coroa: o humano tem rosto real.
      outfitTheme: 'mestre',
      helmetStyle: 'comms_cap',
      helmetColor: '#1a0505',
      visorColor: '#ef4444',
      maskStyle: 'full_balaclava',
      scarfColor: '#dc2626',
      suitColor: '#171014',
      vestColor: '#7f1d1d',
      gloveColor: '#111318',
      backpackStyle: 'assault',
    },
  },
  {
    id: 'skin_ruptura_cyan',
    name: 'Rifle Ruptura Azul',
    category: 'skins',
    description: 'Acabamento azul elétrico anodizado da Temporada 01.',
    previewHex: '#0b192c',
    accentHex: '#38bdf8',
    patch: {
      weaponFinish: 'ruptura_cyan',
    },
  },
  {
    id: 'skin_ruptura_violet',
    name: 'Rifle Ruptura Violeta',
    category: 'skins',
    description: 'Skin mítica final do Passe Ruptura em obsidiana e roxo neon.',
    previewHex: '#140d26',
    accentHex: '#a855f7',
    patch: {
      weaponFinish: 'ruptura_violet',
    },
  },
];

const cosmeticById = new Map(PASS_COSMETICS.map((c) => [c.id, c]));

export function getPassCosmeticById(id: string): PassCosmeticEntry | undefined {
  return cosmeticById.get(id);
}

function makeTier(level: number): PassTier {
  if (level === 1) {
    return {
      level: 1,
      featured: true,
      free: {
        id: 'tier_1_free',
        kind: 'coins',
        label: 'Ouro BR x100',
        sublabel: 'x100',
        amount: 100,
        visual: 'coins',
        accentHex: '#94a3b8',
        rarity: 'comum',
      },
      premium: {
        id: 'tier_1_prem',
        kind: 'coins',
        label: 'Ouro BR x500',
        sublabel: 'x500',
        amount: 500,
        visual: 'coins',
        accentHex: '#fbbf24',
        rarity: 'epico',
      },
    };
  }
  if (level === 5) {
    const cap = cosmeticById.get('ruptura_cap')!;
    const outfit = cosmeticById.get('ruptura_outfit_violet')!;
    return {
      level: 5,
      featured: true,
      free: {
        id: 'tier_5_free',
        kind: 'cosmetic',
        label: cap.name,
        sublabel: 'Chapéu',
        cosmeticId: cap.id,
        cosmeticPatch: cap.patch,
        visual: 'cap',
        accentHex: '#a855f7',
        rarity: 'raro',
      },
      premium: {
        id: 'tier_5_prem',
        kind: 'cosmetic',
        label: outfit.name,
        sublabel: 'Skin',
        cosmeticId: outfit.id,
        cosmeticPatch: outfit.patch,
        visual: 'outfit_violet',
        accentHex: '#a855f7',
        rarity: 'lendario',
      },
    };
  }
  if (level === 10) {
    const cyan = cosmeticById.get('ruptura_outfit_cyan')!;
    const helmet = cosmeticById.get('ruptura_helmet_roxa')!;
    return {
      level: 10,
      featured: true,
      free: {
        id: 'tier_10_free',
        kind: 'cosmetic',
        label: cyan.name,
        sublabel: 'Traje',
        cosmeticId: cyan.id,
        cosmeticPatch: cyan.patch,
        visual: 'outfit_cyan',
        accentHex: '#38bdf8',
        rarity: 'epico',
      },
      premium: {
        id: 'tier_10_prem',
        kind: 'cosmetic',
        label: helmet.name,
        sublabel: 'Capacete',
        cosmeticId: helmet.id,
        cosmeticPatch: helmet.patch,
        visual: 'helmet_violet',
        accentHex: '#c084fc',
        rarity: 'epico',
      },
    };
  }
  if (level === 15) {
    const geloMestre = cosmeticById.get('mestre_gelo')!;
    return {
      level: 15,
      featured: true,
      free: {
        id: 'tier_15_free',
        kind: 'diamonds',
        label: '+75 Dimas',
        sublabel: 'x75',
        amount: 75,
        visual: 'diamonds',
        accentHex: '#38bdf8',
        rarity: 'epico',
      },
      premium: {
        id: 'tier_15_prem',
        kind: 'cosmetic',
        label: geloMestre.name,
        sublabel: 'Gelo',
        cosmeticId: geloMestre.id,
        cosmeticPatch: geloMestre.patch,
        visual: 'gelo_mestre',
        accentHex: '#ef4444',
        rarity: 'lendario',
      },
    };
  }
  if (level === 20) {
    const gelo = cosmeticById.get('gelo_ruptura')!;
    return {
      level: 20,
      featured: true,
      free: {
        id: 'tier_20_free',
        kind: 'emote',
        label: 'Emote Tático',
        sublabel: 'Dança',
        emoteId: 'dance',
        cosmeticId: 'emote_dance',
        visual: 'emote',
        accentHex: '#e2e8f0',
        rarity: 'epico',
      },
      premium: {
        id: 'tier_20_prem',
        kind: 'cosmetic',
        label: gelo.name,
        sublabel: 'Gelo',
        cosmeticId: gelo.id,
        cosmeticPatch: gelo.patch,
        visual: 'gelo_ruptura',
        accentHex: '#c084fc',
        rarity: 'lendario',
      },
    };
  }
  if (level === 30) {
    const gunCyan = cosmeticById.get('skin_ruptura_cyan')!;
    const mestre = cosmeticById.get('personagem_mestre')!;
    return {
      level: 30,
      featured: true,
      free: {
        id: 'tier_30_free',
        kind: 'cosmetic',
        label: gunCyan.name,
        sublabel: 'Arma',
        cosmeticId: gunCyan.id,
        cosmeticPatch: gunCyan.patch,
        visual: 'weapon_cyan',
        accentHex: '#38bdf8',
        rarity: 'epico',
      },
      premium: {
        id: 'tier_30_prem',
        kind: 'cosmetic',
        label: mestre.name,
        sublabel: 'Personagem',
        cosmeticId: mestre.id,
        cosmeticPatch: mestre.patch,
        visual: 'personagem_mestre',
        accentHex: '#ef4444',
        rarity: 'lendario',
      },
    };
  }

  // Special intermediate cosmetic tiers
  if (level === 8) {
    const mask = cosmeticById.get('ruptura_mask_sombra')!;
    return {
      level,
      free: {
        id: `tier_${level}_free`,
        kind: 'diamonds',
        label: '+30 Dimas',
        sublabel: 'x30',
        amount: 30,
        visual: 'diamonds',
        accentHex: '#38bdf8',
        rarity: 'raro',
      },
      premium: {
        id: `tier_${level}_prem`,
        kind: 'cosmetic',
        label: mask.name,
        sublabel: 'Máscara',
        cosmeticId: mask.id,
        cosmeticPatch: mask.patch,
        visual: 'mask',
        accentHex: '#a855f7',
        rarity: 'epico',
      },
    };
  }

  if (level === 18) {
    const bag = cosmeticById.get('ruptura_backpack_nvg')!;
    return {
      level,
      free: {
        id: `tier_${level}_free`,
        kind: 'coins',
        label: 'Ouro BR x250',
        sublabel: 'x250',
        amount: 250,
        visual: 'coins',
        accentHex: '#94a3b8',
        rarity: 'raro',
      },
      premium: {
        id: `tier_${level}_prem`,
        kind: 'cosmetic',
        label: bag.name,
        sublabel: 'Mochila',
        cosmeticId: bag.id,
        cosmeticPatch: bag.patch,
        visual: 'backpack',
        accentHex: '#38bdf8',
        rarity: 'epico',
      },
    };
  }

  if (level === 25) {
    const paraquedas = cosmeticById.get('mestre_paraquedas')!;
    return {
      level,
      featured: true,
      free: {
        id: `tier_${level}_free`,
        kind: 'diamonds',
        label: '+80 Dimas',
        sublabel: 'x80',
        amount: 80,
        visual: 'diamonds',
        accentHex: '#38bdf8',
        rarity: 'epico',
      },
      premium: {
        id: `tier_${level}_prem`,
        kind: 'cosmetic',
        label: paraquedas.name,
        sublabel: 'Paraquedas',
        cosmeticId: paraquedas.id,
        cosmeticPatch: paraquedas.patch,
        visual: 'paraquedas_mestre',
        accentHex: '#ef4444',
        rarity: 'lendario',
      },
    };
  }

  // Remaining intermediate tiers alternate Ouro BR & Diamantes cleanly
  const freeIsDiamond = level % 4 === 0;
  const premIsDiamond = level % 3 === 0 || level % 5 === 0;
  const freeCoinAmt = 100 + Math.floor(level / 3) * 35;
  const freeDiamondAmt = 25 + Math.floor(level / 5) * 10;
  const premCoinAmt = 260 + level * 15;
  const premDiamondAmt = 60 + Math.floor(level / 4) * 20;

  return {
    level,
    free: freeIsDiamond
      ? {
          id: `tier_${level}_free`,
          kind: 'diamonds',
          label: `+${freeDiamondAmt} Dimas`,
          sublabel: `x${freeDiamondAmt}`,
          amount: freeDiamondAmt,
          visual: 'diamonds',
          accentHex: '#38bdf8',
          rarity: 'raro',
        }
      : {
          id: `tier_${level}_free`,
          kind: 'coins',
          label: `Ouro x${freeCoinAmt}`,
          sublabel: `x${freeCoinAmt}`,
          amount: freeCoinAmt,
          visual: 'coins',
          accentHex: '#94a3b8',
          rarity: 'comum',
        },
    premium: premIsDiamond
      ? {
          id: `tier_${level}_prem`,
          kind: 'diamonds',
          label: `+${premDiamondAmt} Dimas`,
          sublabel: `x${premDiamondAmt}`,
          amount: premDiamondAmt,
          visual: 'diamonds',
          accentHex: '#fbbf24',
          rarity: 'epico',
        }
      : {
          id: `tier_${level}_prem`,
          kind: 'coins',
          label: `Ouro x${premCoinAmt}`,
          sublabel: `x${premCoinAmt}`,
          amount: premCoinAmt,
          visual: 'coins',
          accentHex: '#fbbf24',
          rarity: 'raro',
        },
  };
}

export const PASSE_RUPTURA_TIERS: PassTier[] = Array.from(
  { length: MAX_PASS_LEVEL },
  (_, idx) => makeTier(idx + 1)
);

export function getPassLevelInfo(passXp: number): {
  level: number;
  xpInLevel: number;
  xpToNext: number;
  isMax: boolean;
} {
  const safeXp = Math.max(0, Math.floor(passXp));
  const rawLevel = 1 + Math.floor(safeXp / XP_PER_LEVEL);
  const level = Math.min(MAX_PASS_LEVEL, rawLevel);
  const isMax = level >= MAX_PASS_LEVEL;
  const xpInLevel = isMax ? XP_PER_LEVEL : safeXp % XP_PER_LEVEL;
  return {
    level,
    xpInLevel,
    xpToNext: XP_PER_LEVEL,
    isMax,
  };
}

export type MissionMetric =
  | 'daily_login'
  | 'matches'
  | 'kills'
  | 'headshots'
  | 'airdrops'
  | 'barricades'
  | 'wins';

export type MissionScope = 'diaria' | 'temporada';

export interface MissionDefinition {
  id: string;
  scope: MissionScope;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  rewardDiamonds: number;
  rewardPassXp: number;
  rewardCoins?: number;
}

export type MissionProgressMap = Record<MissionMetric, number>;

export const DEFAULT_MISSION_PROGRESS: MissionProgressMap = {
  daily_login: 1,
  matches: 0,
  kills: 0,
  headshots: 0,
  airdrops: 0,
  barricades: 0,
  wins: 0,
};

export const MISSION_DEFINITIONS: MissionDefinition[] = [
  // MISSÕES DIÁRIAS (renovam todo dia para garantir Dimas & XP contínuos)
  {
    id: 'daily_checkin',
    scope: 'diaria',
    title: 'Presença Tática Diária',
    description: 'Entre no TOPOX hoje para resgatar seu kit inicial de Diamantes.',
    metric: 'daily_login',
    target: 1,
    rewardDiamonds: 55,
    rewardPassXp: 350,
    rewardCoins: 100,
  },
  {
    id: 'daily_match_1',
    scope: 'diaria',
    title: 'Salto na Zona Quente',
    description: 'Entre e jogue 1 partida online na ilha.',
    metric: 'matches',
    target: 1,
    rewardDiamonds: 50,
    rewardPassXp: 450,
  },
  {
    id: 'daily_kills_3',
    scope: 'diaria',
    title: 'Operação Caçada',
    description: 'Consiga 3 abates contra jogadores ou bots.',
    metric: 'kills',
    target: 3,
    rewardDiamonds: 80,
    rewardPassXp: 550,
  },
  {
    id: 'daily_gelo_2',
    scope: 'diaria',
    title: 'Cobertura Instantânea',
    description: 'Posicione 2 barricadas de gelo durante o combate.',
    metric: 'barricades',
    target: 2,
    rewardDiamonds: 45,
    rewardPassXp: 400,
  },
  {
    id: 'daily_airdrop_1',
    scope: 'diaria',
    title: 'Corredor do Airdrop',
    description: 'Abra 1 caixa de Airdrop lançada pelo helicóptero.',
    metric: 'airdrops',
    target: 1,
    rewardDiamonds: 65,
    rewardPassXp: 500,
  },

  // MISSÕES DA TEMPORADA RUPTURA (recompensas altas de Dimas para desbloquear o Passe 900 Dimas!)
  {
    id: 'season_kills_10',
    scope: 'temporada',
    title: 'Ruptura I · 10 Abates',
    description: 'Elimine 10 adversários ao longo da Temporada 01.',
    metric: 'kills',
    target: 10,
    rewardDiamonds: 150,
    rewardPassXp: 1000,
  },
  {
    id: 'season_kills_25',
    scope: 'temporada',
    title: 'Ruptura II · 25 Abates',
    description: 'Domine os tiroteios somando 25 abates na temporada.',
    metric: 'kills',
    target: 25,
    rewardDiamonds: 250,
    rewardPassXp: 1800,
  },
  {
    id: 'season_headshot_5',
    scope: 'temporada',
    title: 'Mira Cirúrgica · 5 Headshots',
    description: 'Finalize 5 oponentes com tiro preciso na cabeça.',
    metric: 'headshots',
    target: 5,
    rewardDiamonds: 150,
    rewardPassXp: 1200,
  },
  {
    id: 'season_airdrops_3',
    scope: 'temporada',
    title: 'Saqueador Aéreo · 3 Airdrops',
    description: 'Recolha suprimentos lendários de 3 Airdrops.',
    metric: 'airdrops',
    target: 3,
    rewardDiamonds: 140,
    rewardPassXp: 1000,
  },
  {
    id: 'season_gelo_10',
    scope: 'temporada',
    title: 'Muralha Ruptura · 10 Gelos',
    description: 'Implante 10 barricadas de gelo para proteger seu esquadrão.',
    metric: 'barricades',
    target: 10,
    rewardDiamonds: 120,
    rewardPassXp: 900,
  },
  {
    id: 'season_matches_5',
    scope: 'temporada',
    title: 'Veterano de Campo · 5 Partidas',
    description: 'Participe de 5 partidas online no Battle Royale.',
    metric: 'matches',
    target: 5,
    rewardDiamonds: 130,
    rewardPassXp: 1100,
  },
  {
    id: 'season_win_1',
    scope: 'temporada',
    title: 'BOOYAH! Campeão da Ilha',
    description: 'Conquiste 1 Vitória Royale como último sobrevivente.',
    metric: 'wins',
    target: 1,
    rewardDiamonds: 300,
    rewardPassXp: 2000,
    rewardCoins: 300,
  },
  {
    id: 'season_win_3',
    scope: 'temporada',
    title: 'Rei da Ruptura · 3 Vitórias',
    description: 'Vença 3 partidas online na Temporada 01.',
    metric: 'wins',
    target: 3,
    rewardDiamonds: 450,
    rewardPassXp: 3000,
    rewardCoins: 600,
  },
];
