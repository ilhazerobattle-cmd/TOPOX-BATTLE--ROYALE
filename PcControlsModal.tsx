import { useEffect, useState } from 'react';
import { Keyboard, Monitor, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_PC_CONTROLS,
  PC_ACTION_META,
  formatKeyCode,
  type PcControlsConfig,
  type PcKeyAction,
} from './controlsConfig.ts';

interface PcControlsModalProps {
  open: boolean;
  config: PcControlsConfig;
  onChange: (next: PcControlsConfig) => void;
  onClose: () => void;
}

const CATEGORIES = ['Movimento', 'Combate', 'Call & Espectador'] as const;

export function PcControlsModal({ open, config, onChange, onClose }: PcControlsModalProps) {
  const [listeningAction, setListeningAction] = useState<PcKeyAction | null>(null);

  useEffect(() => {
    if (!open || !listeningAction) return;

    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }

      const prevKey = config.bindings[listeningAction];
      const nextBindings = { ...config.bindings };

      // If another action already uses e.code, swap keys so nothing becomes unbound
      (Object.keys(nextBindings) as PcKeyAction[]).forEach((act) => {
        if (act !== listeningAction && nextBindings[act] === e.code) {
          nextBindings[act] = prevKey;
        }
      });
      nextBindings[listeningAction] = e.code;

      onChange({
        ...config,
        bindings: nextBindings,
      });
      setListeningAction(null);
    };

    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, listeningAction, config, onChange]);

  if (!open) return null;

  return (
    <div
      onTouchStart={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
    >
      <div className="flex w-full max-w-2xl max-h-[88vh] flex-col rounded-2xl border border-amber-400/35 bg-[#0b1017] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#101722] px-4 sm:px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-400">
              <Keyboard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Configurar Teclado (Só PC)
                </h2>
                <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 border border-sky-400/40 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                  <Monitor className="h-3 w-3" />
                  Emulador / PC
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Clique em qualquer tecla para reatribuir. Pressione ESC para cancelar a captura.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#161f2c] text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Mouse Sensitivity */}
          <div className="rounded-xl border border-white/10 bg-[#121822] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-white">Sensibilidade do Mouse (Mira PC)</span>
              <span className="font-mono-hud text-xs font-bold text-amber-300">
                {config.mouseSensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={config.mouseSensitivity}
              onChange={(e) =>
                onChange({ ...config, mouseSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>Lenta (0.30x)</span>
              <span>Padrão (1.00x)</span>
              <span>Rápida (2.50x)</span>
            </div>
          </div>

          {/* Categorized Keybinds */}
          {CATEGORIES.map((cat) => (
            <div key={cat} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">{cat}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PC_ACTION_META.filter((m) => m.category === cat).map((item) => {
                  const isListening = listeningAction === item.action;
                  const code = config.bindings[item.action];
                  return (
                    <div
                      key={item.action}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 transition-colors ${
                        isListening
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-white/10 bg-[#121822]'
                      }`}
                    >
                      <span className="text-xs font-medium text-slate-200 pr-2">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => setListeningAction(isListening ? null : item.action)}
                        className={`min-w-[84px] rounded-lg border px-2.5 py-1 font-mono-hud text-[11px] font-bold transition-colors cursor-pointer ${
                          isListening
                            ? 'border-amber-300 bg-amber-400 text-slate-950 animate-pulse'
                            : 'border-white/20 bg-[#0b1017] text-amber-300 hover:border-amber-400/70'
                        }`}
                      >
                        {isListening ? 'Tecla...' : formatKeyCode(code)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#101722] px-4 sm:px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onChange({
                bindings: { ...DEFAULT_PC_CONTROLS.bindings },
                mouseSensitivity: DEFAULT_PC_CONTROLS.mouseSensitivity,
              });
            }}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161f2c] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restaurar Padrão</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onClose();
            }}
            className="rounded-lg bg-amber-500 px-5 py-2 font-display text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Salvar e Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
