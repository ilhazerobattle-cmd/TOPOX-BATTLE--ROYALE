import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUp,
  Car,
  Check,
  Crosshair,
  Headphones,
  HeartPulse,
  Mic,
  Move,
  Radio,
  RotateCcw,
  RotateCw,
  Shield,
  Snowflake,
  Target,
  X,
} from 'lucide-react';
import {
  DEFAULT_MOBILE_HUD_LAYOUT,
  MOBILE_HUD_ELEMENT_LABELS,
  MOBILE_HUD_PRESETS,
  cloneMobileHudLayout,
  type MobileHudElementId,
  type MobileHudLayout,
} from './controlsConfig.ts';

interface MobileHudEditorModalProps {
  open: boolean;
  layout: MobileHudLayout;
  onChange: (next: MobileHudLayout) => void;
  onClose: () => void;
}

const ELEMENT_ORDER: MobileHudElementId[] = [
  'minimap',
  'callBar',
  'loadout',
  'joystick',
  'fire',
  'ads',
  'jump',
  'gelo',
  'medkit',
  'reload',
  'crouch',
  'swapWeapon',
  'interact',
  'exitVehicle',
];

export function MobileHudEditorModal({
  open,
  layout,
  onChange,
  onClose,
}: MobileHudEditorModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<MobileHudElementId>('minimap');
  const [draggingId, setDraggingId] = useState<MobileHudElementId | null>(null);

  if (!open) return null;

  const selectedCfg = layout[selected];

  const updateSelected = (patch: Partial<MobileHudLayout[MobileHudElementId]>) => {
    onChange({
      ...layout,
      [selected]: {
        ...layout[selected],
        ...patch,
      },
    });
  };

  const moveElementToClient = (id: MobileHudElementId, clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(6, Math.min(95, ((clientY - rect.top) / rect.height) * 100));
    onChange({
      ...layout,
      [id]: {
        ...layout[id],
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      },
    });
  };

  const renderPreviewWidget = (id: MobileHudElementId) => {
    switch (id) {
      case 'minimap':
        return (
          <div className="rounded-lg border border-white/25 bg-[#0b0f14]/90 p-1 shadow-lg">
            <div className="flex h-20 w-20 items-center justify-center rounded bg-[#163126] text-[10px] font-bold text-sky-300 border border-sky-400/35">
              MAPA
            </div>
            <div className="mt-0.5 flex items-center justify-between px-0.5 font-mono-hud text-[9px] text-slate-300">
              <span>Z1</span>
              <span className="text-sky-400">45s</span>
            </div>
          </div>
        );
      case 'callBar':
        return (
          <div className="flex items-center gap-1 rounded-lg border border-white/20 bg-[#0b0f14]/92 p-1 shadow-lg">
            <div className="flex h-6 items-center gap-1 rounded bg-[#121820] px-1.5 text-[10px] font-semibold text-slate-200">
              <Mic className="h-3 w-3" />
              <span>Call</span>
            </div>
            <div className="flex h-6 w-6 items-center justify-center rounded bg-[#121820] text-sky-300">
              <Headphones className="h-3 w-3" />
            </div>
            <div className="flex h-6 items-center gap-1 rounded bg-[#121820] px-1.5 text-[10px] font-semibold text-amber-300">
              <Radio className="h-3 w-3" />
              <span>Ping</span>
            </div>
          </div>
        );
      case 'loadout':
        return (
          <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#0b0f14]/92 px-2 py-1 shadow-xl">
            <div className="w-16 space-y-1">
              <div className="flex justify-between font-mono-hud text-[9px] text-slate-300">
                <span>HP 100</span>
                <span className="text-sky-400">50</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-emerald-500" />
              <div className="h-1 w-full rounded-full bg-sky-400" />
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div className="rounded border border-amber-400 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-white">
              [1] M416
            </div>
            <div className="rounded border border-white/15 bg-[#121820] px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
              [2] MP5
            </div>
          </div>
        );
      case 'joystick':
        return (
          <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/45 bg-[#0b0f14]/65">
            <div className="h-11 w-11 rounded-full border border-amber-400 bg-amber-500/85" />
          </div>
        );
      case 'fire':
        return (
          <div className="flex h-18 w-18 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/90 text-slate-950 shadow-xl">
            <Crosshair className="h-8 w-8 stroke-[2.4]" />
          </div>
        );
      case 'ads':
        return (
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-sky-400/70 bg-[#0b0f14]/85 text-sky-300">
            <Target className="h-5 w-5" />
          </div>
        );
      case 'jump':
        return (
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-[#0b0f14]/85 text-white">
            <ArrowUp className="h-5 w-5" />
          </div>
        );
      case 'gelo':
        return (
          <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-sky-300/80 bg-sky-500/30 text-sky-200">
            <Snowflake className="h-5 w-5" />
            <span className="absolute -right-1 -top-1 rounded-full bg-sky-400 px-1 font-mono-hud text-[9px] font-bold text-slate-950">
              3
            </span>
          </div>
        );
      case 'medkit':
        return (
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/60 bg-[#0b0f14]/85 text-emerald-400">
            <HeartPulse className="h-5 w-5" />
          </div>
        );
      case 'reload':
        return (
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-[#0b0f14]/85 text-slate-200">
            <RotateCw className="h-5 w-5" />
          </div>
        );
      case 'crouch':
        return (
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-[#0b0f14]/85 text-xs font-bold text-slate-200">
            AG
          </div>
        );
      case 'swapWeapon':
        return (
          <div className="flex h-11 w-11 flex-col items-center justify-center rounded-full border border-amber-400/75 bg-[#0b0f14]/90 text-amber-300">
            <ArrowLeftRight className="h-4 w-4" />
            <span className="font-mono-hud text-[8px] font-bold text-white leading-none mt-0.5">
              MP5
            </span>
          </div>
        );
      case 'interact':
        return (
          <div className="flex h-10 items-center gap-1.5 rounded-lg border border-amber-400/80 bg-amber-500/95 px-3 text-xs font-bold text-slate-950 whitespace-nowrap">
            <Shield className="h-4 w-4" />
            <span>Loot / Carro</span>
          </div>
        );
      case 'exitVehicle':
        return (
          <div className="flex h-11 items-center gap-1.5 rounded-full border border-amber-400/60 bg-[#0b0f14]/90 px-4 text-xs font-semibold text-amber-300 whitespace-nowrap">
            <Car className="h-4 w-4" />
            <span>Sair Carro</span>
          </div>
        );
    }
  };

  return (
    <div
      onTouchStart={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-50 flex flex-col bg-[#070b11]/88 backdrop-blur-xs select-none touch-none"
    >
      {/* Top Bar: Presets + Selected Sliders + Save */}
      <div className="z-20 border-b border-white/15 bg-[#0b1018]/95 px-3 sm:px-5 py-2 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Move className="h-4 w-4 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                Personalizar HUD Mobile
              </h2>
              <p className="text-[10px] sm:text-[11px] text-slate-400">
                Arraste mapa, call, barra e botões pela tela e ajuste tamanho/opacidade
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {MOBILE_HUD_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(cloneMobileHudLayout(preset.layout))}
                className="rounded-lg border border-white/15 bg-[#121822] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-sky-400/60 cursor-pointer"
              >
                {preset.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onChange(cloneMobileHudLayout(DEFAULT_MOBILE_HUD_LAYOUT))}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#121822] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-amber-400/50 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Padrão</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Salvar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#121822] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Selected Element Sliders */}
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#121822]/90 px-3 py-1.5">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <span className="text-[11px] text-slate-400">Selecionado:</span>
            <span className="rounded bg-amber-500/15 border border-amber-400/40 px-2 py-0.5 text-[11px] font-bold text-amber-300 truncate">
              {MOBILE_HUD_ELEMENT_LABELS[selected]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-300 whitespace-nowrap">
              Tamanho ({Math.round(selectedCfg.scale * 100)}%)
            </span>
            <input
              type="range"
              min={0.55}
              max={1.5}
              step={0.05}
              value={selectedCfg.scale}
              onChange={(e) => updateSelected({ scale: parseFloat(e.target.value) })}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-300 whitespace-nowrap">
              Opacidade ({Math.round(selectedCfg.opacity * 100)}%)
            </span>
            <input
              type="range"
              min={0.3}
              max={1.0}
              step={0.05}
              value={selectedCfg.opacity}
              onChange={(e) => updateSelected({ opacity: parseFloat(e.target.value) })}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Interactive Drag-and-Drop HUD Canvas */}
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          if (draggingId) {
            e.preventDefault();
            moveElementToClient(draggingId, e.clientX, e.clientY);
          }
        }}
        onPointerUp={() => setDraggingId(null)}
        onPointerCancel={() => setDraggingId(null)}
        className="relative flex-1 overflow-hidden"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      >
        {/* Center Reticle Guide */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 rounded-full border border-amber-400/40" />

        {/* Draggable Mobile Elements */}
        {ELEMENT_ORDER.map((id) => {
          const cfg = layout[id];
          const isSelected = selected === id;
          return (
            <div
              key={id}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setSelected(id);
                setDraggingId(id);
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (draggingId === id) {
                  e.stopPropagation();
                  moveElementToClient(id, e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setDraggingId(null);
              }}
              style={{
                left: `${cfg.x}%`,
                top: `${cfg.y}%`,
                opacity: cfg.opacity,
                transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              }}
              className={`absolute cursor-grab active:cursor-grabbing touch-none select-none rounded-xl p-1 transition-shadow ${
                isSelected ? 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.35)] z-10' : ''
              }`}
            >
              {renderPreviewWidget(id)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
