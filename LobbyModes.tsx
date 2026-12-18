import { Users } from 'lucide-react';
import { TEAM_MODES, type TeamMode } from './protocol.ts';
import { LOBBY_MODE_CARDS } from './apexUpgrade.ts';

/**
 * Lobby redesenhado (17/12) — seleção clara de modo Solo / 2v2 / 3v3 /
 * 4v4 com botões grandes para tocar no celular. NÃO altera a lógica de
 * entrada na partida: chama o mesmo onTeamModeChange de antes
 * (duo/trio/squad = tamanho do time, 30 bots, último time em pé).
 * O personagem em destaque no centro com iluminação de estúdio e a
 * lista da sala (pronto/aguardando) continuam no LobbyOverlay.
 */
export function LobbyModes({
  teamMode,
  onTeamModeChange,
}: {
  teamMode: TeamMode;
  onTeamModeChange: (mode: TeamMode) => void;
}) {
  const solo = TEAM_MODES.find((m) => m.id === 'solo');
  const cards = [
    {
      id: 'solo' as TeamMode,
      versus: 'Solo',
      label: solo?.label ?? 'Solo',
      desc: solo?.desc ?? 'Você contra 30 bots',
      accent: '#f59e0b',
    },
    ...LOBBY_MODE_CARDS.map((c) => ({
      id: c.id as TeamMode,
      versus: c.versus,
      label: c.label,
      desc: c.desc,
      accent: c.accent,
    })),
  ];
  const selected = cards.find((c) => c.id === teamMode);
  return (
    <div className="rounded-2xl border border-white/12 bg-[#0d1622]/95 p-4 space-y-3 shadow-xl">
      <span className="flex items-center gap-2 text-sm font-bold text-white">
        <Users className="h-4 w-4 text-amber-300 shrink-0" />
        Modo de Jogo
        <span className="ml-auto rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-black text-amber-300">
          {selected?.versus}
        </span>
      </span>
      <div className="grid grid-cols-2 gap-2">
        {cards.map((c) => {
          const active = teamMode === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onTeamModeChange(c.id)}
              title={c.desc}
              aria-pressed={active}
              className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 transition-all duration-200 cursor-pointer active:scale-[0.97] ${
                active
                  ? 'scale-[1.02] bg-white/10 text-white shadow-lg'
                  : 'border-white/12 bg-[#121820] text-slate-300 hover:border-white/35'
              }`}
              style={active ? { borderColor: c.accent, boxShadow: `0 0 18px ${c.accent}55` } : undefined}
            >
              <span className="font-display text-2xl font-black leading-none" style={{ color: c.accent }}>
                {c.versus}
              </span>
              <span className="text-[11px] font-bold leading-none">{c.label}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] leading-relaxed text-slate-400">
        {selected?.desc} · Sem fogo amigo · 30 bots na partida.
      </p>
    </div>
  );
}
