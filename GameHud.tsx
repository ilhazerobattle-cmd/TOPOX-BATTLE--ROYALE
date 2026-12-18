import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Crosshair,
  Eye,
  Flame,
  Gem,
  Headphones,
  HeartPulse,
  Home,
  Keyboard,
  LogOut,
  Mic,
  MicOff,
  Monitor,
  Move,
  Radar,
  Radio,
  RotateCcw,
  Shield,
  ShieldPlus,
  Skull,
  Smartphone,
  Snowflake,
  Sun,
  Trophy,
  Users,
  Vibrate,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import {
  EVO_SHIELD_TIERS,
  FPS_PRESETS,
  KILL_EFFECT_STYLES,
  MSI5_RESOLUTIONS,
  SCOPES,
  WEAPONS,
  type CallType,
  type ControlScheme,
  type GraphicsQuality,
  type KillEffectStyle,
  type MsiResolutionId,
  type TargetFps,
} from './protocol.ts';
import {
  formatKeyCode,
  type MobileHudLayout,
  type PcControlsConfig,
} from './controlsConfig.ts';
import {
  ATMOSPHERE_PRESETS,
  loadSavedAtmospherePreset,
  type AtmospherePresetId,
  type BattleRoyaleEngine,
  type LocalHudState,
} from './engine.ts';
import {
  DynamicBracketReticle,
  HUD_THEMES,
  loadSavedHudTheme,
  saveHudTheme,
  SegmentedVitals,
  TacticalCompass,
  VehicleArcGauge,
  WeaponSilhouetteSvg,
  type HudThemeId,
} from './HudWidgets.tsx';
import {
  CrosshairHitmarker,
  FloatingDamageNumbers,
  KillCrestSvg,
  KillEmblemBanner,
  StylizedKillFeed,
} from './KillOverlay.tsx';
import { Minimap } from './Minimap.tsx';
import { MobileControls } from './MobileControls.tsx';
import { ScopeOverlay } from './ScopeOverlay.tsx';
import { VictoryOverlay } from './VictoryOverlay.tsx';
import type { LastRankedResult } from './ranked.ts';
import {
  GRAPHICS_BUILD_MARK,
  GRAPHICS_QUALITY_OPTIONS,
  graphicsQualityLabel,
} from './perfTiers.ts';

const KILL_STYLE_STORAGE_KEY = 'apex_drop_kill_style_v1';

