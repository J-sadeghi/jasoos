// Deals one round: fair spies + fresh word + the other roles, and remembers what was used.
import { dealRoles } from './rules.js';
import { pickFreshWord, pickSpies, playerKeys, rememberSpies, secureRandom } from './picker.js';
import { loadHistory, saveHistory } from './storage.js';

const NEW_EVENING = 12 * 60 * 60 * 1000; // after 12 hours without a game, spy history starts fresh

export const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Pure part (tested): returns the round and the updated history. */
export function dealRound(settings, lang, cats, history, now, rng = secureRandom) {
  const h = isObject(history) ? history : {};
  const memory = now - h.at < NEW_EVENING && isObject(h.spies) ? h.spies : {};
  const old = isObject(h.words?.[lang]) ? h.words[lang] : {};
  const keys = playerKeys(settings.players, settings.names);
  const spies = pickSpies(keys, settings.spies, memory, rng);
  const pick = pickFreshWord(cats, Array.isArray(old.used) ? old.used : [], old.cat, rng);
  return {
    roles: dealRoles(settings.players, spies, settings.on, rng),
    word: pick.word,
    history: {
      at: now,
      spies: rememberSpies(keys, spies, memory),
      words: { ...(isObject(h.words) ? h.words : {}), [lang]: { used: pick.used, cat: pick.cat } },
    },
  };
}

export function deal(settings, lang, cats) {
  const { roles, word, history } = dealRound(settings, lang, cats, loadHistory(), Date.now());
  saveHistory(history);
  return { roles, word };
}
