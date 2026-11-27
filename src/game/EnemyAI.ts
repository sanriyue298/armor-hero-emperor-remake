import { ENEMIES } from '../data/enemies';
import type { EnemyEntity, FighterEntity, PlayerInputState } from '../types/game';

export interface EnemyAIAction {
  moveX: number;
  moveZ: number;
  startAttack?: 'melee' | 'heavy' | 'ranged' | 'charge';
}

export function computeEnemyAI(
  enemy: EnemyEntity,
  fighters: FighterEntity[],
  dt: number
): EnemyAIAction {
  const alive = fighters.filter((f) => f.state !== 'dead');
  if (alive.length === 0) return { moveX: 0, moveZ: 0 };

  // Target nearest living player
  let target = alive[0];
  let bestDist = Infinity;
  for (const f of alive) {
    const d = Math.hypot(f.x - enemy.x, (f.z - enemy.z) * 1.4);
    if (d < bestDist) {
      bestDist = d;
      target = f;
    }
  }

  const tpl = ENEMIES[enemy.templateId];
  const dx = target.x - enemy.x;
  const dz = target.z - enemy.z;
  const absX = Math.abs(dx);
  const absZ = Math.abs(dz);
  enemy.facing = dx >= 0 ? 1 : -1;

  if (enemy.attackCooldown > 0) {
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
  }

  // Boss Phase 2 enrage check
  if (enemy.isBoss && tpl.phase2Threshold && enemy.phase === 1 && enemy.hp / enemy.maxHp <= tpl.phase2Threshold) {
    enemy.phase = 2;
    enemy.superArmor = Math.max(enemy.superArmor, enemy.maxSuperArmor);
  }

  const phaseSpeedMul = enemy.phase === 2 ? 1.22 : 1.0;
  const scaledRange = tpl.ranged ? Math.min(220, tpl.attackRange) : Math.max(52, Math.round(tpl.attackRange * 0.78));
  const desiredDist = tpl.ranged ? 175 : Math.max(48, scaledRange - 14);

  if (enemy.attackCooldown <= 0 && absZ <= 30) {
    if (tpl.ranged && absX <= scaledRange && absX >= 88) {
      return { moveX: 0, moveZ: 0, startAttack: 'ranged' };
    }
    if (absX <= scaledRange) {
      if (enemy.isBoss && enemy.phase === 2 && Math.random() < 0.42) {
        return { moveX: 0, moveZ: 0, startAttack: 'heavy' };
      }
      return { moveX: 0, moveZ: 0, startAttack: 'melee' };
    }
    if (enemy.isBoss && absX > 140 && absX < 310 && Math.random() < (enemy.phase === 2 ? 0.04 : 0.015)) {
      return { moveX: 0, moveZ: 0, startAttack: 'charge' };
    }
  }

  let moveX = 0;
  let moveZ = 0;
  if (absX > desiredDist) {
    moveX = Math.sign(dx) * tpl.speed * 0.88 * phaseSpeedMul;
  } else if (tpl.ranged && absX < 92) {
    moveX = -Math.sign(dx || 1) * tpl.speed * 0.58;
  }

  if (absZ > 14) {
    moveZ = Math.sign(dz) * tpl.speed * 0.54 * phaseSpeedMul;
  }

  return { moveX, moveZ };
}

/** Smart CPU AI for PK 1v1 VS mode (uses full KOF/DNF dual-button kit) */
export function computePkCpuInput(
  cpu: FighterEntity,
  opponent: FighterEntity,
  dt: number
): PlayerInputState {
  const input: PlayerInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    attackPressed: false,
    kickPressed: false,
    jumpPressed: false,
    dodgeHeld: false,
    dodgePressed: false,
    skillUPressed: false,
    skillIPressed: false,
    skillOPressed: false,
    awakenPressed: false,
    dashDir: 0,
    cmdDownAttack: false,
    cmdSpinAttack: false,
    cmdDownKick: false,
  };

  if (cpu.state === 'dead' || opponent.state === 'dead') return input;

  cpu.aiThinkTimer -= dt;
  const dx = opponent.x - cpu.x;
  const dz = opponent.z - cpu.z;
  const absX = Math.abs(dx);
  const absZ = Math.abs(dz);

  // Move toward opponent plane & range
  if (absZ > 20) {
    if (dz < 0) input.up = true;
    else input.down = true;
  }
  if (absX > 72) {
    if (dx > 0) input.right = true;
    else input.left = true;
  }

  // Defensive reaction when opponent is swinging nearby
  if ((opponent.state === 'attack' || opponent.state === 'skill') && absX < 110 && absZ < 38) {
    if (cpu.guard > 25 && Math.random() < 0.52) {
      input.dodgeHeld = true;
      return input;
    }
    if (cpu.aiThinkTimer <= 0 && Math.random() < 0.35) {
      input.dodgePressed = true;
      cpu.aiThinkTimer = 0.24;
      return input;
    }
  }

  if (cpu.aiThinkTimer > 0) return input;
  cpu.aiThinkTimer = 0.14 + Math.random() * 0.18;

  // Awaken when meter full
  if (cpu.awakening >= 100 && !cpu.transformed) {
    input.awakenPressed = true;
    return input;
  }

  // Ultimate / Special decisions (1 / 2 / 3 segment costs!)
  if (absZ < 54) {
    if (cpu.energy >= 3 && absX < 210 && Math.random() < 0.28) {
      input.skillOPressed = true;
      return input;
    }
    if (cpu.energy >= 2 && absX < 175 && Math.random() < 0.25) {
      input.skillIPressed = true;
      return input;
    }
    if (cpu.energy >= 1 && absX < 180 && Math.random() < 0.32) {
      input.skillUPressed = true;
      return input;
    }
  }

  // Close range J/K combos, launchers, and command moves
  if (absX < 96 && absZ < 36) {
    const r = Math.random();
    if (r < 0.16) {
      input.attackPressed = true;
      input.cmdDownAttack = true;
    } else if (r < 0.3) {
      input.kickPressed = true;
      input.cmdDownKick = true;
    } else if (r < 0.65) {
      input.attackPressed = true;
    } else {
      input.kickPressed = true;
    }
  } else if (absX > 170 && absX < 340 && Math.random() < 0.24) {
    input.dashDir = dx >= 0 ? 1 : -1;
  }

  return input;
}
