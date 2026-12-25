// Bring back a round after the phone reloaded the page (e.g. it was in the background for a while).
import { initialGame, isInGame } from './gameReducer.js';
import { clearGame, loadGame, saveGame } from './storage.js';

const MAX_AGE = 3 * 60 * 60 * 1000; // older than 3 hours: start on the home screen

export function restore(saved, now) {
  const g = saved?.game;
  const ok = saved && isInGame(saved.screen) && now - saved.at < MAX_AGE
    && Array.isArray(g?.roles) && g.roles.length >= 3 && typeof g.word === 'string' && g.timer;
  // Never come back with somebody's role open on the screen.
  return ok ? { screen: saved.screen, game: { ...g, revealed: false }, confirmExit: false } : initialGame;
}

export const resumeGame = () => restore(loadGame(), Date.now());

export function rememberGame({ screen, game }) {
  if (isInGame(screen)) saveGame({ screen, game, at: Date.now() });
  else clearGame();
}
