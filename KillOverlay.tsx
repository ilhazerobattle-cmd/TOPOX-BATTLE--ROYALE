import type { CSSProperties } from 'react';
import { Car, Coins, Crosshair, Crown, Flame, Gem, Skull } from 'lucide-react';
import {
  KILL_EFFECT_STYLES,
  type KillEffectStyle,
  type KillFeedEntry,
} from './protocol.ts';
import type { DamagePopup, LocalHudState } from './engine.ts';

type KillBannerData = NonNullable<LocalHudState['lastKillBanner']>;

export function getKillHeadline(banner: KillBannerData): {
  title: string;
  sublabel: string | null;
} {
  if (banner.multiKill >= 5) {
    return {
      title: 'EXTERMÍNIO',
      sublabel: banner.headshot ? 'ACE · CAPA LETAL' : `SEQUÊNCIA ${banner.multiKill}×`,
    };
  }
  if (banner.multiKill === 4) {
    return {
      title: 'QUADRA KILL',
      sublabel: banner.headshot ? 'CAPA QUÁDRUPLO' : 'QUATRO SEGUIDOS',
    };
  }
  if (banner.multiKill === 3) {
    return {
      title: 'ABATE TRIPLO',
      sublabel: banner.headshot ? 'TRIPLE CAPA' : 'IMPARÁVEL',
    };
  }
  if (banner.multiKill === 2) {
    return {
      title: 'ABATE DUPLO',
      sublabel: banner.headshot ? 'DOUBLE CAPA' : 'DOIS SEGUIDOS',
    };
  }
  if (banner.firstBlood) {
    return {
      title: 'PRIMEIRO ABATE',
      sublabel: banner.headshot ? 'FIRST BLOOD · CAPA' : 'FIRST BLOOD',
    };
  }
  if (banner.headshot) {
    return {
      title: 'CAPA LETAL',
      sublabel: banner.streak >= 3 ? `SEQUÊNCIA ${banner.streak}×` : 'TIRO NA CABEÇA',
    };
  }
  return {
    title: banner.streak >= 3 ? `ABATE · ${banner.streak}×` : 'ELIMINADO',
    sublabel: null,
  };
}

interface KillCrestProps {
  styleId: KillEffectStyle;
  headshot: boolean;
  multiKill: number;
  firstBlood: boolean;
  uid: string;
  size?: 'md' | 'sm';
}

