// Sistema de nick travado (2026-12-09) — pesquisado no GitHub antes de implantar:
// Free Fire e Mobile Legends usam o mesmo padrão: a primeira troca de nome é
// GRÁTIS e as próximas custam diamantes (Free Fire: 390 diamantes ou cartão de
// troca de nome; Mobile Legends: 1ª grátis, depois cartão de 299 diamantes).
// Aqui no TOPOX: 1ª vez GRÁTIS, depois cada troca custa 99 Rubis
// (os Dimas, a moeda premium do jogo). O nick trava com cadeado — ninguém
// fica trocando de graça. Padrão só; nenhuma arte ou marca de outro jogo.
export const NICK_CHANGE_COST = 99; // Rubis (Dimas) por troca de nick após a 1ª vez grátis
export const NICK_MIN_LENGTH = 3;
export const NICK_MAX_LENGTH = 16;

const NICK_STORAGE_KEY = 'apex_drop_br_nick_v1';

export interface NickState {
  /** Nick atual. '' = o jogador ainda nunca definiu o nick. */
  nick: string;
  /** Quando o nick foi definido pela 1ª vez (ms). 0 = nunca. */
  setAt: number;
  /** Quantas vezes o nick já foi definido/trocado. 0 = 1ª vez ainda grátis. */
  changes: number;
}

export type NickChangeError = 'invalido' | 'mesmo' | 'sem-saldo';

export interface NickChangeResult {
  ok: boolean;
  /** Novo estado (só muda quando ok). */
  state: NickState;
  /** Rubis cobrados nesta troca: 0 na 1ª vez grátis ou quando é o mesmo nick. */
  charged: number;
  /** Motivo da recusa, quando ok === false. */
  error?: NickChangeError;
  /** Rubis que faltam, quando error === 'sem-saldo'. */
  missing?: number;
}

const EMPTY_NICK_STATE: NickState = { nick: '', setAt: 0, changes: 0 };

/** O nick já foi definido pelo menos uma vez? Se sim, ele está travado. */
export function isNickLocked(state: NickState): boolean {
  return state.changes > 0 && state.nick.length > 0;
}

/** Preço da próxima troca: 0 na 1ª vez, NICK_CHANGE_COST depois. */
export function nickChangePrice(state: NickState): number {
  return isNickLocked(state) ? NICK_CHANGE_COST : 0;
}

export function validateNick(raw: string): { ok: true; nick: string } | { ok: false; error: 'invalido' } {
  const nick = raw.trim();
  if (
    nick.length < NICK_MIN_LENGTH ||
    nick.length > NICK_MAX_LENGTH ||
    !/^[A-Za-z0-9_]+$/.test(nick)
  ) {
    return { ok: false, error: 'invalido' };
  }
  return { ok: true, nick };
}

export function loadNickState(): NickState {
  try {
    const raw = localStorage.getItem(NICK_STORAGE_KEY);
    if (!raw) return { ...EMPTY_NICK_STATE };
    const parsed = JSON.parse(raw) as Partial<NickState>;
    const nick = typeof parsed.nick === 'string' ? parsed.nick.trim() : '';
    const valid = validateNick(nick);
    const changes =
      typeof parsed.changes === 'number' && Number.isFinite(parsed.changes)
        ? Math.max(0, Math.floor(parsed.changes))
        : 0;
    // Estado inconsistente (diz que trocou mas não tem nick): volta para "nunca definiu".
    if (!valid.ok) return { ...EMPTY_NICK_STATE };
    return {
      nick: valid.nick,
      setAt: typeof parsed.setAt === 'number' ? parsed.setAt : 0,
      changes,
    };
  } catch {
    return { ...EMPTY_NICK_STATE };
  }
}

export function saveNickState(state: NickState): void {
  try {
    localStorage.setItem(NICK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignora erro de quota do navegador.
  }
}

/**
 * Regra pura da troca de nick (sem tocar em React nem em saldo):
 * - nick inválido -> recusa, sem cobrar;
 * - mesmo nick do atual -> aceita sem cobrar e sem contar como troca;
 * - 1ª vez (nunca definiu) -> grátis;
 * - depois -> custa NICK_CHANGE_COST Rubis; sem saldo, recusa sem cobrar.
 * Quem chama aplica o desconto de `charged` no saldo quando ok === true.
 */
export function applyNickChange(
  state: NickState,
  rawNick: string,
  crystals: number
): NickChangeResult {
  const valid = validateNick(rawNick);
  if (!valid.ok) return { ok: false, state, charged: 0, error: 'invalido' };
  const nick = valid.nick;
  if (nick === state.nick && state.nick.length > 0) {
    return { ok: true, state, charged: 0 };
  }
  const price = nickChangePrice(state);
  if (price > 0 && crystals < price) {
    return { ok: false, state, charged: 0, error: 'sem-saldo', missing: price - crystals };
  }
  const next: NickState = {
    nick,
    setAt: state.setAt || Date.now(),
    changes: state.changes + 1,
  };
  return { ok: true, state: next, charged: price };
}
