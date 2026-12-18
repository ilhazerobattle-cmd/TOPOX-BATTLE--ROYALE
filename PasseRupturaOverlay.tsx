import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Crown,
  Gem,
  Gift,
  HardHat,
  Lock,
  Settings,
  Shield,
  Shirt,
  ShoppingBag,
  Skull,
  Snowflake,
  Sparkles,
  Target,
  Ticket,
  Umbrella,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  SCOPES,
  SCOPE_ORDER,
  type CharacterAppearance,
  type ScopeId,
} from './protocol.ts';
import type { PlayerStoreProfile } from './shopCatalog.ts';
import { todayDayKey } from './shopCatalog.ts';
import {
  LEVEL_BUY_PRICE_DIAMONDS,
  MAX_PASS_LEVEL,
  MISSION_DEFINITIONS,
  PASSE_RUPTURA_TIERS,
  PASS_PRICE_DIAMONDS,
  PASS_SEASON_DAYS_LEFT,
  XP_PER_LEVEL,
  getPassLevelInfo,
  type MissionDefinition,
  type PassReward,
  type PassRewardVisual,
} from './battlePass.ts';
import { ScopeGraphic } from './ScopeOverlay.tsx';

export type LobbyJumpTarget =
  | { tab: 'match' }
  | { tab: 'friends' }
  | { tab: 'customize' }
  | { tab: 'shop'; shopCat?: 'roupas' | 'skins' | 'barricadas' };

interface PasseRupturaOverlayProps {
  initialSection?: 'passe' | 'missoes';
  storeProfile: PlayerStoreProfile;
  appearance: CharacterAppearance;
  onClose: () => void;
  onJumpToLobby: (target: LobbyJumpTarget) => void;
  onBuyPass: () => void;
  onBuyLevel: () => void;
  onClaimTierReward: (level: number, track: 'free' | 'premium') => void;
  onClaimAllAvailable: () => void;
  onClaimMission: (mission: MissionDefinition) => void;
  onClaimDailyCrystals: () => void;
  onEquipCosmeticPatch: (patch: Partial<CharacterAppearance>) => void;
  onPreviewAppearanceChange: (patch: Partial<CharacterAppearance> | null) => void;
  onRotateCharacter: (dx: number) => void;
}

function RewardArtwork({
  visual,
  accentHex,
}: {
  visual: PassRewardVisual;
  accentHex: string;
}) {
  switch (visual) {
    case 'coins':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/35">
          <Coins className="h-6 w-6 text-amber-300" />
        </div>
      );
    case 'diamonds':
      return (
        <div
          className="relative flex h-11 w-11 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: `${accentHex}22`,
            borderColor: `${accentHex}66`,
          }}
        >
          <Ticket className="h-5 w-5" style={{ color: accentHex }} />
          <Gem className="absolute -bottom-1 -right-1 h-4 w-4 text-sky-300 drop-shadow" />
        </div>
      );
    case 'cap':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-purple-950/70 border border-purple-400/45">
          <HardHat className="h-6 w-6 text-purple-300" />
        </div>
      );
    case 'outfit_violet':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#1b1033] to-[#4c1d95] border border-purple-400/60 shadow-inner">
          <Shirt className="h-6 w-6 text-purple-200" />
        </div>
      );
    case 'outfit_cyan':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d1c33] to-[#0369a1] border border-sky-400/60">
          <Shirt className="h-6 w-6 text-sky-200" />
        </div>
      );
    case 'helmet_violet':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#18181b] to-[#581c87] border border-fuchsia-400/55">
          <Shield className="h-6 w-6 text-fuchsia-300" />
        </div>
      );
    case 'mask':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-purple-950/60 border border-purple-400/45">
          <Sparkles className="h-5 w-5 text-purple-300" />
        </div>
      );
    case 'backpack':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-sky-950/60 border border-sky-400/45">
          <Backpack className="h-6 w-6 text-sky-300" />
        </div>
      );
    case 'gelo_ruptura':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#3b0764] to-[#7e22ce] border border-fuchsia-300/60">
          <Snowflake className="h-6 w-6 text-fuchsia-200" />
        </div>
      );
    case 'gelo_mestre':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#1a0505] to-[#991b1b] border border-red-400/70 shadow-[0_0_12px_rgba(239,68,68,0.35)]">
          <Snowflake className="h-6 w-6 text-red-200" />
          <Crown className="absolute -top-1 -right-1 h-3.5 w-3.5 text-red-400 drop-shadow" />
        </div>
      );
    case 'paraquedas_mestre':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0b0b0f] to-[#7f1d1d] border border-red-400/70 shadow-[0_0_12px_rgba(239,68,68,0.35)]">
          <Umbrella className="h-6 w-6 text-red-200" />
        </div>
      );
    case 'personagem_mestre':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#1a0505] to-[#7f1d1d] border border-red-400/80 shadow-[0_0_14px_rgba(239,68,68,0.45)]">
          <Skull className="h-6 w-6 text-red-100" />
          <Crown className="absolute -top-1 -right-1 h-3.5 w-3.5 text-amber-300 drop-shadow" />
        </div>
      );
    case 'weapon_cyan':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0b192c] to-[#0284c7] border border-sky-400/60">
          <Crosshair className="h-6 w-6 text-sky-200" />
        </div>
      );
    case 'weapon_violet':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#140d26] to-[#7c3aed] border border-purple-400/70">
          <Crosshair className="h-6 w-6 text-purple-200" />
        </div>
      );
    case 'emote':
      return (
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800/80 border border-white/30">
          <Zap className="h-6 w-6 text-amber-300" />
        </div>
      );
  }
}