function loadSavedKillStyle(): KillEffectStyle {
  try {
    const raw = localStorage.getItem(KILL_STYLE_STORAGE_KEY);
    if (raw === 'imperial' || raw === 'rubro' || raw === 'cristal' || raw === 'fenix') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'imperial';
}

interface GameHudProps {
  engine: BattleRoyaleEngine | null;
  hud: LocalHudState;
  resolutionId: MsiResolutionId;
  setResolutionId: (v: MsiResolutionId) => void;
  quality: GraphicsQuality;
  setQuality: (v: GraphicsQuality) => void;
  targetFps: TargetFps;
  setTargetFps: (v: TargetFps) => void;
  autoOptimize: boolean;
  setAutoOptimize: (v: boolean) => void;
  controlScheme: ControlScheme;
  setControlScheme: (v: ControlScheme) => void;
  pcControls: PcControlsConfig;
  mobileHudLayout: MobileHudLayout;
  onOpenPcControls: () => void;
  onOpenMobileHudEditor: () => void;
  muted: boolean;
  onToggleMute: () => void;
  vibrationEnabled: boolean;
  onToggleVibration: () => void;
  onLeaveMatch: () => void;
  /** Resultado ranqueado da última partida (para a tela de vitória). */
  rankedResult?: LastRankedResult | null;
}

const QUICK_CALLS: { type: CallType; label: string; msg: string; colorClass: string }[] = [
  { type: 'enemy', label: 'Inimigo!', msg: 'Inimigo avistado aqui!', colorClass: 'border-rose-400/50 text-rose-300' },
  { type: 'cover', label: 'Gelo!', msg: 'Sobe barricada de gelo agora!', colorClass: 'border-sky-400/50 text-sky-300' },
  { type: 'vehicle', label: 'Veículo', msg: 'Veículo pronto aqui!', colorClass: 'border-amber-400/50 text-amber-300' },
  { type: 'zone', label: 'Zona', msg: 'Avançar para a zona segura!', colorClass: 'border-emerald-400/50 text-emerald-300' },
  { type: 'loot', label: 'Loot', msg: 'Suprimentos e armas aqui!', colorClass: 'border-purple-400/50 text-purple-300' },
];

export function GameHud({
  engine,
  hud,
  resolutionId,
  setResolutionId,
  quality,
  setQuality,
  targetFps,
  setTargetFps,
  autoOptimize,
  setAutoOptimize,
  controlScheme,
  setControlScheme,
  pcControls,
  mobileHudLayout,
  onOpenPcControls,
  onOpenMobileHudEditor,
  muted,
  onToggleMute,
  vibrationEnabled,
  onToggleVibration,
  onLeaveMatch,
  rankedResult,
}: GameHudProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [killStyle, setKillStyle] = useState<KillEffectStyle>(() => loadSavedKillStyle());
  const [hudThemeId, setHudThemeId] = useState<HudThemeId>(() => loadSavedHudTheme());

  const hudTheme = HUD_THEMES.find((t) => t.id === hudThemeId) ?? HUD_THEMES[1];
  const accent = hudTheme.accentHex;

  const handleSelectKillStyle = (styleId: KillEffectStyle) => {
    setKillStyle(styleId);
    try {
      localStorage.setItem(KILL_STYLE_STORAGE_KEY, styleId);
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectHudTheme = (id: HudThemeId) => {
    setHudThemeId(id);
    saveHudTheme(id);
  };

  const keyInteract = formatKeyCode(pcControls.bindings.interact);
  const keyJump = formatKeyCode(pcControls.bindings.jump);
  const keyCrouch = formatKeyCode(pcControls.bindings.crouch);
  const keyGelo = formatKeyCode(pcControls.bindings.gelo);
  const keyMedkit = formatKeyCode(pcControls.bindings.medkit);
  const keyPlate = formatKeyCode(pcControls.bindings.armorPlate);
  const keyFrag = formatKeyCode(pcControls.bindings.fragGrenade);
  const keySmoke = formatKeyCode(pcControls.bindings.smokeGrenade);
  const keyUav = formatKeyCode(pcControls.bindings.uavRadar);
  const keyCall = formatKeyCode(pcControls.bindings.tacticalCall);
  const keySpecPrev = formatKeyCode(pcControls.bindings.spectatePrev);
  const keySpecNext = formatKeyCode(pcControls.bindings.spectateNext);
  const keyScope = formatKeyCode(pcControls.bindings.cycleScope);
  const keySwap = formatKeyCode(pcControls.bindings.swapWeapon);

  const now = performance.now();
  const showHitmarker = now - hud.hitmarkerAt < (hud.hitKilled ? 260 : 190);
  const showDamageFlash = now - hud.damageFlashAt < 240;
  const activeWeapon = hud.weapons[hud.activeSlot];
  const weaponSpec = activeWeapon ? WEAPONS[activeWeapon.weaponId] : WEAPONS.m416;
  const activeScopeSpec = SCOPES[hud.activeScope] || SCOPES.red_dot;
  const evoSpec = EVO_SHIELD_TIERS.find((t) => t.tier === hud.evoTier) ?? EVO_SHIELD_TIERS[0];
  const isMobileHud = controlScheme === 'mobile';

  const [atmoPreset, setAtmoPreset] = useState<AtmospherePresetId>(() => loadSavedAtmospherePreset());
  const selectAtmosphere = (id: AtmospherePresetId) => {
    setAtmoPreset(id);
    engine?.setAtmospherePreset(id);
  };

  const mobileWidgetStyle = (
    cfg: MobileHudLayout[keyof MobileHudLayout]
  ): React.CSSProperties => ({
    left: `${cfg.x}%`,
    top: `${cfg.y}%`,
    opacity: cfg.opacity,
    transform: `translate(-50%, -50%) scale(${cfg.scale})`,
  });

  const gadgetTiles = (
    <>
      {/* Medkit */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.triggerAction('medkit');
        }}
        className={`clip-hud-chamfer-sm relative flex flex-col items-center justify-center border px-2 py-1 transition-all cursor-pointer touch-none shrink-0 min-w-[34px] sm:min-w-[40px] ${
          hud.medkits > 0
            ? 'border-emerald-400/45 bg-[#0a1414]/88 hover:border-emerald-300'
            : 'border-white/10 bg-[#0b0f17]/75 opacity-45'
        }`}
        title={`Kit Médico [${keyMedkit}]`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keyMedkit}
          </span>
        )}
        <HeartPulse className="h-3.5 w-3.5 text-emerald-400" />
        <span className="font-mono-hud text-[9px] font-bold text-white leading-tight mt-0.5">
          {hud.medkits}
        </span>
      </button>

      {/* Armor Plate (EVO) */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.triggerAction('armorPlate');
        }}
        className={`clip-hud-chamfer-sm relative flex flex-col items-center justify-center border px-2 py-1 transition-all cursor-pointer touch-none shrink-0 min-w-[34px] sm:min-w-[40px] ${
          hud.armorPlates > 0
            ? 'border-white/25 bg-[#0c111d]/88 hover:border-white/55'
            : 'border-white/10 bg-[#0b0f17]/75 opacity-45'
        }`}
        style={hud.armorPlates > 0 ? { borderColor: `${evoSpec.hex}88` } : undefined}
        title={`Placa EVO (+45 blindagem) [${keyPlate}]`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keyPlate}
          </span>
        )}
        <ShieldPlus className="h-3.5 w-3.5" style={{ color: evoSpec.hex }} />
        <span className="font-mono-hud text-[9px] font-bold text-slate-100 leading-tight mt-0.5">
          {hud.armorPlates}
        </span>
      </button>

      {/* Ice Barricade */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.triggerAction('gelo');
        }}
        className={`clip-hud-chamfer-sm relative flex flex-col items-center justify-center border px-2 py-1 transition-all cursor-pointer touch-none shrink-0 min-w-[34px] sm:min-w-[40px] ${
          hud.barricades > 0
            ? 'border-sky-400/50 bg-[#081520]/88 hover:border-sky-300'
            : 'border-white/10 bg-[#0b0f17]/75 opacity-45'
        }`}
        title={`Barricada de Gelo [${keyGelo}]`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keyGelo}
          </span>
        )}
        <Snowflake className="h-3.5 w-3.5 text-sky-300" />
        <span className="font-mono-hud text-[9px] font-bold text-sky-200 leading-tight mt-0.5">
          {hud.barricades}
        </span>
      </button>

      {/* Frag Grenade */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.triggerAction('frag');
        }}
        className={`clip-hud-chamfer-sm relative flex flex-col items-center justify-center border px-2 py-1 transition-all cursor-pointer touch-none shrink-0 min-w-[34px] sm:min-w-[40px] ${
          hud.fragGrenades > 0
            ? 'border-orange-400/50 bg-[#1a1009]/88 hover:border-orange-300'
            : 'border-white/10 bg-[#0b0f17]/75 opacity-45'
        }`}
        title={`Granada Frag [${keyFrag}]`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keyFrag}
          </span>
        )}
        <Flame className="h-3.5 w-3.5 text-orange-400" />
        <span className="font-mono-hud text-[9px] font-bold text-orange-200 leading-tight mt-0.5">
          {hud.fragGrenades}
        </span>
      </button>

      {/* Smoke Grenade */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.triggerAction('smoke');
        }}
        className={`clip-hud-chamfer-sm relative flex flex-col items-center justify-center border px-2 py-1 transition-all cursor-pointer touch-none shrink-0 min-w-[34px] sm:min-w-[40px] ${
          hud.smokeGrenades > 0
            ? 'border-slate-300/45 bg-[#12161f]/88 hover:border-slate-100'
            : 'border-white/10 bg-[#0b0f17]/75 opacity-45'
        }`}
        title={`Granada de Fumaça [${keySmoke}]`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keySmoke}
          </span>
        )}
        <Cloud className="h-3.5 w-3.5 text-slate-200" />
        <span className="font-mono-hud text-[9px] font-bold text-slate-100 leading-tight mt-0.5">
          {hud.smokeGrenades}
        </span>
      </button>

      {/* UAV Recon Drone */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.triggerAction('uav');
        }}
        className={`clip-hud-chamfer-sm relative flex flex-col items-center justify-center border px-2 py-1 transition-all cursor-pointer touch-none shrink-0 min-w-[34px] sm:min-w-[40px] ${
          hud.uavActive
            ? 'border-cyan-300 bg-cyan-500/25'
            : hud.uavCharges > 0
            ? 'border-cyan-400/50 bg-[#071820]/88 hover:border-cyan-300'
            : 'border-white/10 bg-[#0b0f17]/75 opacity-45'
        }`}
        title={`Radar UAV (14s) [${keyUav}]`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keyUav}
          </span>
        )}
        <Radar className={`h-3.5 w-3.5 text-cyan-300 ${hud.uavActive ? 'animate-spin' : ''}`} />
        <span className="font-mono-hud text-[9px] font-bold text-cyan-200 leading-tight mt-0.5">
          {hud.uavActive ? `${hud.uavSecondsLeft}s` : hud.uavCharges}
        </span>
      </button>

      {/* Quick Scope Switcher */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine?.cycleScope();
        }}
        className="clip-hud-chamfer-sm relative flex flex-col items-center justify-center border border-white/18 bg-[#0c111a]/88 px-2 py-1 hover:border-white/45 transition-all cursor-pointer touch-none shrink-0 min-w-[38px] sm:min-w-[44px]"
        title={`Trocar Mira [${keyScope}]: ${activeScopeSpec.name}`}
      >
        {!isMobileHud && (
          <span className="absolute right-1 top-0.5 font-mono-hud text-[7px] text-slate-400">
            {keyScope}
          </span>
        )}
        <Crosshair className="h-3.5 w-3.5" style={{ color: activeScopeSpec.accentHex }} />
        <span
          className="font-mono-hud text-[9px] font-bold whitespace-nowrap leading-tight mt-0.5"
          style={{ color: activeScopeSpec.accentHex }}
        >
          {activeScopeSpec.zoomLabel}
        </span>
      </button>
    </>
  );

  const callBarNode = (
    <div
      style={isMobileHud ? mobileWidgetStyle(mobileHudLayout.callBar) : undefined}
      onTouchStart={(e) => e.stopPropagation()}
      className={`pointer-events-auto flex flex-col gap-1 touch-none ${
        isMobileHud ? 'absolute z-30 origin-center' : ''
      }`}
    >
      <div className="clip-hud-chamfer-sm flex items-center gap-1 border border-white/12 bg-[#070a10]/84 p-1 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            void engine?.toggleVoiceMic();
          }}
          className={`flex h-6 items-center gap-1 px-1.5 text-[10px] font-display font-bold tracking-wider transition-colors cursor-pointer touch-none ${
            hud.micEnabled
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-white/6 text-slate-300 hover:text-white'
          }`}
          title={hud.micEnabled ? 'Desligar Microfone' : 'Ligar Microfone da Call'}
        >
          {hud.micEnabled ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
          <span className="hidden sm:inline">{hud.micEnabled ? 'ON' : 'VOZ'}</span>
        </button>

        <button
          type="button"
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            engine?.toggleVoiceSpeaker();
          }}
          className={`flex h-6 w-6 items-center justify-center transition-colors cursor-pointer touch-none ${
            hud.speakerEnabled ? 'bg-white/6 text-sky-300' : 'bg-rose-500/20 text-rose-300'
          }`}
          title={hud.speakerEnabled ? 'Silenciar Voz da Call' : 'Ouvir Voz da Call'}
        >
          <Headphones className="h-3 w-3" />
        </button>

        <button
          type="button"
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setRadioOpen((v) => !v);
          }}
          className="flex h-6 items-center gap-1 px-1.5 text-[10px] font-display font-bold tracking-wider transition-colors cursor-pointer touch-none"
          style={
            radioOpen
              ? { backgroundColor: accent, color: '#070a10' }
              : { backgroundColor: 'rgba(255,255,255,0.06)', color: accent }
          }
          title={`Enviar Call Tática [${keyCall}]`}
        >
          <Radio className="h-3 w-3" />
          <span className="hidden sm:inline">PING</span>
        </button>
      </div>

      {hud.talkingNames.length > 0 && (
        <div className="clip-hud-chamfer-sm border border-emerald-400/50 bg-emerald-950/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 max-w-[140px] truncate backdrop-blur-sm">
          Falando: {hud.talkingNames.join(', ')}
        </div>
      )}

      {hud.micError && (
        <div className="clip-hud-chamfer-sm border border-rose-400/40 bg-[#070a10]/92 px-2 py-0.5 text-[10px] text-rose-300 max-w-[140px]">
          {hud.micError}
        </div>
      )}

      {radioOpen && (
        <div
          onTouchStart={(e) => e.stopPropagation()}
          className="clip-hud-chamfer flex flex-col gap-1 border border-white/15 bg-[#070a10]/94 p-1.5 shadow-2xl w-32 sm:w-36 backdrop-blur-md touch-none"
        >
          {QUICK_CALLS.map((q) => (
            <button
              key={q.type}
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                engine?.sendTacticalCall(q.type, q.msg);
                setRadioOpen(false);
              }}
              className={`border bg-white/5 px-2 py-1 text-left text-[10px] sm:text-[11px] font-semibold hover:bg-white/12 cursor-pointer touch-none ${q.colorClass}`}
            >
              {q.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const isVictory = hud.alive && hud.phase === 'finished';
  if (isVictory) {
    return <VictoryOverlay engine={engine} hud={hud} onLeaveMatch={onLeaveMatch} rankedResult={rankedResult} />;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden touch-none select-none">
      {/* Subtle Radial Damage Vignette */}
      {showDamageFlash && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: 'inset 0 0 110px rgba(225, 29, 72, 0.58)' }}
        />
      )}

      {/* Blue Zone Warning Perimeter Glow */}
      {hud.outsideZone && hud.alive && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: 'inset 0 0 68px rgba(56, 189, 248, 0.45)' }}
        />
      )}

      {/* Circular Radar + Voice Call Bar */}
      {isMobileHud ? (
        <>
          <div
            style={mobileWidgetStyle(mobileHudLayout.minimap)}
            onTouchStart={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute z-30 origin-center touch-none"
          >
            <Minimap hud={hud} accentHex={accent} />
          </div>
          {callBarNode}
        </>
      ) : (
        <div
          className="pointer-events-auto absolute left-3 top-3 z-30 flex flex-col gap-1.5 touch-none"
          onTouchStart={(e) => e.stopPropagation()}
        >
          <Minimap hud={hud} accentHex={accent} />
          {callBarNode}
        </div>
      )}

      {/* Top-Center: Integrated Valkyrie Visor Telemetry Bar + Faded Bearing Compass */}
      <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 z-30 flex flex-col items-center gap-1">
        <div
          className="clip-hud-topbar pointer-events-auto flex items-center gap-3 sm:gap-5 border-b border-x border-white/15 bg-[#070a10]/86 px-5 sm:px-8 py-1.5 shadow-[0_6px_22px_rgba(0,0,0,0.55)] backdrop-blur-md touch-none"
          style={{ borderBottomColor: `${accent}88` }}
        >
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-display font-bold text-white">
            <Users className="h-3 w-3 sm:h-3.5 sm:w-3.5" style={{ color: accent }} />
            <span className="font-mono-hud text-xs sm:text-sm font-extrabold">{hud.aliveCount}</span>
            <span className="hidden sm:inline text-[10px] font-medium tracking-wider text-slate-400">
              VIVOS
            </span>
          </div>

          <span className="text-white/20 text-[10px]" aria-hidden="true">/</span>

          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setBoardOpen((v) => !v);
            }}
            className="flex items-center gap-1.5 text-[11px] sm:text-xs font-display font-bold text-white hover:opacity-85 cursor-pointer touch-none"
            title="Abrir Placar de Abates"
          >
            <Skull className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-rose-400" />
            <span className="font-mono-hud text-xs sm:text-sm font-extrabold">{hud.kills}</span>
            <span className="hidden sm:inline text-[10px] font-medium tracking-wider text-slate-400">
              ABATES
            </span>
            <Trophy className="h-2.5 w-2.5 text-amber-300" />
          </button>

          <span className="hidden sm:inline text-white/20 text-[10px]" aria-hidden="true">/</span>

          <span className="hidden sm:inline font-mono-hud text-[10px] font-bold text-emerald-300">
            {hud.fps} FPS
          </span>
        </div>

        {/* Seamless Edge-Faded Tactical Bearing Compass */}
        <TacticalCompass hud={hud} accentHex={accent} />

        {/* Collapsible Kill Leaderboard */}
        {boardOpen && (
          <div
            onTouchStart={(e) => e.stopPropagation()}
            className="clip-hud-chamfer pointer-events-auto w-58 sm:w-68 border border-white/15 bg-[#070a10]/94 p-2.5 shadow-2xl backdrop-blur-md touch-none"
          >
            <div className="mb-1.5 flex items-center justify-between text-[10px] sm:text-[11px] font-display font-bold tracking-wider" style={{ color: accent }}>
              <span>PLACAR DA PARTIDA</span>
              <span className="font-mono-hud text-slate-300">
                {hud.aliveCount}/{hud.totalCount}
              </span>
            </div>
            <div className="space-y-1 max-h-44 overflow-y-auto">
              {hud.leaderboard.map((row, idx) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between px-2 py-1 text-[10px] sm:text-[11px] border-b border-white/5 ${
                    row.isLocal ? 'bg-white/10 text-white font-bold' : 'text-slate-300'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-mono-hud text-slate-500 mr-1.5">#{idx + 1}</span>
                    {row.name} {!row.alive && <span className="text-rose-400 text-[9px]">(KO)</span>}
                  </span>
                  <span className="font-mono-hud font-bold text-rose-300 ml-2">{row.kills}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Crystal Bonus Banner */}
        {hud.crystalBonusBanner && (
          <div className="clip-hud-chamfer-sm flex items-center gap-2 border border-sky-400/60 bg-[#070a10]/90 px-3 py-1 text-[11px] font-semibold text-sky-200 shadow-xl backdrop-blur-md">
            <Gem className="h-3.5 w-3.5 text-sky-300 shrink-0" />
            <span>{hud.crystalBonusBanner.label}</span>
            <span className="font-mono-hud font-bold text-sky-300">
              +{hud.crystalBonusBanner.crystals} Dimas
            </span>
          </div>
        )}

        {/* EVO Shield Evolution Banner */}
        {hud.evoUpgradeBanner && (
          <div
            className="clip-hud-chamfer-sm flex items-center gap-2 border bg-[#070a10]/94 px-3.5 py-1 text-[11px] font-display font-bold tracking-wider shadow-2xl backdrop-blur-md"
            style={{ borderColor: hud.evoUpgradeBanner.hex, color: hud.evoUpgradeBanner.hex }}
          >
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span>
              EVO NV.{hud.evoUpgradeBanner.tier} · {hud.evoUpgradeBanner.tierName.toUpperCase()}
            </span>
            <span className="font-mono-hud text-white">{hud.evoUpgradeBanner.maxArmor} MÁX</span>
          </div>
        )}

        {/* Red Zone Artillery Alert */}
        {hud.redZone && hud.alive && (
          <div
            className={`clip-hud-chamfer-sm flex items-center gap-1.5 border px-3 py-0.5 text-[10px] sm:text-[11px] font-bold shadow backdrop-blur-sm ${
              hud.inRedZone
                ? hud.shelteredFromRedZone
                  ? 'border-emerald-400/70 bg-emerald-950/82 text-emerald-200'
                  : 'border-rose-400 bg-rose-600/90 text-white animate-pulse'
                : 'border-rose-400/50 bg-[#070a10]/88 text-rose-300'
            }`}
          >
            {hud.inRedZone && hud.shelteredFromRedZone ? (
              <>
                <Home className="h-3 w-3 shrink-0" />
                <span>Zona Vermelha ({hud.redZone.secondsLeft}s) · Abrigado</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span>
                  {hud.inRedZone
                    ? hud.redZone.phase === 'bombing'
                      ? `BOMBARDEIO! Entre em uma casa (${hud.redZone.secondsLeft}s)`
                      : `Zona Vermelha em ${hud.redZone.secondsLeft}s · Procure abrigo!`
                    : hud.redZone.phase === 'bombing'
                    ? `Artilharia ativa (${hud.redZone.secondsLeft}s)`
                    : `Alerta de Zona Vermelha (${hud.redZone.secondsLeft}s)`}
                </span>
              </>
            )}
          </div>
        )}

        {/* UAV Active Indicator */}
        {hud.uavActive && hud.alive && (
          <div className="clip-hud-chamfer-sm flex items-center gap-1.5 border border-cyan-400/60 bg-cyan-950/80 px-2.5 py-0.5 text-[10px] font-display font-bold tracking-wider text-cyan-200 shadow backdrop-blur-sm">
            <Radar className="h-3 w-3 text-cyan-300 animate-spin" />
            <span>VARREDURA UAV · {hud.uavSecondsLeft}s</span>
          </div>
        )}

        {/* Jump Pad Mid-Air Parachute Redeploy Prompt */}
        {hud.canRedeployChute && hud.alive && hud.dropPhase === 'landed' && (
          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('jump');
            }}
            className="clip-hud-chamfer-sm pointer-events-auto flex items-center gap-1.5 border border-cyan-200 bg-cyan-500/92 px-3.5 py-1 font-display text-[11px] font-extrabold tracking-wider text-slate-950 shadow-xl cursor-pointer touch-none"
          >
            <Wind className="h-3.5 w-3.5" />
            <span>[{keyJump}] REABRIR PARAQUEDAS</span>
          </button>
        )}

        {/* Call Feed Messages */}
        {hud.callFeed.slice(0, 2).map((c) => (
          <div
            key={c.id}
            className="border-b border-sky-400/40 bg-[#070a10]/82 px-2.5 py-0.5 text-[10px] text-slate-200 backdrop-blur-sm"
          >
            <span className="font-bold text-sky-300">{c.senderName}:</span> {c.text}
          </div>
        ))}

        {hud.outsideZone && hud.alive && (
          <div className="clip-hud-chamfer-sm bg-sky-400/92 px-3 py-0.5 font-display text-[11px] font-extrabold tracking-wide text-slate-950 shadow">
            FORA DA ZONA SEGURA · AVANCE PARA O CÍRCULO
          </div>
        )}

        {/* Pointer lock prompt for PC Emulator */}
        {controlScheme === 'emulator' && !hud.pointerLocked && hud.alive && hud.phase === 'active' && (
          <button
            type="button"
            onClick={() => engine?.requestPointerLock()}
            className="clip-hud-chamfer-sm pointer-events-auto border bg-[#070a10]/90 px-3.5 py-1 text-[11px] font-semibold shadow-lg transition-colors cursor-pointer hover:text-slate-950"
            style={{ borderColor: accent, color: accent }}
          >
            Clique na tela para travar a mira (ESC para soltar)
          </button>
        )}
      </div>

      {/* Top-Right: Chamfered Action Controls, Settings Drawer & Stylized Kill Feed */}
      <div className="pointer-events-none absolute right-2 sm:right-3 top-2 sm:top-3 z-30 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1 touch-none">
          {isMobileHud && (
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setSettingsOpen(false);
                onOpenMobileHudEditor();
              }}
              className="clip-hud-chamfer-sm flex h-7 sm:h-8 items-center gap-1 border bg-[#070a10]/88 px-2 text-[10px] sm:text-[11px] font-display font-bold tracking-wider backdrop-blur-md touch-none cursor-pointer"
              style={{ borderColor: `${accent}88`, color: accent }}
              title="Personalizar HUD Mobile"
            >
              <Move className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">HUD</span>
            </button>
          )}
          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onToggleMute();
            }}
            className="clip-hud-chamfer-sm flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center border border-white/15 bg-[#070a10]/88 text-slate-200 hover:border-white/40 backdrop-blur-md touch-none cursor-pointer"
            title="Alternar Som do Jogo"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color: accent }} />
            )}
          </button>
          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setSettingsOpen((v) => !v);
            }}
            className="clip-hud-chamfer-sm flex h-7 sm:h-8 items-center gap-1 border border-white/15 bg-[#070a10]/88 px-2.5 text-[10px] sm:text-[11px] font-display font-bold tracking-wider text-slate-100 hover:border-white/40 whitespace-nowrap backdrop-blur-md touch-none cursor-pointer"
          >
            <span className="hidden sm:inline">Config &amp; HUD</span>
            <span className="sm:hidden">Config</span>
            {settingsOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onLeaveMatch();
            }}
            className="clip-hud-chamfer-sm flex h-7 sm:h-8 items-center gap-1 border border-white/15 bg-[#070a10]/88 px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-display font-bold tracking-wider text-rose-300 hover:border-rose-400/60 whitespace-nowrap backdrop-blur-md touch-none cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>

        {settingsOpen && (
          <div
            onTouchStart={(e) => e.stopPropagation()}
            className="clip-hud-chamfer pointer-events-auto w-74 max-w-[calc(100vw-1.5rem)] max-h-[78vh] overflow-y-auto border border-white/18 bg-[#070a10]/95 p-3.5 shadow-2xl space-y-3 text-xs backdrop-blur-lg touch-none"
          >
            {/* Visor HUD Accent Theme Selector */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-slate-400">Cor do Visor HUD</label>
                <span className="text-[10px] font-semibold" style={{ color: accent }}>
                  {hudTheme.name}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {HUD_THEMES.map((t) => {
                  const active = t.id === hudThemeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectHudTheme(t.id)}
                      className={`clip-hud-chamfer-sm flex items-center justify-center gap-1 border py-1.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                        active ? 'bg-white/12 text-white' : 'border-white/10 bg-[#0f1520] text-slate-400 hover:text-white'
                      }`}
                      style={active ? { borderColor: t.accentHex } : undefined}
                    >
                      <span
                        className="h-2 w-2 rotate-45 shrink-0"
                        style={{ backgroundColor: t.accentHex }}
                      />
                      <span>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Kill Emblem Style + Instant Preview */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-slate-400">Estilo de Abate (Emblema)</label>
                <span className="text-[10px] font-semibold text-amber-300">
                  {KILL_EFFECT_STYLES.find((s) => s.id === killStyle)?.name}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {KILL_EFFECT_STYLES.map((st) => {
                  const active = killStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        handleSelectKillStyle(st.id);
                        engine?.previewKillEffect(false, 1, false);
                      }}
                      className={`clip-hud-chamfer-sm flex flex-col items-center border p-1 transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-[#0f1520] text-slate-300 hover:border-white/25'
                      }`}
                      title={`${st.name} — ${st.subtitle}`}
                    >
                      <KillCrestSvg
                        styleId={st.id}
                        headshot={false}
                        multiKill={1}
                        firstBlood={false}
                        uid={`opt_${st.id}`}
                        size="sm"
                      />
                      <span className="mt-0.5 text-[9px] font-semibold truncate w-full text-center">
                        {st.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => engine?.previewKillEffect(false, 1, true)}
                  className="border border-white/12 bg-[#0f1520] py-1 text-[10px] font-semibold text-amber-200 hover:border-amber-400/60 cursor-pointer"
                >
                  1º Abate
                </button>
                <button
                  type="button"
                  onClick={() => engine?.previewKillEffect(true, 1, false)}
                  className="border border-rose-400/40 bg-rose-500/12 py-1 text-[10px] font-semibold text-rose-300 hover:border-rose-400 cursor-pointer"
                >
                  Testar Capa
                </button>
                <button
                  type="button"
                  onClick={() => engine?.previewKillEffect(true, 3, false)}
                  className="border border-amber-400/40 bg-amber-500/12 py-1 text-[10px] font-semibold text-amber-300 hover:border-amber-300 cursor-pointer"
                >
                  Triplo!
                </button>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Taxa de Quadros (Mobile &amp; PC)
              </label>
              <div className="grid grid-cols-4 gap-1">
                {FPS_PRESETS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setTargetFps(f.value)}
                    className={`border py-1 font-mono-hud text-[11px] font-bold cursor-pointer ${
                      targetFps === f.value
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/10 bg-[#0f1520] text-slate-300'
                    }`}
                  >
                    {f.value}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Qualidade Gráfica
              </label>
              {/* Sistema único de qualidade: mesmos nomes/opções do
                  lobby (perfTiers.ts). Antes aqui era Real/Ultra/Alto/
                  Médio/Leve e o lobby não tinha Realista. */}
              <div className="grid grid-cols-5 gap-1">
                {GRAPHICS_QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.description}
                    onClick={() => setQuality(opt.value)}
                    className={`border py-1 text-[10px] font-semibold cursor-pointer ${
                      quality === opt.value
                        ? 'bg-white/12 text-white'
                        : 'border-white/10 bg-[#0f1520] text-slate-300'
                    }`}
                    style={quality === opt.value ? { borderColor: accent, color: accent } : undefined}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {/* Honestidade do Auto FPS: mostra o que está EM USO.
                  Se o degrade rebaixou, o botão continua marcando a
                  escolha salva, mas esta linha diz o efetivo real. */}
              <div className="mt-1 text-[10px] leading-snug text-slate-400">
                Em uso agora:{' '}
                <span className="font-bold text-slate-200">
                  {graphicsQualityLabel(hud.effectiveQuality)}
                </span>
                {hud.graphicsDynamicScale < 0.999 &&
                  ` · resolução dinâmica ${Math.round(hud.graphicsDynamicScale * 100)}%`}
                {hud.effectiveQuality !== quality &&
                  ` — o Auto FPS baixou de ${graphicsQualityLabel(quality)} nesta partida para segurar o FPS. Toque em ${graphicsQualityLabel(quality)} para reaplicar.`}
                {hud.effectiveQuality === quality &&
                  ' — nível escolhido fica, o jogo não baixa sozinho.'}
                <span className="font-mono-hud text-slate-500">
                  {' '}· build {GRAPHICS_BUILD_MARK}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAutoOptimize(!autoOptimize)}
              className={`flex w-full items-center justify-between border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                autoOptimize
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-[#0f1520] text-slate-300'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5" />
                Otimização Turbo (Auto FPS)
              </span>
              <span className="font-mono-hud font-bold">{autoOptimize ? 'ON' : 'OFF'}</span>
            </button>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Resolução MSI App Player 5</label>
              <select
                value={resolutionId}
                onChange={(e) => setResolutionId(e.target.value as MsiResolutionId)}
                className="w-full border border-white/15 bg-[#0f1520] px-2 py-1.5 text-xs text-white"
              >
                {MSI5_RESOLUTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Controles</label>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setControlScheme('emulator')}
                  className={`flex items-center justify-center gap-1 border py-1 text-[11px] font-semibold cursor-pointer ${
                    controlScheme === 'emulator'
                      ? 'bg-white/12 text-white'
                      : 'border-white/10 bg-[#0f1520] text-slate-300'
                  }`}
                  style={controlScheme === 'emulator' ? { borderColor: accent, color: accent } : undefined}
                >
                  <Monitor className="h-3 w-3" />
                  <span>MSI 5 PC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setControlScheme('mobile')}
                  className={`flex items-center justify-center gap-1 border py-1 text-[11px] font-semibold cursor-pointer ${
                    controlScheme === 'mobile'
                      ? 'bg-white/12 text-white'
                      : 'border-white/10 bg-[#0f1520] text-slate-300'
                  }`}
                  style={controlScheme === 'mobile' ? { borderColor: accent, color: accent } : undefined}
                >
                  <Smartphone className="h-3 w-3" />
                  <span>Mobile</span>
                </button>
              </div>

              {controlScheme === 'emulator' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenPcControls();
                  }}
                  className="mt-1.5 flex w-full items-center justify-center gap-1.5 border border-sky-400/50 bg-sky-500/15 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>Configurar Teclado (Só PC)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenMobileHudEditor();
                  }}
                  className="mt-1.5 flex w-full items-center justify-center gap-1.5 border border-amber-400/50 bg-amber-500/15 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Move className="h-3.5 w-3.5" />
                  <span>Personalizar HUD Mobile</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleVibration}
                className={`mt-1.5 flex w-full items-center justify-between border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  vibrationEnabled
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-white/10 bg-[#0f1520] text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Vibrate className="h-3.5 w-3.5" />
                  Vibração ao Sofrer Dano
                </span>
                <span className="font-mono-hud font-bold">{vibrationEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1">
                <Sun className="h-3 w-3 text-amber-300" />
                Atmosfera &amp; Céu PBR ({ATMOSPHERE_PRESETS[atmoPreset].label})
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(Object.values(ATMOSPHERE_PRESETS)).map((opt) => {
                  const isSelected = atmoPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => selectAtmosphere(opt.id)}
                      className={`flex items-center justify-center gap-1 border py-1 text-[10px] font-semibold cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                          : 'border-white/10 bg-[#0f1520] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Stylized Kill Feed */}
        <StylizedKillFeed entries={hud.killFeed} localPlayerName={hud.playerName} />
      </div>

      {/* Centered Animated Kill Emblem & Edge Flash */}
      {hud.lastKillBanner && (
        <KillEmblemBanner banner={hud.lastKillBanner} styleId={killStyle} />
      )}

      {/* 3D Floating Damage Numbers */}
      <FloatingDamageNumbers popups={hud.damagePopups} />

      {/* Aerospace Drop Altimeter during Parachute Descent */}
      {hud.alive && hud.phase === 'active' && hud.dropPhase !== 'landed' && (
        <div className="pointer-events-none absolute left-1/2 top-28 sm:top-32 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5">
          <div className="clip-hud-chamfer pointer-events-auto flex items-center gap-3.5 border border-white/18 bg-[#070a10]/88 px-4 py-2 shadow-2xl backdrop-blur-md">
            <Wind
              className="h-4.5 w-4.5 shrink-0"
              style={{ color: hud.dropPhase === 'skydive' ? accent : '#34d399' }}
            />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5 text-[11px] font-display font-bold tracking-wider text-white">
                <span style={{ color: hud.dropPhase === 'skydive' ? accent : '#34d399' }}>
                  {hud.dropPhase === 'skydive'
                    ? 'QUEDA LIVRE'
                    : 'PARAQUEDAS ABERTO'}
                </span>
                <span className="font-mono-hud text-white">{hud.altitude}m</span>
                <span className="font-mono-hud text-slate-400">{hud.dropSpeedKmh} km/h</span>
              </div>
              <div className="h-1.5 w-44 overflow-hidden bg-white/12 -skew-x-12">
                <div
                  className="h-full transition-all"
                  style={{
                    backgroundColor: hud.dropPhase === 'skydive' ? accent : '#34d399',
                    width: `${Math.max(4, Math.min(100, Math.round((hud.altitude / 82) * 100)))}%`,
                  }}
                />
              </div>
            </div>
            {hud.dropPhase === 'skydive' ? (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  engine?.openParachute();
                }}
                style={{ backgroundColor: accent }}
                className="clip-hud-chamfer-sm px-3 py-1 font-display text-[11px] font-extrabold tracking-wider text-slate-950 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap touch-none"
              >
                [{keyJump}] ABRIR
              </button>
            ) : null}
          </div>
          <div className="text-[10px] font-medium text-slate-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            {hud.dropPhase === 'skydive'
              ? 'WASD / Analógico para direcionar · Abre automático aos 20m'
              : 'Plane até um local seguro · W acelera · S freia'}
          </div>
        </div>
      )}

      {/* Optical Scopes Overlay when Aiming Down Sights */}
      {hud.alive && !hud.inVehicleId && hud.dropPhase === 'landed' && hud.adsActive && (
        <ScopeOverlay hud={hud} />
      )}

      {/* Dynamic Tactical Bracket Reticle & Upgraded Hitmarker */}
      {hud.alive && !hud.inVehicleId && hud.dropPhase === 'landed' && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
          {!hud.adsActive && (
            <DynamicBracketReticle sliding={hud.sliding} accentHex={accent} />
          )}

          {showHitmarker && (
            <CrosshairHitmarker
              killed={hud.hitKilled}
              headshot={hud.hitHeadshot}
              shieldBreak={hud.hitShieldBreak}
            />
          )}
        </div>
      )}

      {/* Center-Bottom Context Prompt (PC) */}
      {!isMobileHud && hud.alive && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5">
          {hud.inVehicleId ? (
            <>
              <VehicleArcGauge
                name={hud.vehicleName || 'Veículo'}
                speedKmh={hud.vehicleSpeedKmh}
                hp={hud.vehicleHp}
                maxHp={hud.vehicleMaxHp}
                accentHex={accent}
              />
              <div className="clip-hud-chamfer-sm border border-white/15 bg-[#070a10]/86 px-3.5 py-1 text-[11px] text-slate-300 backdrop-blur-sm">
                [{keyJump}] Frear ·{' '}
                <span className="font-bold" style={{ color: accent }}>
                  [{keyInteract}] Sair do Veículo
                </span>
              </div>
            </>
          ) : hud.nearbyPrompt ? (
            <div
              className="clip-hud-chamfer-sm border bg-[#070a10]/92 px-4 py-1.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md"
              style={{ borderColor: accent }}
            >
              <span
                className="mr-1.5 font-mono-hud font-extrabold"
                style={{ color: accent }}
              >
                [{keyInteract}]
              </span>
              {hud.nearbyPrompt.label}
            </div>
          ) : null}

          {hud.sliding && (
            <div className="font-display text-[10px] font-extrabold tracking-[0.22em] text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.75)]">
              DESLIZE TÁTICO
            </div>
          )}

          {hud.reloading && (
            <div
              className="clip-hud-chamfer-sm px-3 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-slate-950"
              style={{ backgroundColor: accent }}
            >
              RECARREGANDO {weaponSpec.name.toUpperCase()}...
            </div>
          )}
        </div>
      )}

      {/* Mobile Dual Joystick Controls (Original Octagonal/Hexagonal Geometry) */}
      {isMobileHud && hud.alive && hud.phase === 'active' && (
        <MobileControls
          engine={engine}
          hud={hud}
          layout={mobileHudLayout}
          accentHex={accent}
        />
      )}

      {/* BOTTOM HUD — Original 3-Zone Pro Visor Split on PC, Customizable Compact Dock on Mobile */}
      {hud.alive && !isMobileHud && (
        <>
          {/* PC Bottom-Left: Segmented Health & EVO Shield Core */}
          <div
            className="pointer-events-auto absolute bottom-3 left-3 z-30 touch-none"
            onTouchStart={(e) => e.stopPropagation()}
          >
            <SegmentedVitals
              hud={hud}
              evoSpec={evoSpec}
              keyCrouch={keyCrouch}
            />
          </div>

          {/* PC Bottom-Center: Low-Profile Chamfered Tactical Utility Tray
              (some dirigindo — HUD de carro limpo, só vida/minimapa/velocímetro) */}
          {!hud.inVehicleId && (
          <div
            className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-30 touch-none"
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div className="clip-hud-chamfer flex items-center gap-2 border border-white/14 bg-[#070a10]/82 px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md">
              {gadgetTiles}
            </div>
          </div>
          )}

          {/* PC Bottom-Right: Slanted Dual Weapon Arsenal Deck with Custom SVG Silhouettes */}
          {!hud.inVehicleId && (
          <div
            className="pointer-events-auto absolute bottom-3 right-3 z-30 flex flex-col items-end gap-1 touch-none"
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div className="clip-hud-slant-l flex items-stretch gap-1.5 border border-white/15 bg-[#070a10]/86 px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.6)] backdrop-blur-md">
              {/* Swap & Invert quick column */}
              {hud.weapons.length >= 2 && (
                <div className="flex flex-col justify-between gap-1 pr-1 border-r border-white/10">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      engine?.swapActiveWeapon();
                    }}
                    className="flex flex-1 items-center justify-center px-1.5 bg-white/6 hover:bg-white/15 transition-colors cursor-pointer"
                    style={{ color: accent }}
                    title={`Trocar Arma [${keySwap}]`}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      engine?.swapWeaponSlotsOrder();
                    }}
                    className="flex flex-1 items-center justify-center px-1.5 bg-white/5 text-slate-400 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
                    title="Inverter slots (1 ⇄ 2)"
                  >
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Dual Weapon Cards — estilo Free Fire: os 2 slots sempre
                  aparecem; slot vazio mostra SEM ARMA até pegar uma arma */}
              {[0, 1].map((idx) => {
                const w = hud.weapons[idx];
                const isActive = hud.activeSlot === idx;
                if (!w) {
                  return (
                    <button
                      key={`empty_${idx}`}
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        engine?.triggerAction(idx === 0 ? 'slot0' : 'slot1');
                      }}
                      className={`clip-hud-chamfer-sm flex flex-col justify-between border border-dashed border-white/25 bg-[#0b1018]/60 px-2.5 py-1 text-left transition-all cursor-pointer min-w-[106px] ${
                        isActive ? 'opacity-100' : 'opacity-55 hover:opacity-90'
                      }`}
                      style={isActive ? { borderColor: accent } : undefined}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-display text-[10px] font-bold tracking-wider text-slate-400">
                          SLOT {idx + 1}
                        </span>
                        <span className="font-mono-hud text-[9px] text-slate-500">
                          [{idx + 1}]
                        </span>
                      </div>
                      <div className="my-0.5 flex items-center justify-center py-1">
                        <span className="font-mono-hud text-[9px] font-bold tracking-wider text-slate-500">
                          SEM ARMA
                        </span>
                      </div>
                      <div className="h-[2.5px] w-full overflow-hidden bg-white/12" />
                    </button>
                  );
                }
                const spec = WEAPONS[w.weaponId];
                const ammoPct = Math.max(0, Math.min(100, (w.ammo / Math.max(1, spec.magSize)) * 100));
                const lowAmmo = w.ammo <= Math.max(2, Math.floor(spec.magSize * 0.25));
                return (
                  <button
                    key={`${w.weaponId}_${idx}`}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      engine?.triggerAction(idx === 0 ? 'slot0' : 'slot1');
                    }}
                    className={`clip-hud-chamfer-sm flex flex-col justify-between border px-2.5 py-1 text-left transition-all cursor-pointer min-w-[106px] ${
                      isActive
                        ? 'bg-white/8 opacity-100'
                        : 'border-white/8 bg-[#0b1018]/75 opacity-62 hover:opacity-95'
                    }`}
                    style={isActive ? { borderColor: accent } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="font-display text-[10px] font-bold tracking-wider text-white">
                        {spec.name.split(' ')[0]}
                      </span>
                      <span className="font-mono-hud text-[9px] text-slate-400">
                        [{idx + 1}]
                      </span>
                    </div>

                    <div className="my-0.5 flex items-center justify-between gap-2">
                      <WeaponSilhouetteSvg
                        weaponId={w.weaponId}
                        active={isActive}
                        accentHex={accent}
                        className="h-4.5 w-13 shrink-0"
                      />
                      <div className="font-mono-hud leading-none text-right">
                        <span
                          className={`text-sm font-extrabold ${
                            lowAmmo ? 'text-rose-400' : 'text-white'
                          }`}
                        >
                          {w.ammo}
                        </span>
                        <span className="text-[9px] text-slate-500">/{w.reserve}</span>
                      </div>
                    </div>

                    <div className="h-[2.5px] w-full overflow-hidden bg-white/12">
                      <div
                        className="h-full transition-all duration-100"
                        style={{
                          width: `${ammoPct}%`,
                          backgroundColor: lowAmmo ? '#f43f5e' : isActive ? accent : '#64748b',
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </>
      )}

      {/* Mobile Customizable Compact Visor Loadout Dock (preserves MobileHudEditor position/scale) */}
      {hud.alive && isMobileHud && (
        <div
          style={mobileWidgetStyle(mobileHudLayout.loadout)}
          onTouchStart={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute z-30 origin-center flex flex-col items-center gap-1 max-w-[95vw] touch-none"
        >
          {hud.inVehicleId && (
            <VehicleArcGauge
              name={hud.vehicleName || 'Veículo'}
              speedKmh={hud.vehicleSpeedKmh}
              hp={hud.vehicleHp}
              maxHp={hud.vehicleMaxHp}
              accentHex={accent}
            />
          )}

          <div className="clip-hud-chamfer flex items-center gap-2 border border-white/15 bg-[#070a10]/88 px-3 py-2 shadow-2xl backdrop-blur-md overflow-x-auto max-w-[95vw]">
            <SegmentedVitals
              hud={hud}
              evoSpec={evoSpec}
              compact
              keyCrouch={keyCrouch}
            />

            {/* Dirigindo: gadgets/armas a pé somem (HUD de carro limpo);
                vida + velocímetro + minimapa continuam. */}
            {!hud.inVehicleId && (
              <>
            <div className="h-7 w-px bg-white/12 shrink-0" />

            {gadgetTiles}

            <div className="h-7 w-px bg-white/12 shrink-0" />

            {/* Compact Dual Weapon Slots — estilo Free Fire: os 2 slots
                sempre aparecem; slot vazio mostra SEM ARMA */}
            <div className="flex items-center gap-1 shrink-0">
              {[0, 1].map((idx) => {
                const w = hud.weapons[idx];
                const isActive = hud.activeSlot === idx;
                if (!w) {
                  return (
                    <button
                      key={`empty_${idx}`}
                      type="button"
                      onTouchStart={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        engine?.triggerAction(idx === 0 ? 'slot0' : 'slot1');
                      }}
                      className={`clip-hud-chamfer-sm flex flex-col items-start border border-dashed border-white/25 bg-[#0d131d]/70 px-2 py-0.5 text-left transition-all cursor-pointer whitespace-nowrap touch-none ${
                        isActive ? 'opacity-100' : 'opacity-55'
                      }`}
                      style={isActive ? { borderColor: accent } : undefined}
                    >
                      <div className="flex items-center gap-1">
                        <span className="font-display text-[9px] font-bold text-slate-400">
                          SLOT {idx + 1}
                        </span>
                        <span className="font-mono-hud text-[8px] text-slate-500">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="font-mono-hud text-[9px] leading-tight font-bold text-slate-500">
                        SEM ARMA
                      </div>
                    </button>
                  );
                }
                const spec = WEAPONS[w.weaponId];
                return (
                  <button
                    key={`${w.weaponId}_${idx}`}
                    type="button"
                    onTouchStart={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      engine?.triggerAction(idx === 0 ? 'slot0' : 'slot1');
                    }}
                    className={`clip-hud-chamfer-sm flex flex-col items-start border px-2 py-0.5 text-left transition-all cursor-pointer whitespace-nowrap touch-none ${
                      isActive ? 'bg-white/10' : 'border-white/10 bg-[#0d131d] opacity-70'
                    }`}
                    style={isActive ? { borderColor: accent } : undefined}
                  >
                    <div className="flex items-center gap-1">
                      <span className="font-display text-[9px] font-bold text-white">
                        {spec.name.split(' ')[0]}
                      </span>
                      <span className="font-mono-hud text-[8px] text-slate-400">
                        {idx + 1}
                      </span>
                    </div>
                    <div className="font-mono-hud text-[9px] leading-tight">
                      <span className="font-bold text-white">{w.ammo}</span>
                      <span className="text-slate-500">/{w.reserve}</span>
                    </div>
                  </button>
                );
              })}

              {hud.weapons.length >= 2 && (
                <button
                  type="button"
                  onTouchStart={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    engine?.swapWeaponSlotsOrder();
                  }}
                  className="clip-hud-chamfer-sm flex h-8 w-6 items-center justify-center border border-white/15 bg-[#0d131d] text-slate-300 cursor-pointer touch-none"
                  title="Inverter slots (1 ⇄ 2)"
                >
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              )}
            </div>
              </>
            )}
          </div>

          {hud.sliding && (
            <div className="font-display text-[9px] font-extrabold tracking-[0.2em] text-cyan-300">
              DESLIZANDO
            </div>
          )}

          {hud.reloading && (
            <div
              className="clip-hud-chamfer-sm px-2.5 py-0.5 font-display text-[9px] font-extrabold text-slate-950"
              style={{ backgroundColor: accent }}
            >
              RECARREGANDO {weaponSpec.name.toUpperCase()}...
            </div>
          )}
        </div>
      )}

      {/* Spectator Mode Visor Bar */}
      {hud.spectating && hud.spectateTarget && (
        <div
          onTouchStart={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 w-[92vw] max-w-md touch-none"
        >
          <div
            className="clip-hud-chamfer flex w-full items-center justify-between gap-2 border bg-[#070a10]/94 px-3.5 py-2.5 shadow-2xl backdrop-blur-md"
            style={{ borderColor: `${accent}88` }}
          >
            <button
              type="button"
              onClick={() => engine?.cycleSpectate(-1)}
              className="clip-hud-chamfer-sm flex h-9 items-center gap-1 border border-white/15 bg-white/6 px-2.5 text-xs font-semibold text-slate-200 hover:border-white/40 cursor-pointer"
              title={`Jogador Anterior [${keySpecPrev}]`}
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline font-mono-hud">[{keySpecPrev}]</span>
            </button>

            <div className="flex-1 min-w-0 px-2 text-center">
              <div
                className="flex items-center justify-center gap-1.5 font-display text-[10px] font-bold tracking-[0.14em]"
                style={{ color: accent }}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>MODO ESPECTADOR</span>
              </div>
              <div className="truncate font-display text-sm font-bold text-white">
                {hud.spectateTarget.name}
              </div>
              <div className="mt-0.5 flex items-center justify-center gap-2 font-mono-hud text-[10px] text-slate-300">
                <span className="text-emerald-400">HP {hud.spectateTarget.hp}</span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-sky-300">EVO {hud.spectateTarget.armor}</span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-rose-300">{hud.spectateTarget.kills} Abates</span>
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {hud.spectateTarget.weaponName}
              </div>
            </div>

            <button
              type="button"
              onClick={() => engine?.cycleSpectate(1)}
              className="clip-hud-chamfer-sm flex h-9 items-center gap-1 border border-white/15 bg-white/6 px-2.5 text-xs font-semibold text-slate-200 hover:border-white/40 cursor-pointer"
              title={`Próximo Jogador [${keySpecNext}]`}
            >
              <span className="hidden sm:inline font-mono-hud">[{keySpecNext}]</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => engine?.playAgain()}
              style={{ backgroundColor: accent }}
              className="clip-hud-chamfer-sm flex items-center gap-1.5 px-4 py-2 font-display text-xs font-extrabold tracking-wider text-slate-950 hover:opacity-90 cursor-pointer shadow-lg"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>NOVA PARTIDA</span>
            </button>
            <button
              type="button"
              onClick={onLeaveMatch}
              className="clip-hud-chamfer-sm border border-white/18 bg-[#070a10]/92 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-white/40 cursor-pointer"
            >
              Voltar ao Lobby
            </button>
          </div>
        </div>
      )}

      {/* Eliminated Summary Visor Card */}
      {!hud.alive && !hud.spectating && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#06090e]/82 p-4 backdrop-blur-sm">
          <div className="clip-hud-chamfer w-full max-w-sm border border-white/18 bg-[#090d14] p-6 text-center shadow-2xl">
            <div className="clip-hud-hex mx-auto mb-3 flex h-16 w-16 items-center justify-center bg-rose-500/18 text-rose-400 border border-rose-400/40">
              {hud.alive && hud.phase === 'finished' ? (
                <Trophy className="h-8 w-8 text-amber-300" />
              ) : (
                <Skull className="h-8 w-8 text-rose-400" />
              )}
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">
              {hud.alive && hud.phase === 'finished' ? 'Vitória Royale!' : 'Eliminado'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {hud.phase === 'finished' && hud.winnerName
                ? `Vencedor: ${hud.winnerName}`
                : `Sobreviventes restantes: ${hud.aliveCount}`}
            </p>

            <div className="my-5 grid grid-cols-3 gap-2 border-y border-white/10 py-3">
              <div>
                <div className="text-[10px] text-slate-400">Posição</div>
                <div className="font-mono-hud text-lg font-extrabold text-white">
                  #{hud.alive && hud.phase === 'finished' ? 1 : Math.max(1, hud.aliveCount)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Abates</div>
                <div className="font-mono-hud text-lg font-extrabold" style={{ color: accent }}>
                  {hud.kills}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Dano</div>
                <div className="font-mono-hud text-lg font-extrabold text-rose-300">
                  {hud.damageDealt}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {!hud.alive && hud.phase === 'active' && hud.aliveCount > 0 && (
                <button
                  type="button"
                  onClick={() => engine?.startSpectating()}
                  className="clip-hud-chamfer-sm flex w-full items-center justify-center gap-2 border border-sky-400/60 bg-sky-500/18 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-sky-200 hover:bg-sky-500/28 cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  <span>Assistir Partida</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engine?.playAgain()}
                style={{ backgroundColor: accent }}
                className="clip-hud-chamfer-sm flex w-full items-center justify-center gap-2 px-4 py-2.5 font-display text-sm font-extrabold tracking-wider text-slate-950 hover:opacity-90 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Nova Partida</span>
              </button>
              <button
                type="button"
                onClick={onLeaveMatch}
                className="clip-hud-chamfer-sm w-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-white/35 cursor-pointer"
              >
                Voltar ao Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
