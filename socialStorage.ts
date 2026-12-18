export interface FriendEntry {
  uid: string;
  name: string;
  addedAt: number;
}

export interface LocalSocialProfile {
  uid: string;
  friends: FriendEntry[];
}

const SOCIAL_STORAGE_KEY = 'apex_drop_br_social_v1';

function generatePlayerUid(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'OP-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function sanitizeUid(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16);
}

export function loadSocialProfile(): LocalSocialProfile {
  try {
    const raw = localStorage.getItem(SOCIAL_STORAGE_KEY);
    if (!raw) {
      const fresh: LocalSocialProfile = { uid: generatePlayerUid(), friends: [] };
      saveSocialProfile(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<LocalSocialProfile>;
    const uid =
      typeof parsed.uid === 'string' && sanitizeUid(parsed.uid).length >= 4
        ? sanitizeUid(parsed.uid)
        : generatePlayerUid();
    const friends: FriendEntry[] = Array.isArray(parsed.friends)
      ? parsed.friends
          .filter(
            (f): f is FriendEntry =>
              Boolean(f) &&
              typeof f.uid === 'string' &&
              sanitizeUid(f.uid).length >= 4 &&
              typeof f.name === 'string'
          )
          .map((f) => ({
            uid: sanitizeUid(f.uid),
            name: f.name.trim().slice(0, 18) || sanitizeUid(f.uid),
            addedAt: typeof f.addedAt === 'number' ? f.addedAt : Date.now(),
          }))
      : [];
    const profile = { uid, friends };
    saveSocialProfile(profile);
    return profile;
  } catch {
    return { uid: generatePlayerUid(), friends: [] };
  }
}

export function saveSocialProfile(profile: LocalSocialProfile): void {
  try {
    localStorage.setItem(SOCIAL_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
