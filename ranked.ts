// Sistema de Ranqueada TOPOX — Temporada 01.
export const RANKED_NAME = 'Ranqueada TOPOX';
// Pesquisado no GitHub antes de implantar (2026-12-09):
// - VladPetrariu/WhatsTheScore-Preview — padrão de tiers × divisões
//   (8 tiers × 3 divisões) e pontos por colocação.
// - MRTBattleRoyale (giuseppe-marco.github.io/mrtbattleroyale-wiki) —
//   pontos por colocação + pontos por abate (1º: 25, 2º: 18, 3º: 15...,
//   +2 por abate), com colocação valendo mais que abates.
// - Sistema de ranqueada do Free Fire (tiers Bronze → Mestre, pontos por
//   colocação + abates, generoso embaixo e punitivo em cima, reset por
//   temporada) — padrão seguido, nomes/valores próprios do TOPOX.
// Nada foi copiado de outro jogo: tiers, valores e a Blusa TOPOX
// são identidade própria (gelo/ciano + âmbar).
//
// Ranqueada contra BOTS (não há multiplayer real): o jogador sobe de
// patente jogando partidas normais (Solo/Dupla/Trio/Esquadrão). A
// colocação é a colocação do jogador (Solo) ou do TIME (em equipe).
// Temporada 01 — sem reset de temporada ainda.

export const RANKED_SEASON_LABEL = 'Temporada 01';

export type RankTierId =
  | 'bronze'
  | 'prata'
  | 'ouro'
  | 'platina'
  | 'diamante'
  | 'mestre'
  | 'lenda';

export interface RankTierDef {
  id: RankTierId;
  name: string;
  /** Pontos (PR) necessários para entrar neste tier. */
  minPoints: number;
  /** Cor do tier (usada no selo da patente). */
  color: string;
  bg: string;
  /** Divisões dentro do tier (I, II, III). Mestre/Lenda têm 1 só. */
  divisions: number;
  /** Pontos por divisão (0 = tier único, sem divisões). */
  pointsPerDivision: number;
  icon: string;
}

export const RANKED_TIERS: RankTierDef[] = [
  { id: 'bronze', name: 'Bronze', minPoints: 0, color: '#d08a4e', bg: 'rgba(208,138,78,0.15)', divisions: 3, pointsPerDivision: 100, icon: '🥉' },
  { id: 'prata', name: 'Prata', minPoints: 300, color: '#cbd5e1', bg: 'rgba(203,213,225,0.15)', divisions: 3, pointsPerDivision: 100, icon: '🥈' },
  { id: 'ouro', name: 'Ouro', minPoints: 600, color: '#fbbf24', bg: 'rgba(251,191,36,0.15)', divisions: 3, pointsPerDivision: 100, icon: '🥇' },
  { id: 'platina', name: 'Platina', minPoints: 900, color: '#67e8f9', bg: 'rgba(103,232,249,0.15)', divisions: 3, pointsPerDivision: 100, icon: '💠' },
  { id: 'diamante', name: 'Diamante', minPoints: 1200, color: '#38bdf8', bg: 'rgba(56,189,248,0.15)', divisions: 3, pointsPerDivision: 100, icon: '💎' },
  { id: 'mestre', name: 'Mestre', minPoints: 1500, color: '#c084fc', bg: 'rgba(192,132,252,0.18)', divisions: 1, pointsPerDivision: 0, icon: '👑' },
  { id: 'lenda', name: 'Lenda', minPoints: 1800, color: '#f59e0b', bg: 'rgba(245,158,11,0.20)', divisions: 1, pointsPerDivision: 0, icon: '🔥' },
];

/** Pontos de Ranqueada (PR) para chegar ao Mestre — desbloqueia a Blusa TOPOX. */
export const MASTER_POINTS = 1500;
/** Item da loja que é a Blusa TOPOX (recompensa de Mestre). */
export const MASTER_SHIRT_ITEM_ID = 'outfit_apex_master';

export interface RankInfo {
  tier: RankTierDef;
  /** Rótulo completo: "Ouro II", "Mestre", "Lenda"... */
  label: string;
  /** Divisão atual (1..3) ou 1 para tier único. */
  division: number;
  /** Pontos dentro do tier atual (para a barra de progresso). */
  pointsInTier: number;
  /** Pontos necessários para o próximo tier/divisão (0 no topo). */
  pointsToNext: number;
  /** Próximo tier, se houver. */
  nextTier: RankTierDef | null;
  /** Progresso 0..1 até o próximo degrau. */
  progress: number;
}

