import { useEffect, useRef } from 'react';
import { getMapHouses, getMapRoads } from './worldData.ts';
import type { LocalHudState } from './engine.ts';

interface MinimapProps {
  hud: LocalHudState;
  accentHex?: string;
}

export function Minimap({ hud, accentHex = '#f59e0b' }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Camada estática (fundo/terra/estradas/casas) em cache: antes era
  // redesenhada a cada push do HUD (~9-13x/s) no celular fraco.
  const staticCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mainCtx = canvas.getContext('2d');
    if (!mainCtx) return;
    let ctx: CanvasRenderingContext2D = mainCtx;

    const size = canvas.width;
    const worldSpan = 500; // -250..+250 (mapa ampliado 2026-12-09, raio 250)
    const scale = size / worldSpan;
    const nowSec = performance.now() * 0.001;
    const toPx = (wx: number, wz: number): [number, number] => [
      size * 0.5 + wx * scale,
      size * 0.5 + wz * scale,
    ];

    const isCanyon = hud.mapId === 'canyon_rubro';
    const roads = getMapRoads(hud.mapId);
    const houses = getMapHouses(hud.mapId);

    const staticKey = `${hud.mapId}:${size}`;
    const cachedStatic =
      staticCacheRef.current?.key === staticKey ? staticCacheRef.current.canvas : null;
    if (cachedStatic) {
      ctx.drawImage(cachedStatic, 0, 0);
    } else {
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const offCtx = off.getContext('2d');
      if (offCtx) ctx = offCtx;
      // Deep aerospace radar slate backdrop
    ctx.fillStyle = isCanyon ? '#1c120d' : '#061522';
    ctx.fillRect(0, 0, size, size);

    // Subtle tactical range rings
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 0.8;
    for (const rFrac of [0.22, 0.44]) {
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * rFrac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Island / canyon landmass circle
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, 224 * scale, 0, Math.PI * 2);
    ctx.fillStyle = isCanyon ? '#5e3723' : '#1f3624';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = isCanyon ? '#c48957' : '#7f9370';
    ctx.stroke();

    // Subtle radar crosshair grid
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 4);
    ctx.lineTo(size * 0.5, size - 4);
    ctx.moveTo(4, size * 0.5);
    ctx.lineTo(size - 4, size * 0.5);
    ctx.stroke();

    // Roads
    ctx.strokeStyle = isCanyon ? '#3d291e' : '#334155';
    ctx.lineCap = 'round';
    for (const r of roads) {
      const [x1, y1] = toPx(r.x1, r.z1);
      const [x2, y2] = toPx(r.x2, r.z2);
      ctx.lineWidth = Math.max(2, r.width * scale);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Enterable houses
    ctx.fillStyle = isCanyon ? '#ede0cf' : '#cbd5e1';
    for (const h of houses) {
      const [hx, hy] = toPx(h.x - h.width * 0.5, h.z - h.depth * 0.5);
      ctx.fillRect(hx, hy, Math.max(4, h.width * scale), Math.max(4, h.depth * scale));
    }

      if (ctx !== mainCtx) {
        staticCacheRef.current = { key: staticKey, canvas: off };
        ctx = mainCtx;
        ctx.drawImage(off, 0, 0);
      }
    }

    // Jump Pads (emerald-cyan diamond markers)
    for (const jp of hud.minimapJumpPads) {
      const [jx, jy] = toPx(jp.x, jp.z);
      ctx.save();
      ctx.translate(jx, jy);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
    }

    // Vehicles
    ctx.fillStyle = '#f59e0b';
    for (const v of hud.minimapVehicles) {
      const [vx, vy] = toPx(v.x, v.z);
      ctx.fillRect(vx - 2.6, vy - 2.6, 5.2, 5.2);
    }

    // Ice Barricades
    ctx.fillStyle = '#7dd3fc';
    for (const b of hud.minimapBarricades) {
      const [bx, by] = toPx(b.x, b.z);
      ctx.fillRect(bx - 3.2, by - 1.5, 6.4, 3);
    }

    // Red Zone (artillery warning / active bombardment)
    if (hud.redZone) {
      const [rx, ry] = toPx(hud.redZone.x, hud.redZone.z);
      const rPx = Math.max(7, hud.redZone.radius * scale);
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * (hud.redZone.phase === 'bombing' ? 7.5 : 3.5));
      ctx.beginPath();
      ctx.arc(rx, ry, rPx, 0, Math.PI * 2);
      ctx.fillStyle =
        hud.redZone.phase === 'bombing'
          ? `rgba(239, 68, 68, ${(0.24 + pulse * 0.16).toFixed(2)})`
          : `rgba(239, 68, 68, ${(0.12 + pulse * 0.08).toFixed(2)})`;
      ctx.fill();
      if (hud.redZone.phase === 'warning') {
        ctx.setLineDash([3.5, 2.5]);
      }
      ctx.strokeStyle = hud.redZone.phase === 'bombing' ? '#ff4d4f' : '#f87171';
      ctx.lineWidth = hud.redZone.phase === 'bombing' ? 2 : 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // UAV Radar Sweep Overlay
    if (hud.uavActive) {
      const localP = hud.minimapPlayers.find((p) => p.isLocal);
      const [ux, uy] = localP ? toPx(localP.x, localP.z) : [size * 0.5, size * 0.5];
      const uavRadiusPx = 155 * scale;
      const sweepAngle = (nowSec * 2.2) % (Math.PI * 2);

      ctx.save();
      ctx.beginPath();
      ctx.arc(ux, uy, uavRadiusPx, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(ux, uy);
      ctx.arc(ux, uy, uavRadiusPx, sweepAngle - 0.62, sweepAngle);
      ctx.closePath();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.19)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ux, uy);
      ctx.lineTo(ux + Math.cos(sweepAngle) * uavRadiusPx, uy + Math.sin(sweepAngle) * uavRadiusPx);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Tactical Call Ping Markers
    for (const c of hud.minimapCalls) {
      const [cx, cy] = toPx(c.x, c.z);
      ctx.beginPath();
      ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
      ctx.strokeStyle =
        c.callType === 'enemy'
          ? '#ef4444'
          : c.callType === 'cover'
          ? '#38bdf8'
          : c.callType === 'vehicle'
          ? '#f59e0b'
          : c.callType === 'zone'
          ? '#10b981'
          : '#a855f7';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Next safe zone circle
    const [tx, ty] = toPx(hud.zoneInfo.tx, hud.zoneInfo.tz);
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(2, hud.zoneInfo.tr * scale), 0, Math.PI * 2);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(248,250,252,0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Current Blue Zone circle
    const [zx, zy] = toPx(hud.zoneInfo.x, hud.zoneInfo.z);
    ctx.beginPath();
    ctx.arc(zx, zy, Math.max(2, hud.zoneInfo.r * scale), 0, Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Guide vector line from player to safe zone center when outside
    const localPlayer = hud.minimapPlayers.find((p) => p.isLocal);
    if (localPlayer && hud.outsideZone) {
      const [px, py] = toPx(localPlayer.x, localPlayer.z);
      ctx.beginPath();
      ctx.setLineDash([3, 2.5]);
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // UAV Revealed Enemies
    if (hud.uavActive && hud.minimapUavEnemies.length > 0) {
      const blipPulse = 0.5 + 0.5 * Math.sin(nowSec * 9);
      for (const e of hud.minimapUavEnemies) {
        const [ex, ey] = toPx(e.x, e.z);
        ctx.beginPath();
        ctx.arc(ex, ey, 3.8 + blipPulse * 2, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244, 63, 94, ${(0.45 + blipPulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = '#fb7185';
        ctx.fill();
      }
    }

    // Squad teammates
    for (const p of hud.minimapPlayers) {
      if (!p.isTeammate || p.isLocal) continue;
      const [px, py] = toPx(p.x, p.z);
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      if (p.parachuting) {
        ctx.beginPath();
        ctx.arc(px, py - 2.4, 4.8, Math.PI, 0);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Tactical Airdrop Supply Crates
    for (const d of hud.minimapAirdrops) {
      if (d.opened) continue;
      const [ax, ay] = toPx(d.x, d.z);
      ctx.beginPath();
      ctx.arc(ax, ay, d.landed ? 5.4 : 4.4, 0, Math.PI * 2);
      ctx.strokeStyle = d.landed ? '#f97316' : '#fde047';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = d.landed ? '#ef4444' : '#f59e0b';
      ctx.fillRect(ax - 2.4, ay - 2.4, 4.8, 4.8);
    }

    // Supply Helicopter
    if (hud.minimapHelicopter) {
      const [hx, hy] = toPx(hud.minimapHelicopter.x, hud.minimapHelicopter.z);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-hud.minimapHelicopter.yaw);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-1.6, -5.8, 3.2, 11.6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6.2, -2.6);
      ctx.lineTo(6.2, 2.6);
      ctx.moveTo(6.2, -2.6);
      ctx.lineTo(-6.2, 2.6);
      ctx.stroke();
      ctx.restore();
    }

    // Local Player Chevron Pointer (distinct aerospace triangle instead of plain dot)
    if (localPlayer) {
      const [px, py] = toPx(localPlayer.x, localPlayer.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-localPlayer.yaw);

      // Vision cone
      const coneGrad = ctx.createLinearGradient(0, 0, 0, -24);
      coneGrad.addColorStop(0, `${accentHex}66`);
      coneGrad.addColorStop(1, `${accentHex}00`);
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10, -24);
      ctx.lineTo(10, -24);
      ctx.closePath();
      ctx.fill();

      // Sharp chevron arrow
      ctx.beginPath();
      ctx.moveTo(0, -5.4);
      ctx.lineTo(4.1, 3.8);
      ctx.lineTo(0, 1.8);
      ctx.lineTo(-4.1, 3.8);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = accentHex;
      ctx.stroke();

      if (localPlayer.parachuting) {
        ctx.beginPath();
        ctx.arc(0, -2, 6.2, Math.PI, 0);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [
    hud.mapId,
    hud.minimapPlayers,
    hud.minimapVehicles,
    hud.minimapBarricades,
    hud.minimapCalls,
    hud.minimapAirdrops,
    hud.minimapHelicopter,
    hud.minimapJumpPads,
    hud.minimapUavEnemies,
    hud.outsideZone,
    hud.redZone,
    hud.uavActive,
    hud.zoneInfo,
    accentHex,
  ]);

  const mapTag = hud.mapId === 'canyon_rubro' ? 'CÂNYON' : 'AURORA';

  return (
    <div className="flex flex-col gap-1">
      {/* Circular Radar Housing — minimapa redondo, estilo Free Fire */}
      <div
        className="rounded-full overflow-hidden p-[1.5px] shadow-[0_8px_22px_rgba(0,0,0,0.62)]"
        style={{
          background: hud.outsideZone
            ? 'linear-gradient(135deg, #38bdf8, rgba(255,255,255,0.25), #f43f5e)'
            : hud.uavActive
            ? 'linear-gradient(135deg, #22d3ee, rgba(255,255,255,0.2), #22d3ee)'
            : `linear-gradient(135deg, ${accentHex}aa, rgba(255,255,255,0.16) 50%, ${accentHex}55)`,
        }}
      >
        <div className="rounded-full overflow-hidden relative bg-[#070a10]/92 p-1 backdrop-blur-md">
          <canvas
            ref={canvasRef}
            width={126}
            height={126}
            className="rounded-full block h-22 w-22 sm:h-28 sm:w-28"
          />

          {/* Tiny cardinal indicators etched onto radar rim */}
          <span className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 font-mono-hud text-[7px] font-bold text-rose-400/90 drop-shadow">
            N
          </span>
          <span className="pointer-events-none absolute left-1/2 bottom-1 -translate-x-1/2 font-mono-hud text-[6px] font-semibold text-white/55">
            S
          </span>
          <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 font-mono-hud text-[6px] font-semibold text-white/55">
            O
          </span>
          <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 font-mono-hud text-[6px] font-semibold text-white/55">
            L
          </span>
        </div>
      </div>

      {/* Sleek telemetry footer bar beneath the octagonal radar */}
      <div className="clip-hud-chamfer-sm flex items-center justify-between gap-1.5 border border-white/12 bg-[#070a10]/86 px-2 py-0.5 text-[9px] font-mono-hud backdrop-blur-md">
        <span className="font-display font-bold tracking-wider text-slate-300">
          {mapTag}
        </span>
        {hud.uavActive ? (
          <span className="font-bold text-cyan-300">UAV {hud.uavSecondsLeft}s</span>
        ) : hud.redZone ? (
          <span className="font-bold text-rose-400">RZ {hud.redZone.secondsLeft}s</span>
        ) : (
          <span className="text-slate-500">Z{hud.zonePhase}</span>
        )}
        <span
          className={
            hud.outsideZone
              ? 'font-bold text-rose-400'
              : hud.zoneShrinking
              ? 'font-bold text-sky-300'
              : 'font-semibold text-slate-200'
          }
        >
          {hud.zoneShrinking ? 'FECH.' : `${hud.zoneNextIn}s`}
        </span>
      </div>
    </div>
  );
}
