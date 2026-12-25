// Fair random selection: remembers recent rounds so the same spy / word does not keep coming back.

/** Uniform random number in [0, 1) from the device's strong random source. */
export function secureRandom() {
  try {
    const a = new Uint32Array(1);
    globalThis.crypto.getRandomValues(a);
    return a[0] / 4294967296;
  } catch { return Math.random(); }
}

/** A named player keeps their history even if the seating order changes. */
export const playerKeys = (n, names = []) => {
  const seen = new Set();
  return Array.from({ length: n }, (_, i) => {
    const name = (names[i] || '').trim().toLowerCase();
    const key = name && !seen.has(`n:${name}`) ? `n:${name}` : `#${i}`;
    seen.add(key);
    return key;
  });
};

const EXPONENT = 1.5;

/**
 * Pick `count` spies. gaps[key] = rounds since that player was last a spy (1 = last round).
 * The longer someone has waited, the likelier they are. Nobody is ever at 0 %, so knowing who
 * was the spy last round never proves anything. With no history everyone is equally likely.
 */
export function pickSpies(keys, count, gaps = {}, rng = secureRandom) {
  const cap = keys.length + 1;
  const left = keys.map((k, i) => ({ i, w: Math.min(gaps[k] ?? cap, cap) ** EXPONENT }));
  const out = [];
  while (out.length < count && left.length) {
    let r = rng() * left.reduce((s, x) => s + x.w, 0);
    let j = left.findIndex((x) => (r -= x.w) < 0);
    if (j < 0) j = left.length - 1;
    out.push(left.splice(j, 1)[0].i);
  }
  return out;
}

/** History after a round. A round where everybody (or nobody) is a spy says nothing about fairness. */
export function nextGaps(keys, spies, gaps = {}) {
  if (!spies.length || spies.length === keys.length) return gaps;
  const out = { ...gaps };
  keys.forEach((k, i) => {
    if (spies.includes(i)) out[k] = 1;
    else if (k in out) out[k] += 1;
  });
  return out;
}

/**
 * Pick a word that has not been used yet. Category first (never the same one twice in a row when
 * there is a choice), then a word. When every selected word was used, the oldest become available again.
 * cats = [{ name, words }], used = words already played, oldest first.
 */
export function pickFreshWord(cats, used = [], lastCat = null, rng = secureRandom) {
  const any = (list) => list[Math.floor(rng() * list.length)];
  const pool = new Set(cats.flatMap((c) => c.words));
  let history = used;
  if ([...pool].every((w) => history.includes(w))) {
    const inPool = history.filter((w) => pool.has(w));
    const keep = new Set(inPool.slice(inPool.length - Math.floor(pool.size / 3)));
    history = history.filter((w) => !pool.has(w) || keep.has(w));
  }
  const taken = new Set(history);
  const open = cats
    .map((c) => ({ name: c.name, words: c.words.filter((w) => !taken.has(w)) }))
    .filter((c) => c.words.length);
  const other = open.filter((c) => c.name !== lastCat);
  const cat = any(other.length ? other : open);
  const word = any(cat.words);
  return { word, cat: cat.name, used: [...history, word] };
}