export function getRankInfo(points: number): RankInfo {
  const p = Math.max(0, Math.floor(points));
  let tier = RANKED_TIERS[0];
  for (const t of RANKED_TIERS) {
    if (p >= t.minPoints) tier = t;
  }
  const idx = RANKED_TIERS.indexOf(tier);
  const nextTier = idx < RANKED_TIERS.length - 1 ? RANKED_TIERS[idx + 1] : null;
  const roman = ['', 'I', 'II', 'III'];
  let division = 1;
  let pointsInTier = p - tier.minPoints;
  let pointsToNext = 0;
  if (tier.divisions > 1 && tier.pointsPerDivision > 0) {
    division = Math.min(tier.divisions, Math.floor(pointsInTier / tier.pointsPerDivision) + 1);
    pointsInTier = pointsInTier - (division - 1) * tier.pointsPerDivision;
    pointsToNext = tier.pointsPerDivision - pointsInTier;
  } else if (nextTier) {
    pointsToNext = nextTier.minPoints - p;
  }
  const label = tier.divisions > 1 ? `${tier.name} ${roman[division]}` : tier.name;
  const span = nextTier ? nextTier.minPoints - tier.minPoints : 0;
  const progress = nextTier && span > 0 ? Math.min(1, (p - tier.minPoints) / span) : 1;
  return { tier, label, division, pointsInTier, pointsToNext, nextTier, progress };
}

/** Compara dois rótulos de patente ("Ouro II" vs "Mestre"): >0 se a > b. */
export function compareRankLabels(a: string, b: string): number {
  const parse = (label: string): [number, number] => {
    const [name = '', div = ''] = label.split(' ');
    const tierIdx = RANKED_TIERS.findIndex((t) => t.name === name);
    const divNum = div === 'III' ? 3 : div === 'II' ? 2 : 1;
    return [tierIdx < 0 ? 0 : tierIdx, divNum];
  };
  const [ta, da] = parse(a);
  const [tb, db] = parse(b);
  return ta !== tb ? ta - tb : da - db;
}

/** Piso de proteção do tier atual: ao cair, o jogador nunca desce abaixo
 *  do começo do tier em que está (ex.: chegou no Ouro, não volta pra
 *  Prata). Igual ao padrão "generoso embaixo" das ranqueadas. */
export function getTierFloor(points: number): number {
  return getRankInfo(points).tier.minPoints;
}

// --- Pontos por partida -------------------------------------------------
// Colocação vale mais que abates (padrão Free Fire / MRTBattleRoyale).
// Total de jogadores por partida: Solo 31, Dupla 32, Trio 30, Esquadrão 32.
// Em equipe a colocação é a do TIME.

export interface RankedPointsBreakdown {
  placementPoints: number;
  killPoints: number;
  winBonus: number;
  /** Delta total (pode ser negativo). */
  total: number;
}

export function placementPointsFor(placement: number, totalPlayers: number): number {
  if (placement <= 1) return 30;
  if (placement <= 3) return 22;
  if (placement <= 5) return 17;
  if (placement <= 10) return 12;
  if (placement <= 15) return 8;
  if (placement <= 20) return 4;
  if (placement <= 25) return 0;
  return -6; // eliminação muito cedo
}

export function calculateRankedPoints(
  placement: number,
  kills: number,
  totalPlayers: number,
  currentPoints: number
): RankedPointsBreakdown {
  const placementPoints = placementPointsFor(placement, totalPlayers);
  // +2 por abate, no máximo +10 (5 abates) — abate ajuda, mas não carrega
  // uma colocação ruim (padrão Free Fire: colocação > abates).
  const killPoints = Math.min(10, Math.max(0, kills) * 2);
  const winBonus = placement <= 1 ? 5 : 0;
  let total = placementPoints + killPoints + winBonus;
  // Bronze e Prata não perdem ponto (fase de aprendizado); a partir do
  // Ouro, morrer cedo tira ponto — mas o piso do tier protege a queda.
  const tier = getRankInfo(currentPoints).tier;
  if ((tier.id === 'bronze' || tier.id === 'prata') && total < 0) total = 0;
  return { placementPoints, killPoints, winBonus, total };
}

/** Aplica o delta aos pontos guardados, respeitando o piso do tier. */
export function applyRankedDelta(currentPoints: number, delta: number): number {
  const floor = getTierFloor(currentPoints);
  return Math.max(floor, Math.max(0, currentPoints + delta));
}

export interface RankedMatchResult {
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

/** Resultado guardado para mostrar no lobby / tela de vitória. */
export interface LastRankedResult extends RankedMatchResult {
  oldPoints: number;
  newPoints: number;
  oldLabel: string;
  newLabel: string;
  promoted: boolean;
  /** true quando a partida desbloqueou a Blusa TOPOX. */
  unlockedMasterShirt: boolean;
}
