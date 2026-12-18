import { useEffect, useRef, useState } from 'react';
import { Bluetooth, Gamepad2, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_GAMEPAD_BUTTON_MAP,
  GAMEPAD_ACTION_META,
  formatGamepadButton,
  type GamepadAction,
  type GamepadControlsConfig,
} from './controlsConfig.ts';

interface GamepadConfigModalProps {
  open: boolean;
  config: GamepadControlsConfig;
  onChange: (next: GamepadControlsConfig) => void;
  onClose: () => void;
}

export function GamepadConfigModal({ open, config, onChange, onClose }: GamepadConfigModalProps) {
  const [connectedPad, setConnectedPad] = useState<string | null>(null);
  const [listeningAction, setListeningAction] = useState<GamepadAction | null>(null);
  const rafRef = useRef(0);

  // Status do controle: verifica a cada 500 ms qual gamepad está pareado.
  useEffect(() => {
    if (!open) return;
    const check = () => {
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = Array.from(pads).find((p) => p && p.connected) ?? null;
        setConnectedPad(pad ? pad.id : null);
      } catch {
        setConnectedPad(null);
      }
    };
    check();
    const id = window.setInterval(check, 500);
    return () => window.clearInterval(id);
  }, [open ]);

  // Captura de botão: enquanto escuta, procura o primeiro botão apertado.
  useEffect(() => {
    if (!open || !listeningAction) return;
    const scan = () => {
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = Array.from(pads).find((p) => p && p.connected);
        if (pad) {
          for (let i = 0; i < pad.buttons.length; i++) {
            const v = pad.buttons[i]?.value ?? 0;
            if (v > 0.5) {
              const prev = config.buttonMap[listeningAction];
              const nextMap = { ...config.buttonMap };
              // Se outro comando já usa esse botão, troca para não deixar nada sem botão.
              (Object.keys(nextMap) as GamepadAction[]).forEach((act) => {
                if (act !== listeningAction && nextMap[act] === i) {
                  nextMap[act] = prev;
                }
              });
              nextMap[listeningAction] = i;
              onChange({ ...config, buttonMap: nextMap });
              setListeningAction(null);
              return;
            }
          }
        }
      } catch {
        // ignore
      }
      rafRef.current = requestAnimationFrame(scan);
    };
    rafRef.current = requestAnimationFrame(scan);
    return () => cancelAnimationFrame(rafRef.current);
  }, [open, listeningAction, config, onChange]);

  if (!open) return null;

  return (
    <div
      onTouchStart={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
    >
      <div className="flex w-full max-w-2xl max-h-[88vh] flex-col rounded-2xl border border-cyan-400/35 bg-[#0b1017] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#101722] px-4 sm:px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Configurar Controle Bluetooth
                </h2>
                <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 border border-cyan-400/40 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                  <Bluetooth className="h-3 w-3" />
                  Gamepad
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Pareie o controle no Bluetooth do celular/PC e jogue com ele.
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
          {/* Status da conexão */}
          <div
            className={`rounded-xl border p-3.5 ${
              connectedPad
                ? 'border-emerald-400/50 bg-emerald-500/10'
                : 'border-white/10 bg-[#121822]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">Controle conectado</span>
              <span
                className={`rounded-md px-2 py-0.5 font-mono-hud text-[11px] font-bold ${
                  connectedPad ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {connectedPad ? 'CONECTADO' : 'SEM CONTROLE'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
              {connectedPad
                ? connectedPad
                : 'Nenhum controle encontrado. No celular: Configurações → Bluetooth → pareie o controle (Xbox, PlayStation ou genérico) e volte aqui. No PC/emulador: pareie no Windows e recarregue a página.'}
            </p>
          </div>

          {/* Ligar / Desligar */}
          <button
            type="button"
            onClick={() => onChange({ ...config, enabled: !config.enabled })}
            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
              config.enabled
                ? 'border-cyan-400/55 bg-cyan-500/12 text-cyan-200'
                : 'border-white/12 bg-[#121822] text-slate-300 hover:border-white/25'
            }`}
          >
            <div>
              <div className="text-xs font-bold">Usar controle na partida</div>
              <div className="text-[10px] text-slate-400">
                Analógico esquerdo move · direito mira · RT atira · LT mira
              </div>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 font-mono-hud text-[11px] font-bold ${
                config.enabled ? 'bg-cyan-400 text-slate-950' : 'bg-slate-700 text-slate-300'
              }`}
            >
              {config.enabled ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Sensibilidade do analógico direito */}
          <div className="rounded-xl border border-white/10 bg-[#121822] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-white">Sensibilidade da Mira (analógico direito)</span>
              <span className="font-mono-hud text-xs font-bold text-cyan-300">
                {config.sensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={config.sensitivity}
              onChange={(e) =>
                onChange({ ...config, sensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>Lenta (0.30x)</span>
              <span>Padrão (1.00x)</span>
              <span>Rápida (2.50x)</span>
            </div>
          </div>

          {/* Zona morta */}
          <div className="rounded-xl border border-white/10 bg-[#121822] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-white">Zona Morta dos Analógicos</span>
              <span className="font-mono-hud text-xs font-bold text-cyan-300">
                {Math.round(config.deadzone * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.4}
              step={0.01}
              value={config.deadzone}
              onChange={(e) =>
                onChange({ ...config, deadzone: parseFloat(e.target.value) })
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>5% (sensível)</span>
              <span>40% (firme)</span>
            </div>
          </div>

          {/* Mapa de botões */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Botões do Controle
            </h3>
            <p className="text-[11px] text-slate-400">
              Toque em um botão para trocar: depois aperte o botão novo no controle.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GAMEPAD_ACTION_META.map((item) => {
                const isListening = listeningAction === item.action;
                const btn = config.buttonMap[item.action];
                return (
                  <div
                    key={item.action}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 transition-colors ${
                      isListening
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : 'border-white/10 bg-[#121822]'
                    }`}
                  >
                    <span className="text-xs font-medium text-slate-200 pr-2">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => setListeningAction(isListening ? null : item.action)}
                      className={`min-w-[84px] rounded-lg border px-2.5 py-1 font-mono-hud text-[11px] font-bold transition-colors cursor-pointer ${
                        isListening
                          ? 'border-cyan-300 bg-cyan-400 text-slate-950 animate-pulse'
                          : 'border-white/20 bg-[#0b1017] text-cyan-300 hover:border-cyan-400/70'
                      }`}
                    >
                      {isListening ? 'Aperte...' : formatGamepadButton(btn)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#101722] px-4 sm:px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onChange({
                enabled: config.enabled,
                sensitivity: config.sensitivity,
                deadzone: config.deadzone,
                buttonMap: { ...DEFAULT_GAMEPAD_BUTTON_MAP },
              });
            }}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161f2c] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restaurar Botões</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onClose();
            }}
            className="rounded-lg bg-cyan-400 px-5 py-2 font-display text-xs sm:text-sm font-bold text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            Salvar e Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
