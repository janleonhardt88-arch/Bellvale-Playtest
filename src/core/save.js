// Versioned save/load (schema v1). Autosaves on zone transition and inn rest.
import { createInitialPlayerState, levelForXp } from './rules.js';

export const SAVE_KEY = 'bellvale_save_v1';
export const SAVE_VERSION = 1;

export function serializeSave(state) {
  return JSON.stringify({
    v: SAVE_VERSION,
    savedAt: Date.now(),
    state,
  });
}

export function parseSave(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== SAVE_VERSION || !parsed.state) return null;
    const base = createInitialPlayerState();
    const s = {
      ...base,
      ...parsed.state,
      items: { ...base.items, ...(parsed.state.items || {}) },
      flags: { ...base.flags, ...(parsed.state.flags || {}) },
      openedChests: { ...(parsed.state.openedChests || {}) },
    };
    const lv = levelForXp(s.xp);
    s.level = lv.level;
    s.maxHp = lv.maxHp;
    s.hp = Math.max(1, Math.min(s.maxHp, s.hp || s.maxHp));
    return s;
  } catch {
    return null;
  }
}

export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, serializeSave(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

export function hasSave() {
  return !!loadGame();
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}
