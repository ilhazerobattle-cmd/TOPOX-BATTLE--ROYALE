import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUp,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  Crosshair,
  HeartPulse,
  Package,
  RotateCw,
  Shield,
  Snowflake,
  Target,
  Wind,
} from 'lucide-react';
import type { BattleRoyaleEngine, LocalHudState } from './engine.ts';
import type { MobileHudElementId, MobileHudLayout } from './controlsConfig.ts';
import { WEAPONS } from './protocol.ts';

interface MobileControlsProps {
  engine: BattleRoyaleEngine | null;
  hud: LocalHudState;
  layout: MobileHudLayout;
  accentHex?: string;
}

export function MobileControls({
  engine,
  hud,
  layout,
  accentHex = '#f59e0b',
}: MobileControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [firingBtn, setFiringBtn] = useState(false);
  // HUD de carro (2026-12-11): pedais/direção/freio de mão touch.
  const [vehCtl, setVehCtl] = useState({ throttle: 0, steer: 0, brake: false });
  const vehCtlRef = useRef(vehCtl);
  const applyVehCtl = (next: { throttle: number; steer: number; brake: boolean }) => {
    vehCtlRef.current = next;
    setVehCtl(next);
    engine?.setVehicleTouchControl(next.throttle, next.steer, next.brake);
  };
  const pressVeh = (patch: Partial<{ throttle: number; steer: number; brake: boolean }>) =>
    applyVehCtl({ ...vehCtlRef.current, ...patch });
  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const fireTouchId = useRef<number | null>(null);
  const fireMouseActive = useRef(false);
  const fireLast = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (hud.inVehicleId) {
      fireTouchId.current = null;
      fireMouseActive.current = false;
      setFiringBtn(false);
      engine?.setMobileFire(false);
      engine?.setMobileMove(0, 0);
      setKnob({ x: 0, y: 0 });
    } else {
      // Saiu do carro: nenhum pedal pode ficar preso.
      vehCtlRef.current = { throttle: 0, steer: 0, brake: false };
      setVehCtl(vehCtlRef.current);
      engine?.setVehicleTouchControl(0, 0, false);
    }
  }, [hud.inVehicleId, engine]);

  useEffect(() => {
    const onWinMouseMove = (e: MouseEvent) => {
      if (!fireMouseActive.current) return;
      const dx = e.clientX - fireLast.current.x;
      const dy = e.clientY - fireLast.current.y;
      fireLast.current = { x: e.clientX, y: e.clientY };
      engine?.addLookDelta(dx * 1.45, dy * 1.45);
    };
    const onWinMouseUp = () => {
      if (!fireMouseActive.current) return;
      fireMouseActive.current = false;
      setFiringBtn(false);
      engine?.setMobileFire(false);
    };
    const onWinBlur = () => {
      fireTouchId.current = null;
      fireMouseActive.current = false;
      setFiringBtn(false);
      engine?.setMobileFire(false);
    };

    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
      window.removeEventListener('blur', onWinBlur);
      fireTouchId.current = null;
      fireMouseActive.current = false;
      engine?.setMobileFire(false);
      engine?.setMobileMove(0, 0);
      engine?.setVehicleTouchControl(0, 0, false);
    };
  }, [engine]);

  const posStyle = (id: MobileHudElementId): React.CSSProperties => {
    const cfg = layout[id];
    return {
      left: `${cfg.x}%`,
      top: `${cfg.y}%`,
      opacity: cfg.opacity,
      transform: `translate(-50%, -50%) scale(${cfg.scale})`,
    };
  };

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyTouchId.current !== null) {
      let stillActive = false;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === joyTouchId.current) stillActive = true;
      }
      if (!stillActive) joyTouchId.current = null;
    }
    const t = e.changedTouches[0];
    if (!t || joyTouchId.current !== null) return;
    joyTouchId.current = t.identifier;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        const maxR = 44;
        let dx = t.clientX - joyOrigin.current.x;
        let dy = t.clientY - joyOrigin.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        setKnob({ x: dx, y: dy });
        engine?.setMobileMove(dx / maxR, dy / maxR);
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnob({ x: 0, y: 0 });
        engine?.setMobileMove(0, 0);
      }
    }
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) {
      let stillActive = false;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === lookTouchId.current) stillActive = true;
      }
      if (!stillActive) lookTouchId.current = null;
    }
    const t = e.changedTouches[0];
    if (!t || lookTouchId.current !== null) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx * 1.4, dy * 1.4);
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  const handleFireTouchStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    if (fireTouchId.current !== null) {
      let stillActive = false;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === fireTouchId.current) stillActive = true;
      }
      if (!stillActive) fireTouchId.current = null;
    }
    const t = e.changedTouches[0];
    if (t && fireTouchId.current === null) {
      fireTouchId.current = t.identifier;
      fireLast.current = { x: t.clientX, y: t.clientY };
    }
    setFiringBtn(true);
    engine?.setMobileFire(true);
  };

  const handleFireTouchMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === fireTouchId.current) {
        const dx = t.clientX - fireLast.current.x;
        const dy = t.clientY - fireLast.current.y;
        fireLast.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx * 1.45, dy * 1.45);
      }
    }
  };

  const handleFireTouchEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fireTouchId.current) {
        fireTouchId.current = null;
        setFiringBtn(false);
        engine?.setMobileFire(false);
        return;
      }
    }
    if (fireTouchId.current === null) {
      setFiringBtn(false);
      engine?.setMobileFire(false);
    }
  };

  const handleFireMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    fireMouseActive.current = true;
    fireLast.current = { x: e.clientX, y: e.clientY };
    setFiringBtn(true);
    engine?.setMobileFire(true);
  };

  const joyActive = Math.hypot(knob.x, knob.y) > 4;

  return (
    // z-10 (não z-30): a camada de "olhar" em tela cheia ficava POR CIMA
    // dos botões do GameHud (Configuração, Sair, microfone, slots de arma),
    // que vivem em z-30 dentro do mesmo contexto — no celular nenhum deles
    // recebia o toque. Abaixo do HUD, a mira por arrastar continua
    // funcionando (o canvas fica abaixo) e os botões deste painel
    // (joystick, tiro, pular...) continuam clicáveis porque o GameHud
    // fora os botões é pointer-events-none.
    <div className="pointer-events-none absolute inset-0 z-10 touch-none select-none">
      {/* Free-touch camera look zone anywhere behind custom HUD buttons */}
      <div
        className="pointer-events-auto absolute inset-0 z-0 touch-none select-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Original Octagonal Gimbal Thumbstick (some no carro: quem
          dirige são os pedais/direção do HUD de veículo) */}
      {!hud.inVehicleId && (
      <div
        style={posStyle('joystick')}
        className="pointer-events-auto absolute z-10 flex h-28 w-28 sm:h-30 sm:w-30 items-center justify-center touch-none select-none"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        {/* Outer octagonal bevel frame */}
        <div
          className="clip-hud-oct absolute inset-0 p-[1.5px] transition-opacity"
          style={{
            background: joyActive
              ? `linear-gradient(135deg, ${accentHex}, rgba(255,255,255,0.28), ${accentHex})`
              : 'linear-gradient(135deg, rgba(255,255,255,0.28), rgba(255,255,255,0.06))',
          }}
        >
          <div className="clip-hud-oct relative h-full w-full bg-[#070a10]/52 backdrop-blur-[3px]">
            {/* Directional tick marks */}
            <span className="absolute left-1/2 top-2 h-1.5 w-0.5 -translate-x-1/2 bg-white/45" />
            <span className="absolute left-1/2 bottom-2 h-1.5 w-0.5 -translate-x-1/2 bg-white/45" />
            <span className="absolute top-1/2 left-2 h-0.5 w-1.5 -translate-y-1/2 bg-white/45" />
            <span className="absolute top-1/2 right-2 h-0.5 w-1.5 -translate-y-1/2 bg-white/45" />
            <span className="clip-hud-oct absolute inset-4 border border-white/10" />
          </div>
        </div>

        {/* Faceted hexagonal thumb puck */}
        <div
          className="clip-hud-hex relative z-10 flex h-12 w-12 items-center justify-center p-[2px] shadow-xl pointer-events-none"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            background: `linear-gradient(180deg, #ffffff, ${accentHex})`,
          }}
        >
          <div className="clip-hud-hex flex h-full w-full items-center justify-center bg-[#0b1018]/92">
            <span
              className="h-2.5 w-2.5 rotate-45"
              style={{ backgroundColor: accentHex }}
            />
          </div>
        </div>
      </div>
      )}

      {hud.dropPhase === 'skydive' ? (
        <button
          type="button"
          style={{
            ...posStyle('jump'),
            backgroundColor: accentHex,
          }}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            engine?.openParachute();
          }}
          onClick={(e) => {
            e.stopPropagation();
            engine?.openParachute();
          }}
          className="clip-hud-chamfer pointer-events-auto absolute z-20 flex h-12 items-center gap-1.5 px-5 font-display text-xs font-extrabold tracking-wider text-slate-950 shadow-xl active:scale-95 touch-none select-none cursor-pointer whitespace-nowrap"
        >
          <Wind className="h-4 w-4" />
          <span>PARAQUEDAS</span>
        </button>
      ) : hud.dropPhase !== 'landed' ? null : hud.inVehicleId ? (
        <>
          {/* HUD de carro (2026-12-11, pedido do Gilberto — layout de
              veículo estilo battle royale mobile, arte 100% Apex):
              direção à esquerda, pedais à direita, freio de mão e
              SAIR. Velocidade/HP ficam no medidor do GameHud. Todos
              os botões são pressionar-e-segurar e aceitam multitouch
              (acelerar + virar ao mesmo tempo). */}
          <div className="pointer-events-none absolute bottom-24 left-3 z-20 flex items-end gap-2.5 sm:bottom-28 sm:left-5">
            <button
              type="button"
              aria-label="Virar à esquerda"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pressVeh({ steer: -1 }); }}
              onPointerUp={(e) => { e.stopPropagation(); if (vehCtlRef.current.steer < 0) pressVeh({ steer: 0 }); }}
              onPointerCancel={() => { if (vehCtlRef.current.steer < 0) pressVeh({ steer: 0 }); }}
              className={`clip-hud-oct pointer-events-auto flex h-16 w-16 sm:h-18 sm:w-18 flex-col items-center justify-center border backdrop-blur-md touch-none select-none cursor-pointer transition-all ${vehCtl.steer < 0 ? 'scale-95 text-slate-950' : 'border-white/30 bg-[#070a10]/82 text-white'}`}
              style={vehCtl.steer < 0 ? { backgroundColor: accentHex, borderColor: accentHex } : undefined}
            >
              <ChevronLeft className="h-8 w-8" />
              <span className="font-display text-[8px] font-extrabold tracking-widest">ESQ</span>
            </button>
            <button
              type="button"
              aria-label="Virar à direita"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pressVeh({ steer: 1 }); }}
              onPointerUp={(e) => { e.stopPropagation(); if (vehCtlRef.current.steer > 0) pressVeh({ steer: 0 }); }}
              onPointerCancel={() => { if (vehCtlRef.current.steer > 0) pressVeh({ steer: 0 }); }}
              className={`clip-hud-oct pointer-events-auto flex h-16 w-16 sm:h-18 sm:w-18 flex-col items-center justify-center border backdrop-blur-md touch-none select-none cursor-pointer transition-all ${vehCtl.steer > 0 ? 'scale-95 text-slate-950' : 'border-white/30 bg-[#070a10]/82 text-white'}`}
              style={vehCtl.steer > 0 ? { backgroundColor: accentHex, borderColor: accentHex } : undefined}
            >
              <ChevronRight className="h-8 w-8" />
              <span className="font-display text-[8px] font-extrabold tracking-widest">DIR</span>
            </button>
          </div>

          <div className="pointer-events-none absolute bottom-24 right-3 z-20 flex items-end gap-2.5 sm:bottom-28 sm:right-5">
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                aria-label="Freio de mão"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pressVeh({ brake: true }); }}
                onPointerUp={(e) => { e.stopPropagation(); pressVeh({ brake: false }); }}
                onPointerCancel={() => pressVeh({ brake: false })}
                className={`clip-hud-chamfer-sm pointer-events-auto flex h-11 w-16 flex-col items-center justify-center border backdrop-blur-md touch-none select-none cursor-pointer transition-all ${vehCtl.brake ? 'scale-95 border-rose-300 bg-rose-500 text-white' : 'border-rose-400/60 bg-[#1a070b]/85 text-rose-200'}`}
              >
                <span className="font-display text-[9px] font-extrabold tracking-wider leading-none">FREIO</span>
                <span className="font-display text-[8px] font-bold tracking-widest leading-none mt-0.5">DE MÃO</span>
              </button>
              <button
                type="button"
                aria-label="Frear ou dar ré"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pressVeh({ throttle: -1 }); }}
                onPointerUp={(e) => { e.stopPropagation(); if (vehCtlRef.current.throttle < 0) pressVeh({ throttle: 0 }); }}
                onPointerCancel={() => { if (vehCtlRef.current.throttle < 0) pressVeh({ throttle: 0 }); }}
                className={`clip-hud-chamfer pointer-events-auto flex h-20 w-16 sm:h-24 sm:w-18 flex-col items-center justify-center border backdrop-blur-md touch-none select-none cursor-pointer transition-all ${vehCtl.throttle < 0 ? 'scale-95 border-rose-300 bg-rose-500 text-white' : 'border-white/30 bg-[#070a10]/82 text-white'}`}
              >
                <ChevronDown className="h-7 w-7" />
                <span className="font-display text-[9px] font-extrabold tracking-wider">FREIO/RÉ</span>
              </button>
            </div>
            <button
              type="button"
              aria-label="Acelerar"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pressVeh({ throttle: 1 }); }}
              onPointerUp={(e) => { e.stopPropagation(); if (vehCtlRef.current.throttle > 0) pressVeh({ throttle: 0 }); }}
              onPointerCancel={() => { if (vehCtlRef.current.throttle > 0) pressVeh({ throttle: 0 }); }}
              className={`clip-hud-chamfer pointer-events-auto flex h-28 w-18 sm:h-32 sm:w-20 flex-col items-center justify-center border backdrop-blur-md touch-none select-none cursor-pointer transition-all ${vehCtl.throttle > 0 ? 'scale-95 text-slate-950' : 'border-white/30 bg-[#070a10]/82 text-white'}`}
              style={vehCtl.throttle > 0 ? { backgroundColor: accentHex, borderColor: accentHex } : { borderColor: `${accentHex}99` }}
            >
              <ChevronsUp className="h-9 w-9" />
              <span className="font-display text-[10px] font-extrabold tracking-wider">ACELERAR</span>
            </button>
          </div>

          <button
            type="button"
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('interact');
            }}
            className="clip-hud-chamfer pointer-events-auto absolute right-3 top-[38%] z-20 flex h-12 items-center gap-2 border border-white/25 bg-[#070a10]/88 px-5 font-display text-xs font-bold tracking-wider text-white backdrop-blur-md touch-none select-none cursor-pointer sm:right-5"
          >
            <Car className="h-4 w-4" style={{ color: accentHex }} />
            SAIR
          </button>
        </>
      ) : (
        <>
          {/* Context Loot / Enter Vehicle Button */}
          {hud.nearbyPrompt && (
            <button
              type="button"
              style={{
                ...posStyle('interact'),
                borderColor: accentHex,
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                engine?.triggerAction('interact');
              }}
              className="clip-hud-chamfer-sm pointer-events-auto absolute z-10 flex h-11 items-center gap-2 border bg-[#070a10]/92 px-4 text-xs font-bold text-white shadow-xl backdrop-blur-md touch-none select-none cursor-pointer whitespace-nowrap"
            >
              {hud.nearbyPrompt.kind === 'vehicle' ? (
                <Car className="h-4 w-4" style={{ color: accentHex }} />
              ) : hud.nearbyPrompt.kind === 'airdrop' ? (
                <Package className="h-4 w-4" style={{ color: accentHex }} />
              ) : (
                <Shield className="h-4 w-4" style={{ color: accentHex }} />
              )}
              <span>{hud.nearbyPrompt.label}</span>
            </button>
          )}

          {/* Ice Barricade (Chamfered Tactical Tile) */}
          <button
            type="button"
            style={posStyle('gelo')}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('gelo');
            }}
            className={`clip-hud-oct pointer-events-auto absolute z-10 flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center border backdrop-blur-sm active:scale-95 touch-none select-none cursor-pointer ${
              hud.barricades > 0
                ? 'border-sky-300/75 bg-[#071926]/82 text-sky-200'
                : 'border-white/12 bg-[#070a10]/70 text-slate-500'
            }`}
            title="Barricada de Gelo"
          >
            <Snowflake className="h-4 w-4" />
            <span className="font-mono-hud text-[9px] font-bold leading-none mt-0.5">
              {hud.barricades}
            </span>
          </button>

          {/* Medkit */}
          <button
            type="button"
            style={posStyle('medkit')}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('medkit');
            }}
            className={`clip-hud-oct pointer-events-auto absolute z-10 flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center border backdrop-blur-sm active:scale-95 touch-none select-none cursor-pointer ${
              hud.medkits > 0
                ? 'border-emerald-400/70 bg-[#061b15]/82 text-emerald-300'
                : 'border-white/12 bg-[#070a10]/70 text-slate-500'
            }`}
            title="Kit Médico"
          >
            <HeartPulse className="h-4 w-4" />
            <span className="font-mono-hud text-[9px] font-bold leading-none mt-0.5">
              {hud.medkits}
            </span>
          </button>

          {/* Reload */}
          <button
            type="button"
            style={posStyle('reload')}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('reload');
            }}
            className="clip-hud-oct pointer-events-auto absolute z-10 flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center border border-white/25 bg-[#070a10]/80 text-slate-100 backdrop-blur-sm active:scale-95 touch-none select-none cursor-pointer"
            title="Recarregar"
          >
            <RotateCw className="h-4 w-4" />
            <span className="font-display text-[7px] font-bold tracking-wider text-slate-400 mt-0.5">
              REC
            </span>
          </button>

          {/* Crouch / Tactical Slide */}
          <button
            type="button"
            style={posStyle('crouch')}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('crouch');
            }}
            title="Agachar / Deslizar (correndo)"
            className={`clip-hud-oct pointer-events-auto absolute z-10 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center border font-display text-[9px] font-extrabold tracking-wider backdrop-blur-sm active:scale-95 touch-none select-none cursor-pointer transition-colors ${
              hud.sliding
                ? 'border-cyan-300 bg-cyan-500/35 text-cyan-100'
                : 'border-white/25 bg-[#070a10]/80 text-slate-200'
            }`}
          >
            {hud.sliding ? 'DESL' : 'AG'}
          </button>

          {/* Quick Swap Between Both Weapons */}
          {hud.weapons.length >= 2 && (
            <button
              type="button"
              style={{
                ...posStyle('swapWeapon'),
                borderColor: `${accentHex}bb`,
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                engine?.swapActiveWeapon();
              }}
              className="clip-hud-chamfer-sm pointer-events-auto absolute z-10 flex h-12 w-13 flex-col items-center justify-center border bg-[#070a10]/88 text-white backdrop-blur-sm active:scale-95 touch-none select-none cursor-pointer shadow-lg"
              title="Trocar de Arma (1 ⇄ 2)"
            >
              <ArrowLeftRight className="h-4 w-4" style={{ color: accentHex }} />
              <span className="font-mono-hud text-[8px] font-bold leading-none mt-0.5 text-slate-200">
                {WEAPONS[hud.weapons[hud.activeSlot === 0 ? 1 : 0].weaponId].name.split(' ')[0]}
              </span>
            </button>
          )}

          {/* Toggle ADS Scope */}
          <button
            type="button"
            style={
              hud.adsActive
                ? { ...posStyle('ads'), backgroundColor: accentHex }
                : { ...posStyle('ads'), borderColor: `${accentHex}88` }
            }
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.toggleAds();
            }}
            title="Alternar Mira"
            className={`clip-hud-hex pointer-events-auto absolute z-10 flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center border transition-all backdrop-blur-sm touch-none select-none cursor-pointer ${
              hud.adsActive
                ? 'border-white text-slate-950 shadow-lg scale-105'
                : 'bg-[#070a10]/82 text-slate-100'
            }`}
          >
            <Target className="h-4.5 w-4.5" />
            <span className="font-display text-[7px] font-extrabold tracking-wider leading-none mt-0.5">
              MIRA
            </span>
          </button>

          {/* Jump / Mid-Air Parachute Redeploy */}
          <button
            type="button"
            style={posStyle('jump')}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              engine?.triggerAction('jump');
            }}
            title={hud.canRedeployChute ? 'Reabrir Paraquedas' : 'Pular'}
            className={`clip-hud-oct pointer-events-auto absolute z-10 flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center border backdrop-blur-sm active:scale-95 touch-none select-none cursor-pointer transition-all ${
              hud.canRedeployChute
                ? 'border-cyan-200 bg-cyan-500/90 text-slate-950 animate-pulse shadow-lg'
                : 'border-white/25 bg-[#070a10]/82 text-white'
            }`}
          >
            {hud.canRedeployChute ? (
              <Wind className="h-5 w-5" />
            ) : (
              <>
                <ArrowUp className="h-4.5 w-4.5" />
                <span className="font-display text-[7px] font-bold tracking-wider text-slate-400 leading-none">
                  PULO
                </span>
              </>
            )}
          </button>

          {/* Primary Hexagonal Bevelled Fire Trigger (Distinct from Free Fire's circle) */}
          <button
            type="button"
            style={{
              ...posStyle('fire'),
              background: firingBtn
                ? `linear-gradient(180deg, #ffffff, ${accentHex})`
                : `linear-gradient(180deg, ${accentHex}, rgba(15,23,42,0.95))`,
            }}
            onTouchStart={handleFireTouchStart}
            onTouchMove={handleFireTouchMove}
            onTouchEnd={handleFireTouchEnd}
            onTouchCancel={handleFireTouchEnd}
            onMouseDown={handleFireMouseDown}
            onContextMenu={(e) => e.preventDefault()}
            title="Atirar e arrastar para seguir a visão"
            className={`clip-hud-hex pointer-events-auto absolute z-20 flex h-20 w-20 sm:h-22 sm:w-22 items-center justify-center p-[2.5px] shadow-[0_10px_28px_rgba(0,0,0,0.65)] transition-transform select-none touch-none cursor-pointer ${
              firingBtn ? 'scale-92' : 'scale-100'
            }`}
          >
            <div
              className="clip-hud-hex flex h-full w-full flex-col items-center justify-center transition-colors pointer-events-none"
              style={{
                backgroundColor: firingBtn ? accentHex : 'rgba(9, 13, 20, 0.88)',
                color: firingBtn ? '#090d14' : accentHex,
              }}
            >
              <Crosshair className="h-7 w-7 stroke-[2.3]" />
              <span className="font-display text-[8px] font-extrabold tracking-[0.14em] leading-none mt-0.5">
                FOGO
              </span>
            </div>
          </button>
        </>
      )}
    </div>
  );
}
