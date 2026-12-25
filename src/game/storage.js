// Small wrapper around localStorage that never throws (private mode, blocked storage…).
const KEYS = { lang: 'jasoos.lang', a2hs: 'jasoos.a2hs', settings: 'jasoos.settings.v3', history: 'jasoos.history', game: 'jasoos.game' };

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

export const loadLang = () => read(KEYS.lang);
export const saveLang = (l) => write(KEYS.lang, l);
export const isInstallDismissed = () => read(KEYS.a2hs) === '1';
export const dismissInstall = () => write(KEYS.a2hs, '1');

const readJson = (k) => { try { return JSON.parse(read(k) || 'null'); } catch { return null; } };

export const loadSettings = () => readJson(KEYS.settings);
export const saveSettings = (s) => write(KEYS.settings, JSON.stringify(s));

// Who was the spy and which words were used in recent rounds (see picker.js).
export const loadHistory = () => readJson(KEYS.history);
export const saveHistory = (h) => write(KEYS.history, JSON.stringify(h));

// The running round, so a phone that reloads the page in the background does not lose the game.
export const loadGame = () => readJson(KEYS.game);
export const saveGame = (g) => write(KEYS.game, JSON.stringify(g));
export const clearGame = () => { try { localStorage.removeItem(KEYS.game); } catch { /* ignore */ } };
