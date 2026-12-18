import { Crown, Lock, Shirt, Trophy, X } from 'lucide-react';
import {
  MASTER_POINTS,
  MASTER_SHIRT_ITEM_ID,
  RANKED_SEASON_LABEL,
  RANKED_TIERS,
  getRankInfo,
} from './ranked.ts';
import { SHOP_ITEMS, type PlayerStoreProfile } from './shopCatalog.ts';

interface RankedPanelProps {
  storeProfile: PlayerStoreProfile;
  onClose: () => void;
  onEquipShirt: () => void;
}

/**
 * Painel da Ranqueada (Temporada 01): patente atual, progresso, tabela
 * de tiers e de pontos, e a Blusa TOPOX (recompensa de Mestre).
 * Abre pelo selo da patente no topo do lobby.
 */
export function RankedPanel({ storeProfile, onClose, onEquipShirt }: RankedPanelProps) {
  const points = storeProfile.rankedPoints;
  const info = getRankInfo(points);
  const shirtUnlocked = storeProfile.unlockedIds.includes(MASTER_SHIRT_ITEM_ID);
  const shirt = SHOP_ITEMS.find((it) => it.id === MASTER_SHIRT_ITEM_ID);
  const toMaster = Math.max(0, MASTER_POINTS - points);
  const masterProgress = Math.min(1, points / MASTER_POINTS);

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-amber-400/40 bg-[#0b0f16]/98 p-4 shadow-2xl backdrop-blur-md space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-white">
            <Trophy className="h-4 w-4 text-amber-400" />
            Ranqueada TOPOX · {RANKED_SEASON_LABEL}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#161f2c] text-slate-300 hover:text-white cursor-pointer"
            title="Fechar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">
          Suba de patente jogando partidas normais — Solo, Dupla, Trio ou Esquadrão. A colocação vale
          mais que os abates. Ranqueada contra bots (não há multiplayer real). Sem reset de
          temporada ainda.
        </p>

        {/* Patente atual */}
        <div className="rounded-xl border border-white/10 bg-[#121822] p-3 space-y-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xl"
              style={{ borderColor: info.tier.color, background: info.tier.bg }}
            >
              {info.tier.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white" style={{ color: info.tier.color }}>
                {info.label}
              </div>
              <div className="text-[11px] text-slate-400">
                {points} PR · {storeProfile.rankedMatches} partidas · {storeProfile.rankedWins} vitórias
                {storeProfile.rankedBestTier ? ` · Melhor: ${storeProfile.rankedBestTier}` : ''}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[10px] text-slate-400">Próxima patente</div>
              <div className="text-xs font-bold text-amber-300">
                {info.nextTier ? `${info.nextTier.name} · faltam ${info.pointsToNext} PR` : 'Topo! 👑'}
              </div>
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all"
              style={{ width: `${Math.round(info.progress * 100)}%` }}
            />
          </div>
        </div>

        {/* Blusa TOPOX */}
        <div
          className={`rounded-xl border p-3 space-y-2 ${
            shirtUnlocked ? 'border-amber-400/60 bg-amber-500/10' : 'border-white/10 bg-[#121822]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-[#0b1220] text-amber-300">
              <Shirt className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white">Blusa TOPOX</div>
              <div className="text-[11px] text-slate-400 leading-snug">
                Recompensa da Ranqueada TOPOX — desbloqueia grátis ao alcançar a patente
                Mestre (1500 PR). Camisa de time preta com vermelho, manga curta, sem capuz:
                listras de garra vermelhas, emblema do "A" com asas e a palavra MESTRE no peito.
              </div>
            </div>
            {shirtUnlocked ? (
              <span className="shrink-0 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-300">
                Desbloqueada ✓
              </span>
            ) : (
              <span className="flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#121820] px-2 py-1 text-[11px] font-bold text-slate-300">
                <Lock className="h-3 w-3" /> Mestre
              </span>
            )}
          </div>
          {!shirtUnlocked && (
            <div className="space-y-1">
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-400 to-amber-400 transition-all"
                  style={{ width: `${Math.round(masterProgress * 100)}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400">Faltam {toMaster} PR para o Mestre</div>
            </div>
          )}
          {shirtUnlocked && shirt && (
            <button
              type="button"
              onClick={onEquipShirt}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Crown className="h-4 w-4" />
              Vestir a Blusa TOPOX
            </button>
          )}
        </div>

        {/* Tabela de patentes */}
        <div className="rounded-xl border border-white/10 bg-[#121822] p-3">
          <div className="mb-2 text-xs font-bold text-white">Patentes</div>
          <div className="space-y-1">
            {RANKED_TIERS.map((t) => (
              <div
                key={t.id}
                className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] ${
                  t.id === info.tier.id ? 'bg-white/10 font-bold' : ''
                }`}
              >
                <span className="w-5 text-center">{t.icon}</span>
                <span style={{ color: t.color }} className="w-20 shrink-0 font-bold">
                  {t.name}
                  {t.divisions > 1 ? ' I–III' : ''}
                </span>
                <span className="text-slate-400">a partir de {t.minPoints} PR</span>
                {t.id === 'mestre' && (
                  <span className="ml-auto rounded bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold text-violet-200 border border-violet-400/40">
                    + Blusa TOPOX
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Tabela de pontos */}
        <div className="rounded-xl border border-white/10 bg-[#121822] p-3">
          <div className="mb-2 text-xs font-bold text-white">Quantos PR por partida</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-300">
            <span>🥇 1º lugar</span><span className="text-right font-bold text-amber-300">+30 PR</span>
            <span>2º – 3º</span><span className="text-right font-bold">+22 PR</span>
            <span>4º – 5º</span><span className="text-right font-bold">+17 PR</span>
            <span>6º – 10º</span><span className="text-right font-bold">+12 PR</span>
            <span>11º – 15º</span><span className="text-right font-bold">+8 PR</span>
            <span>16º – 20º</span><span className="text-right font-bold">+4 PR</span>
            <span>21º – 25º</span><span className="text-right font-bold">0 PR</span>
            <span>26º ou pior</span><span className="text-right font-bold text-rose-300">−6 PR</span>
            <span>Cada abate (+2)</span><span className="text-right font-bold">máx +10 PR</span>
            <span>Bônus de vitória</span><span className="text-right font-bold text-amber-300">+5 PR</span>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-500">
            Bronze e Prata não perdem ponto. A partir do Ouro, morrer cedo tira ponto — mas você
            nunca cai de patente: o piso do seu tier protege a queda.
          </p>
        </div>
      </div>
    </div>
  );
}