export function KillCrestSvg({
  styleId,
  headshot,
  multiKill,
  firstBlood,
  uid,
  size = 'md',
}: KillCrestProps) {
  const spec = KILL_EFFECT_STYLES.find((s) => s.id === styleId) ?? KILL_EFFECT_STYLES[0];
  const accent = headshot ? spec.headshotHex : spec.primaryHex;
  const glow = headshot ? '#fecaca' : spec.secondaryHex;
  const highTier = multiKill >= 3 || firstBlood;
  const gradMain = `ff_m_${uid}`;
  const gradDark = `ff_d_${uid}`;
  const gradWing = `ff_w_${uid}`;
  const dims = size === 'sm' ? 'h-9 w-16' : 'h-16 w-32 sm:h-20 sm:w-40';

  return (
    <svg
      viewBox="0 0 200 104"
      className={`${dims} drop-shadow-[0_6px_18px_rgba(0,0,0,0.75)] overflow-visible`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradMain} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={glow} />
          <stop offset="48%" stopColor={accent} />
          <stop offset="100%" stopColor="#1e1b24" />
        </linearGradient>
        <linearGradient id={gradDark} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#262c38" />
          <stop offset="100%" stopColor="#090d14" />
        </linearGradient>
        <linearGradient id={gradWing} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={accent} stopOpacity="0.15" />
          <stop offset="55%" stopColor={accent} stopOpacity="0.92" />
          <stop offset="100%" stopColor={glow} />
        </linearGradient>
      </defs>

      {/* Left Animated Tactical Wing */}
      <g className={size === 'md' ? 'animate-kill-wing-l' : undefined}>
        {styleId === 'fenix' ? (
          <>
            <path
              d="M72 52 L14 26 L34 46 L22 50 L44 58 L32 66 L74 63 Z"
              fill={`url(#${gradWing})`}
              stroke={glow}
              strokeWidth="1.2"
            />
            <path d="M68 44 L28 20 L48 42 Z" fill={glow} opacity="0.82" />
          </>
        ) : styleId === 'cristal' ? (
          <>
            <polygon
              points="74,48 18,32 34,48 12,56 44,62 74,60"
              fill={`url(#${gradWing})`}
              stroke="#e0f2fe"
              strokeWidth="1.1"
            />
            <polygon points="70,64 34,74 58,58" fill={accent} opacity="0.7" />
          </>
        ) : (
          <>
            <path
              d="M74 44 L10 34 L28 48 L18 52 L38 60 L28 65 L74 62 Z"
              fill={`url(#${gradWing})`}
              stroke={glow}
              strokeWidth="1"
            />
            {highTier && (
              <path
                d="M72 38 L22 18 L42 38 Z"
                fill={glow}
                opacity="0.88"
              />
            )}
          </>
        )}
      </g>

      {/* Right Animated Tactical Wing (mirrored) */}
      <g className={size === 'md' ? 'animate-kill-wing-r' : undefined}>
        <g transform="translate(200,0) scale(-1,1)">
          {styleId === 'fenix' ? (
            <>
              <path
                d="M72 52 L14 26 L34 46 L22 50 L44 58 L32 66 L74 63 Z"
                fill={`url(#${gradWing})`}
                stroke={glow}
                strokeWidth="1.2"
              />
              <path d="M68 44 L28 20 L48 42 Z" fill={glow} opacity="0.82" />
            </>
          ) : styleId === 'cristal' ? (
            <>
              <polygon
                points="74,48 18,32 34,48 12,56 44,62 74,60"
                fill={`url(#${gradWing})`}
                stroke="#e0f2fe"
                strokeWidth="1.1"
              />
              <polygon points="70,64 34,74 58,58" fill={accent} opacity="0.7" />
            </>
          ) : (
            <>
              <path
                d="M74 44 L10 34 L28 48 L18 52 L38 60 L28 65 L74 62 Z"
                fill={`url(#${gradWing})`}
                stroke={glow}
                strokeWidth="1"
              />
              {highTier && (
                <path
                  d="M72 38 L22 18 L42 38 Z"
                  fill={glow}
                  opacity="0.88"
                />
              )}
            </>
          )}
        </g>
      </g>

      {/* Crossed Blades behind crest for Rubro & Headshot */}
      {(styleId === 'rubro' || headshot) && (
        <g opacity="0.92">
          <path d="M60 18 L144 88 L138 92 L54 24 Z" fill={glow} />
          <path d="M140 18 L56 88 L62 92 L146 24 Z" fill={glow} />
        </g>
      )}

      {/* Outer Armored Diamond Shield */}
      <polygon
        points="100,8 134,36 126,76 100,96 74,76 66,36"
        fill={`url(#${gradDark})`}
        stroke={`url(#${gradMain})`}
        strokeWidth="3.4"
      />
      <polygon
        points="100,15 127,39 120,72 100,88 80,72 73,39"
        fill="none"
        stroke={accent}
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Crown / Headshot Horns on top */}
      {(headshot || highTier || styleId === 'imperial') && (
        <path
          d="M84 18 L90 5 L100 13 L110 5 L116 18 Z"
          fill={headshot ? '#ff3b5c' : glow}
          stroke="#090d14"
          strokeWidth="1.4"
        />
      )}

      {/* Central Icon Motif per Style */}
      {styleId === 'cristal' ? (
        <g>
          {/* Faceted Cyber Prism Skull */}
          <polygon
            points="100,24 120,40 116,60 108,68 108,76 92,76 92,68 84,60 80,40"
            fill="#f0f9ff"
            stroke={accent}
            strokeWidth="1.8"
          />
          <polygon points="100,24 120,40 100,45" fill="#bae6fd" opacity="0.65" />
          <polygon points="86,46 97,49 94,57 85,54" fill={headshot ? '#ff1e42' : '#082f49'} />
          <polygon points="114,46 103,49 106,57 115,54" fill={headshot ? '#ff1e42' : '#082f49'} />
          <polygon points="100,56 103,63 97,63" fill="#082f49" />
          <line x1="96" y1="69" x2="96" y2="76" stroke="#082f49" strokeWidth="1.6" />
          <line x1="100" y1="69" x2="100" y2="76" stroke="#082f49" strokeWidth="1.6" />
          <line x1="104" y1="69" x2="104" y2="76" stroke="#082f49" strokeWidth="1.6" />
        </g>
      ) : styleId === 'fenix' ? (
        <g>
          {/* Armored Solar Phoenix Visor Crest */}
          <path
            d="M100 22 L119 36 L115 62 L100 79 L85 62 L81 36 Z"
            fill={`url(#${gradMain})`}
            stroke="#062019"
            strokeWidth="1.8"
          />
          <path d="M85 45 L100 54 L115 45 L112 53 L100 60 L88 53 Z" fill="#061214" />
          <path
            d="M88 47 L99 53 L89 51 Z M112 47 L101 53 L111 51 Z"
            fill={headshot ? '#ff3b5c' : '#fef08a'}
          />
          <polygon points="100,27 105,40 100,45 95,40" fill="#fef3c7" />
        </g>
      ) : (
        <g>
          {/* Classic Modified Free Fire Tactical Skull (Imperial & Rubro) */}
          {styleId === 'rubro' && (
            <>
              <path d="M81 37 Q70 25 78 16 Q79 27 87 32 Z" fill={accent} />
              <path d="M119 37 Q130 25 122 16 Q121 27 113 32 Z" fill={accent} />
            </>
          )}
          <path
            d="M100 24 C114 24 121 34 120 48 C120 55 116 61 111 64 L110 75 L90 75 L89 64 C84 61 80 55 80 48 C79 34 86 24 100 24 Z"
            fill={styleId === 'imperial' ? '#fef3c7' : '#f8fafc'}
            stroke="#090d14"
            strokeWidth="1.8"
          />
          {/* Brow tactical ridge */}
          <path
            d="M83 41 L100 47 L117 41 L115 45 L100 51 L85 45 Z"
            fill={accent}
            opacity="0.85"
          />
          {/* Fierce glowing eyes */}
          <polygon
            points="86,47 97,51 94,58 86,55"
            fill={headshot ? '#ff1e42' : '#090d14'}
          />
          <polygon
            points="114,47 103,51 106,58 114,55"
            fill={headshot ? '#ff1e42' : '#090d14'}
          />
          <circle cx="91.5" cy="52.5" r={headshot ? 2.2 : 1.5} fill={headshot ? '#fff1f2' : accent} />
          <circle cx="108.5" cy="52.5" r={headshot ? 2.2 : 1.5} fill={headshot ? '#fff1f2' : accent} />
          {/* Nose & jaw teeth */}
          <polygon points="100,56 103.5,63 96.5,63" fill="#090d14" />
          <line x1="95" y1="68" x2="95" y2="75" stroke="#090d14" strokeWidth="1.8" />
          <line x1="100" y1="67" x2="100" y2="75" stroke="#090d14" strokeWidth="1.8" />
          <line x1="105" y1="68" x2="105" y2="75" stroke="#090d14" strokeWidth="1.8" />
        </g>
      )}

      {/* Headshot reticle diamond flash directly over brow */}
      {headshot && (
        <g stroke="#fff1f2" strokeWidth="1.6" opacity="0.95">
          <line x1="100" y1="20" x2="100" y2="27" />
          <line x1="100" y1="35" x2="100" y2="41" />
          <line x1="90" y1="31" x2="96" y2="31" />
          <line x1="104" y1="31" x2="110" y2="31" />
          <circle cx="100" cy="31" r="2.2" fill="#ff1e42" stroke="none" />
        </g>
      )}
    </svg>
  );
}

