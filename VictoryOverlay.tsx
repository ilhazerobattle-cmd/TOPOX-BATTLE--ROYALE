import { useRef, useState } from 'react';
import {
  Coins,
  Crown,
  Eye,
  EyeOff,
  Gem,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { WEAPONS } from './protocol.ts';
import type { BattleRoyaleEngine, LocalHudState, VictoryEmoteId } from './engine.ts';
import { getRankInfo, type LastRankedResult } from './ranked.ts';

interface VictoryOverlayProps {
  engine: BattleRoyaleEngine | null;
  hud: LocalHudState;
  onLeaveMatch: () => void;
  /** Resultado ranqueado da partida (null = ainda não chegou / saiu antes). */
  rankedResult?: LastRankedResult | null;
}

const VICTORY_EMOTES: { id: VictoryEmoteId; label: string }[] = [
  { id: 'champion', label: 'Campeão' },
  { id: 'dance', label: 'Dança Tática' },
  { id: 'salute', label: 'Pose Elite' },
];

export function VictoryOverlay({ engine, hud, onLeaveMatch, rankedResult }: VictoryOverlayProps) {
  const [photoMode, setPhotoMode] = useState(false);
  const dragging = useRef(false);
  const lastX = useRef(0);

  const activeWeapon = hud.weapons[hud.activeSlot] || hud.weapons[0];
  const weaponName = activeWeapon ? WEAPONS[activeWeapon.weaponId].name : 'M416';
  const rankInfo = rankedResult ? getRankInfo(rankedResult.newPoints) : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col justify-between overflow-hidden select-none">
      {/* Subtle golden perimeter frame (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-0 border-[6px] border-amber-400/45 shadow-[inset_0_0_90px_rgba(245,158,11,0.28)]" />

      {/* Top Victory Banner */}
      {!photoMode ? (
        <header className="pointer-events-auto relative z-10 mx-auto mt-3 sm:mt-5 flex w-[94vw] max-w-xl flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-t-xl border border-b-0 border-amber-300/60 bg-[#12161f]/95 px-4 py-1 text-[10px] sm:text-xs font-bold tracking-[0.22em] text-amber-300 uppercase shadow-lg">
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            <span>BOOYAH · {hud.teamMode && hud.teamMode !== 'solo' ? 'ÚLTIMO TIME EM PÉ' : 'ÚLTIMO SOBREVIVENTE'}</span>
            <Crown className="h-3.5 w-3.5 text-amber-400" />
          </div>

          <div className="w-full rounded-2xl border border-amber-400/60 bg-[#0b0f16]/94 px-4 py-2.5 sm:px-6 sm:py-3 shadow-2xl">
            <div className="flex items-center justify-center gap-2.5">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-500/20 text-amber-300">
                <Trophy className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0 text-left">
                <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight text-white leading-none">
                  VITÓRIA ROYALE!
                </h1>
                <p className="mt-0.5 truncate text-[11px] sm:text-xs font-medium text-amber-200/90">
                  Campeão: <strong className="text-white">{hud.winnerName || 'Operador'}</strong> · Arma: {weaponName}
                </p>
              </div>
              <div className="ml-auto hidden sm:flex items-center gap-1.5">
                <div className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 font-mono-hud text-xs font-bold text-amber-300">
                  <Coins className="h-3.5 w-3.5" />
                  <span>+150</span>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 py-1 font-mono-hud text-xs font-bold text-sky-300">
                  <Gem className="h-3.5 w-3.5" />
                  <span>+40</span>
                </div>
              </div>
            </div>
          </div>
        </header>
      ) : (
        <div className="pointer-events-auto relative z-10 mx-auto mt-3">
          <button
            type="button"
            onClick={() => setPhotoMode(false)}
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-[#0b0f16]/92 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-lg cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Mostrar Painel</span>
          </button>
        </div>
      )}

      {/* Unobstructed 3D Center Drag-to-Rotate Showcase Zone */}
      <div
        className="pointer-events-auto relative z-0 flex-1 cursor-grab active:cursor-grabbing touch-none flex items-end justify-center pb-2"
        onMouseDown={(e) => {
          dragging.current = true;
          lastX.current = e.clientX;
        }}
        onMouseMove={(e) => {
          if (!dragging.current) return;
          const dx = e.clientX - lastX.current;
          lastX.current = e.clientX;
          engine?.rotateVictoryCharacter(dx);
        }}
        onMouseUp={() => {
          dragging.current = false;
        }}
        onMouseLeave={() => {
          dragging.current = false;
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
          if (e.touches[0]) lastX.current = e.touches[0].clientX;
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          if (!e.touches[0]) return;
          const dx = e.touches[0].clientX - lastX.current;
          lastX.current = e.touches[0].clientX;
          engine?.rotateVictoryCharacter(dx);
        }}
      >
        {!photoMode && (
          <span className="rounded-lg border border-amber-400/35 bg-[#0b0f16]/80 px-3 py-1 text-[10px] sm:text-[11px] font-medium text-amber-100/90 shadow">
            Arraste no centro para girar sua skin 360°
          </span>
        )}
      </div>

      {/* Bottom Compact Stats, Celebration Emotes & Actions Dock */}
      {!photoMode && (
        <footer className="pointer-events-auto relative z-10 mx-auto mb-3 sm:mb-5 w-[94vw] max-w-xl rounded-2xl border border-amber-400/45 bg-[#0b0f16]/94 p-3 sm:p-4 shadow-2xl space-y-2.5">
          {/* Stats Strip */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 rounded-xl border border-white/10 bg-[#121822] p-2 text-center">
            <div>
              <div className="text-[10px] text-slate-400">Posição</div>
              <div className="font-mono-hud text-sm sm:text-base font-bold text-amber-300">#1</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Skull className="h-3 w-3 text-rose-400" />
                <span>Abates</span>
              </div>
              <div className="font-mono-hud text-sm sm:text-base font-bold text-white">{hud.kills}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Shield className="h-3 w-3 text-emerald-400" />
                <span>HP / Col.</span>
              </div>
              <div className="font-mono-hud text-sm sm:text-base font-bold text-emerald-300">
                {hud.hp}/{hud.armor}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Coins className="h-3 w-3 text-amber-400" />
                <span>Bônus</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 font-mono-hud text-xs sm:text-sm font-bold">
                <span className="text-amber-300">+150</span>
                <span className="inline-flex items-center gap-0.5 text-sky-300">
                  <Gem className="h-3 w-3" />+40
                </span>
              </div>
            </div>
          </div>

          {/* Ranqueada TOPOX — pontos da partida (Temporada 01, contra bots) */}
          {rankedResult && rankInfo && (
            <div className="rounded-xl border border-white/10 bg-[#121822] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-white">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  Ranqueada TOPOX · {rankInfo.tier.icon} {rankedResult.newLabel}
                </span>
                <span
                  className={`font-mono-hud text-sm font-bold ${
                    rankedResult.pointsDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {rankedResult.pointsDelta >= 0 ? '+' : ''}
                  {rankedResult.pointsDelta} PR
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>
                  #{rankedResult.placement} de {rankedResult.totalPlayers} · {rankedResult.kills}{' '}
                  abate(s) · Colocação +{rankedResult.placementPoints} · Abates +
                  {rankedResult.killPoints}
                  {rankedResult.winBonus > 0 ? ` · Vitória +${rankedResult.winBonus}` : ''}
                </span>
                <span className="shrink-0 font-bold text-slate-300">
                  {rankedResult.newPoints} PR
                  {rankInfo.nextTier ? ` · faltam ${rankInfo.pointsToNext} PR para ${rankInfo.nextTier.name}` : ' · Topo!'}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400"
                  style={{ width: `${Math.round(rankInfo.progress * 100)}%` }}
                />
              </div>
              {rankedResult.promoted && (
                <p className="text-center text-[11px] font-bold text-amber-300">
                  🎉 Subiu de patente: {rankedResult.oldLabel} → {rankedResult.newLabel}!
                </p>
              )}
              {rankedResult.unlockedMasterShirt && (
                <p className="text-center text-[11px] font-bold text-violet-300">
                  👑 Você alcançou o Mestre — a Blusa TOPOX foi desbloqueada e vestida!
                </p>
              )}
            </div>
          )}

          {/* Victory Animation Emote Switcher + Photo Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 flex-wrap">
              {VICTORY_EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => engine?.setVictoryEmote(em.id)}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    hud.victoryEmote === em.id
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-white/12 bg-[#141a24] text-slate-200 hover:border-amber-400/50'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{em.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => engine?.replayVictoryCelebration()}
                className="flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                title="Repetir salto e fogos de vitória"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Celebrar</span>
              </button>
              <button
                type="button"
                onClick={() => setPhotoMode(true)}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#141a24] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-white/35 cursor-pointer"
                title="Esconder HUD para ver a skin completa"
              >
                <EyeOff className="h-3 w-3" />
                <span className="hidden sm:inline">Tela Limpa</span>
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => engine?.playAgain()}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 font-display text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer shadow-lg"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Nova Partida</span>
            </button>
            <button
              type="button"
              onClick={onLeaveMatch}
              className="flex items-center justify-center rounded-xl border border-white/15 bg-[#141a24] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 hover:border-white/35 cursor-pointer"
            >
              Voltar ao Lobby
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
