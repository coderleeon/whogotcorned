// Passport stamps: every country you beat gets one, saved in localStorage.

export const PASSPORT_KEY = 'whogotcorned.passport.v1';

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isStamp(value) {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    typeof value.code === 'string' &&
    typeof value.name === 'string'
  );
}

export function loadPassport(storage = browserStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(PASSPORT_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isStamp) : [];
  } catch {
    return [];
  }
}

export function savePassport(stamps, storage = browserStorage()) {
  if (!storage) return stamps;
  try {
    storage.setItem(PASSPORT_KEY, JSON.stringify(stamps));
  } catch {
    // storage can be full or blocked; the match still works.
  }
  return stamps;
}

export function recordMatch(match, storage = browserStorage()) {
  const stamps = loadPassport(storage);

  if (!match?.won) {
    return { stamps, isNew: false, count: stamps.length, stamp: null };
  }

  const { country } = match;
  const existing = stamps.find((stamp) => stamp.code === country.code);
  const stamp = {
    code: country.code,
    name: country.name,
    wins: (existing?.wins ?? 0) + 1,
    bestMargin: Math.max(existing?.bestMargin ?? 0, match.you - match.them),
    lastScore: { you: match.you, them: match.them },
    lastPlayed: Date.now(),
  };

  const next = existing
    ? stamps.map((entry) => (entry.code === country.code ? stamp : entry))
    : [...stamps, stamp];

  savePassport(next, storage);
  return { stamps: next, isNew: !existing, count: next.length, stamp };
}
