import type { P2KeyScheme, SaveData } from '../types/game';

const STORAGE_KEY = 'armor-hero-remake-save-v2';

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  clearedStages: [],
  sealedBosses: [],
  pkWins: 0,
  p2KeyScheme: 'numpad',
  muted: false,
};

export function loadSave(): SaveData {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SAVE };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
      clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages : [],
      sealedBosses: Array.isArray(parsed.sealedBosses) ? parsed.sealedBosses : [],
      pkWins: typeof parsed.pkWins === 'number' ? parsed.pkWins : 0,
      p2KeyScheme: parsed.p2KeyScheme === 'compact' ? 'compact' : 'numpad',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSave(data: SaveData): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function recordStageClear(data: SaveData, stageId: number, score: number): SaveData {
  const next: SaveData = {
    ...data,
    highScore: Math.max(data.highScore, score),
    clearedStages: data.clearedStages.includes(stageId)
      ? data.clearedStages
      : [...data.clearedStages, stageId].sort((a, b) => a - b),
  };
  persistSave(next);
  return next;
}

export function recordSealedBoss(data: SaveData, bossName: string): SaveData {
  if (data.sealedBosses.includes(bossName)) return data;
  const next: SaveData = {
    ...data,
    sealedBosses: [...data.sealedBosses, bossName],
  };
  persistSave(next);
  return next;
}

export function recordPkWin(data: SaveData): SaveData {
  const next: SaveData = { ...data, pkWins: data.pkWins + 1 };
  persistSave(next);
  return next;
}

export function updateP2Scheme(data: SaveData, scheme: P2KeyScheme): SaveData {
  const next: SaveData = { ...data, p2KeyScheme: scheme };
  persistSave(next);
  return next;
}
