import { describe, expect, it } from 'vitest';
import { AudioEngine } from '../engine/audio';
import { InputManager } from '../engine/input';
import { GameEngine } from '../game/GameEngine';
import type { PlayerInputState } from '../types/game';

function idleInput(overrides: Partial<PlayerInputState> = {}): PlayerInputState {
  return {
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
    ...overrides,
  };
}

function advanceIdle(engine: GameEngine, steps: number, dt = 0.05): void {
  for (let i = 0; i < steps; i++) {
    engine.update(dt, { 1: idleInput(), 2: idleInput() });
  }
}

describe('CombatSystem & KOF/DNF Dual-Button Hero Mechanics', () => {
  it('supports J 5-hit punch, K 5-hit kick, cross-chaining, and special cancel with SuperStart freeze', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('yanlong', 0);
    const p1 = engine.fighters[0];
    expect(p1.energy).toBe(5);

    advanceIdle(engine, 16);
    expect(p1.state).toBe('idle');

    // J punch -> p1
    engine.update(0.05, { 1: idleInput({ attackPressed: true }) });
    expect(p1.activeMove?.id).toBe('p1');

    // Buffer K during p1, cross-chains into k2 at hitEnd!
    engine.update(0.05, { 1: idleInput({ kickPressed: true }) });
    advanceIdle(engine, 2);
    expect(p1.activeMove?.id).toBe('k2');

    // Cancel k2 directly into U 封魔斩 with SuperStart black-flash freeze!
    advanceIdle(engine, 2);
    engine.update(0.05, { 1: idleInput({ skillUPressed: true }) });
    expect(p1.activeMove?.id).toBe('skill_u');
    expect(engine.superFreezeTimer).toBeGreaterThan(0.2);
    expect(engine.superFreezeHero).toBe('yanlong');
    expect(p1.energy).toBeLessThan(5);
  });

  it('executes Yanlong S+J boomerang and Fengying SD+J 风鹰轮 + Space double jump', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('yanlong', 0);
    advanceIdle(engine, 16);

    // Cast S+J 烈焰镖
    engine.update(0.05, { 1: idleInput({ attackPressed: true, cmdDownAttack: true }) });
    expect(engine.fighters[0].activeMove?.id).toBe('cmd_down');
    expect(engine.fighters[0].activeMove?.name).toBe('烈焰镖');
    advanceIdle(engine, 4);
    expect(engine.projectiles.some((pr) => pr.kind === 'fire_shuriken' && pr.boomerang)).toBe(true);

    // Switch to Fengying
    engine.startCampaign('fengying', 0);
    const fy = engine.fighters[0];
    advanceIdle(engine, 16);

    // Space double jump + aerial K kick
    engine.update(0.05, { 1: idleInput({ jumpPressed: true }) });
    expect(fy.y).toBeGreaterThan(0);
    expect(fy.jumpsRemaining).toBe(1);
    engine.update(0.05, { 1: idleInput({ jumpPressed: true }) });
    expect(fy.jumpsRemaining).toBe(0);
    engine.update(0.05, { 1: idleInput({ kickPressed: true }) });
    expect(fy.activeMove?.id).toBe('air_k');

    // Land back down
    advanceIdle(engine, 30);
    expect(fy.y).toBe(0);

    // Cast SD+J 风鹰轮
    engine.update(0.05, { 1: idleInput({ attackPressed: true, cmdSpinAttack: true }) });
    expect(fy.activeMove?.id).toBe('cmd_spin');
    expect(fy.activeMove?.name).toContain('风鹰轮');
  });

  it('Emperor Hero casts 禅定印 (U) to freeze enemies and transforms into Ultimate Emperor Form (H) unlocking 帝皇降魔歼灭斩', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('dihuang', 0);
    const p1 = engine.fighters[0];
    advanceIdle(engine, 16);

    const enemy = engine.spawnEnemy('grunt_mace', p1.x + 150, p1.z);
    advanceIdle(engine, 10);
    const beforeX = enemy.x;

    // Cast U 禅定印 time-stop (triggers SuperStart freeze first, then time-stop)
    engine.update(0.05, { 1: idleInput({ skillUPressed: true }) });
    expect(engine.timeStopTimer).toBeGreaterThan(2.5);
    expect(engine.timeStopOwner).toBe(1);
    expect(engine.superFreezeHero).toBe('dihuang');

    // Advance past SuperStart freeze and verify enemies remain frozen in place
    advanceIdle(engine, 20);
    expect(enemy.x).toBe(beforeX);

    // Full awakening -> press H -> Ultimate Emperor Form -> O upgrades to 帝皇降魔歼灭斩
    p1.awakening = 100;
    p1.energy = 10;
    p1.state = 'idle';
    p1.activeMove = null;
    engine.update(0.05, { 1: idleInput({ awakenPressed: true }) });
    expect(p1.transformed).toBe(true);

    // Finish SuperStart + transformation henshin state
    advanceIdle(engine, 24);
    engine.update(0.05, { 1: idleInput({ skillOPressed: true }) });
    const ultMove = engine.fighters[0].activeMove;
    expect(ultMove?.id).toBe('skill_o_ult');
    expect(ultMove?.name).toBe('帝皇降魔歼灭斩');

    // Advance past SuperStart freeze (0.28s) + hitStart (0.18s) to spawn dual Golden Dragons
    advanceIdle(engine, 14);
    const dragons = engine.projectiles.filter((pr) => pr.kind === 'golden_dragon');
    expect(dragons.length).toBe(2);
  });

  it('respects original 4399 knockdown protection against standing basic attacks', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('yanlong', 0);
    const p1 = engine.fighters[0];
    advanceIdle(engine, 16);

    const enemy = engine.spawnEnemy('grunt_mace', p1.x + 44, p1.z);
    enemy.state = 'knockdown';
    enemy.stateTimer = 0.7;
    enemy.knockdownProtectTimer = 0.7;
    const hpBefore = enemy.hp;

    // Standing J should NOT damage knockdown-protected enemy
    engine.update(0.05, { 1: idleInput({ attackPressed: true }) });
    advanceIdle(engine, 4);
    expect(enemy.hp).toBe(hpBefore);
  });
});
