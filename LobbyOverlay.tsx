import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Download,
  Gamepad2,
  Gauge,
  Gem,
  Gift,
  Home,
  Keyboard,
  Lock,
  Monitor,
  Move,
  Music,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  Target,
  Ticket,
  Trophy,
  User,
  Users,
  Vibrate,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  LOBBY_MUSIC_VIBES,
  type AiLobbyTrack,
  type LobbyMusicVibe,
} from './lobbyMusicTypes.ts';
import {
  DEFAULT_APPEARANCE,
  FPS_PRESETS,
  MSI5_RESOLUTIONS,
  SCOPES,
  SCOPE_ORDER,
  type BackpackStyle,
  type BarricadeSkinId,
  type CharacterAppearance,
  type CharacterGlbId,
  type ControlScheme,
  type GraphicsQuality,
  type HelmetStyle,
  type MaskStyle,
  type MsiResolutionId,
  type OnlinePlayerInfo,
  type ParachuteSkinId,
  type ScopeId,
  type SquadInvite,
  type SquadState,
  type TargetFps,
  type TeamMode,
  type WeaponFinish,
  type WeaponId,
} from './protocol.ts';
import { TEAM_MODES } from './protocol.ts';
import { LobbyModes } from './LobbyModes.tsx';
import {
  MISSION_DEFINITIONS,
  PASSE_RUPTURA_TIERS,
  PASS_PRICE_DIAMONDS,
  getPassCosmeticById,
  getPassLevelInfo,
} from './battlePass.ts';
import {
  SHOP_ITEMS,
  todayDayKey,
  type PlayerStoreProfile,
  type ShopCategory,
  type ShopItem,
} from './shopCatalog.ts';
import type { FriendEntry } from './socialStorage.ts';
import {
  NICK_CHANGE_COST,
  NICK_MAX_LENGTH,
  NICK_MIN_LENGTH,
  isNickLocked,
  nickChangePrice,
  type NickChangeResult,
  type NickState,
} from './nickChange.ts';
import { LobbyFriendsTab } from './LobbyFriendsTab.tsx';
import { RankedPanel } from './RankedPanel.tsx';
import { MASTER_SHIRT_ITEM_ID, getRankInfo, type LastRankedResult } from './ranked.ts';
import type { LobbyJumpTarget } from './PasseRupturaOverlay.tsx';
import { ScopeGraphic } from './ScopeOverlay.tsx';
import type { PcControlsConfig } from './controlsConfig.ts';
import {
  GRAPHICS_BUILD_MARK,
  GRAPHICS_QUALITY_OPTIONS,
  PERF_TIERS,
  perfTierForQuality,
} from './perfTiers.ts';

interface LobbyOverlayProps {
  playerName: string;
  setPlayerName: (v: string) => void;
  nickState: NickState;
  onChangeNick: (raw: string) => NickChangeResult;
  roomId: string;
  setRoomId: (v: string) => void;
  resolutionId: MsiResolutionId;
  setResolutionId: (v: MsiResolutionId) => void;
  quality: GraphicsQuality;
  setQuality: (v: GraphicsQuality) => void;
  /** Nível detectado automaticamente (núcleos/RAM/GPU) — base do "Auto". */
  detectedPerfTier: PerfTier;
  /** Nível escolhido manualmente no lobby (null = automático). */
  manualPerfTier: PerfTier | null;
  /** Limpa a escolha manual e volta ao nível detectado. */
  onResetPerfTierAuto: () => void;
  targetFps: TargetFps;
  setTargetFps: (v: TargetFps) => void;
  autoOptimize: boolean;
  setAutoOptimize: (v: boolean) => void;
  controlScheme: ControlScheme;
  setControlScheme: (v: ControlScheme) => void;
  appearance: CharacterAppearance;
  setAppearance: (v: CharacterAppearance) => void;
  storeProfile: PlayerStoreProfile;
  onBuyShopItem: (item: ShopItem) => void;
  onEquipShopItem: (item: ShopItem) => void;
  onClaimDailyCrystals: () => void;
  onConvertCoinsToCrystals: () => void;
  onRotateCharacter: (dx: number) => void;
  onOpenPcControls: () => void;
  onOpenMobileHudEditor: () => void;
  pcControls: PcControlsConfig;
  onPcControlsChange: (c: PcControlsConfig) => void;
  onOpenGamepadControls: () => void;
  muted: boolean;
  onToggleMute: () => void;
  vibrationEnabled: boolean;
  onToggleVibration: () => void;
  onStartMatch: () => void;
  teamMode: TeamMode;
  onTeamModeChange: (mode: TeamMode) => void;
  selfUid: string;
  friends: FriendEntry[];
  onlinePlayers: OnlinePlayerInfo[];
  squad: SquadState | null;
  incomingInvites: SquadInvite[];
  socialConnected: boolean;
  socialFeedback: { kind: 'info' | 'error'; text: string } | null;
  onAddFriend: (uid: string, name?: string) => void;
  onRemoveFriend: (uid: string) => void;
  onInvitePlayer: (targetUid: string) => void;
  onRespondInvite: (inviteId: string, accept: boolean) => void;
  onLeaveSquad: () => void;
  onKickMember: (targetUid: string) => void;
  onToggleReady: (ready: boolean) => void;
  onSquadRoomChange: (roomId: string) => void;
  isOwnerSignedIn: boolean;
  ownerZipBusy: boolean;
  onOpenOwnerPanel: () => void;
  onSignInAsOwner: () => void;
  onQuickOwnerZip: () => void;
  onOpenPass: (section: 'passe' | 'missoes') => void;
  jumpTarget?: (LobbyJumpTarget & { seq: number }) | null;
  lobbyTrack: AiLobbyTrack;
  lobbyMusicEnabled: boolean;
  lobbyMusicVolume: number;
  lobbyMusicGenerating: boolean;
  lobbyMusicError: string | null;
  onToggleLobbyMusic: () => void;
  onChangeLobbyMusicVolume: (vol: number) => void;
  onGenerateAiLobbyMusic: (vibe: LobbyMusicVibe, customPrompt: string) => void;
  characterGlbFailed: boolean;
  /** Resultado da última partida ranqueada (banner no lobby). */
  lastRanked?: LastRankedResult | null;
  onDismissRankedResult?: () => void;
}

const COLOR_SWATCHES = {
  helmet: [
    { label: 'Areia', hex: '#d6c4a0' },
    { label: 'Obsidiana', hex: '#1e242b' },
    { label: 'Oliva', hex: '#4a5d46' },
    { label: 'Ártico', hex: '#e2e8f0' },
    { label: 'Carmesim', hex: '#991b1b' },
    { label: 'Aço', hex: '#475569' },
  ],
  visor: [
    { label: 'Azul Tático', hex: '#1a3b5c' },
    { label: 'Ouro', hex: '#d97706' },
    { label: 'Laser', hex: '#b91c1c' },
    { label: 'Preto', hex: '#0f172a' },
    { label: 'Esmeralda', hex: '#059669' },
  ],
  scarf: [
    { label: 'Laranja', hex: '#d94e28' },
    { label: 'Vermelho', hex: '#dc2626' },
    { label: 'Azul', hex: '#0284c7' },
    { label: 'Oliva', hex: '#4d7c0f' },
    { label: 'Preto', hex: '#171717' },
    { label: 'Areia', hex: '#d6c4a0' },
  ],
  suit: [
    { label: 'Deserto', hex: '#baa382' },
    { label: 'Urbano', hex: '#28303b' },
    { label: 'Selva', hex: '#3f523a' },
    { label: 'Neve', hex: '#cbd5e1' },
    { label: 'Marinho', hex: '#1e3a5f' },
    { label: 'Grafite', hex: '#474c54' },
  ],
  vest: [
    { label: 'Tan Ouro', hex: '#c4832b' },
    { label: 'Preto', hex: '#1a1e24' },
    { label: 'Oliva', hex: '#3b4a36' },
    { label: 'Chumbo', hex: '#475569' },
    { label: 'Carmesim', hex: '#881337' },
  ],
  glove: [
    { label: 'Âmbar', hex: '#c87d2e' },
    { label: 'Preto', hex: '#171717' },
    { label: 'Areia', hex: '#cbb692' },
    { label: 'Vermelho', hex: '#991b1b' },
  ],
};

function SwatchRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; hex: string }[];
  onChange: (hex: string) => void;
}) {
  return (
    <div>
      <span className="block text-[11px] font-medium text-slate-300 mb-1">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.hex}
            type="button"
            title={opt.label}
            onClick={() => onChange(opt.hex)}
            className={`h-6 w-6 rounded-md border transition-transform cursor-pointer ${
              value.toLowerCase() === opt.hex.toLowerCase()
                ? 'border-white scale-110 ring-2 ring-amber-400'
                : 'border-white/20 hover:scale-105'
            }`}
            style={{ backgroundColor: opt.hex }}
          />
        ))}
      </div>
    </div>
  );
}

function isItemEquipped(item: ShopItem, appearance: CharacterAppearance): boolean {
  const entries = Object.entries(item.patch) as [keyof CharacterAppearance, unknown][];
  return entries.every(([k, v]) => appearance[k] === v);
}

