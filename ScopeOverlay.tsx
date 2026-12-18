import { SCOPES, type ScopeId } from './protocol.ts';
import { SCOPE_VISUALS } from './apexUpgrade.ts';
import type { LocalHudState } from './engine.ts';

interface ScopeOverlayProps {
  hud: LocalHudState;
}

function compassHeadingLabel(yawRad: number): { deg: number; cardinal: string } {
  const raw = (((-yawRad * 180) / Math.PI) % 360 + 360) % 360;
  const deg = Math.round(raw);
  const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  const cardinal = dirs[Math.round(deg / 45) % 8];
  return { deg, cardinal };
}

export function ScopeGraphic({
  scopeId,
  targetLocked = false,
  headshotLocked = false,
  targetDistance = null,
  sizeClass = 'w-[min(76vw,410px)] h-[min(76vw,410px)]',
}: {
  scopeId: ScopeId;
  targetLocked?: boolean;
  headshotLocked?: boolean;
  targetDistance?: number | null;
  sizeClass?: string;
}) {
  if (scopeId === 'red_dot') {
    return (
      <svg viewBox="0 0 400 400" className={sizeClass} fill="none">
        <defs>
          <radialGradient id="rdLens" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.03)" />
            <stop offset="78%" stopColor="rgba(14,165,233,0.06)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0.28)" />
          </radialGradient>
          <radialGradient id="rdThermal" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(239,68,68,0.58)" />
            <stop offset="55%" stopColor="rgba(239,68,68,0.16)" />
            <stop offset="100%" stopColor="rgba(239,68,68,0)" />
          </radialGradient>
        </defs>

        {/* Glass interior */}
        <path
          d="M112 96 L154 74 L246 74 L288 96 L306 168 L286 246 L114 246 L94 168 Z"
          fill="url(#rdLens)"
        />

        {/* Curved glass sheen */}
        <path
          d="M124 110 C158 84 226 84 274 108"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Target thermal proximity halo when aiming over opponent */}
        {targetLocked && <circle cx="200" cy="200" r="42" fill="url(#rdThermal)" />}

        {/* Octagonal matte-black reflex housing */}
        <path
          d="M104 90 L150 66 L250 66 L296 90 L316 170 L294 256 L106 256 L84 170 Z"
          stroke="#181c22"
          strokeWidth="16"
          strokeLinejoin="round"
        />
        <path
          d="M112 96 L154 74 L246 74 L288 96 L306 168 L286 246 L114 246 L94 168 Z"
          stroke="#334155"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Lower Picatinny mount body & warning triangle decal */}
        <path
          d="M96 254 L304 254 L322 308 L78 308 Z"
          fill="#15191f"
          stroke="#2c3440"
          strokeWidth="3"
        />
        <rect x="116" y="294" width="168" height="16" rx="3" fill="#0d1015" stroke="#334155" strokeWidth="1.5" />
        {/* Warning triangle */}
        <path d="M200 264 L212 284 L188 284 Z" fill="#94a3b8" opacity="0.7" />
        <circle cx="136" cy="276" r="5" fill="#0b0e13" stroke="#475569" strokeWidth="2" />
        <circle cx="264" cy="276" r="5" fill="#0b0e13" stroke="#475569" strokeWidth="2" />

        {/* Glowing Red Holographic Center Dot + fine micro brackets */}
        <line x1="186" y1="200" x2="193" y2="200" stroke="rgba(239,68,68,0.65)" strokeWidth="1.5" />
        <line x1="207" y1="200" x2="214" y2="200" stroke="rgba(239,68,68,0.65)" strokeWidth="1.5" />
        <line x1="200" y1="186" x2="200" y2="193" stroke="rgba(239,68,68,0.65)" strokeWidth="1.5" />
        <line x1="200" y1="207" x2="200" y2="214" stroke="rgba(239,68,68,0.65)" strokeWidth="1.5" />
        <circle cx="200" cy="200" r="8" fill="rgba(239,68,68,0.28)" />
        <circle cx="200" cy="200" r="3.6" fill="#ef4444" />
        <circle cx="200" cy="200" r="1.5" fill="#fecaca" />

        {targetDistance !== null && (
          <text
            x="200"
            y="236"
            textAnchor="middle"
            fill="#fca5a5"
            fontSize="11"
            fontWeight="700"
            fontFamily="monospace"
          >
            ALVO · {targetDistance}m
          </text>
        )}
      </svg>
    );
  }

  if (scopeId === 'scope_2x') {
    return (
      <svg viewBox="0 0 400 400" className={sizeClass} fill="none">
        <defs>
          <radialGradient id="s2xLens" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(6,182,212,0.03)" />
            <stop offset="78%" stopColor="rgba(14,165,233,0.09)" />
            <stop offset="100%" stopColor="rgba(8,14,24,0.34)" />
          </radialGradient>
        </defs>

        {/* Knurled top elevation turret */}
        <rect x="166" y="24" width="68" height="32" rx="6" fill="#181c23" stroke="#334155" strokeWidth="2.5" />
        <path
          d="M174 26 V52 M182 26 V52 M190 26 V52 M198 26 V52 M206 26 V52 M214 26 V52 M222 26 V52"
          stroke="#475569"
          strokeWidth="2"
        />
        <rect x="176" y="54" width="48" height="14" fill="#101318" />

        {/* Circular metallic tube */}
        <circle cx="200" cy="204" r="138" fill="url(#s2xLens)" stroke="#11151b" strokeWidth="24" />
        <circle cx="200" cy="204" r="127" stroke="#334155" strokeWidth="2.5" />
        <circle cx="200" cy="204" r="150" stroke="#272e3a" strokeWidth="2" />

        {/* Glass sheen arc */}
        <path
          d="M116 132 A 106 106 0 0 1 258 112"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Stadia side markers */}
        <line x1="94" y1="200" x2="146" y2="200" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
        <line x1="254" y1="200" x2="306" y2="200" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
        <line x1="200" y1="96" x2="200" y2="146" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
        <line x1="200" y1="254" x2="200" y2="306" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />

        {/* Glowing Cyan-Emerald 2x Circle Reticle */}
        <circle
          cx="200"
          cy="200"
          r="18"
          stroke={targetLocked ? '#f43f5e' : '#2dd4bf'}
          strokeWidth="4"
          strokeOpacity="0.35"
        />
        <circle
          cx="200"
          cy="200"
          r="16"
          stroke={targetLocked ? '#fb7185' : '#22d3ee'}
          strokeWidth="2.4"
          strokeDasharray="18 7"
        />
        <circle cx="200" cy="200" r="3" fill={targetLocked ? '#f43f5e' : '#22d3ee'} />
        <circle cx="200" cy="200" r="1.2" fill="#ffffff" />

        <text
          x="200"
          y="314"
          textAnchor="middle"
          fill="#67e8f9"
          fontSize="11"
          fontWeight="700"
          fontFamily="monospace"
        >
          {targetDistance !== null ? `2.0X · ${targetDistance}m` : '2.0X HOLO'}
        </text>
      </svg>
    );
  }

  if (scopeId === 'scope_4x') {
    const ticks = [-72, -54, -36, -18, 18, 36, 54, 72];
    return (
      <svg viewBox="0 0 400 400" className={sizeClass} fill="none">
        <defs>
          <radialGradient id="s4xLens" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="82%" stopColor="rgba(15,23,42,0.12)" />
            <stop offset="100%" stopColor="rgba(2,6,23,0.52)" />
          </radialGradient>
        </defs>

        {/* Top & Right Knurled Sniper Turrets */}
        <rect x="172" y="12" width="56" height="24" rx="4" fill="#181c23" stroke="#334155" strokeWidth="2" />
        <path d="M180 14 V34 M188 14 V34 M196 14 V34 M204 14 V34 M212 14 V34 M220 14 V34" stroke="#475569" strokeWidth="2" />
        <rect x="364" y="172" width="24" height="56" rx="4" fill="#181c23" stroke="#334155" strokeWidth="2" />
        <path d="M366 180 H386 M366 188 H386 M366 196 H386 M366 204 H386 M366 212 H386 M366 220 H386" stroke="#475569" strokeWidth="2" />

        {/* Large Sniper Barrel Bezel */}
        <circle cx="200" cy="200" r="160" fill="url(#s4xLens)" stroke="#0f1217" strokeWidth="26" />
        <circle cx="200" cy="200" r="147" stroke="#334155" strokeWidth="2" />
        <circle cx="200" cy="200" r="173" stroke="#262c36" strokeWidth="2" />

        {/* Target Headshot / Proximity Glow */}
        {targetLocked && (
          <circle
            cx="200"
            cy="200"
            r={headshotLocked ? 22 : 16}
            fill={headshotLocked ? 'rgba(245,158,11,0.22)' : 'rgba(239,68,68,0.22)'}
            stroke={headshotLocked ? '#fbbf24' : '#ef4444'}
            strokeWidth="1.5"
          />
        )}

        {/* Thick outer posts & fine Mil-Dot hairlines */}
        <line x1="54" y1="200" x2="108" y2="200" stroke="#090b0f" strokeWidth="4.5" />
        <line x1="292" y1="200" x2="346" y2="200" stroke="#090b0f" strokeWidth="4.5" />
        <line x1="200" y1="292" x2="200" y2="346" stroke="#090b0f" strokeWidth="4.5" />

        <line x1="108" y1="200" x2="292" y2="200" stroke="rgba(15,23,42,0.9)" strokeWidth="1.5" />
        <line x1="200" y1="64" x2="200" y2="292" stroke="rgba(15,23,42,0.9)" strokeWidth="1.5" />

        {/* Mil-Dot Graduations */}
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={200 + t}
              y1="196"
              x2={200 + t}
              y2="204"
              stroke="rgba(15,23,42,0.92)"
              strokeWidth="1.5"
            />
            <line
              x1="196"
              y1={200 + t}
              x2="204"
              y2={200 + t}
              stroke="rgba(15,23,42,0.92)"
              strokeWidth="1.5"
            />
          </g>
        ))}

        {/* Illuminated Precision Center Dot */}
        <circle cx="200" cy="200" r="2.6" fill={headshotLocked ? '#fbbf24' : '#ef4444'} />

        <text
          x="200"
          y="334"
          textAnchor="middle"
          fill={headshotLocked ? '#fde047' : '#e2e8f0'}
          fontSize="11"
          fontWeight="800"
          fontFamily="monospace"
        >
          {targetDistance !== null
            ? `${headshotLocked ? 'HEADSHOT · ' : ''}${targetDistance}m · 4.0X`
            : '4.0X MIL-DOT'}
        </text>
      </svg>
    );
  }

  // Miras 1x/3x/5x/6x/AWM (loot no chão, 2026-12-09): luneta genérica com o
  // retículo na cor da mira e o zoom dela. Reaproveita o estilo Mil-Dot da 4x.
  if (
    scopeId === 'scope_1x' ||
    scopeId === 'scope_3x' ||
    scopeId === 'scope_5x' ||
    scopeId === 'scope_6x' ||
    scopeId === 'scope_awm'
  ) {
    const spec = SCOPES[scopeId];
    const accent = spec.accentHex;
    const ret = targetLocked ? '#fb7185' : accent;
    const ticks = [-72, -54, -36, -18, 18, 36, 54, 72];
    return (
      <svg viewBox="0 0 400 400" className={sizeClass} fill="none">
        <defs>
          <radialGradient id="sGenLens" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="82%" stopColor="rgba(15,23,42,0.12)" />
            <stop offset="100%" stopColor="rgba(2,6,23,0.52)" />
          </radialGradient>
        </defs>

        {/* Tubo da luneta */}
        <circle cx="200" cy="200" r="138" fill="url(#sGenLens)" stroke="#11151b" strokeWidth="24" />
        <circle cx="200" cy="200" r="127" stroke="#334155" strokeWidth="2.5" />
        <circle cx="200" cy="200" r="150" stroke="#272e3a" strokeWidth="2" />

        {/* Torre de ajuste em cima */}
        <rect x="178" y="18" width="44" height="26" rx="5" fill="#181c23" stroke="#334155" strokeWidth="2.5" />
        <path d="M186 20 V42 M194 20 V42 M202 20 V42 M210 20 V42 M218 20 V42" stroke="#475569" strokeWidth="2" />

        {/* Retículo em cruz com a cor da mira */}
        <line x1="200" y1="66" x2="200" y2="334" stroke={ret} strokeOpacity="0.8" strokeWidth="1.8" />
        <line x1="66" y1="200" x2="334" y2="200" stroke={ret} strokeOpacity="0.8" strokeWidth="1.8" />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={200 + t} y1="196" x2={200 + t} y2="204" stroke={ret} strokeWidth="1.5" />
            <line x1="196" y1={200 + t} x2="204" y2={200 + t} stroke={ret} strokeWidth="1.5" />
          </g>
        ))}

        {/* Círculo da retícula (miras 2x/AWM) + marcas de queda da AWM */}
        {(SCOPE_VISUALS.find((v) => v.id === scopeId)?.reticle === 'circle' ||
          SCOPE_VISUALS.find((v) => v.id === scopeId)?.reticle === 'awm') && (
          <circle cx="200" cy="200" r={scopeId === 'scope_awm' ? 84 : 62} stroke={ret} strokeOpacity="0.75" strokeWidth="1.6" />
        )}
        {scopeId === 'scope_awm' && (
          <g fill={ret} fontSize="10" fontWeight="800" fontFamily="monospace">
            <text x="212" y="252">100m</text>
            <text x="212" y="288">200m</text>
          </g>
        )}

        {/* Ponto central iluminado */}
        <circle cx="200" cy="200" r="2.6" fill={headshotLocked ? '#fbbf24' : accent} />
        <circle cx="200" cy="200" r="1.2" fill="#ffffff" />

        <text
          x="200"
          y="334"
          textAnchor="middle"
          fill={headshotLocked ? '#fde047' : '#e2e8f0'}
          fontSize="11"
          fontWeight="800"
          fontFamily="monospace"
        >
          {targetDistance !== null
            ? `${headshotLocked ? 'HEADSHOT · ' : ''}${targetDistance}m · ${spec.zoomLabel}`
            : `${spec.zoomLabel} ${spec.shortLabel.toUpperCase()}`}
        </text>
      </svg>
    );
  }

  // scope_thermal: Mira 6x Térmica Ruptura (Extra detailed angular digital optic)
  const retColor = targetLocked ? '#fb7185' : '#38bdf8';
  return (
    <svg viewBox="0 0 400 400" className={sizeClass} fill="none">
      <defs>
        <radialGradient id="thermLens" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(168,85,247,0.04)" />
          <stop offset="72%" stopColor="rgba(56,189,248,0.08)" />
          <stop offset="100%" stopColor="rgba(17,7,34,0.52)" />
        </radialGradient>
      </defs>

      {/* Angular Chamfered Ruptura Frame */}
      <path
        d="M90 52 L310 52 L352 104 L352 296 L310 348 L90 348 L48 296 L48 104 Z"
        fill="url(#thermLens)"
        stroke="#150d26"
        strokeWidth="20"
        strokeLinejoin="round"
      />
      <path
        d="M98 62 L302 62 L342 110 L342 290 L302 338 L98 338 L58 290 L58 110 Z"
        stroke="#a855f7"
        strokeOpacity="0.65"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Corner Digital Brackets */}
      <path d="M138 148 H154 V164" stroke={retColor} strokeWidth="2" />
      <path d="M262 148 H246 V164" stroke={retColor} strokeWidth="2" />
      <path d="M138 252 H154 V236" stroke={retColor} strokeWidth="2" />
      <path d="M262 252 H246 V236" stroke={retColor} strokeWidth="2" />

      {/* Center Thermal Target Lock Diamond */}
      <polygon
        points="200,176 224,200 200,224 176,200"
        stroke={retColor}
        strokeWidth="1.6"
        fill={targetLocked ? 'rgba(244,63,94,0.16)' : 'rgba(56,189,248,0.06)'}
      />

      {/* Digital Crosshair & Range Ladder */}
      <line x1="78" y1="200" x2="170" y2="200" stroke={retColor} strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="6 4" />
      <line x1="230" y1="200" x2="322" y2="200" stroke={retColor} strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="6 4" />
      <line x1="200" y1="84" x2="200" y2="170" stroke={retColor} strokeOpacity="0.55" strokeWidth="1.4" />
      <line x1="200" y1="230" x2="200" y2="306" stroke={retColor} strokeOpacity="0.55" strokeWidth="1.4" />

      <circle cx="200" cy="200" r="2.8" fill={headshotLocked ? '#fde047' : retColor} />

      <text
        x="200"
        y="86"
        textAnchor="middle"
        fill="#e9d5ff"
        fontSize="10"
        fontWeight="800"
        fontFamily="monospace"
      >
        RUPTURA · TÉRMICA 6.0X
      </text>
      <text
        x="200"
        y="324"
        textAnchor="middle"
        fill={targetLocked ? '#fda4af' : '#7dd3fc'}
        fontSize="11"
        fontWeight="800"
        fontFamily="monospace"
      >
        {targetDistance !== null
          ? `${headshotLocked ? 'HEADSHOT · ' : 'TRAVADO · '}${targetDistance}m`
          : 'VARREDURA ATIVA'}
      </text>
    </svg>
  );
}

