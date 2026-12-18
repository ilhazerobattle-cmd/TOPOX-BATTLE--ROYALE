import { Car, Shield } from 'lucide-react';
import type { EvoShieldSpec, WeaponId } from './protocol.ts';
import type { LocalHudState } from './engine.ts';

export type HudThemeId = 'solar' | 'artico' | 'esmeralda' | 'valkiria';

export interface HudThemeSpec {
  id: HudThemeId;
  name: string;
  accentHex: string;
  softHex: string;
}

export const HUD_THEMES: HudThemeSpec[] = [
  { id: 'solar', name: 'Solar', accentHex: '#f59e0b', softHex: '#fde68a' },
  { id: 'artico', name: 'Ártico', accentHex: '#22d3ee', softHex: '#bae6fd' },
  { id: 'esmeralda', name: 'Menta', accentHex: '#10b981', softHex: '#a7f3d0' },
  { id: 'valkiria', name: 'Rubro', accentHex: '#fb7185', softHex: '#fecdd3' },
];

const HUD_THEME_KEY = 'apex_drop_hud_theme_v1';

export function loadSavedHudTheme(): HudThemeId {
  try {
    const raw = localStorage.getItem(HUD_THEME_KEY);
    if (raw === 'solar' || raw === 'artico' || raw === 'esmeralda' || raw === 'valkiria') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'artico';
}

export function saveHudTheme(id: HudThemeId): void {
  try {
    localStorage.setItem(HUD_THEME_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export function WeaponSilhouetteSvg({
  weaponId,
  active,
  accentHex,
  className = 'h-5 w-14',
}: {
  weaponId: WeaponId;
  active: boolean;
  accentHex: string;
  className?: string;
}) {
  const fill = active ? '#f8fafc' : '#94a3b8';
  const detail = active ? accentHex : '#475569';

  return (
    <svg viewBox="0 0 96 30" className={className} aria-hidden="true">
      {weaponId === 'p18c' && (
        <g>
          <path d="M26 7 H64 L66 13 H44 L40 25 H30 L34 14 H26 Z" fill={fill} />
          <rect x="64" y="8.5" width="7" height="2.8" fill={detail} />
          <rect x="36" y="14" width="6" height="4" fill="none" stroke={detail} strokeWidth="1.2" />
        </g>
      )}
      {weaponId === 'm416' && (
        <g>
          <path d="M6 10 H20 L25 12 H66 L68 10 H74 V14 H66 V16 H52 L54 25 H46 L44 16 H35 L32 24 H26 L28 16 H20 L12 20 H6 Z" fill={fill} />
          <rect x="74" y="11" width="16" height="2.4" fill={fill} />
          <rect x="34" y="7" width="14" height="3.2" fill={detail} />
          <rect x="55" y="16" width="5" height="5" fill={detail} />
        </g>
      )}
      {weaponId === 'akm' && (
        <g>
          <path d="M5 12 L20 11 H64 V15 H55 C55 20 58 24 61 27 H53 C49 23 47 19 46 15 H36 L33 24 H27 L29 15 H19 L9 21 L5 19 Z" fill={fill} />
          <rect x="64" y="11.5" width="22" height="2.5" fill={fill} />
          <rect x="48" y="9" width="13" height="2.2" fill={detail} />
          <path d="M5 12 L18 11 V16 L9 21 L5 19 Z" fill={detail} opacity="0.85" />
        </g>
      )}
      {weaponId === 'vector' && (
        <g>
          <path d="M12 11 H28 V9 H60 V16 H53 L56 26 H49 L45 16 H36 L33 23 H27 L29 16 H22 L15 20 H12 Z" fill={fill} />
          <rect x="60" y="11" width="15" height="3.2" fill={detail} />
          <rect x="36" y="6" width="11" height="2.8" fill={detail} />
        </g>
      )}
      {weaponId === 'spas12' && (
        <g>
          <path d="M6 14 L22 11 H78 V15 H56 L54 18 H34 L28 24 H22 L25 16 H17 L8 21 Z" fill={fill} />
          <rect x="44" y="15" width="26" height="3.2" fill={detail} />
          <rect x="78" y="11.6" width="11" height="2.6" fill={fill} />
        </g>
      )}
      {weaponId === 'awm' && (
        <g>
          <path d="M4 13 H19 L25 11 H58 V16 H46 V22 H39 V16 H31 L28 23 H22 L24 17 H14 L8 21 H4 Z" fill={fill} />
          <rect x="58" y="12.2" width="33" height="2.2" fill={fill} />
          <rect x="89" y="11" width="4" height="4.5" fill={detail} />
          <path d="M29 6 H50 L53 8.5 H27 Z" fill={detail} />
          <line x1="34" y1="8.5" x2="34" y2="11" stroke={detail} strokeWidth="1.5" />
          <line x1="45" y1="8.5" x2="45" y2="11" stroke={detail} strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

const COMPASS_LABELS: Record<number, string> = {
  0: 'N',
  45: 'NE',
  90: 'L',
  135: 'SE',
  180: 'S',
  225: 'SO',
  270: 'O',
  315: 'NO',
};

function wrapAngleDelta(deg: number): number {
  let d = ((deg + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

function bearingToTarget(px: number, pz: number, tx: number, tz: number): number {
  const rad = Math.atan2(tx - px, -(tz - pz));
  return ((rad * 180) / Math.PI + 360) % 360;
}

export function TacticalCompass({
  hud,
  accentHex,
}: {
  hud: LocalHudState;
  accentHex: string;
}) {
  const headingDeg = (((-hud.playerYaw * 180) / Math.PI) % 360 + 360) % 360;
  const headingRounded = Math.round(headingDeg) % 360;
  const fovHalf = 70;

  const ticks: { deg: number; pct: number; label: string | null; major: boolean }[] = [];
  for (let d = 0; d < 360; d += 15) {
    const delta = wrapAngleDelta(d - headingDeg);
    if (Math.abs(delta) > fovHalf) continue;
    const pct = 50 + (delta / fovHalf) * 50;
    ticks.push({ deg: d, pct, label: COMPASS_LABELS[d] ?? null, major: d % 45 === 0 });
  }

  const markers: { id: string; pct: number; color: string; size: string }[] = [];
  const px = hud.playerPos.x;
  const pz = hud.playerPos.z;
  const pushMarker = (id: string, tx: number, tz: number, color: string, size = 'h-1.5 w-1.5') => {
    if (Math.hypot(tx - px, tz - pz) < 6) return;
    const delta = wrapAngleDelta(bearingToTarget(px, pz, tx, tz) - headingDeg);
    if (Math.abs(delta) > fovHalf + 3) return;
    const pct = Math.max(4, Math.min(96, 50 + (delta / fovHalf) * 50));
    markers.push({ id, pct, color, size });
  };

  pushMarker('safe', hud.zoneInfo.tx, hud.zoneInfo.tz, 'bg-sky-400', 'h-1.5 w-1.5');
  if (hud.redZone) {
    pushMarker('redzone', hud.redZone.x, hud.redZone.z, 'bg-rose-500 ring-1 ring-rose-200', 'h-2 w-2');
  }
  hud.minimapAirdrops.forEach((d, idx) => {
    if (!d.opened) pushMarker(`drop_${idx}`, d.x, d.z, 'bg-amber-400', 'h-1.5 w-1.5');
  });
  hud.minimapCalls.forEach((c, idx) => {
    const col =
      c.callType === 'enemy'
        ? 'bg-rose-400'
        : c.callType === 'cover'
        ? 'bg-sky-300'
        : c.callType === 'vehicle'
        ? 'bg-amber-300'
        : c.callType === 'zone'
        ? 'bg-emerald-400'
        : 'bg-purple-400';
    pushMarker(`call_${idx}`, c.x, c.z, col, 'h-1.5 w-1.5');
  });

  return (
    <div
      className="relative h-5 w-48 sm:w-72 overflow-hidden"
      style={{
        maskImage: 'linear-gradient(90deg, transparent, black 14%, black 86%, transparent)',
        WebkitMaskImage: 'linear-gradient(90deg, transparent, black 14%, black 86%, transparent)',
      }}
    >
      {/* Subtle bottom hairline */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-white/20" />
      {/* Center numeric caret */}
      <div
        className="absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 rotate-45 -translate-y-0.5 z-20"
        style={{ backgroundColor: accentHex }}
      />
      <div
        className="absolute left-1/2 bottom-0.5 -translate-x-1/2 bg-[#070a10]/92 px-1.5 font-mono-hud text-[8px] font-bold leading-tight z-20 border-x border-white/15"
        style={{ color: accentHex }}
      >
        {String(headingRounded).padStart(3, '0')}°
      </div>

      {ticks.map((t) => (
        <div
          key={t.deg}
          style={{ left: `${t.pct}%` }}
          className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
        >
          <span className={`w-px ${t.major ? 'h-2 bg-white/75' : 'h-1 bg-white/30'}`} />
          {t.label && (
            <span
              className={`font-display text-[8px] sm:text-[9px] leading-none mt-0.5 tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
                t.label === 'N' ? 'font-extrabold text-rose-400' : 'font-bold text-slate-200'
              }`}
            >
              {t.label}
            </span>
          )}
        </div>
      ))}

      {markers.map((m) => (
        <span
          key={m.id}
          style={{ left: `${m.pct}%` }}
          className={`absolute top-0.5 -translate-x-1/2 rotate-45 z-10 ${m.size} ${m.color}`}
        />
      ))}
    </div>
  );
}

export function SegmentedVitals({
  hud,
  evoSpec,
  compact = false,
  keyCrouch,
}: {
  hud: LocalHudState;
  evoSpec: EvoShieldSpec;
  compact?: boolean;
  keyCrouch: string;
}) {
  const shieldCells = Math.max(2, Math.ceil(hud.maxArmor / 25));
  const hpCells = 10;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const lowHp = hud.hp <= 28;
  const hpFillClass =
    hud.hp > 55 ? 'bg-emerald-400' : hud.hp > 28 ? 'bg-amber-400' : 'bg-rose-500';

  const prevTierMin = evoSpec.minDamage;
  const evoProgressPct =
    hud.evoNextDamage === null
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            ((hud.damageDealt - prevTierMin) / Math.max(1, hud.evoNextDamage - prevTierMin)) * 100
          )
        );

  if (compact) {
    return (
      <div className="w-24 shrink-0 space-y-1">
        <div className="flex items-baseline justify-between font-mono-hud leading-none">
          <span className={`text-[11px] font-extrabold ${lowHp ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
            {hud.hp}
          </span>
          <span
            className="flex items-center gap-0.5 text-[9px] font-bold"
            style={{ color: evoSpec.hex }}
          >
            <Shield className="h-2.5 w-2.5" />
            {hud.armor}
          </span>
        </div>
        {/* Segmented EVO Shield cells */}
        <div className="flex gap-0.5 h-1.5">
          {Array.from({ length: shieldCells }).map((_, i) => {
            const cellFill = Math.max(0, Math.min(1, (hud.armor - i * 25) / 25));
            return (
              <div key={i} className="flex-1 overflow-hidden bg-white/12 -skew-x-12">
                <div
                  className="h-full transition-all duration-150"
                  style={{ width: `${cellFill * 100}%`, backgroundColor: evoSpec.hex }}
                />
              </div>
            );
          })}
        </div>
        {/* Segmented HP cells */}
        <div className="flex gap-[1.5px] h-1.5">
          {Array.from({ length: hpCells }).map((_, i) => {
            const cellStart = (i / hpCells) * 100;
            const cellFill = Math.max(0, Math.min(1, (hpPct - cellStart) / (100 / hpCells)));
            return (
              <div key={i} className="flex-1 overflow-hidden bg-white/12 -skew-x-12">
                <div
                  className={`h-full transition-all duration-150 ${hpFillClass}`}
                  style={{ width: `${cellFill * 100}%` }}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className="clip-hud-slant-r border border-white/15 bg-[#070a10]/84 px-3.5 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.58)] backdrop-blur-md w-56"
      title={`Escudo EVO Nv.${evoSpec.tier} (${evoSpec.name}) · Dano: ${hud.damageDealt}${
        hud.evoNextDamage !== null ? ` / ${hud.evoNextDamage}` : ' (MÁX)'
      } · Correr + [${keyCrouch}] para deslizar`}
    >
      {/* Top Row: EVO Level & Shield Numeric */}
      <div className="flex items-center justify-between text-[10px] leading-none mb-1.5">
        <span className="inline-flex items-center gap-1 font-display font-bold tracking-wider" style={{ color: evoSpec.hex }}>
          <Shield className="h-3 w-3" />
          EVO {evoSpec.tier} · {evoSpec.name}
        </span>
        <span className="font-mono-hud text-slate-300 font-bold">
          {hud.armor}
          <span className="text-slate-500 font-normal">/{hud.maxArmor}</span>
        </span>
      </div>

      {/* Slanted Segmented EVO Shield Cells (25 armor each) */}
      <div className="flex gap-1 h-2 mb-2">
        {Array.from({ length: shieldCells }).map((_, i) => {
          const cellFill = Math.max(0, Math.min(1, (hud.armor - i * 25) / 25));
          return (
            <div key={i} className="flex-1 overflow-hidden bg-white/12 -skew-x-14">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${cellFill * 100}%`,
                  backgroundColor: evoSpec.hex,
                  boxShadow: cellFill > 0.2 ? `0 0 8px ${evoSpec.hex}88` : undefined,
                }}
              />
            </div>
          );
        })}
      </div>

      {(hud.vestLevel > 0 || hud.helmetLevel > 0) && (
        <div className="flex items-center gap-2 text-[9px] font-bold text-slate-300 mb-2">
          {hud.vestLevel > 0 && <span>Colete Nv.{hud.vestLevel}</span>}
          {hud.helmetLevel > 0 && <span>Capacete Nv.{hud.helmetLevel}</span>}
        </div>
      )}

      {/* Main HP Row: Oversized numeral + 10 tactical segments */}
      <div className="flex items-center gap-2.5">
        <div className="flex flex-col leading-none shrink-0 w-10">
          <span className="font-display text-[8px] font-bold tracking-[0.14em] text-slate-400">
            SAÚDE
          </span>
          <span
            className={`font-mono-hud text-xl font-extrabold tracking-tight ${
              lowHp ? 'text-rose-400 animate-pulse' : 'text-white'
            }`}
          >
            {hud.hp}
          </span>
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="flex gap-[2px] h-2.5">
            {Array.from({ length: hpCells }).map((_, i) => {
              const cellStart = (i / hpCells) * 100;
              const cellFill = Math.max(0, Math.min(1, (hpPct - cellStart) / (100 / hpCells)));
              return (
                <div key={i} className="flex-1 overflow-hidden bg-white/10 -skew-x-14">
                  <div
                    className={`h-full transition-all duration-150 ${hpFillClass}`}
                    style={{ width: `${cellFill * 100}%` }}
                  />
                </div>
              );
            })}
          </div>
          {/* Thin EVO Evolution Progress Hairline */}
          <div className="flex items-center justify-between gap-2 text-[8px] font-mono-hud text-slate-400 leading-none">
            <div className="h-[3px] flex-1 overflow-hidden bg-white/10">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${evoProgressPct}%`, backgroundColor: evoSpec.hex }}
              />
            </div>
            <span className="shrink-0">
              {hud.evoNextDamage !== null ? `${hud.damageDealt}/${hud.evoNextDamage}` : 'MÁX'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VehicleArcGauge({
  name,
  speedKmh,
  hp,
  maxHp,
  accentHex,
}: {
  name: string;
  speedKmh: number;
  hp: number;
  maxHp: number;
  accentHex: string;
}) {
  const maxSpeed = 135;
  const speedFrac = Math.max(0, Math.min(1, speedKmh / maxSpeed));
  const arcLen = 104;
  const hpPct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));

  return (
    <div className="clip-hud-chamfer flex items-center gap-3 border border-white/15 bg-[#070a10]/88 px-3.5 py-1.5 shadow-2xl backdrop-blur-md">
      <div className="relative flex h-11 w-20 items-end justify-center">
        <svg viewBox="0 0 84 46" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path
            d="M 9 40 A 33 33 0 0 1 75 40"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="5"
            strokeLinecap="butt"
          />
          <path
            d="M 9 40 A 33 33 0 0 1 75 40"
            fill="none"
            stroke={accentHex}
            strokeWidth="5"
            strokeDasharray={arcLen}
            strokeDashoffset={arcLen * (1 - speedFrac)}
          />
        </svg>
        <div className="flex flex-col items-center leading-none pb-0.5">
          <span className="font-mono-hud text-base font-extrabold text-white">{speedKmh}</span>
          <span className="font-mono-hud text-[7px] tracking-widest text-slate-400">KM/H</span>
        </div>
      </div>

      <div className="flex flex-col gap-1 min-w-[92px]">
        <div className="flex items-center gap-1.5 text-[11px] font-display font-bold text-white">
          <Car className="h-3.5 w-3.5 shrink-0" style={{ color: accentHex }} />
          <span className="truncate">{name}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden bg-white/12 -skew-x-12">
          <div
            className={`h-full transition-all ${
              hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <div className="flex justify-between font-mono-hud text-[8px] text-slate-400 leading-none">
          <span>CHASSI</span>
          <span>{hpPct}%</span>
        </div>
      </div>
    </div>
  );
}

export function DynamicBracketReticle({
  sliding,
  accentHex,
}: {
  sliding: boolean;
  accentHex: string;
}) {
  const spread = sliding ? 'h-9 w-9' : 'h-6 w-6';
  return (
    <div className={`relative transition-all duration-150 ${spread}`}>
      {/* Corner tactical visor brackets instead of generic plus cross */}
      <span className="absolute left-0 top-0 h-1.5 w-1.5 border-l-[1.5px] border-t-[1.5px] border-white/85 drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
      <span className="absolute right-0 top-0 h-1.5 w-1.5 border-r-[1.5px] border-t-[1.5px] border-white/85 drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
      <span className="absolute left-0 bottom-0 h-1.5 w-1.5 border-l-[1.5px] border-b-[1.5px] border-white/85 drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
      <span className="absolute right-0 bottom-0 h-1.5 w-1.5 border-r-[1.5px] border-b-[1.5px] border-white/85 drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
      {/* Center diamond pinpoint */}
      <span
        className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 shadow"
        style={{ backgroundColor: accentHex, boxShadow: `0 0 6px ${accentHex}` }}
      />
    </div>
  );
}
