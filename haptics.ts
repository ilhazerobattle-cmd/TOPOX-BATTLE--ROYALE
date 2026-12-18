const VIBRATION_STORAGE_KEY = 'apex_drop_br_vibration_v1';

function readInitialVibrationEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(VIBRATION_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

class TacticalHaptics {
  private enabled: boolean = readInitialVibrationEnabled();
  private lastDamageAt = 0;
  private lastSeverity = 0;

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(VIBRATION_STORAGE_KEY, enabled ? '1' : '0');
      }
    } catch {
      // Ignore storage quota errors
    }
    if (!enabled) {
      this.cancel();
    } else {
      this.vibrateSafe(35);
    }
  }

  public triggerDamage(amount: number, opts?: { fatal?: boolean }): void {
    if (!this.enabled || !this.isSupported()) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const fatal = Boolean(opts?.fatal);
    const dmg = Number.isFinite(amount) ? Math.max(1, amount) : 10;

    // Severity tiers: 1 = light/zone tick, 2 = medium bullet hit, 3 = heavy hit, 4 = fatal hit
    const severity = fatal ? 4 : dmg >= 30 ? 3 : dmg >= 10 ? 2 : 1;
    const elapsed = now - this.lastDamageAt;

    // Avoid rapid motor choking on multi-pellet shotgun / rapid fire unless stronger impact arrives
    const cooldownMs = severity === 1 ? 260 : 120;
    if (elapsed < cooldownMs && severity <= this.lastSeverity) {
      return;
    }

    this.lastDamageAt = now;
    this.lastSeverity = severity;

    let pattern: number | number[];
    if (severity === 4) {
      pattern = [170, 45, 115];
    } else if (severity === 3) {
      pattern = [115, 35, 75];
    } else if (severity === 2) {
      pattern = [65, 25, 40];
    } else {
      pattern = [38];
    }

    this.vibrateSafe(pattern);
  }

  public cancel(): void {
    if (!this.isSupported()) return;
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore vibration API restrictions
    }
  }

  private vibrateSafe(pattern: number | number[]): void {
    if (!this.isSupported()) return;
    try {
      if (
        typeof navigator !== 'undefined' &&
        'userActivation' in navigator &&
        navigator.userActivation &&
        !navigator.userActivation.hasBeenActive
      ) {
        return;
      }
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration API errors on restricted browsers/iframes
    }
  }
}

export const tacticalHaptics = new TacticalHaptics();
