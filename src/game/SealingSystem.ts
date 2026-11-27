import type { EnemyEntity, SealingState } from '../types/game';

export const SEAL_HP_THRESHOLD = 0.15;
export const SEAL_WINDOW_SEC = 8.0;
export const SEAL_BONUS_SCORE = 5000;
export const SEAL_TIMEOUT_HEAL_RATIO = 0.12;

export function shouldTriggerSeal(enemy: EnemyEntity): boolean {
  if (!enemy.isBoss) return false;
  if (enemy.state === 'dying_seal' || enemy.state === 'sealed' || enemy.state === 'dead') {
    return false;
  }
  return enemy.hp > 0 && enemy.hp / enemy.maxHp <= SEAL_HP_THRESHOLD;
}

export function createSealingState(boss: EnemyEntity): SealingState {
  return {
    active: true,
    targetUid: boss.uid,
    bossName: boss.name,
    timeRemaining: SEAL_WINDOW_SEC,
    maxTime: SEAL_WINDOW_SEC,
    sequence: ['J', 'K', 'O'],
    progress: 0,
    inProgressCutscene: false,
    cutsceneTimer: 0,
  };
}

export function handleSealInput(
  sealing: SealingState,
  pressed: { j: boolean; k: boolean; o: boolean; h: boolean }
): 'none' | 'step' | 'complete' {
  if (!sealing.active || sealing.inProgressCutscene) return 'none';

  const expected = sealing.sequence[sealing.progress];
  const matched =
    pressed.h ||
    (expected === 'J' && pressed.j) ||
    (expected === 'K' && pressed.k) ||
    (expected === 'O' && pressed.o);

  if (!matched) return 'none';

  sealing.progress += 1;
  if (sealing.progress >= sealing.sequence.length) {
    sealing.inProgressCutscene = true;
    sealing.cutsceneTimer = 1.35;
    return 'complete';
  }
  return 'step';
}

export function updateSealingTimer(
  sealing: SealingState,
  dt: number
): 'active' | 'sealed_done' | 'timeout' {
  if (!sealing.active) return 'active';
  if (sealing.inProgressCutscene) {
    sealing.cutsceneTimer -= dt;
    if (sealing.cutsceneTimer <= 0) {
      sealing.active = false;
      return 'sealed_done';
    }
    return 'active';
  }
  sealing.timeRemaining -= dt;
  if (sealing.timeRemaining <= 0) {
    sealing.active = false;
    return 'timeout';
  }
  return 'active';
}
