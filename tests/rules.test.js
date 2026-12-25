import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planSpecials, dealRoles as dealWith, resolveVote, resolveGuess,
  resultTextKey, isBlind, NO_SPY, SPECIALS,
} from '../src/game/rules.js';
import { playerKeys, pickSpies, rememberSpies, pickFreshWord } from '../src/game/picker.js';
import { dealRound } from '../src/game/deal.js';
import { restore } from '../src/game/resume.js';
import { DEFAULT_SETTINGS } from '../src/game/settings.js';
import fa from '../src/i18n/fa.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };

const ALL_ON = { detective: true, saboteur: true, sheriff: true, joker: true };
const NONE_ON = { detective: false, saboteur: false, sheriff: false, joker: false };
const dealRoles = (n, s, on) => dealWith(n, pickSpies(playerKeys(n), s), on);
const count = (roles, r) => roles.filter((x) => x === r).length;

// ---------- dealing ----------
test('every player count / spy count / role combination deals correctly', () => {
  for (let n = 3; n <= 12; n++) {
    for (let s = 0; s <= n; s++) {
      for (let mask = 0; mask < 16; mask++) {
        const on = Object.fromEntries(SPECIALS.map((k, i) => [k, !!(mask & (1 << i))]));
        const roles = dealRoles(n, s, on);
        const { used, skipped } = planSpecials(n, s, on);
        assert.equal(roles.length, n);
        assert.equal(count(roles, 'spy'), s, 'exact spy count');
        for (const k of used) assert.equal(count(roles, k), 1);
        for (const k of skipped) assert.equal(count(roles, k), 0);
        // specials keep at least 2 citizens; skipped ones are always the tail of the order
        if (used.length) assert.ok(count(roles, 'citizen') >= 2);
        const enabled = SPECIALS.filter((k) => on[k]);
        assert.deepEqual([...used, ...skipped], enabled);
        assert.equal(count(roles, 'citizen'), n - s - used.length);
      }
    }
  }
});

test('special role order and skipping', () => {
  assert.deepEqual(planSpecials(6, 1, ALL_ON), { used: ['detective', 'saboteur', 'sheriff'], skipped: ['joker'] });
  assert.deepEqual(planSpecials(5, 2, ALL_ON), { used: ['detective'], skipped: ['saboteur', 'sheriff', 'joker'] });
  assert.deepEqual(planSpecials(3, 1, ALL_ON), { used: [], skipped: SPECIALS });
  assert.deepEqual(planSpecials(12, 0, ALL_ON), { used: SPECIALS, skipped: [] });
  assert.deepEqual(planSpecials(6, 6, ALL_ON), { used: [], skipped: SPECIALS });
  // default setup: 6 players, 1 spy, detective + saboteur
  assert.deepEqual(planSpecials(6, 1, { ...NONE_ON, detective: true, saboteur: true }), { used: ['detective', 'saboteur'], skipped: [] });
});

test('0 spies and all spies', () => {
  assert.equal(count(dealRoles(6, 0, NONE_ON), 'spy'), 0);
  assert.deepEqual(dealRoles(7, 7, ALL_ON), Array(7).fill('spy'));
});

test('shuffle actually varies the spy position', () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(dealRoles(6, 1, NONE_ON).indexOf('spy'));
  assert.equal(seen.size, 6);
});

// ---------- word visibility ----------
test('who sees the word', () => {
  assert.equal(isBlind('spy', true), true);
  assert.equal(isBlind('joker', false), true);
  assert.equal(isBlind('joker', true), false);
  for (const r of ['citizen', 'detective', 'saboteur', 'sheriff']) assert.equal(isBlind(r, false), false);
});