const SHARD_ANGLES = [0, 38, 76, 114, 152, 190, 228, 266, 304, 336];

interface KillEmblemBannerProps {
  banner: KillBannerData;
  styleId: KillEffectStyle;
}

export function KillEmblemBanner({ banner, styleId }: KillEmblemBannerProps) {
  const spec = KILL_EFFECT_STYLES.find((s) => s.id === styleId) ?? KILL_EFFECT_STYLES[0];
  const accent = banner.headshot ? spec.headshotHex : spec.primaryHex;
  const secondary = banner.headshot ? '#fecaca' : spec.secondaryHex;
  const { title, sublabel } = getKillHeadline(banner);
  const tallyCount = Math.max(1, Math.min(5, banner.multiKill > 1 ? banner.multiKill : banner.totalKills));
  const shardCount = banner.headshot || banner.multiKill >= 2 ? SHARD_ANGLES.length : 6;

  return (
    <>
      {/* Brief luminous perimeter flash on elimination */}
      <div
        key={`edge_${banner.id}`}
        className="pointer-events-none fixed inset-0 z-20 animate-kill-edge"
        style={{
          boxShadow: `inset 0 0 ${banner.headshot ? 90 : 58}px ${accent}55`,
        }}
      />

      {/* Centered Free Fire-style Modified Elimination Crest */}
      <div
        key={banner.id}
        className="pointer-events-none absolute left-1/2 top-[22%] sm:top-[20%] -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center select-none"
      >
        {/* Crest & Impact Burst Stage */}
        <div className="relative flex items-center justify-center">
          {/* Soft ambient halo */}
          <div
            className="absolute h-20 w-20 sm:h-24 sm:w-24 rounded-full blur-xl opacity-55"
            style={{ background: `radial-gradient(circle, ${accent}, transparent 72%)` }}
          />

          {/* Expanding diamond shockwave */}
          <div
            className="animate-kill-ring absolute h-12 w-12 sm:h-14 sm:w-14 border-2"
            style={{ borderColor: secondary }}
          />

          {/* Radiating spark shards */}
          {SHARD_ANGLES.slice(0, shardCount).map((angle, i) => (
            <span
              key={angle}
              className="animate-kill-shard absolute h-3.5 w-0.5 rounded-full"
              style={
                {
                  backgroundColor: i % 2 === 0 ? secondary : accent,
                  '--shard-angle': `${angle}deg`,
                  '--shard-dist': `${(banner.headshot ? 58 : 44) + (i % 3) * 10}px`,
                } as CSSProperties
              }
            />
          ))}

          {/* Winged Emblem SVG */}
          <div className="animate-kill-emblem relative z-10">
            <KillCrestSvg
              styleId={styleId}
              headshot={banner.headshot}
              multiKill={banner.multiKill}
              firstBlood={banner.firstBlood}
              uid={banner.id.replace(/[^a-zA-Z0-9]/g, '')}
            />
          </div>
        </div>

        {/* Angled Obsidian & Metallic Trophy Ribbon */}
        <div className="animate-kill-ribbon relative -mt-2 flex flex-col items-center">
          {/* Metallic accent outer bevel */}
          <div
            className="clip-ff-ribbon p-[1.5px] shadow-[0_8px_24px_rgba(0,0,0,0.75)]"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${accent} 18%, ${secondary} 50%, ${accent} 82%, transparent 100%)`,
            }}
          >
            <div className="clip-ff-ribbon relative overflow-hidden bg-[#090d14]/94 px-7 sm:px-9 py-1 sm:py-1.5 text-center">
              {/* Diagonal metallic gleam */}
              <div
                className="animate-kill-shine pointer-events-none absolute inset-y-0 left-0 w-14 opacity-0"
                style={{
                  background: `linear-gradient(90deg, transparent, ${secondary}66, transparent)`,
                }}
              />

              <div className="relative z-10 flex items-center justify-center gap-1.5">
                {banner.firstBlood && (
                  <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                )}
                <span
                  className="font-display text-xs sm:text-sm font-extrabold tracking-[0.14em] drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]"
                  style={{ color: secondary }}
                >
                  {title}
                </span>
                {sublabel && (
                  <>
                    <span className="text-white/35 text-[10px]" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className="font-display text-[10px] sm:text-[11px] font-bold tracking-wider"
                      style={{ color: accent }}
                    >
                      {sublabel}
                    </span>
                  </>
                )}
              </div>

              {/* Clean unboxed metadata row */}
              <div className="relative z-10 mt-0.5 flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] text-slate-200 whitespace-nowrap">
                <span className="font-semibold text-white max-w-[110px] truncate">
                  {banner.victimName}
                </span>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-300">{banner.weaponName}</span>
                {banner.distance > 0 && (
                  <>
                    <span className="text-white/30" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-hud text-slate-400">{banner.distance}m</span>
                  </>
                )}
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono-hud font-bold text-amber-300">
                  <Coins className="h-2.5 w-2.5" />+{banner.coinsEarned}
                </span>
                {banner.crystalsEarned > 0 && (
                  <span className="inline-flex items-center gap-0.5 font-mono-hud font-bold text-cyan-300">
                    <Gem className="h-2.5 w-2.5" />+{banner.crystalsEarned}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Combo / Kill Count Tally Diamonds */}
          <div className="mt-1 flex items-center gap-1.5">
            {Array.from({ length: tallyCount }).map((_, idx) => (
              <span
                key={idx}
                className="h-1.5 w-1.5 rotate-45 shadow"
                style={{
                  backgroundColor: idx === tallyCount - 1 ? secondary : accent,
                  boxShadow: `0 0 8px ${accent}`,
                }}
              />
            ))}
            {banner.totalKills > 5 && (
              <span
                className="ml-0.5 font-mono-hud text-[9px] font-bold"
                style={{ color: secondary }}
              >
                {banner.totalKills} ABATES
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export function FloatingDamageNumbers({ popups }: { popups: DamagePopup[] }) {
  if (popups.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {popups.map((p) => {
        const isCrit = p.headshot;
        const textColor = isCrit
          ? '#ff2d4f'
          : p.shieldBreak
          ? '#38bdf8'
          : p.armorHit
          ? '#fde047'
          : '#ffffff';
        const strokeColor = isCrit ? 'rgba(40,0,10,0.95)' : 'rgba(8,12,18,0.92)';

        return (
          <div
            key={p.id}
            className={`absolute flex flex-col items-center leading-none ${
              isCrit ? 'animate-dmg-crit' : 'animate-dmg-float'
            }`}
            style={
              {
                left: `${p.sx}%`,
                top: `${p.sy}%`,
                '--dx': `${p.dx}px`,
              } as CSSProperties
            }
          >
            <span
              className={`font-display font-extrabold tabular-nums tracking-tight ${
                isCrit
                  ? 'text-xl sm:text-2xl'
                  : p.killed
                  ? 'text-base sm:text-lg'
                  : 'text-sm sm:text-base'
              }`}
              style={{
                color: textColor,
                textShadow: `0 2px 0 ${strokeColor}, -1px -1px 0 ${strokeColor}, 1px -1px 0 ${strokeColor}, 0 0 ${
                  isCrit ? 12 : 6
                }px ${isCrit ? 'rgba(255,30,66,0.7)' : 'rgba(0,0,0,0.65)'}`,
              }}
            >
              {p.amount}
            </span>
            {p.shieldBreak && (
              <span className="font-display text-[8px] font-extrabold tracking-widest text-sky-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                ESCUDO!
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface CrosshairHitmarkerProps {
  killed: boolean;
  headshot: boolean;
  shieldBreak: boolean;
}

export function CrosshairHitmarker({
  killed,
  headshot,
  shieldBreak,
}: CrosshairHitmarkerProps) {
  const color = headshot
    ? '#ff2d4f'
    : killed
    ? '#f43f5e'
    : shieldBreak
    ? '#38bdf8'
    : '#f8fafc';
  const spread = killed ? 10 : headshot ? 9 : 7;
  const len = killed || headshot ? 9 : 6;
  const thickness = headshot || killed ? 2.5 : 2;

  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      {[45, 135, 225, 315].map((deg) => (
        <span
          key={deg}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: `${thickness}px`,
            height: `${len}px`,
            backgroundColor: color,
            boxShadow: `0 0 6px ${color}`,
            transform: `translate(-50%, -50%) rotate(${deg}deg) translateY(-${spread}px)`,
          }}
        />
      ))}
      {killed && (
        <span
          className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 border"
          style={{ borderColor: headshot ? '#fecaca' : '#fde68a' }}
        />
      )}
    </div>
  );
}

function weaponFeedIcon(weapon: string, headshot?: boolean) {
  const lower = weapon.toLowerCase();
  if (headshot) {
    return <Skull className="h-3 w-3 shrink-0 text-rose-400" />;
  }
  if (lower.includes('granada') || lower.includes('frag') || lower.includes('artilharia')) {
    return <Flame className="h-3 w-3 shrink-0 text-orange-400" />;
  }
  if (
    lower.includes('jipe') ||
    lower.includes('buggy') ||
    lower.includes('moto') ||
    lower.includes('carro') ||
    lower.includes('blindado') ||
    lower.includes('esportivo') ||
    lower.includes('suv')
  ) {
    return <Car className="h-3 w-3 shrink-0 text-amber-300" />;
  }
  return <Crosshair className="h-3 w-3 shrink-0 text-slate-300" />;
}

interface StylizedKillFeedProps {
  entries: KillFeedEntry[];
  localPlayerName: string;
}

export function StylizedKillFeed({ entries, localPlayerName }: StylizedKillFeedProps) {
  if (entries.length === 0) return null;
  const visible = entries.slice(0, 3);

  return (
    <div className="flex flex-col items-end gap-1.5">
      {visible.map((kf) => {
        const isLocalKiller =
          Boolean(localPlayerName) && kf.killer.toLowerCase() === localPlayerName.toLowerCase();
        const isLocalVictim =
          Boolean(localPlayerName) && kf.victim.toLowerCase() === localPlayerName.toLowerCase();
        const shortWeapon = kf.weapon.split(' ')[0];

        const bgClass = isLocalKiller
          ? 'bg-gradient-to-r from-[#0b0f14]/92 via-amber-950/88 to-[#0b0f14]/92 border-amber-400/70'
          : isLocalVictim
          ? 'bg-gradient-to-r from-[#0b0f14]/92 via-rose-950/90 to-[#0b0f14]/92 border-rose-400/75'
          : kf.headshot
          ? 'bg-[#0b0f14]/86 border-rose-500/45'
          : 'bg-[#0b0f14]/80 border-white/12';

        return (
          <div
            key={kf.id}
            className={`animate-killfeed-in clip-ff-feed flex items-center gap-1.5 border px-3 py-0.5 text-[10px] shadow-md backdrop-blur-[2px] ${bgClass}`}
          >
            {kf.firstBlood && (
              <Crown className="h-2.5 w-2.5 shrink-0 text-amber-300" aria-label="Primeiro abate" />
            )}
            <span
              className={`font-semibold max-w-[76px] sm:max-w-[96px] truncate ${
                isLocalKiller ? 'text-amber-300' : 'text-slate-100'
              }`}
            >
              {kf.killer}
            </span>

            <span className="inline-flex items-center gap-1 text-[9px] text-slate-400">
              {weaponFeedIcon(kf.weapon, kf.headshot)}
              <span className="hidden sm:inline font-mono-hud">{shortWeapon}</span>
              {kf.headshot && (
                <span className="font-display font-extrabold text-rose-400 tracking-wide">
                  CAPA
                </span>
              )}
              {kf.multiKill && kf.multiKill >= 2 && (
                <span className="font-mono-hud font-bold text-amber-300">
                  {kf.multiKill}×
                </span>
              )}
            </span>

            <span
              className={`font-semibold max-w-[76px] sm:max-w-[96px] truncate ${
                isLocalVictim ? 'text-rose-300' : 'text-rose-200/90'
              }`}
            >
              {kf.victim}
            </span>

            {typeof kf.distance === 'number' && kf.distance > 0 && (
              <span className="hidden sm:inline font-mono-hud text-[9px] text-slate-500">
                {kf.distance}m
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
