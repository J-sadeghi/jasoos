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

const LAST_ROUND = 0.5; // a spy of the last round has half the normal chance
const PER_EXTRA = 0.6; // chance × 0.6 for every time someone was a spy more often than average

/** How often each of these players was a spy tonight. Somebody new starts at the average of the others. */
function spyCounts(keys, memory) {
  const known = keys.map((k) => memory?.counts?.[k]).map((c) => (Number.isFinite(c) && c >= 0 ? c : null));
  const seen = known.filter((c) => c != null);
  const average = seen.length ? seen.reduce((a, b) => a + b, 0) / seen.length : 0;
  return { counts: known.map((c) => c ?? average), average };
}

/**
 * Pick `count` spies: random, but gently balanced. Players who were a spy at or below the average all have the
 * same chance, so there is no "turn" to guess, and nobody is ever at 0 %.
 * memory = { counts: { key: times }, last: [keys] }; without it everyone is equally likely.
 */
export function pickSpies(keys, count, memory = {}, rng = secureRandom) {
  const { counts, average } = spyCounts(keys, memory);
  const last = Array.isArray(memory?.last) ? memory.last : [];
  const left = keys.map((k, i) => ({
    i, w: (last.includes(k) ? LAST_ROUND : 1) * PER_EXTRA ** Math.max(0, counts[i] - average),
  }));
  const out = [];
  while (out.length < count && left.length) {
    let r = rng() * left.reduce((s, x) => s + x.w, 0);
    let j = left.findIndex((x) => (r -= x.w) < 0);
    if (j < 0) j = left.length - 1;
    out.push(left.splice(j, 1)[0].i);
  }
  return out;
}

/** Memory after a round. A round where everybody (or nobody) is a spy says nothing about fairness. */
export function rememberSpies(keys, spies, memory = {}) {
  if (!spies.length || spies.length === keys.length) return memory;
  const { counts } = spyCounts(keys, memory);
  const out = { ...memory?.counts };
  keys.forEach((k, i) => { out[k] = counts[i] + (spies.includes(i) ? 1 : 0); });
  return { counts: out, last: spies.map((i) => keys[i]) };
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