// ---------- fair spies ----------
// Plays many evenings; `guess` = how often a perfect guesser who knows all past spies would be right.
function evenings(n, spies = 1, E = 5000, rounds = 10) {
  const keys = playerKeys(n); let four = 0; let again = 0; let next = 0; let cover = 0; let guess = 0; let total = 0;
  const share = Array(n).fill(0);
  for (let e = 0; e < E; e++) {
    let mem = {}; const seq = []; const times = Array(n).fill(0);
    for (let r = 0; r < rounds; r++) {
      const chosen = pickSpies(keys, spies, mem);
      const s = chosen[0];
      if (r) {
        const w = keys.map((k) => (mem.last.includes(k) ? 0.5 : 1) * 0.6 ** Math.max(0, mem.counts[k] - (r * spies) / n));
        guess += Math.max(...w) / w.reduce((a, b) => a + b, 0);
        total++; again += s === seq[r - 1]; next += s === (seq[r - 1] + 1) % n;
      }
      chosen.forEach((i) => { share[i]++; times[i]++; });
      seq.push(s); mem = rememberSpies(keys, chosen, mem);
    }
    four += Math.max(...times) >= 4; cover += new Set(seq.slice(0, n)).size === n;
  }
  return { four: four / E, cover: cover / E, again: again / total, next: next / total, guess: guess / total, share: share.map((c) => c / (E * rounds * spies)) };
}
test('spies: hard to guess, no turn-taking, and still fair over an evening', () => {
  for (const [n, limits] of [[4, { guess: 0.35, cover: 0.24, four: 0.6 }], [6, { guess: 0.22, cover: 0.06, four: 0.16 }], [8, { guess: 0.165, cover: 0.03, four: 0.06 }]]) {
    const x = evenings(n);
    for (const k of Object.keys(limits)) assert.ok(x[k] < limits[k], `${n} players ${k} ${x[k]}`);
    assert.ok(x.again > 0.02 && x.again < 0.7 / n, `${n} players same again ${x.again}`);
    assert.ok(x.next < 1.3 / n, `${n} players next seat ${x.next}`);
    x.share.forEach((c) => assert.ok(Math.abs(c - 1 / n) < 0.012, `${n} players share ${x.share}`));
  }
  evenings(6, 2).share.forEach((c) => assert.ok(Math.abs(c - 1 / 6) < 0.012));
});
test('a player who joins later is neither favoured nor spared', () => {
  const mem = { counts: { '#0': 2, '#1': 2, '#2': 2 }, last: [] }; let hits = 0;
  for (let i = 0; i < 20000; i++) hits += pickSpies(playerKeys(4), 1, mem)[0] === 3;
  assert.ok(Math.abs(hits / 20000 - 0.25) < 0.015, `${hits / 20000}`);
  for (const bad of [null, 5, { counts: 3, last: 'x' }, { counts: { '#0': 'x', '#1': -4 } }]) assert.equal(pickSpies(playerKeys(4), 2, bad ?? undefined).length, 2);
});
test('without history every player is equally likely', () => {
  const c = Array(6).fill(0);
  for (let i = 0; i < 30000; i++) c[pickSpies(playerKeys(6), 1)[0]]++;
  c.forEach((x) => assert.ok(Math.abs(x / 30000 - 1 / 6) < 0.015));
});
test('spies are always distinct; names follow the player; duplicate names stay separate', () => {
  for (let n = 3; n <= 12; n++) for (let s = 0; s <= n; s++) assert.equal(new Set(pickSpies(playerKeys(n), s)).size, s);
  assert.deepEqual(playerKeys(3, ['Ali', '', 'ali ']), ['n:ali', '#1', '#2']);
  assert.deepEqual(rememberSpies(['a', 'b', 'c'], [0], { counts: { a: 1, b: 0, c: 2, gone: 5 }, last: ['c'] }), { counts: { a: 2, b: 0, c: 2, gone: 5 }, last: ['a'] });
  const m = { counts: { a: 1 }, last: ['a'] };
  assert.equal(rememberSpies(['a', 'b'], [], m), m);
  assert.equal(rememberSpies(['a', 'b'], [0, 1], m), m);
});