export function LobbyOverlay({
  playerName,
  setPlayerName,
  nickState,
  onChangeNick,
  roomId,
  setRoomId,
  resolutionId,
  setResolutionId,
  quality,
  setQuality,
  detectedPerfTier,
  manualPerfTier,
  onResetPerfTierAuto,
  targetFps,
  setTargetFps,
  autoOptimize,
  setAutoOptimize,
  controlScheme,
  setControlScheme,
  appearance,
  setAppearance,
  storeProfile,
  onBuyShopItem,
  onEquipShopItem,
  onClaimDailyCrystals,
  onConvertCoinsToCrystals,
  onRotateCharacter,
  onOpenPcControls,
  onOpenMobileHudEditor,
  pcControls,
  onPcControlsChange,
  onOpenGamepadControls,
  muted,
  onToggleMute,
  vibrationEnabled,
  onToggleVibration,
  onStartMatch,
  teamMode,
  onTeamModeChange,
  selfUid,
  friends,
  onlinePlayers,
  squad,
  incomingInvites,
  socialConnected,
  socialFeedback,
  onAddFriend,
  onRemoveFriend,
  onInvitePlayer,
  onRespondInvite,
  onLeaveSquad,
  onKickMember,
  onToggleReady,
  onSquadRoomChange,
  isOwnerSignedIn,
  ownerZipBusy,
  onOpenOwnerPanel,
  onSignInAsOwner,
  onQuickOwnerZip,
  onOpenPass,
  jumpTarget,
  lobbyTrack,
  lobbyMusicEnabled,
  lobbyMusicVolume,
  lobbyMusicGenerating,
  lobbyMusicError,
  onToggleLobbyMusic,
  onChangeLobbyMusicVolume,
  onGenerateAiLobbyMusic,
  characterGlbFailed,
  lastRanked,
  onDismissRankedResult,
}: LobbyOverlayProps) {
  const [tab, setTab] = useState<'match' | 'friends' | 'customize' | 'shop' | 'skins'>('match');
  // NOVO LOBBY v2 — sistema de sala (GitHub: polytopia-clone lobby
  // room+ready, Interview-Battle live lobby all_ready, Stronghold-
  // Protocol room.create/join/ready/seats). A tela do lobby agora é uma
  // SALA DE ESPERA: slots da equipe + pronto + modo + mapa + jogar, e
  // Loja/Skins/Amigos/Operador/Sala abrem como modal. Nada foi removido.
  const [modal, setModal] = useState<null | 'match' | 'friends' | 'customize' | 'shop' | 'skins'>(null);
  const openModal = (m: 'match' | 'friends' | 'customize' | 'shop' | 'skins') => {
    setTab(m);
    setModal(m);
  };
  const modalTitle =
    modal === 'match'
      ? 'Sala'
      : modal === 'friends'
        ? 'Amigos'
        : modal === 'customize'
          ? 'Operador'
          : modal === 'skins'
            ? 'Skins TOPOX'
            : 'Loja Tática TOPOX';
  const [configOpen, setConfigOpen] = useState(false);
  // Pedidos de amizade (topo direito, ícone de duas carinhas brancas).
  // Salvos neste aparelho (localStorage). O jogo ainda é só com bots:
  // o pedido NÃO chega a nenhum jogador de verdade — o painel diz isso.
  const [friendReqOpen, setFriendReqOpen] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendReqSent, setFriendReqSent] = useState(false);
  // Ranqueada: painel de patentes (abre pelo selo no topo do lobby).
  const [rankedOpen, setRankedOpen] = useState(false);
  const rankInfo = getRankInfo(storeProfile.rankedPoints);
  const [sentFriendRequests, setSentFriendRequests] = useState<{ name: string; date: string }[]>(() => {
    try {
      const raw = localStorage.getItem('apex-friend-requests');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const sendFriendRequest = () => {
    const name = friendName.trim();
    if (!name) return;
    const req = { name, date: new Date().toLocaleDateString('pt-BR') };
    const next = [req, ...sentFriendRequests.filter((r) => r.name.toLowerCase() !== name.toLowerCase())].slice(0, 20);
    setSentFriendRequests(next);
    try {
      localStorage.setItem('apex-friend-requests', JSON.stringify(next));
    } catch {
      // ignore
    }
    setFriendName('');
    setFriendReqSent(true);
    setTimeout(() => setFriendReqSent(false), 2500);
  };
  // Nick travado (2026-12-09): o rascunho é só o texto digitado — o nick só
  // muda quando o jogador confirma e a regra deixa (1ª vez grátis, depois
  // 99 Rubis). A mensagem explica o resultado de cada tentativa.
  const [nickDraft, setNickDraft] = useState(playerName);
  const [nickMsg, setNickMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const nickLocked = isNickLocked(nickState);
  const nickPrice = nickChangePrice(nickState);
  const saveNick = () => {
    const result = onChangeNick(nickDraft);
    if (result.ok && result.state.nick === nickState.nick) {
      setNickMsg({ kind: 'ok', text: 'É o mesmo nick — nada foi cobrado.' });
      setNickDraft(nickState.nick);
      return;
    }
    if (!result.ok) {
      setNickMsg({
        kind: 'err',
        text:
          result.error === 'sem-saldo'
            ? `Dimas insuficientes — faltam ${result.missing ?? NICK_CHANGE_COST} Rubis para trocar o nick.`
            : `Nick inválido: use ${NICK_MIN_LENGTH} a ${NICK_MAX_LENGTH} letras, números ou _ , sem espaços.`,
      });
      return;
    }
    setNickDraft(result.state.nick);
    setNickMsg({
      kind: 'ok',
      text:
        result.charged > 0
          ? `Nick trocado! −${result.charged} Rubis.`
          : 'Nick definido! A primeira troca foi grátis — a próxima custa 99 Rubis.',
    });
  };
  // Aviso do Rogue pode ser fechado na sessão (2026-12-09: no celular ele
  // cobria o meio do lobby e empurrava tudo para baixo).
  const [rogueBannerDismissed, setRogueBannerDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('apex-rogue-warning-dismissed') === '1';
    } catch {
      return false;
    }
  });
  const isSkinsTab = tab === 'skins';
  const [shopCat, setShopCat] = useState<ShopCategory>('roupas');
  // Sistema de lobby (2026-12-09, GitHub: UNOWebGame lista de jogadores por
  // sala + solid-journey ready/check-in + Brunnenkraut times): check-in
  // "Estou Pronto" local (os bots companheiros já entram prontos) e cópia
  // do código da sala. Não muda o servidor: a partida continua bots-only.
  const [lobbyReady, setLobbyReady] = useState<boolean>(() => {
    try {
      return localStorage.getItem('apex-lobby-ready') === '1';
    } catch {
      return false;
    }
  });
  const [roomCopied, setRoomCopied] = useState(false);
  // Relógio das Recompensas Diárias: conta até a meia-noite (reseta o bônus).
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const dailyCountdown = (() => {
    const now = new Date(nowMs);
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const ms = Math.max(0, midnight.getTime() - now.getTime());
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  })();
  const [musicVibe, setMusicVibe] = useState<LobbyMusicVibe>(lobbyTrack.vibe);
  const [musicPrompt, setMusicPrompt] = useState('');
  const dragging = useRef(false);
  const lastX = useRef(0);

  useEffect(() => {
    if (!jumpTarget) return;
    setTab(jumpTarget.tab);
    setModal(jumpTarget.tab);
    if (jumpTarget.tab === 'shop' && jumpTarget.shopCat) {
      setShopCat(jumpTarget.shopCat);
    }
  }, [jumpTarget]);

  const passLevel = useMemo(() => getPassLevelInfo(storeProfile.passXp), [storeProfile.passXp]);
  const passAndMissionBadge = useMemo(() => {
    let count = 0;
    for (const tier of PASSE_RUPTURA_TIERS) {
      if (tier.level <= passLevel.level) {
        if (!storeProfile.claimedFreeLevels.includes(tier.level)) count++;
        if (storeProfile.passPremium && !storeProfile.claimedPremiumLevels.includes(tier.level)) count++;
      }
    }
    for (const m of MISSION_DEFINITIONS) {
      if (storeProfile.claimedMissionIds.includes(m.id)) continue;
      const map = m.scope === 'diaria' ? storeProfile.dailyMissionProgress : storeProfile.seasonMissionProgress;
      if ((map[m.metric] ?? 0) >= m.target) count++;
    }
    return count;
  }, [passLevel.level, storeProfile]);

  const isSquadMember = Boolean(squad && squad.leaderUid !== selfUid);
  const squadLeaderName = squad?.members.find((m) => m.isLeader)?.name || 'Líder';

  const activeRes = MSI5_RESOLUTIONS.find((r) => r.id === resolutionId) || MSI5_RESOLUTIONS[0];

  const updateApp = <K extends keyof CharacterAppearance>(key: K, val: CharacterAppearance[K]) => {
    setAppearance({ ...appearance, [key]: val });
  };

  const randomizeAppearance = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    setAppearance({
      helmetStyle: pick(['tactical_nvg', 'dual_nvg', 'comms_cap', 'heavy_visor'] as const),
      helmetColor: pick(COLOR_SWATCHES.helmet).hex,
      visorColor: pick(COLOR_SWATCHES.visor).hex,
      maskStyle: pick(['v_respirator', 'full_balaclava', 'open_jaw'] as const),
      scarfColor: pick(COLOR_SWATCHES.scarf).hex,
      suitColor: pick(COLOR_SWATCHES.suit).hex,
      vestColor: pick(COLOR_SWATCHES.vest).hex,
      gloveColor: pick(COLOR_SWATCHES.glove).hex,
      backpackStyle: pick(['assault', 'radio', 'compact', 'none'] as const),
      holsters: Math.random() > 0.25,
      weaponFinish: pick(['classic', 'gold', 'cobalt', 'crimson', 'arctic'] as const),
      previewWeapon: pick(['m416', 'akm', 'vector', 'spas12', 'awm'] as const),
      barricadeSkin: appearance.barricadeSkin || 'apex_ice',
      parachuteSkin: appearance.parachuteSkin || 'classic',
      outfitTheme: 'default',
    });
  };

  // Níveis de Desempenho (perfTiers.ts): Leve / Equilibrado / Alto +
  // Ultra (manual, gráfico máximo — acima do Alto).
  const perfTier = perfTierForQuality(quality);
  const qualityLabel =
    quality === 'realistic'
      ? 'Realista 3D'
      : quality === 'ultra'
      ? 'Ultra 3D'
      : `${PERF_TIERS[perfTier].label} 3D`;

  // Seletor de desempenho (usado no modal de configuração e no painel de
  // configurações): Leve/Equilibrado/Alto/Ultra/Realista + Auto — o
  // mesmo sistema do painel da partida. A escolha manual é salva no navegador
  // e prevalece sobre a detecção; "Auto" limpa a escolha e volta ao nível
  // detectado para este aparelho.
  const renderPerfTierSelector = () => (
    <div>
      {/* Sistema único de qualidade (perfTiers.ts): mesmos nomes e
          opções do painel da partida, incluindo Realista. */}
      <div className="grid grid-cols-6 gap-1">
        {GRAPHICS_QUALITY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setQuality(opt.value)}
            title={opt.description}
            className={`rounded-lg border px-0.5 py-2 text-[9px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              quality === opt.value
                ? opt.value === 'ultra' || opt.value === 'realistic'
                  ? 'border-fuchsia-300 bg-fuchsia-500/20 text-fuchsia-200'
                  : 'border-amber-400 bg-amber-500/15 text-amber-300'
                : opt.value === 'ultra' || opt.value === 'realistic'
                  ? 'border-fuchsia-400/35 bg-[#17101f] text-fuchsia-200/85 hover:border-fuchsia-300/70'
                  : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onResetPerfTierAuto}
          title={`Automático — nível detectado para este aparelho: ${PERF_TIERS[detectedPerfTier].label}`}
          className={`rounded-lg border px-1 py-2 text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            manualPerfTier === null
              ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
              : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
          }`}
        >
          Auto
        </button>
      </div>
      <div className="mt-1 text-[10px] leading-snug text-slate-400">
        {manualPerfTier === null
          ? `Automático — detectado: ${PERF_TIERS[detectedPerfTier].label}. ${PERF_TIERS[perfTier].description}.`
          : quality === 'ultra'
            ? 'Manual: Ultra. O mais bonito — nitidez máxima, sombras finas, visão longa e cores naturais, otimizado para o aparelho. Toque em Auto para voltar à detecção.'
            : quality === 'realistic'
              ? 'Manual: Realista. O mais bonito — reflexos PBR, oceano espelhado e sombras soft, otimizado para o aparelho. Toque em Auto para voltar à detecção.'
              : `Manual: ${PERF_TIERS[perfTier].label}. ${PERF_TIERS[perfTier].description}. Toque em Auto para voltar à detecção.`}{' '}
        {manualPerfTier === null
          ? 'No Auto, o ajuste de FPS pode adaptar o nível na partida.'
          : 'Escolha manual fica: o jogo nunca baixa o nível que você clicou.'}{' '}
        <span className="font-mono-hud text-slate-500">build {GRAPHICS_BUILD_MARK}</span>
      </div>
    </div>
  );

  const filteredShop = SHOP_ITEMS.filter((it) => it.category === shopCat);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col gap-2 sm:gap-3 overflow-y-auto overscroll-contain p-3 sm:p-5 lg:p-8 bg-gradient-to-b from-[#05090f]/70 via-[#05090f]/10 to-[#05090f]/60 lg:bg-gradient-to-r lg:from-[#05090f]/80 lg:via-[#05090f]/20 lg:to-[#05090f]/55">
      {/* Aviso se o personagem novo não carregou (ex.: o arquivo
          public/char-paratrooper.glb não foi subido no GitHub). Faixa
          fina, uma linha, com X para fechar na sessão — antes era uma
          banda vermelha grande dominando o topo. NÃO remover: o GLB
          continua faltando no GitHub e o Gilberto precisa saber. O
          arquivo muda conforme o personagem escolhido no Operador. */}
      {characterGlbFailed && !rogueBannerDismissed && (
        <div className="pointer-events-auto z-40 flex shrink-0 items-center gap-2 rounded-lg border border-rose-400/60 bg-rose-950/90 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-rose-100 shadow-xl">
          <span
            className="min-w-0 flex-1 truncate"
            title={`Personagem novo não carregou — suba o arquivo public/${(appearance.characterGlb ?? 'paratrooper') === 'paratrooper' ? 'char-paratrooper.glb' : (appearance.characterGlb ?? 'paratrooper') === 'medic' ? 'char-medic.glb' : 'char-infantry.glb'} no GitHub e faça Manual Deploy. Sem ele, o personagem antigo aparece.`}
          >
            ⚠ {(appearance.characterGlb ?? 'paratrooper') === 'paratrooper' ? 'Paraquedista' : (appearance.characterGlb ?? 'paratrooper') === 'medic' ? 'Médica de Combate' : 'Soldado de Infantaria'} não carregou — suba public/{(appearance.characterGlb ?? 'paratrooper') === 'paratrooper' ? 'char-paratrooper.glb' : (appearance.characterGlb ?? 'paratrooper') === 'medic' ? 'char-medic.glb' : 'char-infantry.glb'} no GitHub e faça Manual Deploy.
          </span>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => {
              setRogueBannerDismissed(true);
              try {
                sessionStorage.setItem('apex-rogue-warning-dismissed', '1');
              } catch {
                // ignore
              }
            }}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-rose-400/40 bg-rose-950 text-rose-100 hover:bg-rose-800 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Resultado da última partida ranqueada (vitória ou derrota) — com
          X para fechar. Mostra pontos, patente e a Blusa se desbloqueou. */}
      {lastRanked && (
        <div className="pointer-events-auto z-40 flex shrink-0 items-center gap-2 rounded-lg border border-amber-400/60 bg-[#171204]/95 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-amber-100 shadow-xl">
          <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
          <span className="min-w-0 flex-1 leading-snug">
            Ranqueada TOPOX: #{lastRanked.placement} de {lastRanked.totalPlayers} · {lastRanked.kills} abate(s) ·{' '}
            <span className={lastRanked.pointsDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
              {lastRanked.pointsDelta >= 0 ? '+' : ''}
              {lastRanked.pointsDelta} PR
            </span>{' '}
            · {lastRanked.oldLabel} → {lastRanked.newLabel}
            {lastRanked.unlockedMasterShirt && ' · 👑 Blusa TOPOX desbloqueada!'}
          </span>
          <button
            type="button"
            aria-label="Fechar resultado da ranqueada"
            onClick={() => onDismissRankedResult?.()}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#161f2c] text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top Bar */}
      <header className="pointer-events-auto flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {/* Logo do jogo — estilo Free Fire (letras itálicas fortes,
              gradiente âmbar + emblema de paraquedas próprio), feito só
              com CSS/SVG: nunca quebra e nunca copia o logo do Free Fire. */}
          <span className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="flex h-9 w-9 -skew-x-6 items-center justify-center rounded-lg border border-amber-200/70 bg-gradient-to-br from-amber-300 via-orange-500 to-rose-600 shadow-lg shadow-orange-500/40 sm:h-11 sm:w-11">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 skew-x-6 text-white sm:h-6 sm:w-6"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.5c3.6 0 6.8 2 8.4 5.1-2.3 1.5-5.2 2.4-8.4 2.4s-6.1-.9-8.4-2.4C5.2 4.5 8.4 2.5 12 2.5z" />
                <path
                  d="M5.8 7.6 12 19l6.2-11.4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="20.5" r="1.4" />
              </svg>
            </span>
            <span className="flex flex-col leading-none">
              <span className="bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 bg-clip-text font-display text-lg font-black italic tracking-tight text-transparent drop-shadow-[0_2px_0_rgba(0,0,0,0.55)] sm:text-2xl">
                TOPOX
              </span>
              <span className="font-display text-[9px] font-black italic tracking-[0.32em] text-white sm:text-[11px]">
                BATTLE ROYALE
              </span>
            </span>
          </span>
          {/* Marcador de versão — fica SÓ aqui no topo (antes aparecia 3x:
              topo, dentro da sala e no rodapé). */}
          <span
            className="shrink-0 rounded-md border border-cyan-400/50 bg-cyan-500/15 px-2 py-1 font-mono-hud text-[10px] font-black tracking-wide text-cyan-200"
            title="Lobby novo — sistema de sala pesquisado no GitHub (v2)"
          >
            LOBBY v2 · {GRAPHICS_BUILD_MARK}
          </span>
          <div className="hidden lg:block min-w-0">
            <p className="mt-0.5 truncate text-xs font-medium text-slate-300">
              3D Online · Call, Barricadas de Gelo &amp; Loja
            </p>
          </div>
        </div>

        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Career Coins & Diamantes (Dimas) */}
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#0b1018]/90 px-2.5 py-1.5 text-xs text-amber-300 shadow">
            <Coins className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="font-mono-hud font-bold">{storeProfile.coins}</span>
            <span className="hidden sm:inline text-[11px] text-amber-200/80">Ouro BR</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenPass('missoes')}
            className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-[#0b1018]/90 px-2.5 py-1.5 text-xs text-sky-300 shadow hover:border-sky-300 cursor-pointer"
            title="Diamantes (Dimas) — clique para abrir Missões"
          >
            <Gem className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <span className="font-mono-hud font-bold">{storeProfile.crystals}</span>
            <span className="hidden sm:inline text-[11px] text-sky-200/85">Dimas</span>
          </button>

          {/* Selo da Ranqueada — abre o painel de patentes (Temporada 01) */}
          <button
            type="button"
            onClick={() => setRankedOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow cursor-pointer"
            style={{ borderColor: rankInfo.tier.color, background: '#0b1018' }}
            title={`Ranqueada TOPOX · ${rankInfo.label} · ${storeProfile.rankedPoints} PR — clique para ver patentes e a Blusa TOPOX`}
          >
            <Trophy className="h-3.5 w-3.5 shrink-0" style={{ color: rankInfo.tier.color }} />
            <span className="font-bold" style={{ color: rankInfo.tier.color }}>
              {rankInfo.tier.icon} {rankInfo.label}
            </span>
            <span className="hidden sm:inline font-mono-hud text-[11px] text-slate-300">
              {storeProfile.rankedPoints} PR
            </span>
          </button>








          <button
            type="button"
            onClick={onToggleLobbyMusic}
            className={`hidden lg:flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lobbyMusicEnabled && !muted
                ? 'border-white/15 bg-[#0b1018]/90 text-slate-200 hover:border-amber-400/45'
                : 'border-white/15 bg-[#0b1018]/90 text-slate-300 hover:border-amber-400/45'
            }`}
            title={`Música do Lobby: ${lobbyTrack.title}`}
          >
            <Music className={`h-4 w-4 ${lobbyMusicEnabled && !muted ? 'text-amber-400' : 'text-slate-400'}`} />
            <span className="hidden xl:inline max-w-[130px] truncate">{lobbyTrack.title}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1018]/90 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
            <span className="hidden sm:inline">{muted ? 'Som Off' : 'Áudio'}</span>
          </button>

          {/* Pedidos de amizade — canto superior direito: duas carinhas
              brancas, para adicionar pessoa. Abre o painel de adicionar
              amigo (pedidos salvos neste aparelho; o jogo ainda é só com
              bots, não há amigos online de verdade). */}
          <button
            type="button"
            onClick={() => setFriendReqOpen((v) => !v)}
            className={`relative flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              friendReqOpen
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#0b1018]/90 text-slate-200 hover:border-amber-400/50'
            }`}
            title="Pedidos de amizade — adicionar pessoa"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="currentColor" aria-hidden="true">
              <circle cx="8" cy="8.5" r="3.4" />
              <path d="M1.8 19.5c.5-3.4 3-5.4 6.2-5.4s5.7 2 6.2 5.4z" />
              <circle cx="16.8" cy="9.5" r="2.9" />
              <path d="M14.6 15.2c2.9.2 5.2 2 5.9 4.9H14.6z" />
            </svg>
            <span className="hidden sm:inline">Amigos</span>
            {incomingInvites.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 font-mono-hud text-[10px] font-black text-slate-950">
                {incomingInvites.length}
              </span>
            )}
          </button>

          {/* Configuração — canto superior direito (Sensibilidade, Gráfico,
              HUD Mobile, Teclado e Controle Bluetooth) */}
          <button
            type="button"
            onClick={() => setConfigOpen((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              configOpen
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#0b1018]/90 text-slate-200 hover:border-amber-400/50'
            }`}
            title="Configuração: sensibilidade, gráfico, HUD mobile, teclado e controle Bluetooth"
          >
            <Settings className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Configuração</span>
          </button>
        </div>
      </header>

      {/* Painel Configuração (topo direito) */}
      {configOpen && (
        <>
          <div
            className="pointer-events-auto fixed inset-0 z-40 bg-black/50"
            onClick={() => setConfigOpen(false)}
          />
          <div className="pointer-events-auto fixed top-16 right-3 sm:right-6 z-50 w-[min(92vw,380px)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-amber-400/35 bg-[#0b1017]/98 p-4 shadow-2xl backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-white">
                <Settings className="h-4 w-4 text-amber-400" />
                Configuração
              </span>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#161f2c] text-slate-300 hover:text-white cursor-pointer"
                title="Fechar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Sensibilidade do mouse */}
            <div className="rounded-xl border border-white/10 bg-[#121822] p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white">Sensibilidade</span>
                <span className="font-mono-hud text-xs font-bold text-amber-300">
                  {pcControls.mouseSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={pcControls.mouseSensitivity}
                onChange={(e) =>
                  onPcControlsChange({
                    ...pcControls,
                    mouseSensitivity: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>Lenta (0.30x)</span>
                <span>Padrão (1.00x)</span>
                <span>Rápida (2.50x)</span>
              </div>
            </div>

            {/* Gráfico */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-white">Gráfico</span>
                <span className="text-[11px] font-mono-hud text-amber-300">{qualityLabel}</span>
              </div>
              {renderPerfTierSelector()}
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {FPS_PRESETS.map((fpsOpt) => (
                  <button
                    key={fpsOpt.value}
                    type="button"
                    onClick={() => setTargetFps(fpsOpt.value)}
                    className={`rounded-lg border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                      targetFps === fpsOpt.value
                        ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="font-mono-hud text-xs font-bold">{fpsOpt.value}</div>
                    <div className="text-[9px] opacity-80">{fpsOpt.tag}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* HUD Mobile / Teclado / Controle Bluetooth */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setConfigOpen(false);
                  onOpenMobileHudEditor();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-amber-400/45 bg-amber-500/10 px-3 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Move className="h-4 w-4 text-amber-300" />
                  HUD Mobile
                </span>
                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                  Posição &amp; Tamanho
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfigOpen(false);
                  onOpenPcControls();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-sky-400/45 bg-sky-500/10 px-3 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Keyboard className="h-4 w-4 text-sky-300" />
                  Configurar Teclado
                </span>
                <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                  Teclas &amp; Mouse
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfigOpen(false);
                  onOpenGamepadControls();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-cyan-400/45 bg-cyan-500/10 px-3 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Gamepad2 className="h-4 w-4 text-cyan-300" />
                  Configurar Controle Bluetooth
                </span>
                <span className="rounded bg-cyan-500/25 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                  Gamepad
                </span>
              </button>
            </div>

            {/* Dono (antes ficava no topo e estourava o cabeçalho no celular) */}
            <div className="rounded-xl border border-amber-400/30 bg-[#111722] p-3 space-y-2">
              <span className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Crown className="h-4 w-4" />
                Administração do Dono
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfigOpen(false);
                    if (isOwnerSignedIn) onOpenOwnerPanel();
                    else onSignInAsOwner();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-2 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer"
                >
                  <Crown className="h-3.5 w-3.5 shrink-0" />
                  <span>{isOwnerSignedIn ? 'Painel & Ban' : 'Entrar como Dono'}</span>
                </button>
                <button
                  type="button"
                  disabled={ownerZipBusy}
                  onClick={() => {
                    setConfigOpen(false);
                    onQuickOwnerZip();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2 py-2 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>{ownerZipBusy ? 'Gerando...' : 'Baixar ZIP'}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Painel Pedidos de amizade (topo direito) — adicionar pessoa:
          nome + enviar. Os pedidos ficam salvos neste aparelho
          (localStorage) e os convites recebidos aparecem aqui. O jogo
          ainda é só com bots: o pedido NÃO chega a nenhum jogador de
          verdade — o painel diz isso com honestidade. */}
      {friendReqOpen && (
        <>
          <div
            className="pointer-events-auto fixed inset-0 z-40 bg-black/50"
            onClick={() => setFriendReqOpen(false)}
          />
          <div className="pointer-events-auto fixed top-16 right-3 sm:right-6 z-50 w-[min(92vw,380px)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-amber-400/35 bg-[#0b1017]/98 p-4 shadow-2xl backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="currentColor" aria-hidden="true">
                  <circle cx="8" cy="8.5" r="3.4" />
                  <path d="M1.8 19.5c.5-3.4 3-5.4 6.2-5.4s5.7 2 6.2 5.4z" />
                  <circle cx="16.8" cy="9.5" r="2.9" />
                  <path d="M14.6 15.2c2.9.2 5.2 2 5.9 4.9H14.6z" />
                </svg>
                Pedidos de amizade
              </span>
              <button
                type="button"
                onClick={() => setFriendReqOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#161f2c] text-slate-300 hover:text-white cursor-pointer"
                title="Fechar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-[11px] leading-relaxed text-sky-200">
              O TOPOX ainda é só com bots — o pedido fica salvo neste aparelho e não chega a nenhum jogador
              de verdade. Quando tiver multiplayer de verdade, os pedidos vão valer.
            </p>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Nome da pessoa
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={18}
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') sendFriendRequest();
                  }}
                  placeholder="Nick do amigo"
                  className="w-full min-w-0 rounded-lg border border-white/15 bg-[#121820] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={sendFriendRequest}
                  className="shrink-0 rounded-lg bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  Enviar pedido
                </button>
              </div>
              {friendReqSent && (
                <p className="mt-1.5 text-[11px] font-bold text-emerald-300">Pedido enviado ✓</p>
              )}
            </div>

            {incomingInvites.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-white">
                  Convites recebidos ({incomingInvites.length})
                </span>
                {incomingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-500/10 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-amber-200">{inv.fromName}</div>
                      <div className="font-mono-hud text-[10px] text-slate-300">
                        Sala {inv.roomId} · {inv.memberCount}/4
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onRespondInvite(inv.id, true);
                          setFriendReqOpen(false);
                          openModal('friends');
                        }}
                        className="rounded-md bg-emerald-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        Aceitar
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondInvite(inv.id, false)}
                        className="rounded-md border border-white/15 bg-[#121820] px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-rose-300 cursor-pointer"
                      >
                        Recusar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {sentFriendRequests.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-white">
                  Pedidos enviados ({sentFriendRequests.length})
                </span>
                {sentFriendRequests.map((r) => (
                  <div
                    key={`${r.name}-${r.date}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#121820] px-3 py-2"
                  >
                    <span className="truncate text-xs font-bold text-white">{r.name}</span>
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      Enviado ✓ · {r.date}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setFriendReqOpen(false);
                openModal('friends');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/45 bg-sky-500/10 px-3 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 transition-colors cursor-pointer"
            >
              <Users className="h-4 w-4 text-sky-300" />
              Ver lista de Amigos
            </button>
          </div>
        </>
      )}

      {/* NOVO LOBBY v2 — SALA DE ESPERA (GitHub: polytopia-clone lobby
          room + ready + player list, Interview-Battle live lobby with
          all_ready, Stronghold-Protocol room.create/join/ready/seats).
          Estrutura nova, diferente do lobby antigo de 3 colunas: a sala
          é o centro (slots + pronto + modo + mapa + jogar) e Loja, Skins,
          Amigos, Operador e Sala abrem como modal. Nada foi removido. */}
      <div className="flex flex-1 flex-col gap-3 min-h-0 py-1 lg:py-2">
{incomingInvites.length > 0 && (
                <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-400/55 bg-amber-500/12 px-2.5 py-2 shrink-0">
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-amber-200">
                      Convite de {incomingInvites[0].fromName}
                    </div>
                    <div className="font-mono-hud text-[10px] text-slate-300">
                      Sala {incomingInvites[0].roomId} · {incomingInvites[0].memberCount}/4
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onRespondInvite(incomingInvites[0].id, true);
                        openModal('friends');
                      }}
                      className="flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                      <span>Aceitar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondInvite(incomingInvites[0].id, false)}
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-[#121820] text-slate-300 hover:text-rose-300 cursor-pointer"
                      title="Recusar"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}

        {/* Layout 2026-12-09 (estilo Free Fire: menu na esquerda):
            no PC são 3 colunas — menu 220 px | PALCO 3D transparente no
            meio | sala + eventos 300 px à direita — e o operador fica no
            vão livre (câmera do engine enquadra ali). No celular o menu
            vira uma linha horizontal no topo, depois vem o palco (faixa
            transparente de 54dvh, corpo inteiro do operador), a sala e
            os eventos, com rolagem. */}
        <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[220px_minmax(0,1fr)_300px] lg:items-start gap-3 lg:gap-5 min-h-0">
          {/* MENU DA ESQUERDA (estilo Free Fire: tudo na esquerda) —
              Loja, Skins, Personagens, Sala, Amigos, Passe, Operador,
              Missões, nessa ordem. No PC é uma coluna vertical; no
              celular vira uma linha horizontal com rolagem no topo, sem
              cobrir o operador. */}
          <nav className="pointer-events-auto order-1 lg:order-1 lg:col-start-1 lg:row-start-1 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 shrink-0 w-full lg:w-auto self-start">
            {[
              { key: 'loja', label: 'Loja', icon: <ShoppingBag className="h-5 w-5 text-amber-400" />, badge: 0, onClick: () => openModal('shop') },
              { key: 'skins', label: 'Skins', icon: <Sparkles className="h-5 w-5 text-cyan-300" />, badge: 0, onClick: () => { setShopCat('skins'); openModal('skins'); } },
              { key: 'personagens', label: 'Personagens', icon: <User className="h-5 w-5 text-emerald-300" />, badge: 0, onClick: () => openModal('customize') },
              { key: 'sala', label: 'Sala', icon: <Home className="h-5 w-5 text-amber-300" />, badge: 0, onClick: () => openModal('match') },
              { key: 'amigos', label: 'Amigos', icon: <Users className="h-5 w-5 text-sky-300" />, badge: incomingInvites.length, onClick: () => openModal('friends') },
              { key: 'passe', label: 'Passe', icon: <Ticket className="h-5 w-5 text-amber-300" />, badge: passAndMissionBadge, onClick: () => onOpenPass('passe') },
              { key: 'operador', label: 'Operador', icon: <Palette className="h-5 w-5 text-emerald-300" />, badge: 0, onClick: () => openModal('customize') },
              { key: 'missoes', label: 'Missões', icon: <Target className="h-5 w-5 text-sky-300" />, badge: 0, onClick: () => onOpenPass('missoes') },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="relative flex shrink-0 flex-col lg:flex-row items-center lg:justify-start gap-1 lg:gap-2.5 rounded-xl border border-white/12 bg-[#0a0f18]/90 px-3 py-2 lg:py-2.5 text-[11px] lg:text-sm font-bold leading-tight text-slate-200 hover:border-amber-400/50 hover:text-white transition-colors cursor-pointer"
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute top-1 right-1 lg:static lg:ml-auto rounded bg-amber-400 px-1.5 font-mono-hud text-[10px] font-black text-slate-950">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
          {/* PALCO 3D do operador — zona transparente, arraste para girar.
              Primeiro no celular (operador visível ao abrir o lobby) e
              coluna central no PC. Não tem fundo: o 3D aparece através. */}
          <div className="order-2 lg:order-2 lg:col-start-2 lg:row-start-1 flex min-w-0 h-[54dvh] min-h-[250px] lg:h-[calc(100dvh-15rem)] lg:min-h-[430px] lg:max-h-[640px] lg:self-start">
        {/* Interactive 3D Character Spin Zone (works on BOTH Mobile & Desktop!) */}
        <div
          className="pointer-events-auto flex flex-1 items-end justify-center pb-2 lg:pb-4 cursor-grab active:cursor-grabbing"
          onMouseDown={(e) => {
            dragging.current = true;
            lastX.current = e.clientX;
          }}
          onMouseMove={(e) => {
            if (!dragging.current) return;
            const dx = e.clientX - lastX.current;
            lastX.current = e.clientX;
            onRotateCharacter(dx);
          }}
          onMouseUp={() => {
            dragging.current = false;
          }}
          onMouseLeave={() => {
            dragging.current = false;
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) lastX.current = e.touches[0].clientX;
          }}
          onTouchMove={(e) => {
            if (!e.touches[0]) return;
            const dx = e.touches[0].clientX - lastX.current;
            lastX.current = e.touches[0].clientX;
            onRotateCharacter(dx);
          }}
        >
          <span className="rounded-lg bg-[#0a0e15]/80 border border-white/12 px-3 py-1 text-[11px] text-slate-200 shadow">
            Arraste aqui para girar o operador 360°
          </span>
        </div>
          </div>

          {/* SALA DE ESPERA — cartão da sala (você é o líder) */}
          <section className="pointer-events-auto order-3 lg:order-3 lg:col-start-3 lg:row-start-1 w-full lg:w-auto shrink-0 self-start rounded-3xl border border-white/12 bg-[#0a0f18]/92 p-4 sm:p-5 shadow-2xl backdrop-blur-md flex flex-col gap-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base sm:text-lg font-black tracking-wide text-white">
                    SALA DE ESPERA
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Você é o líder · os bots companheiros entram prontos
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="rounded-lg border border-white/15 bg-[#121820] px-2.5 py-2 font-mono-hud text-xs font-bold text-amber-300">
                  {squad ? squad.roomId : roomId}
                </span>
                <button
                  type="button"
                  title="Copiar código da sala"
                  onClick={() => {
                    const code = squad ? squad.roomId : roomId;
                    const done = () => {
                      setRoomCopied(true);
                      setTimeout(() => setRoomCopied(false), 2000);
                    };
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(code).then(done).catch(done);
                    } else {
                      done();
                    }
                  }}
                  className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                    roomCopied
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-[#121820] text-slate-200 hover:border-amber-400/50'
                  }`}
                >
                  {roomCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{roomCopied ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
            </div>

                    {/* Minha Equipe + Pronto — sistema de lobby (2026-12-09,
                        GitHub: UNOWebGame lista de jogadores por sala +
                        solid-journey ready/check-in + Brunnenkraut times).
                        Você + bots companheiros (sempre prontos); o check-in
                        é local e destaca o botão de jogar. */}
                    <div className="rounded-2xl border border-white/12 bg-[#0d1622] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-bold text-white">
                          <Users className="h-4 w-4 text-amber-300 shrink-0" />
                          Minha Equipe
                        </span>
                        <span className="rounded-full bg-cyan-500/15 px-2.5 py-1 font-mono-hud text-[10px] font-bold text-cyan-200">
                          {`${TEAM_MODES.find((m) => m.id === teamMode)?.size ?? 1}/${TEAM_MODES.find((m) => m.id === teamMode)?.size ?? 1} na sala`}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/10 px-3 py-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 font-display text-xs font-black text-slate-950">
                            {(playerName || 'O').slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="break-words text-xs font-bold leading-tight text-white">{playerName || 'Operador'}</div>
                            <div className="text-[10px] font-semibold text-amber-300">Você · Líder</div>
                          </div>
                          <span className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black ${lobbyReady ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300'}`}>
                            {lobbyReady ? 'PRONTO ✓' : 'A ESPERAR'}
                          </span>
                        </div>
                        {Array.from({ length: (TEAM_MODES.find((m) => m.id === teamMode)?.size ?? 1) - 1 }).map((_, i) => (
                          <div key={i} className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#121820] px-3 py-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-500/25 font-display text-xs font-black text-cyan-200">
                              B
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">BOT {['Alfa', 'Bravo', 'Charlie'][i] ?? i + 1}</div>
                              <div className="text-[10px] font-semibold text-cyan-300">Bot do seu time</div>
                            </div>
                            <span className="ml-auto shrink-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                              PRONTO ✓
                            </span>
                          </div>
                        ))}
                        {(TEAM_MODES.find((m) => m.id === teamMode)?.size ?? 1) === 1 && (
                          <div className="flex items-center rounded-xl border border-dashed border-white/15 px-3 py-2.5 text-[11px] text-slate-400">
                            Solo — sem companheiros. Troque o modo acima para jogar em dupla, trio ou esquadrão.
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !lobbyReady;
                          setLobbyReady(next);
                          try {
                            localStorage.setItem('apex-lobby-ready', next ? '1' : '0');
                          } catch {
                            // ignore
                          }
                        }}
                        className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-sm font-bold transition-all cursor-pointer ${
                          lobbyReady
                            ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : 'border border-amber-400/60 bg-[#141007] text-amber-200 hover:bg-amber-500/15'
                        }`}
                      >
                        <Check className="h-5 w-5" />
                        <span>{lobbyReady ? 'Você está PRONTO ✓ — toque para cancelar' : 'Confirmar: ESTOU PRONTO'}</span>
                      </button>
                    </div>



        <LobbyModes teamMode={teamMode} onTeamModeChange={onTeamModeChange} />



        <button
          type="button"
          onClick={() => openModal('match')}
          className="flex items-center gap-3 overflow-hidden rounded-2xl border border-white/12 bg-[#0d1622]/95 p-0 text-left shadow-xl hover:border-amber-300/60 transition-colors cursor-pointer"
          title="Battle Royale — Ilha Aurora: abrir a Sala"
        >
          <span className="flex min-w-0 flex-1 items-center gap-3 p-3">
            <Users className="h-6 w-6 shrink-0 text-amber-300" />
            <span className="min-w-0">
              <span className="block truncate font-display text-sm font-black tracking-wide text-amber-300">
                BATTLE ROYALE
              </span>
              <span className="block truncate text-xs text-slate-200">
                Ilha Aurora · {teamMode === 'solo' ? 'Solo' : `${TEAM_MODES.find((m) => m.id === teamMode)?.size}v${TEAM_MODES.find((m) => m.id === teamMode)?.size}`} · 30 bots
              </span>
            </span>
          </span>
          {/* Miniatura do mapa — apex-drop-ice.jpg (existe em public/).
              Se o arquivo faltar no GitHub, a imagem se esconde e fica o
              texto "ILHA AURORA" — nunca ícone quebrado nem alt vazando. */}
          <span className="relative flex h-[64px] w-[104px] shrink-0 items-center justify-center overflow-hidden bg-[#12202e]">
            <span className="px-1 text-center font-display text-[9px] font-black leading-tight text-emerald-300">
              ILHA AURORA
            </span>
            <img
              src="/apex-drop-ice.jpg"
              alt=""
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </span>
        </button>



          {/* Squad Summary Strip & Start CTA pinned at bottom of panel */}
          {squad && (
            <div className="mt-2.5 flex items-center justify-between rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setTab('friends')}
                className="flex items-center gap-1.5 font-semibold text-sky-200 hover:text-white cursor-pointer"
              >
                <Users className="h-3.5 w-3.5 text-sky-300" />
                <span>Esquadrão {squad.members.length}/4 · Sala {squad.roomId}</span>
              </button>
              <button
                type="button"
                onClick={onLeaveSquad}
                className="text-[10px] font-semibold text-rose-300 hover:underline cursor-pointer"
              >
                Sair Squad
              </button>
            </div>
          )}

          {isSquadMember ? (
            <button
              type="button"
              onClick={() => {
                const me = squad?.members.find((m) => m.uid === selfUid);
                onToggleReady(!(me?.ready ?? false));
              }}
              className={`mt-2.5 flex w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-bold transition-all shadow-lg cursor-pointer ${
                squad?.members.find((m) => m.uid === selfUid)?.ready
                  ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border border-amber-400/60 bg-[#141007] text-amber-200 hover:bg-amber-500/15'
              }`}
            >
              <Users className="h-5 w-5" />
              <span>
                {squad?.members.find((m) => m.uid === selfUid)?.ready
                  ? `Pronto · Aguardando ${squadLeaderName}`
                  : 'Confirmar Pronto no Esquadrão'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartMatch}
              className={`mt-2.5 flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-4 py-2.5 font-display text-base font-black italic tracking-wide text-slate-950 hover:brightness-110 active:scale-[0.99] transition-all shadow-lg shadow-amber-500/40 cursor-pointer ${
                lobbyReady ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0a0f18]' : ''
              }`}
            >
              <span>
                {squad
                  ? `JOGAR ONLINE » (${squad.members.length}/4)`
                  : lobbyReady
                    ? 'JOGAR ONLINE » · PRONTO ✓'
                    : 'JOGAR ONLINE »'}
              </span>
            </button>
          )}

          </section>

          {/* DIREITA (PC) / ABAIXO (celular): eventos + recompensas.
              Fica na 3ª coluna no PC, abaixo da sala (nunca por cima do
              operador), e abaixo da sala no celular. O menu foi para a
              coluna da esquerda. */}
          <div className="order-4 lg:order-4 lg:col-start-3 lg:row-start-2 shrink-0 w-full lg:w-auto self-start flex flex-col gap-3">
        {/* EVENTOS e RECOMPENSAS DIÁRIAS — coluna da direita, abaixo da sala. */}
        <button
          type="button"
          onClick={() => onOpenPass('passe')}
          className="flex items-center gap-3 rounded-2xl border border-white/12 bg-[#0d1622]/95 p-3 text-left shadow-xl hover:border-amber-300/60 transition-colors cursor-pointer"
        >
          <span className="flex flex-col items-center gap-0.5 shrink-0">
            <Gift className="h-5 w-5 text-amber-300" />
            <span className="text-[10px] font-black tracking-wide text-white">EVENTOS</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold leading-snug text-amber-200">Passe Ruptura · Temp. 01</span>
            <span className="block text-[11px] leading-snug text-slate-300">
              {passAndMissionBadge > 0
                ? passAndMissionBadge === 1
                  ? '1 recompensa para resgatar'
                  : `${passAndMissionBadge} recompensas para resgatar`
                : 'Recompensas do passe e missões'}
            </span>
          </span>
          {/* Baú dourado (CSS, sem imagem externa) */}
          <span className="relative flex h-11 w-14 shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 shadow-lg shadow-amber-500/40">
            <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-amber-200/80" />
            <span className="absolute left-1/2 top-0 h-full w-2 -translate-x-1/2 bg-amber-200/70" />
            <Gift className="relative h-5 w-5 text-amber-950" />
          </span>
        </button>



        <div className="rounded-2xl border border-white/12 bg-[#0d1622]/95 p-3 shadow-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/40">
              <Gift className="h-5 w-5 text-amber-300" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-black tracking-wide text-white">RECOMPENSAS DIÁRIAS</div>
              <div className="font-mono-hud text-[11px] font-bold text-amber-300">
                {`Reseta em ${dailyCountdown}`}
              </div>
            </div>
            <button
              type="button"
              onClick={onClaimDailyCrystals}
              disabled={storeProfile.lastCrystalClaimDay === todayDayKey()}
              className={`shrink-0 rounded-lg border px-3 py-2 text-[11px] font-black transition-colors ${
                storeProfile.lastCrystalClaimDay === todayDayKey()
                  ? 'border-white/10 bg-[#121820] text-slate-500 cursor-default'
                  : 'border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
              }`}
            >
              {storeProfile.lastCrystalClaimDay === todayDayKey() ? 'Resgatado ✓' : 'Resgatar +10 Dimas'}
            </button>
          </div>
        </div>

          </div>
        </div>
      </div>

      {/* Modal dos painéis (Loja / Skins / Amigos / Operador / Sala) */}
      {modal && (
        <>
          <div
            className="pointer-events-auto fixed inset-0 z-40 bg-black/60"
            onClick={() => setModal(null)}
          />
          <div className="pointer-events-auto fixed z-50 inset-x-3 top-20 bottom-4 sm:inset-x-auto sm:right-6 sm:left-auto sm:top-16 sm:bottom-6 sm:w-[min(92vw,560px)] flex flex-col rounded-3xl border border-cyan-200/15 bg-[#0a0f18]/98 shadow-2xl backdrop-blur-md overflow-hidden">
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="text-sm font-bold text-white">{modalTitle}</span>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#161f2c] text-slate-300 hover:text-white cursor-pointer"
                title="Fechar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 min-h-0">
{tab === 'friends' ? (
                  <LobbyFriendsTab
                    selfUid={selfUid}
                    selfName={playerName}
                    friends={friends}
                    onlinePlayers={onlinePlayers}
                    squad={squad}
                    incomingInvites={incomingInvites}
                    feedback={socialFeedback}
                    connected={socialConnected}
                    onAddFriend={onAddFriend}
                    onRemoveFriend={onRemoveFriend}
                    onInvitePlayer={onInvitePlayer}
                    onRespondInvite={onRespondInvite}
                    onLeaveSquad={onLeaveSquad}
                    onKickMember={onKickMember}
                    onToggleReady={onToggleReady}
                  />
                ) : tab === 'shop' || tab === 'skins' ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-sm sm:text-base font-bold text-white">
                          {isSkinsTab ? 'Skins TOPOX' : 'Loja Tática TOPOX'}
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          {isSkinsTab
                            ? 'Skins de arma e de gelo — as que o jogo já vende, num só lugar'
                            : 'Abates (+4~12), Airdrops (+15), Vitórias (+40) e Missões rendem Diamantes'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-1 font-mono-hud text-xs font-bold text-amber-300">
                          <Coins className="h-3.5 w-3.5" />
                          {storeProfile.coins}
                        </div>
                        <div className="flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/12 px-2 py-1 font-mono-hud text-xs font-bold text-sky-300">
                          <Gem className="h-3.5 w-3.5" />
                          {storeProfile.crystals}
                        </div>
                      </div>
                    </div>

                    {/* Banco de Diamantes: Bônus Diário & Missões */}
                    <div className="rounded-xl border border-sky-400/35 bg-[#0e1722] p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1.5 font-bold text-sky-200">
                          <Gem className="h-3.5 w-3.5 text-sky-400" />
                          Banco de Diamantes (Dimas)
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenPass('missoes')}
                          className="text-[10px] font-bold text-amber-300 hover:underline cursor-pointer"
                        >
                          Ver Missões →
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={onClaimDailyCrystals}
                          disabled={storeProfile.lastCrystalClaimDay === todayDayKey()}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                            storeProfile.lastCrystalClaimDay === todayDayKey()
                              ? 'border-white/10 bg-[#121820] text-slate-500 cursor-default'
                              : 'border-sky-400/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 cursor-pointer'
                          }`}
                        >
                          <Gift className="h-3.5 w-3.5" />
                          <span>
                            {storeProfile.lastCrystalClaimDay === todayDayKey()
                              ? 'Diário Resgatado'
                              : 'Bônus +10 Dimas'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={onConvertCoinsToCrystals}
                          disabled={storeProfile.coins < 100}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                            storeProfile.coins >= 100
                              ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer'
                              : 'border-white/10 bg-[#121820] text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="h-3 w-3 text-amber-400" />
                          <span>100 → +5</span>
                          <Gem className="h-3 w-3 text-sky-400" />
                        </button>
                      </div>
                    </div>

                    {/* Shop Categories — no modo Skins só Armas e Gelo */}
                    <div className={`grid gap-1.5 ${isSkinsTab ? 'grid-cols-2' : 'grid-cols-3'}`}>
                      {(isSkinsTab
                        ? ([
                            { id: 'skins', label: 'Armas' },
                            { id: 'barricadas', label: 'Gelo APEX' },
                          ] as const)
                        : ([
                            { id: 'roupas', label: 'Roupas' },
                            { id: 'skins', label: 'Skins Arma' },
                            { id: 'barricadas', label: 'Gelo APEX' },
                          ] as const)
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setShopCat(cat.id)}
                          className={`rounded-lg border py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            shopCat === cat.id
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    {/* Shop Item List */}
                    <div className="space-y-2">
                      {filteredShop.map((item) => {
                        const unlocked = storeProfile.unlockedIds.includes(item.id) || item.price === 0;
                        const equipped = isItemEquipped(item, appearance);
                        const isCrystalItem = item.currency === 'crystals';
                        const canAfford = isCrystalItem
                          ? storeProfile.crystals >= item.price
                          : storeProfile.coins >= item.price;

                        return (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                              equipped
                                ? 'border-emerald-400/60 bg-emerald-500/10'
                                : isCrystalItem
                                ? 'border-cyan-400/35 bg-[#101924]'
                                : 'border-white/12 bg-[#121820]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {/* Visual Preview Swatch / Mini Barricade Badge */}
                              {item.category === 'barricadas' ? (
                                <div
                                  className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-lg border-2 text-center shadow-inner"
                                  style={{
                                    backgroundColor: item.previewHex,
                                    borderColor: item.accentHex || '#ffffff',
                                  }}
                                >
                                  <Snowflake className="h-3 w-3 text-slate-950/80" />
                                  <span className="text-[7px] font-black leading-tight text-slate-950 tracking-tighter">
                                    TOPOX
                                  </span>
                                </div>
                              ) : (
                                <div
                                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/25 shadow-inner"
                                  style={{
                                    background: `linear-gradient(135deg, ${item.previewHex} 55%, ${item.accentHex || item.previewHex} 55%)`,
                                  }}
                                />
                              )}

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-bold text-white">
                                    {item.name}
                                  </span>
                                  {isCrystalItem && (
                                    <span className="shrink-0 rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-300 border border-sky-400/35">
                                      Dimas
                                    </span>
                                  )}
                                </div>
                                <div className="line-clamp-2 text-[10px] text-slate-400 leading-snug">
                                  {item.description}
                                </div>
                              </div>
                            </div>

                            {unlocked ? (
                              <button
                                type="button"
                                onClick={() => onEquipShopItem(item)}
                                disabled={equipped}
                                className={`shrink-0 flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                                  equipped
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                                    : 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                                }`}
                              >
                                {equipped && <Check className="h-3 w-3" />}
                                <span>{equipped ? 'Equipado' : 'Equipar'}</span>
                              </button>
                            ) : item.rankRequiredPoints &&
                              storeProfile.rankedPoints < item.rankRequiredPoints ? (
                              // Ranqueada: item travado pela patente (Blusa TOPOX
                              // = Mestre). Não pode comprar — desbloqueia grátis no Mestre.
                              <button
                                type="button"
                                disabled
                                title={`Alcance a patente ${item.rankRequired} na Ranqueada TOPOX para desbloquear grátis`}
                                className="shrink-0 flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-bold text-violet-200 whitespace-nowrap cursor-not-allowed"
                              >
                                <Lock className="h-3 w-3" />
                                <span>
                                  {item.rankRequired} · faltam{' '}
                                  {item.rankRequiredPoints - storeProfile.rankedPoints} PR
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onBuyShopItem(item)}
                                disabled={!canAfford}
                                className={`shrink-0 flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono-hud text-[11px] font-bold transition-colors whitespace-nowrap ${
                                  canAfford
                                    ? isCrystalItem
                                      ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer'
                                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                                    : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                                }`}
                              >
                                {isCrystalItem ? (
                                  <Gem className="h-3 w-3" />
                                ) : (
                                  <Coins className="h-3 w-3" />
                                )}
                                <span>{item.price}</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : tab === 'customize' ? (
                  <>
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm sm:text-base font-bold text-white">
                        Customizar Tudo no Operador
                      </h2>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={randomizeAppearance}
                          className="flex items-center gap-1 rounded border border-white/15 bg-[#121820] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer"
                          title="Aleatório"
                        >
                          <Shuffle className="h-3 w-3 text-amber-400" />
                          <span>Aleatório</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAppearance({ ...DEFAULT_APPEARANCE })}
                          className="flex items-center gap-1 rounded border border-white/15 bg-[#121820] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer"
                          title="Visual Padrão"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Padrão</span>
                        </button>
                      </div>
                    </div>

                    {/* Personagem 3D (2026-12-10, vinish.dev CC BY 4.0):
                        Paraquedista é o PADRÃO (escolha do Gilberto na
                        prévia), Médica de Combate é a segunda opção e
                        Soldado de Infantaria é a terceira (arquivo
                        enviado pelo Gilberto em 10/12/2026).
                        2026-12-11, pedido do Gilberto: SÓ esses 3
                        humanos realistas no Operador. Rogue, Soldado
                        (Mixamo), Bárbaro e Mago saíram da lista — os
                        bots também usam só os 3 humanos agora. */}
                    <div className="mb-3">
                      <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                        Personagem
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'paratrooper', name: 'Paraquedista', desc: 'Padrão · paraquedas' },
                            { id: 'medic', name: 'Médica de Combate', desc: 'Humana realista' },
                            { id: 'infantry', name: 'Soldado de Infantaria', desc: 'Humano realista · vinish' },
                          ] as { id: CharacterGlbId; name: string; desc: string }[]
                        ).map((c) => {
                          const active = (appearance.characterGlb ?? 'paratrooper') === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => updateApp('characterGlb', c.id)}
                              className={`rounded-lg border px-2.5 py-2 text-left cursor-pointer ${
                                active
                                  ? 'border-amber-400 bg-amber-400/15'
                                  : 'border-white/15 bg-[#121820] hover:border-amber-400/50'
                              }`}
                            >
                              <span className="block text-xs font-bold text-white">{c.name}</span>
                              <span className="block text-[10px] text-slate-400">{c.desc}</span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-slate-500">
                        O personagem aparece no lobby e na partida. Se o arquivo do modelo não
                        estiver no GitHub, o boneco antigo aparece e o aviso vermelho avisa.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Capacete
                        </label>
                        <select
                          value={appearance.helmetStyle}
                          onChange={(e) => updateApp('helmetStyle', e.target.value as HelmetStyle)}
                          className="w-full rounded-lg border border-white/15 bg-[#121820] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="tactical_nvg">Tático NVG</option>
                          <option value="dual_nvg">Visão Noturna Dupla</option>
                          <option value="comms_cap">Boné Comms</option>
                          <option value="heavy_visor">Blindado Pesado</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Máscara Facial
                        </label>
                        <select
                          value={appearance.maskStyle}
                          onChange={(e) => updateApp('maskStyle', e.target.value as MaskStyle)}
                          className="w-full rounded-lg border border-white/15 bg-[#121820] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="v_respirator">Respirador em V</option>
                          <option value="full_balaclava">Balaclava Completa</option>
                          <option value="open_jaw">Rosto Aberto</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <SwatchRow
                        label="Cor do Capacete"
                        value={appearance.helmetColor}
                        options={COLOR_SWATCHES.helmet}
                        onChange={(hex) => updateApp('helmetColor', hex)}
                      />
                      <SwatchRow
                        label="Lente do Visor"
                        value={appearance.visorColor}
                        options={COLOR_SWATCHES.visor}
                        onChange={(hex) => updateApp('visorColor', hex)}
                      />
                      <SwatchRow
                        label="Lenço no Pescoço"
                        value={appearance.scarfColor}
                        options={COLOR_SWATCHES.scarf}
                        onChange={(hex) => updateApp('scarfColor', hex)}
                      />
                      <SwatchRow
                        label="Cor do Colete"
                        value={appearance.vestColor}
                        options={COLOR_SWATCHES.vest}
                        onChange={(hex) => updateApp('vestColor', hex)}
                      />
                      <SwatchRow
                        label="Uniforme Tático"
                        value={appearance.suitColor}
                        options={COLOR_SWATCHES.suit}
                        onChange={(hex) => updateApp('suitColor', hex)}
                      />
                      <SwatchRow
                        label="Cor das Luvas"
                        value={appearance.gloveColor}
                        options={COLOR_SWATCHES.glove}
                        onChange={(hex) => updateApp('gloveColor', hex)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 items-end">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Mochila
                        </label>
                        <select
                          value={appearance.backpackStyle}
                          onChange={(e) => updateApp('backpackStyle', e.target.value as BackpackStyle)}
                          className="w-full rounded-lg border border-white/15 bg-[#121820] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="assault">Mochila Assalto</option>
                          <option value="radio">Rádio Tático</option>
                          <option value="compact">Compacta</option>
                          <option value="none">Sem Mochila</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateApp('holsters', !appearance.holsters)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          appearance.holsters
                            ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                            : 'border-white/15 bg-[#121820] text-slate-400'
                        }`}
                      >
                        Coldres Coxa: {appearance.holsters ? 'Sim' : 'Não'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Arma em Mãos
                        </label>
                        <select
                          value={appearance.previewWeapon}
                          onChange={(e) => updateApp('previewWeapon', e.target.value as WeaponId)}
                          className="w-full rounded-lg border border-white/15 bg-[#121820] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="m416">M416 Carabina</option>
                          <option value="akm">AKM 7.62</option>
                          <option value="vector">Vector .45</option>
                          <option value="spas12">SPAS-12 Tática</option>
                          <option value="awm">AWM .338 Sniper</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Pintura da Arma
                        </label>
                        <select
                          value={appearance.weaponFinish}
                          onChange={(e) => updateApp('weaponFinish', e.target.value as WeaponFinish)}
                          className="w-full rounded-lg border border-white/15 bg-[#121820] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="classic">Preto Tático</option>
                          <option value="gold">Ouro Real</option>
                          <option value="cobalt">Azul Cobalto</option>
                          <option value="crimson">Carmesim</option>
                          <option value="arctic">Branco Ártico</option>
                          <option value="emerald">Esmeralda</option>
                          <option value="cyber">Ciber Violeta</option>
                          {storeProfile.unlockedIds.includes('skin_crystal') && (
                            <option value="crystal">Prisma Ápex Ciano</option>
                          )}
                          {storeProfile.unlockedIds.includes('skin_ruptura_cyan') && (
                            <option value="ruptura_cyan">Rifle Ruptura Azul</option>
                          )}
                          {storeProfile.unlockedIds.includes('skin_ruptura_violet') && (
                            <option value="ruptura_violet">Rifle Ruptura Violeta</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Barricada de Gelo Equipada (Textura TOPOX)
                      </label>
                      <select
                        value={appearance.barricadeSkin}
                        onChange={(e) => updateApp('barricadeSkin', e.target.value as BarricadeSkinId)}
                        className="w-full rounded-lg border border-sky-400/35 bg-[#121820] px-2.5 py-1.5 text-xs text-sky-200 focus:border-sky-400 focus:outline-none"
                      >
                        <option value="apex_ice">Gelo Cristalino TOPOX</option>
                        {storeProfile.unlockedIds.includes('gelo_crystal') && (
                          <option value="crystal_ice">Gelo Prisma Ápex (Dimas)</option>
                        )}
                        {storeProfile.unlockedIds.includes('gelo_ruptura') && (
                          <option value="ruptura_ice">Gelo Ruptura Violeta (Passe)</option>
                        )}
                        {storeProfile.unlockedIds.includes('gelo_ruby') && (
                          <option value="ruby_ice">Gelo Rubi TOPOX</option>
                        )}
                        {storeProfile.unlockedIds.includes('gelo_gold') && (
                          <option value="gold_ice">Gelo Ouro TOPOX</option>
                        )}
                        {storeProfile.unlockedIds.includes('gelo_obsidian') && (
                          <option value="obsidian_ice">Gelo Obsidiana TOPOX</option>
                        )}
                        {storeProfile.unlockedIds.includes('mestre_gelo') && (
                          <option value="mestre_ice">Gelo Mestre (Passe · Nv. 15)</option>
                        )}
                      </select>
                    </div>


                    {/* Paraquedas Equipado (Passe Ruptura: Paraquedas Mestre, Nv. 25) */}
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Paraquedas Equipado
                      </label>
                      <select
                        value={appearance.parachuteSkin || 'classic'}
                        onChange={(e) => updateApp('parachuteSkin', e.target.value as ParachuteSkinId)}
                        className="w-full rounded-lg border border-red-400/35 bg-[#121820] px-2.5 py-1.5 text-xs text-red-200 focus:border-red-400 focus:outline-none"
                      >
                        <option value="classic">Paraquedas Clássico</option>
                        {storeProfile.unlockedIds.includes('mestre_paraquedas') && (
                          <option value="mestre">Paraquedas Mestre (Passe · Nv. 25)</option>
                        )}
                      </select>
                    </div>

                    {/* Personagem Mestre (Passe Ruptura nível 30) — vestir de novo depois de resgatar */}
                    {storeProfile.unlockedIds.includes('personagem_mestre') && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-red-400/50 bg-gradient-to-r from-[#1a0505] to-[#450a0a] px-3 py-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-red-100">Personagem Mestre</div>
                          <div className="truncate text-[10px] text-red-300/80">Visual Mestre · Nv. 30</div>
                        </div>
                        <button
                          type="button"
                          disabled={appearance.outfitTheme === 'mestre'}
                          onClick={() => {
                            const mestre = getPassCosmeticById('personagem_mestre');
                            if (mestre) setAppearance({ ...appearance, ...mestre.patch });
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                            appearance.outfitTheme === 'mestre'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                              : 'bg-red-600 text-white hover:bg-red-500 cursor-pointer'
                          }`}
                        >
                          {appearance.outfitTheme === 'mestre' ? 'Vestido' : 'Vestir Mestre'}
                        </button>
                      </div>
                    )}

                    {/* Mira Tática Equipada (Red Dot / 2x / 4x / 6x Térmica) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-medium text-slate-300">
                          Mira Tática Inicial (Tecla B na Partida)
                        </span>
                        <span className="text-[10px] font-bold text-amber-300">
                          {SCOPES[appearance.scopeId || 'red_dot'].zoomLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SCOPE_ORDER.map((sid: ScopeId) => {
                          const sp = SCOPES[sid];
                          const active = (appearance.scopeId || 'red_dot') === sid;
                          return (
                            <button
                              key={sid}
                              type="button"
                              onClick={() => updateApp('scopeId', sid)}
                              className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'border-amber-400 bg-amber-500/15'
                                  : 'border-white/12 bg-[#121820] hover:border-white/30'
                              }`}
                            >
                              <ScopeGraphic scopeId={sid} sizeClass="h-10 w-10 shrink-0" />
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-bold text-white">
                                  {sp.shortLabel}
                                </div>
                                <div className="font-mono-hud text-[10px]" style={{ color: sp.accentHex }}>
                                  Zoom {sp.zoomLabel}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Compact Passe Ruptura Banner inside Sala tab */}
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-purple-400/45 bg-gradient-to-r from-[#1a0f2e] to-[#0f172a] p-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-purple-200">
                          <Ticket className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                          <span className="truncate">PASSE RUPTURA · Nv.{passLevel.level}</span>
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {storeProfile.passPremium
                            ? 'Passe Premium Ativo · Veja suas recompensas'
                            : `Passe Completo: ${PASS_PRICE_DIAMONDS} Dimas · Faça Missões`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenPass('missoes')}
                          className="rounded-lg border border-sky-400/50 bg-sky-500/20 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                        >
                          Missões
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPass('passe')}
                          className="rounded-lg bg-amber-400 px-2.5 py-1 text-[10px] font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                        >
                          Abrir Passe
                        </button>
                      </div>
                    </div>

                    {/* Nick do Operador — travado (2026-12-09): 1ª vez grátis,
                        depois cada troca custa 99 Rubis (Dimas). O nick
                        aparece no lobby e nas partidas. */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                          Nick do Operador
                          {nickLocked ? (
                            <span className="flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              <Lock className="h-3 w-3" /> Travado
                            </span>
                          ) : (
                            <span className="rounded-md border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                              1ª vez grátis
                            </span>
                          )}
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            maxLength={NICK_MAX_LENGTH}
                            value={nickDraft}
                            onChange={(e) => {
                              setNickDraft(e.target.value);
                              setNickMsg(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveNick();
                            }}
                            placeholder="Seu nick"
                            className="w-full min-w-0 rounded-lg border border-white/15 bg-[#121820] px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={saveNick}
                            className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                              nickLocked
                                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                                : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            }`}
                          >
                            {nickLocked ? (
                              <>
                                <Gem className="h-3.5 w-3.5" />
                                <span>Trocar · {nickPrice} Rubis</span>
                              </>
                            ) : (
                              <span>Definir nick · Grátis</span>
                            )}
                          </button>
                        </div>
                        <div className="mt-1 text-[10px] leading-snug text-slate-400">
                          O nick aparece no lobby e nas partidas. A 1ª vez é grátis; depois,
                          cada troca custa {NICK_CHANGE_COST} Rubis (Dimas) — sem Rubis, não troca.
                        </div>
                        {nickMsg && (
                          <div
                            className={`mt-1 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                              nickMsg.kind === 'ok'
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            {nickMsg.text}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Sala Online · Código para convidar
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            maxLength={14}
                            disabled={isSquadMember}
                            value={squad ? squad.roomId : roomId}
                            onChange={(e) => {
                              const next = e.target.value.toUpperCase();
                              setRoomId(next);
                              onSquadRoomChange(next);
                            }}
                            placeholder="BR-ALPHA"
                            className="w-full min-w-0 rounded-lg border border-white/15 bg-[#121820] px-3 py-2 font-mono-hud text-xs sm:text-sm text-amber-300 placeholder-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-60"
                          />
                          <button
                            type="button"
                            title="Copiar código da sala"
                            onClick={() => {
                              const code = squad ? squad.roomId : roomId;
                              const done = () => {
                                setRoomCopied(true);
                                setTimeout(() => setRoomCopied(false), 2000);
                              };
                              if (navigator.clipboard?.writeText) {
                                navigator.clipboard.writeText(code).then(done).catch(done);
                              } else {
                                done();
                              }
                            }}
                            className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                              roomCopied
                                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                                : 'border-white/15 bg-[#121820] text-slate-200 hover:border-amber-400/50'
                            }`}
                          >
                            {roomCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{roomCopied ? 'Copiado!' : 'Copiar'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Control Platform */}
                    <div>
                      <span className="block text-[11px] font-medium text-slate-300 mb-1">
                        Plataforma e Controles
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setControlScheme('mobile')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            controlScheme === 'mobile'
                              ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                              : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          <Smartphone className="h-4 w-4 shrink-0" />
                          <span>Mobile (Celular)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setControlScheme('emulator')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            controlScheme === 'emulator'
                              ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                              : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          <Monitor className="h-4 w-4 shrink-0" />
                          <span>Emulador MSI 5</span>
                        </button>
                      </div>

                      {/* Platform-specific Controls Customizer */}
                      {controlScheme === 'emulator' ? (
                        <button
                          type="button"
                          onClick={onOpenPcControls}
                          className="mt-2 flex w-full items-center justify-between rounded-xl border border-sky-400/45 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Keyboard className="h-4 w-4 text-sky-300" />
                            Configurar Teclado (Só PC)
                          </span>
                          <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                            Teclas &amp; Mouse
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenMobileHudEditor}
                          className="mt-2 flex w-full items-center justify-between rounded-xl border border-amber-400/45 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Move className="h-4 w-4 text-amber-300" />
                            Personalizar HUD Mobile
                          </span>
                          <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                            Posição &amp; Tamanho
                          </span>
                        </button>
                      )}

                      {/* Tactical Damage Vibration Toggle */}
                      <button
                        type="button"
                        onClick={onToggleVibration}
                        className={`mt-2 flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                          vibrationEnabled
                            ? 'border-amber-400/55 bg-amber-500/12 text-amber-200'
                            : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Vibrate className={`h-4 w-4 shrink-0 ${vibrationEnabled ? 'text-amber-300' : 'text-slate-400'}`} />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">Vibração ao Sofrer Dano</div>
                            <div className="text-[10px] text-slate-400 truncate">
                              Feedback tátil no celular ao receber tiros ou dano da zona
                            </div>
                          </div>
                        </div>
                        <span
                          className={`ml-2 shrink-0 rounded-md px-2 py-0.5 font-mono-hud text-[11px] font-bold ${
                            vibrationEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {vibrationEnabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>

                    {/* 200+ / 240 FPS Selector (Mobile + PC) */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                        <span className="text-[11px] font-medium text-slate-300">
                          Taxa de Quadros (FPS Mobile &amp; PC)
                        </span>
                        <span className="text-[11px] font-mono-hud font-semibold text-emerald-400">
                          Até 240 FPS
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {FPS_PRESETS.map((fpsOpt) => (
                          <button
                            key={fpsOpt.value}
                            type="button"
                            onClick={() => setTargetFps(fpsOpt.value)}
                            className={`rounded-lg border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                              targetFps === fpsOpt.value
                                ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                                : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <div className="font-mono-hud text-xs font-bold">{fpsOpt.value}</div>
                            <div className="text-[9px] opacity-80">{fpsOpt.tag}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Graphics Quality (Works on Mobile & PC!) */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-medium text-slate-300">
                          Gráficos (Celular e Emulador)
                        </span>
                        {quality === 'realistic' && (
                          <span className="text-[10px] font-bold text-amber-300">
                            Sombras Soft 2K + Reflexos PBR
                          </span>
                        )}
                      </div>
                      {renderPerfTierSelector()}
                    </div>

                    {/* Turbo Auto Optimization Toggle */}
                    <button
                      type="button"
                      onClick={() => setAutoOptimize(!autoOptimize)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                        autoOptimize
                          ? 'border-emerald-400/70 bg-emerald-500/12 text-emerald-200'
                          : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Zap className={`h-4 w-4 shrink-0 ${autoOptimize ? 'text-emerald-400' : 'text-slate-400'}`} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">Otimização Turbo (Auto FPS)</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            Ajusta resolução dinâmica e sombras para manter FPS alto
                          </div>
                        </div>
                      </div>
                      <span
                        className={`ml-2 shrink-0 rounded-md px-2 py-0.5 font-mono-hud text-[11px] font-bold ${
                          autoOptimize ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {autoOptimize ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    {/* MSI 5 Resolution Preset */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-medium text-slate-300">
                          Resolução MSI App Player 5
                        </label>
                        <span className="text-[11px] font-mono-hud text-amber-400">
                          {activeRes.dpiLabel}
                        </span>
                      </div>
                      <select
                        value={resolutionId}
                        onChange={(e) => setResolutionId(e.target.value as MsiResolutionId)}
                        className="w-full rounded-lg border border-white/15 bg-[#121820] px-3 py-2 text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
                      >
                        {MSI5_RESOLUTIONS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Música do Lobby + Criador com Inteligência Artificial */}
                    <div className="rounded-xl border border-purple-400/40 bg-gradient-to-br from-[#131124] to-[#0d1420] p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Music className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                          <span className="text-[11px] font-bold text-purple-100 truncate">
                            Música do Lobby
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold shrink-0 ${
                              lobbyTrack.generatedByAi
                                ? 'bg-purple-500/30 text-purple-200 border border-purple-400/50'
                                : 'bg-slate-700/70 text-slate-300'
                            }`}
                          >
                            {lobbyTrack.generatedByAi ? 'IA Gemini' : 'Padrão'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={onToggleLobbyMusic}
                          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer shrink-0 ${
                            lobbyMusicEnabled && !muted
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/15 bg-[#121820] text-slate-300'
                          }`}
                        >
                          {lobbyMusicEnabled && !muted ? (
                            <>
                              <Pause className="h-3 w-3" />
                              <span>Tocando</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3" />
                              <span>Tocar</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-[#0b1018]/80 px-2.5 py-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-white">
                            {lobbyTrack.title}
                          </span>
                          <span className="font-mono-hud text-[10px] text-amber-300 shrink-0">
                            {lobbyTrack.bpm} BPM
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-slate-400">
                          {lobbyTrack.styleLabel} · {lobbyTrack.moodDescription}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <Volume2 className="h-3 w-3 text-purple-300 shrink-0" />
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={lobbyMusicVolume}
                            onChange={(e) => onChangeLobbyMusicVolume(parseFloat(e.target.value))}
                            className="w-full accent-purple-400 cursor-pointer h-1.5"
                            title="Volume da Música do Lobby"
                          />
                          <span className="font-mono-hud text-[10px] text-slate-300 w-8 text-right">
                            {Math.round(lobbyMusicVolume * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {LOBBY_MUSIC_VIBES.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setMusicVibe(v.id)}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-semibold text-left transition-colors cursor-pointer truncate ${
                              musicVibe === v.id
                                ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                                : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/30'
                            }`}
                            title={v.hint}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={120}
                          value={musicPrompt}
                          onChange={(e) => setMusicPrompt(e.target.value)}
                          placeholder="Tema opcional (ex: batida sombria de sniper)"
                          className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#101620] px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={lobbyMusicGenerating}
                          onClick={() => onGenerateAiLobbyMusic(musicVibe, musicPrompt)}
                          className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-purple-500 to-sky-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:brightness-110 transition-all cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          <span>{lobbyMusicGenerating ? 'Criando...' : 'Criar com IA'}</span>
                        </button>
                      </div>

                      {lobbyMusicError && (
                        <div className="rounded-lg border border-rose-500/45 bg-rose-950/50 px-2.5 py-1.5 text-[10px] text-rose-200 leading-snug">
                          {lobbyMusicError}
                        </div>
                      )}
                    </div>

                    {/* Owner Login & Owner-Only ZIP Controls inside Sala tab */}
                    <div className="rounded-xl border border-amber-400/30 bg-[#111722] p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                          <Crown className="h-3.5 w-3.5" />
                          <span>Administração do Dono</span>
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {isOwnerSignedIn ? 'Dono Conectado' : 'Exclusivo do Dono'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={isOwnerSignedIn ? onOpenOwnerPanel : onSignInAsOwner}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-2 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer"
                        >
                          <Crown className="h-3.5 w-3.5 shrink-0" />
                          <span>{isOwnerSignedIn ? 'Painel & Ban' : 'Entrar como Dono'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={ownerZipBusy}
                          onClick={onQuickOwnerZip}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-2 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          <span>{ownerZipBusy ? 'Gerando...' : 'Baixar ZIP'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
            </div>
          </div>
        </>
      )}

      {/* Rodapé — sem marcador de versão (o "LOBBY v2 · GitHub" fica só
          na barra superior; antes aparecia 3x e o do rodapé era cortado). */}
      <footer className="flex shrink-0 flex-wrap items-center justify-start gap-x-2 gap-y-0.5 px-1 text-[11px] text-slate-400">
        <span className="leading-snug">Modo Battle Royale · Call de Voz · Barricadas TOPOX</span>
        <span className="leading-snug text-slate-500">· Personagens Paraquedista/Médica/Soldado de Infantaria: vinish.dev (CC BY 4.0) · Base Aérea (Aeroporto Militar): vinish.dev (CC BY 4.0)</span>
      </footer>

      {/* Painel da Ranqueada (patentes + Blusa TOPOX) */}
      {rankedOpen && (
        <RankedPanel
          storeProfile={storeProfile}
          onClose={() => setRankedOpen(false)}
          onEquipShirt={() => {
            const shirt = SHOP_ITEMS.find((it) => it.id === MASTER_SHIRT_ITEM_ID);
            if (shirt) onEquipShopItem(shirt);
            setRankedOpen(false);
          }}
        />
      )}

    </div>
  );
}