function isPatchEquipped(
  patch: Partial<CharacterAppearance> | undefined,
  appearance: CharacterAppearance
): boolean {
  if (!patch) return false;
  const entries = Object.entries(patch) as [keyof CharacterAppearance, unknown][];
  return entries.every(([k, v]) => appearance[k] === v);
}

export function PasseRupturaOverlay({
  initialSection = 'passe',
  storeProfile,
  appearance,
  onClose,
  onJumpToLobby,
  onBuyPass,
  onBuyLevel,
  onClaimTierReward,
  onClaimAllAvailable,
  onClaimMission,
  onClaimDailyCrystals,
  onEquipCosmeticPatch,
  onPreviewAppearanceChange,
  onRotateCharacter,
}: PasseRupturaOverlayProps) {
  const [section, setSection] = useState<'passe' | 'missoes' | 'miras'>(initialSection);
  const [missionFilter, setMissionFilter] = useState<'todas' | 'diaria' | 'temporada'>('todas');
  const [tierFilter, setTierFilter] = useState<'destaques' | 'todos'>('destaques');
  const [previewLabel, setPreviewLabel] = useState<string | null>(null);
  const [demoTargetLock, setDemoTargetLock] = useState(true);
  const trackScrollRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const lastX = useRef(0);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    return () => {
      onPreviewAppearanceChange(null);
    };
  }, [onPreviewAppearanceChange]);

  const levelInfo = useMemo(() => getPassLevelInfo(storeProfile.passXp), [storeProfile.passXp]);
  const xpPct = Math.min(100, Math.round((levelInfo.xpInLevel / XP_PER_LEVEL) * 100));

  const visibleTiers = useMemo(() => {
    if (tierFilter === 'destaques') {
      return PASSE_RUPTURA_TIERS.filter((t) => t.featured);
    }
    return PASSE_RUPTURA_TIERS;
  }, [tierFilter]);

  const claimableMissionsCount = useMemo(() => {
    return MISSION_DEFINITIONS.filter((m) => {
      if (storeProfile.claimedMissionIds.includes(m.id)) return false;
      const map =
        m.scope === 'diaria'
          ? storeProfile.dailyMissionProgress
          : storeProfile.seasonMissionProgress;
      return (map[m.metric] ?? 0) >= m.target;
    }).length;
  }, [storeProfile]);

  const claimablePassCount = useMemo(() => {
    let count = 0;
    for (const tier of PASSE_RUPTURA_TIERS) {
      if (tier.level <= levelInfo.level) {
        if (!storeProfile.claimedFreeLevels.includes(tier.level)) count++;
        if (storeProfile.passPremium && !storeProfile.claimedPremiumLevels.includes(tier.level)) {
          count++;
        }
      }
    }
    return count;
  }, [levelInfo.level, storeProfile]);

  const totalSeasonDiamondsLeft = useMemo(() => {
    return MISSION_DEFINITIONS.filter((m) => !storeProfile.claimedMissionIds.includes(m.id)).reduce(
      (sum, m) => sum + m.rewardDiamonds,
      0
    );
  }, [storeProfile.claimedMissionIds]);

  const filteredMissions = useMemo(() => {
    return MISSION_DEFINITIONS.filter((m) =>
      missionFilter === 'todas' ? true : m.scope === missionFilter
    );
  }, [missionFilter]);

  const handleRewardCardClick = (reward: PassReward) => {
    if (reward.cosmeticPatch) {
      onPreviewAppearanceChange(reward.cosmeticPatch);
      setPreviewLabel(reward.label);
    }
  };

  const scrollTrackBy = (dir: -1 | 1) => {
    trackScrollRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  const formatNum = (n: number) => n.toLocaleString('pt-BR');
  const canAffordPass = storeProfile.crystals >= PASS_PRICE_DIAMONDS;
  const canAffordLevel = storeProfile.crystals >= LEVEL_BUY_PRICE_DIAMONDS && !levelInfo.isMax;

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-r from-[#090614]/30 via-[#0d0820]/75 to-[#090514]/96 text-white select-none overflow-hidden">
      {/* Top Header Bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 border-b border-purple-500/25 bg-[#080612]/90 px-3 py-2 sm:px-5 sm:py-2.5 shadow-xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-500/25 to-purple-600/25 shadow">
            <Crown className="h-5 w-5 text-amber-400" />
          </div>
          <div className="leading-none">
            <div className="font-display text-base sm:text-2xl font-extrabold tracking-tight">
              TOPOX
            </div>
            <div className="text-[10px] font-semibold tracking-wider text-purple-300/90 uppercase">
              Passe Ruptura · Temporada 01
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Ouro BR Counter */}
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#120f1e] px-2.5 py-1 text-xs shadow">
            <Coins className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="font-mono-hud font-bold text-amber-200">{formatNum(storeProfile.coins)}</span>
            <button
              type="button"
              onClick={() => onJumpToLobby({ tab: 'shop', shopCat: 'roupas' })}
              className="ml-0.5 flex h-4 w-4 items-center justify-center rounded bg-amber-400 text-[11px] font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              title="Ir para Loja"
            >
              +
            </button>
          </div>

          {/* Diamantes (Dimas) Counter */}
          <div
            className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-[#0d1729] px-2.5 py-1 text-xs shadow"
            title="Diamantes (Dimas) — use para comprar o Passe Ruptura (900 Dimas) e itens raros"
          >
            <Gem className="h-4 w-4 text-sky-400 shrink-0" />
            <span className="font-mono-hud font-bold text-sky-200">{formatNum(storeProfile.crystals)}</span>
            <span className="hidden md:inline text-[11px] font-semibold text-sky-300">Dimas</span>
            <button
              type="button"
              onClick={() => setSection('missoes')}
              className="ml-0.5 flex h-4 w-4 items-center justify-center rounded bg-amber-400 text-[11px] font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              title="Conseguir Diamantes nas Missões"
            >
              +
            </button>
          </div>

          {/* Quick Top-Right Action Buttons */}
          <button
            type="button"
            onClick={() => onJumpToLobby({ tab: 'friends' })}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#141124] text-slate-200 hover:border-purple-400/60 hover:text-white cursor-pointer"
            title="Amigos e Esquadrão"
          >
            <Users className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setSection(section === 'missoes' ? 'passe' : 'missoes')}
            className={`relative flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              section === 'missoes'
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-white/15 bg-[#141124] text-slate-200 hover:border-sky-400/60'
            }`}
            title="Missões para Ganhar Diamantes e XP"
          >
            <Target className="h-4 w-4 text-sky-300" />
            <span className="hidden md:inline">Missões</span>
            {claimableMissionsCount > 0 && (
              <span className="rounded bg-amber-400 px-1 font-mono-hud text-[10px] font-black text-slate-950">
                {claimableMissionsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onJumpToLobby({ tab: 'match' })}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#141124] text-slate-200 hover:border-purple-400/60 cursor-pointer"
            title="Configurações & Sala"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-[#18132a] text-slate-200 hover:border-rose-400/70 hover:text-rose-300 cursor-pointer"
            title="Voltar ao Lobby"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area: Left Navigation Rail + 3D Character Window + Right Passe/Missões Panel */}
      <div className="relative z-10 flex flex-1 min-h-0 overflow-hidden">
        {/* Left Navigation Rail (Matches Screenshot Sidebar) */}
        <aside className="hidden sm:flex w-28 lg:w-32 shrink-0 flex-col justify-between border-r border-white/10 bg-[#0b0816]/88 p-2">
          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setSection('passe')}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                section === 'passe'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-lg'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Ticket className="h-4 w-4 shrink-0" />
              <span>Passe</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('missoes')}
              className={`flex w-full items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                section === 'missoes'
                  ? 'bg-gradient-to-r from-sky-400 to-cyan-400 text-slate-950 shadow-lg'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2">
                <Target className="h-4 w-4 shrink-0" />
                <span>Missões</span>
              </span>
              {claimableMissionsCount > 0 && (
                <span className="rounded bg-amber-400 px-1 font-mono-hud text-[9px] font-black text-slate-950">
                  {claimableMissionsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onJumpToLobby({ tab: 'shop', shopCat: 'roupas' })}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>Loja</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToLobby({ tab: 'customize' })}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Shirt className="h-4 w-4 shrink-0" />
              <span>Skins</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToLobby({ tab: 'shop', shopCat: 'skins' })}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Crosshair className="h-4 w-4 shrink-0" />
              <span>Armas</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('miras')}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                section === 'miras'
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 shadow-lg'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Crosshair className="h-4 w-4 shrink-0" />
              <span>Miras</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToLobby({ tab: 'shop', shopCat: 'barricadas' })}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Snowflake className="h-4 w-4 shrink-0" />
              <span>Gelo</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToLobby({ tab: 'match' })}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span>Config.</span>
            </button>
          </nav>

          <div className="rounded-xl border border-purple-500/35 bg-purple-950/35 p-2 text-center space-y-1">
            <div className="text-[10px] font-bold text-purple-200 uppercase">Status</div>
            <div className="font-mono-hud text-xs font-bold text-amber-300">
              {storeProfile.passPremium ? 'PREMIUM ATIVO' : 'PASSE GRÁTIS'}
            </div>
            <div className="text-[10px] text-slate-400">Nv. {levelInfo.level}/{MAX_PASS_LEVEL}</div>
          </div>
        </aside>

        {/* Left-Center Open 3D Character Pedestal Drag Zone (Hidden on narrow mobile so Pass tracks fit cleanly) */}
        <div
          className="hidden lg:flex lg:w-[28%] xl:w-[32%] shrink-0 flex-col justify-end p-4 cursor-grab active:cursor-grabbing"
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
          <div className="space-y-2">
            {previewLabel && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-purple-400/50 bg-[#120a24]/90 px-3 py-1.5 text-xs shadow-lg">
                <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                <span className="font-semibold text-purple-100">Preview: {previewLabel}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewAppearanceChange(null);
                    setPreviewLabel(null);
                  }}
                  className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-white/20 cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            )}
            <div className="inline-block rounded-lg border border-purple-400/30 bg-[#0b0816]/80 px-3 py-1 text-[11px] text-purple-100/90 shadow">
              Arraste aqui para girar o personagem 360°
            </div>
          </div>
        </div>

        {/* Right Main Panel: Either PASSE RUPTURA or MISSÕES */}
        <section className="flex flex-1 flex-col min-w-0 min-h-0 p-3 sm:p-4 lg:p-5 overflow-y-auto">
          {/* Mobile Section Switcher */}
          <div className="flex sm:hidden items-center gap-1.5 mb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSection('passe')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                section === 'passe'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-white/15 bg-[#120e22] text-slate-300'
              }`}
            >
              Passe Ruptura
            </button>
            <button
              type="button"
              onClick={() => setSection('missoes')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                section === 'missoes'
                  ? 'bg-sky-400 text-slate-950'
                  : 'border border-white/15 bg-[#120e22] text-slate-300'
              }`}
            >
              Missões ({claimableMissionsCount})
            </button>
            <button
              type="button"
              onClick={() => setSection('miras')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                section === 'miras'
                  ? 'bg-rose-400 text-slate-950'
                  : 'border border-white/15 bg-[#120e22] text-slate-300'
              }`}
            >
              Miras
            </button>
          </div>

          {section === 'miras' ? (
            <div className="flex flex-1 flex-col gap-3 min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-black text-white leading-none">
                    MIRAS TÁTICAS DE PRECISÃO
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    Escolha sua mira padrão abaixo — troque a qualquer momento na partida com a tecla <strong className="text-amber-300">[B]</strong> ou no botão da HUD!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDemoTargetLock((v) => !v)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    demoTargetLock
                      ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                      : 'border-white/15 bg-[#120e22] text-slate-300'
                  }`}
                >
                  {demoTargetLock ? 'Simular Alvo Travado: ON' : 'Simular Alvo Travado: OFF'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto pr-1 flex-1 min-h-0">
                {SCOPE_ORDER.map((sid: ScopeId) => {
                  const sp = SCOPES[sid];
                  const equipped = (appearance.scopeId || 'red_dot') === sid;
                  return (
                    <div
                      key={sid}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                        equipped
                          ? 'border-amber-400/80 bg-gradient-to-br from-[#1b1230] to-[#12192b] shadow-xl'
                          : 'border-white/12 bg-[#100d20]/90'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-display text-base font-extrabold text-white">
                            {sp.name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                            {sp.description}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-lg border px-2 py-1 font-mono-hud text-xs font-black"
                          style={{
                            borderColor: `${sp.accentHex}66`,
                            backgroundColor: `${sp.accentHex}22`,
                            color: sp.accentHex,
                          }}
                        >
                          {sp.zoomLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-b from-[#172130] to-[#0a0f18] py-2">
                        <ScopeGraphic
                          scopeId={sid}
                          targetLocked={demoTargetLock}
                          headshotLocked={demoTargetLock && sid !== 'scope_2x'}
                          targetDistance={demoTargetLock ? 64 : null}
                          sizeClass="h-44 w-44"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-hud text-[11px] text-slate-400">
                          FOV {sp.adsFov}° · Sensibilidade {Math.round(sp.sensMultiplier * 100)}%
                        </span>
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => onEquipCosmeticPatch({ scopeId: sid })}
                          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black whitespace-nowrap ${
                            equipped
                              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 cursor-default'
                              : 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer shadow'
                          }`}
                        >
                          {equipped && <Check className="h-3.5 w-3.5" />}
                          <span>{equipped ? 'Mira Equipada' : 'Equipar Mira'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : section === 'passe' ? (
            <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
              {/* Passe Ruptura Hero Title + Feature Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border-2 border-purple-400/70 bg-gradient-to-br from-purple-700/50 via-fuchsia-700/35 to-[#150a28] shadow-[0_0_24px_rgba(168,85,247,0.45)]">
                    <Crown className="h-7 w-7 text-purple-200" />
                  </div>
                  <div>
                    <div className="font-display text-2xl sm:text-4xl font-black tracking-tight leading-none text-transparent bg-clip-text bg-gradient-to-r from-purple-300 via-fuchsia-200 to-sky-300">
                      PASSE RUPTURA
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] sm:text-xs font-bold tracking-[0.2em] text-amber-300 uppercase">
                      <span>— TEMPORADA 01 —</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-purple-400/40 bg-[#140c29]/90 px-3.5 py-2 max-w-xs shadow-lg">
                  <div className="text-[11px] font-extrabold tracking-wide text-amber-300 uppercase">
                    Desbloqueie Recompensas Exclusivas!
                  </div>
                  <div className="text-[11px] text-purple-100/85 leading-snug">
                    Traje Ruptura Violeta, Armas Raras, Gelo Ruptura, Emotes e +Dimas!
                  </div>
                </div>
              </div>

              {/* Level Crest + XP Progress Bar + Comprar Níveis */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-purple-400/35 bg-[#100b21]/92 px-3.5 py-2.5 shadow-xl">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-amber-400 bg-gradient-to-b from-amber-500/25 to-[#1a122b]">
                  <span className="text-[9px] font-bold text-amber-200 leading-none">Lv.</span>
                  <span className="font-mono-hud text-lg font-black text-amber-300 leading-none">
                    {levelInfo.level}
                  </span>
                </div>

                <div className="flex-1 min-w-[160px] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-hud font-bold text-white">
                      {levelInfo.isMax
                        ? 'NÍVEL MÁXIMO ALCANÇADO'
                        : `${formatNum(levelInfo.xpInLevel)} / ${formatNum(XP_PER_LEVEL)} XP`}
                    </span>
                    <span className="text-[11px] text-purple-200">
                      Complete missões para subir de nível
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full border border-white/15 bg-[#07050f]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 via-fuchsia-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!canAffordLevel}
                    onClick={onBuyLevel}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-all whitespace-nowrap ${
                      canAffordLevel
                        ? 'border-amber-300 bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 hover:brightness-110 shadow cursor-pointer'
                        : 'border-white/10 bg-[#18142b] text-slate-400 cursor-not-allowed'
                    }`}
                    title={`Avançar +1 nível por ${LEVEL_BUY_PRICE_DIAMONDS} Dimas`}
                  >
                    <Gem className="h-3.5 w-3.5" />
                    <span>
                      {levelInfo.isMax ? 'Nível Máx.' : `+1 Nível (${LEVEL_BUY_PRICE_DIAMONDS})`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Filter + Navigation Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTierFilter('destaques')}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      tierFilter === 'destaques'
                        ? 'border-purple-400 bg-purple-500/30 text-white'
                        : 'border-white/12 bg-[#110c21] text-slate-300 hover:text-white'
                    }`}
                  >
                    Destaques (Lv. 1–30)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTierFilter('todos')}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      tierFilter === 'todos'
                        ? 'border-purple-400 bg-purple-500/30 text-white'
                        : 'border-white/12 bg-[#110c21] text-slate-300 hover:text-white'
                    }`}
                  >
                    Todos os 30 Níveis
                  </button>
                  {claimablePassCount > 0 && (
                    <button
                      type="button"
                      onClick={onClaimAllAvailable}
                      className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-emerald-400 cursor-pointer shadow"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      <span>Resgatar Tudo ({claimablePassCount})</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => scrollTrackBy(-1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#120d22] text-slate-200 hover:border-purple-400 cursor-pointer"
                    aria-label="Anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollTrackBy(1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#120d22] text-slate-200 hover:border-purple-400 cursor-pointer"
                    aria-label="Próximo"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Dual-Track Rewards Matrix (Free Track + Premium Track) */}
              <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-purple-400/35 bg-[#0c0919]/95 shadow-2xl">
                {/* Left Track Header Column */}
                <div className="flex w-24 sm:w-28 shrink-0 flex-col border-r border-white/10 bg-[#120d24]">
                  <div className="h-8 border-b border-white/10 flex items-center justify-center text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    Níveis
                  </div>
                  <div className="flex flex-1 flex-col items-center justify-center gap-1 border-b border-white/10 px-2 py-3 text-center">
                    <Crown className="h-5 w-5 text-slate-300" />
                    <span className="text-[10px] font-black leading-tight text-slate-200 uppercase">
                      Passe Gratuito
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col items-center justify-center gap-1 bg-gradient-to-b from-purple-900/45 to-amber-900/20 px-2 py-3 text-center">
                    <Crown className="h-5 w-5 text-amber-400" />
                    <span className="text-[10px] font-black leading-tight text-amber-300 uppercase">
                      Passe Premium
                    </span>
                  </div>
                </div>

                {/* Scrollable Tier Columns */}
                <div
                  ref={trackScrollRef}
                  className="flex flex-1 overflow-x-auto divide-x divide-white/10"
                >
                  {visibleTiers.map((tier) => {
                    const reached = levelInfo.level >= tier.level;
                    const freeClaimed = storeProfile.claimedFreeLevels.includes(tier.level);
                    const premClaimed = storeProfile.claimedPremiumLevels.includes(tier.level);
                    const freeCanClaim = reached && !freeClaimed;
                    const premUnlocked = reached && storeProfile.passPremium;
                    const premCanClaim = premUnlocked && !premClaimed;

                    return (
                      <div
                        key={tier.level}
                        className="flex w-28 sm:w-32 shrink-0 flex-col"
                      >
                        {/* Level Header Cell */}
                        <div
                          className={`flex h-8 items-center justify-center border-b border-white/10 font-mono-hud text-xs font-extrabold ${
                            reached
                              ? 'bg-gradient-to-r from-amber-500/25 to-purple-500/25 text-amber-300'
                              : 'bg-[#100c1f] text-slate-400'
                          }`}
                        >
                          Lv.{tier.level}
                        </div>

                        {/* Free Reward Cell */}
                        <div
                          onClick={() => handleRewardCardClick(tier.free)}
                          className={`relative flex flex-1 flex-col items-center justify-between gap-1.5 border-b border-white/10 p-2 text-center transition-colors ${
                            tier.free.cosmeticPatch ? 'cursor-pointer hover:bg-white/5' : ''
                          } ${reached ? 'bg-[#14172b]/85' : 'bg-[#0e101f]/75 opacity-85'}`}
                        >
                          <RewardArtwork
                            visual={tier.free.visual}
                            accentHex={tier.free.accentHex}
                          />
                          <div className="min-w-0 w-full">
                            <div className="truncate text-[10px] font-bold text-slate-100">
                              {tier.free.label}
                            </div>
                          </div>

                          {freeClaimed ? (
                            tier.free.cosmeticPatch ? (
                              (() => {
                                const eq = isPatchEquipped(tier.free.cosmeticPatch, appearance);
                                return (
                                  <button
                                    type="button"
                                    disabled={eq}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEquipCosmeticPatch(tier.free.cosmeticPatch!);
                                    }}
                                    className={`flex w-full items-center justify-center gap-1 rounded-md border py-0.5 text-[10px] font-bold ${
                                      eq
                                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 cursor-default'
                                        : 'border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 cursor-pointer'
                                    }`}
                                  >
                                    <Check className="h-3 w-3" />
                                    <span>{eq ? 'Equipado' : 'Equipar'}</span>
                                  </button>
                                );
                              })()
                            ) : (
                              <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-400">
                                <Check className="h-3 w-3" />
                                Resgatado
                              </span>
                            )
                          ) : freeCanClaim ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onClaimTierReward(tier.level, 'free');
                              }}
                              className="w-full rounded-md bg-emerald-500 py-0.5 text-[10px] font-black text-slate-950 hover:bg-emerald-400 cursor-pointer shadow"
                            >
                              Resgatar
                            </button>
                          ) : (
                            <span className="flex items-center gap-0.5 text-[10px] text-slate-400">
                              <Lock className="h-3 w-3" />
                              Lv.{tier.level}
                            </span>
                          )}
                        </div>

                        {/* Premium Reward Cell */}
                        <div
                          onClick={() => handleRewardCardClick(tier.premium)}
                          className={`relative flex flex-1 flex-col items-center justify-between gap-1.5 p-2 text-center transition-colors ${
                            tier.premium.cosmeticPatch ? 'cursor-pointer hover:bg-purple-500/15' : ''
                          } ${
                            storeProfile.passPremium
                              ? reached
                                ? 'bg-gradient-to-b from-purple-900/50 to-amber-900/25 border-t border-amber-400/35'
                                : 'bg-purple-950/35'
                              : 'bg-gradient-to-b from-[#1d1233]/90 to-[#140b24]/95'
                          }`}
                        >
                          {!storeProfile.passPremium && (
                            <Lock className="absolute right-1.5 top-1.5 h-3 w-3 text-amber-300/80" />
                          )}
                          <RewardArtwork
                            visual={tier.premium.visual}
                            accentHex={tier.premium.accentHex}
                          />
                          <div className="min-w-0 w-full">
                            <div className="truncate text-[10px] font-bold text-amber-100">
                              {tier.premium.label}
                            </div>
                          </div>

                          {premClaimed ? (
                            tier.premium.cosmeticPatch ? (
                              (() => {
                                const eq = isPatchEquipped(tier.premium.cosmeticPatch, appearance);
                                return (
                                  <button
                                    type="button"
                                    disabled={eq}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEquipCosmeticPatch(tier.premium.cosmeticPatch!);
                                    }}
                                    className={`flex w-full items-center justify-center gap-1 rounded-md border py-0.5 text-[10px] font-bold ${
                                      eq
                                        ? 'border-amber-400/70 bg-amber-500/25 text-amber-200 cursor-default'
                                        : 'border-purple-400/60 bg-purple-500/25 text-purple-100 hover:bg-purple-500/35 cursor-pointer'
                                    }`}
                                  >
                                    <Check className="h-3 w-3" />
                                    <span>{eq ? 'Equipado' : 'Equipar'}</span>
                                  </button>
                                );
                              })()
                            ) : (
                              <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-300">
                                <Check className="h-3 w-3" />
                                Resgatado
                              </span>
                            )
                          ) : premCanClaim ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onClaimTierReward(tier.level, 'premium');
                              }}
                              className="w-full rounded-md bg-amber-400 py-0.5 text-[10px] font-black text-slate-950 hover:bg-amber-300 cursor-pointer shadow"
                            >
                              Resgatar
                            </button>
                          ) : !storeProfile.passPremium ? (
                            <span className="text-[10px] font-semibold text-amber-300/85">
                              Premium
                            </span>
                          ) : (
                            <span className="flex items-center gap-0.5 text-[10px] text-slate-400">
                              <Lock className="h-3 w-3" />
                              Lv.{tier.level}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom CTA Strip matching reference photo */}
              <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/30 bg-[#0b0818]/92 px-4 py-2.5 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-br from-purple-600/35 to-amber-500/35">
                    <Crown className="h-5 w-5 text-amber-300" />
                  </div>
                  <div>
                    <div className="font-display text-sm sm:text-base font-black text-white leading-none">
                      PASSE RUPTURA · TEMPORADA 01
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-amber-300">
                      Fim da Temporada: {PASS_SEASON_DAYS_LEFT} Dias · Clique nos itens para testar no 3D
                    </div>
                  </div>
                </div>

                {storeProfile.passPremium ? (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2.5 font-display text-xs sm:text-sm font-black text-emerald-200">
                      <Check className="h-4 w-4" />
                      <span>PASSE RUPTURA ATIVO</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {!canAffordPass && (
                      <button
                        type="button"
                        onClick={() => setSection('missoes')}
                        className="rounded-xl border border-sky-400/60 bg-sky-500/15 px-3 py-2.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                      >
                        Faltam {PASS_PRICE_DIAMONDS - storeProfile.crystals} Dimas · Ir Missões
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canAffordPass}
                      onClick={onBuyPass}
                      className={`flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-sm sm:text-base font-black tracking-wide shadow-xl transition-all whitespace-nowrap ${
                        canAffordPass
                          ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 hover:brightness-110 active:scale-[0.98] cursor-pointer'
                          : 'border border-amber-400/35 bg-[#1b152d] text-amber-200/70 cursor-not-allowed'
                      }`}
                    >
                      <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
                      <span>COMPRAR PASSE · {PASS_PRICE_DIAMONDS} DIMAS</span>
                    </button>
                  </div>
                )}
              </footer>
            </div>
          ) : (
            /* MISSÕES PARA CONSEGUIR DIAMANTES & XP DO PASSE */
            <div className="flex flex-1 flex-col gap-3 min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-black text-white leading-none">
                    MISSÕES DE DIAMANTES &amp; PASSE
                  </h2>
                  <p className="mt-1 text-xs text-sky-200/90">
                    Ainda há <strong className="font-mono-hud text-sky-300">+{formatNum(totalSeasonDiamondsLeft)} Dimas</strong> disponíveis para desbloquear o Passe Completo ({PASS_PRICE_DIAMONDS} Dimas)!
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onClaimDailyCrystals}
                    disabled={storeProfile.lastCrystalClaimDay === todayDayKey()}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                      storeProfile.lastCrystalClaimDay === todayDayKey()
                        ? 'border-white/10 bg-[#120e22] text-slate-400 cursor-default'
                        : 'border-sky-400 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 cursor-pointer'
                    }`}
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>
                      {storeProfile.lastCrystalClaimDay === todayDayKey()
                        ? 'Bônus Hoje Resgatado'
                        : 'Bônus Diário +10 Dimas'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'todas', label: 'Todas' },
                      { id: 'diaria', label: 'Diárias' },
                      { id: 'temporada', label: 'Temporada Ruptura' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMissionFilter(f.id)}
                      className={`rounded-lg border px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        missionFilter === f.id
                          ? 'border-sky-400 bg-sky-500/25 text-white'
                          : 'border-white/12 bg-[#110d20] text-slate-300 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs font-mono-hud">
                  <span className="rounded-lg border border-purple-400/35 bg-purple-950/40 px-2.5 py-1 text-purple-200">
                    Passe Nv.{levelInfo.level} · {levelInfo.xpInLevel}/{XP_PER_LEVEL} XP
                  </span>
                </div>
              </div>

              {/* Missions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 overflow-y-auto pr-1 flex-1 min-h-0">
                {filteredMissions.map((m) => {
                  const claimed = storeProfile.claimedMissionIds.includes(m.id);
                  const map =
                    m.scope === 'diaria'
                      ? storeProfile.dailyMissionProgress
                      : storeProfile.seasonMissionProgress;
                  const current = Math.min(m.target, map[m.metric] ?? 0);
                  const pct = Math.min(100, Math.round((current / m.target) * 100));
                  const done = current >= m.target;

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col justify-between gap-2 rounded-xl border p-3 transition-colors ${
                        claimed
                          ? 'border-emerald-400/25 bg-[#0e1720]/70 opacity-75'
                          : done
                          ? 'border-sky-400/70 bg-gradient-to-br from-[#0e1b33] to-[#1a1033] shadow-lg'
                          : 'border-white/12 bg-[#110d22]/90'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                m.scope === 'diaria'
                                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                                  : 'bg-purple-500/25 text-purple-200 border border-purple-400/40'
                              }`}
                            >
                              {m.scope === 'diaria' ? 'Diária' : 'Ruptura'}
                            </span>
                            <h3 className="truncate text-xs sm:text-sm font-bold text-white">
                              {m.title}
                            </h3>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300 leading-snug">
                            {m.description}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0 font-mono-hud">
                          <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-200">
                            <Gem className="h-3 w-3 text-sky-300" />+{m.rewardDiamonds}
                          </span>
                          <span className="rounded-md border border-purple-400/40 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-200">
                            +{m.rewardPassXp} XP
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 space-y-1">
                          <div className="flex justify-between font-mono-hud text-[10px] text-slate-300">
                            <span>Progresso</span>
                            <span>
                              {current}/{m.target}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#07050f] border border-white/10">
                            <div
                              className={`h-full rounded-full transition-all ${
                                done
                                  ? 'bg-gradient-to-r from-sky-400 to-emerald-400'
                                  : 'bg-gradient-to-r from-purple-500 to-sky-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {claimed ? (
                          <span className="flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 whitespace-nowrap">
                            <Check className="h-3.5 w-3.5" />
                            <span>Resgatada</span>
                          </span>
                        ) : done ? (
                          <button
                            type="button"
                            onClick={() => onClaimMission(m)}
                            className="rounded-lg bg-gradient-to-r from-sky-400 to-amber-300 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:brightness-110 cursor-pointer shadow whitespace-nowrap"
                          >
                            Resgatar +{m.rewardDiamonds} Dimas
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-white/15 bg-[#18132b] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-sky-400/50 hover:text-white cursor-pointer whitespace-nowrap"
                          >
                            Jogar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