// ---------- fresh words ----------
test('no word repeats until all are used, then never one from the last third', () => {
  for (const L of [fa, en]) for (const cats of [[L.cats[0]], L.cats.slice(0, 3), L.cats]) {
    const all = new Set(cats.flatMap((c) => c.words));
    let used = []; let cat = null; const played = [];
    for (let i = 0; i < all.size * 2; i++) {
      const p = pickFreshWord(cats, used, cat);
      assert.ok(all.has(p.word));
      ({ used, cat } = p); played.push(p.word);
    }
    assert.equal(new Set(played.slice(0, all.size)).size, all.size);
    const gap = Math.floor(all.size / 3);
    played.forEach((w, i) => assert.ok(!played.slice(Math.max(0, i - gap), i).includes(w)));
    assert.ok(used.length <= all.size + 1);
  }
});
test('category changes every round while others have unused words', () => {
  let used = []; let cat = null;
  for (let i = 0; i < 200; i++) {
    const p = pickFreshWord(en.cats, used, cat);
    assert.notEqual(p.cat, cat);
    ({ used, cat } = p);
  }
});
test('word lists: 40+ per category, no duplicates anywhere', () => {
  for (const L of [fa, en]) {
    const all = L.cats.flatMap((c) => { assert.ok(c.words.length >= 40, c.name); return c.words; });
    assert.equal(new Set(all.map((w) => w.trim().toLowerCase())).size, all.length);
    assert.ok(all.every((w) => w && w === w.trim()));
  }
});

// ---------- dealing with saved history ----------
test('dealRound: history per language, spy memory resets after 12 h, broken history is ignored', () => {
  const hour = 3600e3; const now = 1e12;
  const a = dealRound(DEFAULT_SETTINGS, 'fa', [fa.cats[0]], null, now);
  assert.equal(a.roles.filter((r) => r === 'spy').length, 1);
  assert.deepEqual(a.history.words.fa.used, [a.word]);
  const b = dealRound(DEFAULT_SETTINGS, 'en', [en.cats[0]], a.history, now + hour);
  assert.deepEqual(b.history.words.fa, a.history.words.fa);
  assert.equal(Object.values(b.history.spies.counts).reduce((x, y) => x + y), 2, 'spy memory is shared between languages');
  const c = dealRound(DEFAULT_SETTINGS, 'fa', [fa.cats[0]], a.history, now + 13 * hour);
  assert.equal(Object.values(c.history.spies.counts).reduce((x, y) => x + y), 1);
  assert.equal(c.history.words.fa.used.length, 2, 'word memory is kept');
  for (const bad of [5, 'x', [], {}, { at: 'x', spies: 3, words: 4 }, { at: now, gaps: { '#0': 1 }, spies: { counts: 'x' } }, { at: now, words: { fa: { used: 'x' } } }]) {
    assert.equal(dealRound(DEFAULT_SETTINGS, 'fa', [fa.cats[0]], bad, now).roles.length, 6);
  }
});

test('a saved round comes back with the role hidden; old or broken data does not', () => {
  const game = { roles: ['spy', 'citizen', 'citizen'], word: 'Zoo', timer: { total: 60, left: 60, endAt: null }, revealed: true };
  assert.equal(restore({ screen: 'reveal', game, at: 1000 }, 2000).game.revealed, false);
  assert.equal(restore({ screen: 'round', game, at: 1000 }, 2000).screen, 'round');
  assert.equal(restore({ screen: 'round', game, at: 0 }, 4 * 3600e3).screen, 'home');
  assert.equal(restore({ screen: 'guess', game: { ...game, wordShown: true }, at: 1000 }, 2000).screen, 'guess');
  for (const bad of [null, 1, {}, { screen: 'round', at: 1000 }, { screen: 'result', game, at: 1000 }]) assert.equal(restore(bad, 2000).screen, 'home');
});

// ---------- win conditions ----------
const R = (roles, choice, immune) => resolveVote(roles, choice, immune);