export function ScopeOverlay({ hud }: ScopeOverlayProps) {
  const scopeSpec = SCOPES[hud.activeScope] || SCOPES.red_dot;
  const heading = compassHeadingLabel(hud.playerYaw);
  const locked = Boolean(hud.scopeTarget);

  return (
    <div className="pointer-events-none fixed inset-0 z-15 flex flex-col items-center justify-center overflow-hidden">
      {/* Subtle Peripheral Dim Vignette for zoomed scopes */}
      {hud.activeScope !== 'red_dot' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              hud.activeScope === 'scope_4x'
                ? 'radial-gradient(circle at center, transparent 28%, rgba(5,8,14,0.72) 62%, rgba(2,4,8,0.92) 100%)'
                : hud.activeScope === 'scope_thermal'
                ? 'radial-gradient(circle at center, transparent 30%, rgba(16,8,34,0.68) 65%, rgba(6,4,15,0.90) 100%)'
                : 'radial-gradient(circle at center, transparent 34%, rgba(6,10,18,0.50) 68%, rgba(4,8,14,0.78) 100%)',
          }}
        />
      )}

      {/* Top Optical Compass Header (mirrors reference screenshot top compass) */}
      <div className="absolute top-12 sm:top-14 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-lg border border-white/15 bg-[#080c12]/80 px-3 py-1 font-mono-hud text-[11px] font-bold text-slate-200 shadow-lg">
        <span className="text-slate-400">{(heading.deg + 345) % 360}°</span>
        <span className="text-amber-300">{heading.cardinal} · {heading.deg}°</span>
        <span className="text-slate-400">{(heading.deg + 15) % 360}°</span>
        <span className="h-3 w-px bg-white/15" />
        <span style={{ color: scopeSpec.accentHex }}>{scopeSpec.zoomLabel}</span>
      </div>

      {/* Main Centered Optical Sight Housing & Reticle */}
      <div className="relative flex items-center justify-center">
        <ScopeGraphic
          scopeId={hud.activeScope}
          targetLocked={locked}
          headshotLocked={Boolean(hud.scopeTarget?.headshot)}
          targetDistance={hud.scopeTarget?.distance ?? null}
          sizeClass={
            hud.activeScope === 'scope_4x' ||
            hud.activeScope === 'scope_thermal' ||
            hud.activeScope === 'scope_6x' ||
            hud.activeScope === 'scope_awm'
              ? 'w-[min(86vw,480px)] h-[min(86vw,480px)]'
              : 'w-[min(78vw,400px)] h-[min(78vw,400px)]'
          }
        />

        {/* Target Name Tag inside scope when enemy is in sightline */}
        {hud.scopeTarget && (
          <div
            className={`absolute -bottom-6 left-1/2 -translate-x-1/2 rounded-md border px-2.5 py-0.5 font-mono-hud text-[10px] font-bold shadow-lg whitespace-nowrap ${
              hud.scopeTarget.headshot
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-rose-400 bg-rose-500/25 text-rose-200'
            }`}
          >
            {hud.scopeTarget.headshot ? 'MIRA NA CABEÇA · ' : 'ALVO: '}
            {hud.scopeTarget.name} ({hud.scopeTarget.distance}m)
          </div>
        )}
      </div>
    </div>
  );
}