test('"There is no spy" with 0 spies → citizens win', () => {
  assert.deepEqual(R(['citizen', 'citizen', 'detective'], NO_SPY), { type: 'result', result: 'noSpyRight' });
});
test('"There is no spy" with spies → spy/spies win', () => {
  assert.deepEqual(R(['spy', 'citizen', 'citizen'], NO_SPY), { type: 'result', result: 'spyNoSpy' });
  assert.deepEqual(R(['spy', 'spy', 'citizen', 'citizen'], NO_SPY), { type: 'result', result: 'spyNoSpy' });
  assert.deepEqual(R(['spy', 'spy', 'spy'], NO_SPY), { type: 'result', result: 'spyNoSpy' });
});
test('Sheriff immune the first time, normal the second time', () => {
  const roles = ['spy', 'sheriff', 'citizen', 'citizen'];
  assert.deepEqual(R(roles, 1, []), { type: 'immune', player: 1 });
  assert.deepEqual(R(roles, 1, [1]), { type: 'result', result: 'spyHidden' });
  // sheriff second time, no spies → nobody
  assert.deepEqual(R(['sheriff', 'citizen', 'citizen'], 0, [0]), { type: 'result', result: 'nobody' });
});
test('accused spy → one guess; correct = spy wins, wrong = citizens win', () => {
  assert.deepEqual(R(['citizen', 'spy', 'citizen'], 1), { type: 'guess', player: 1 });
  assert.deepEqual(R(['spy', 'spy', 'spy'], 2), { type: 'guess', player: 2 });
  assert.equal(resolveGuess(true), 'spyGuessed');
  assert.equal(resolveGuess(false), 'citizens');
});
test('accused Joker → Joker wins (with or without spies, with saboteur too)', () => {
  assert.deepEqual(R(['spy', 'joker', 'saboteur', 'citizen', 'citizen'], 1), { type: 'result', result: 'joker' });
  assert.deepEqual(R(['joker', 'citizen', 'citizen'], 0), { type: 'result', result: 'joker' });
});
test('accused plain Citizen with a Saboteur → Saboteur wins (also with 0 spies)', () => {
  assert.deepEqual(R(['spy', 'saboteur', 'citizen', 'citizen'], 2), { type: 'result', result: 'saboteur' });
  assert.deepEqual(R(['saboteur', 'citizen', 'citizen'], 1), { type: 'result', result: 'saboteur' });
});
test('any other accused → spy/spies win, or nobody with 0 spies', () => {
  assert.deepEqual(R(['spy', 'citizen', 'citizen'], 1), { type: 'result', result: 'spyHidden' });
  assert.deepEqual(R(['spy', 'detective', 'saboteur', 'citizen', 'citizen'], 1), { type: 'result', result: 'spyHidden' });
  assert.deepEqual(R(['spy', 'detective', 'saboteur', 'citizen', 'citizen'], 2), { type: 'result', result: 'spyHidden' });
  assert.deepEqual(R(['citizen', 'citizen', 'citizen'], 0), { type: 'result', result: 'nobody' });
  assert.deepEqual(R(['detective', 'citizen', 'citizen'], 0), { type: 'result', result: 'nobody' });
});

test('singular / plural wording and every result has text in both languages', () => {
  assert.equal(resultTextKey('spyHidden', 1), 'spyHidden');
  assert.equal(resultTextKey('spyHidden', 2), 'spyHiddenMany');
  assert.equal(resultTextKey('spyGuessed', 1), 'spyGuessed');
  assert.equal(resultTextKey('spyGuessed', 3), 'spyGuessedMany');
  assert.equal(resultTextKey('spyNoSpy', 2), 'spyNoSpyMany');
  assert.equal(resultTextKey('citizens', 4), 'citizens');
  for (const lang of [fa, en]) {
    for (const k of ['citizens', 'noSpyRight', 'spyHidden', 'spyGuessed', 'spyNoSpy', 'saboteur', 'joker', 'nobody']) {
      for (const s of [0, 1, 2]) {
        const t = lang.res[resultTextKey(k, s)];
        assert.ok(Array.isArray(t) && t[0] && t[1], `${k}/${s}`);
      }
    }
  }
  assert.equal(en.res.spyNoSpyMany[0], 'The spies win');
  assert.equal(en.res.spyHidden[0], 'The spy wins');
  assert.equal(en.res.nobody[0], 'Nobody wins');
});

test('both language files have the same keys', () => {
  const keys = (o) => Object.keys(o).sort();
  assert.deepEqual(keys(fa), keys(en));
  assert.deepEqual(keys(fa.res), keys(en.res));
  assert.deepEqual(keys(fa.roles), keys(en.roles));
  assert.equal(fa.cats.length, en.cats.length);
});
