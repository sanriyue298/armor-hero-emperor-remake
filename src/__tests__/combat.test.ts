import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { PLAYABLE_HERO_ORDER } from '../data/heroes';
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

describe('CombatSystem, All 6 Armor Heroes & TV VFX Mechanics', () => {
  it('unlocks all 6 heroes (炎龙/风鹰/地虎/黑犀/雪獒/帝皇) with distinct specials and elemental projectiles', () => {
    expect(PLAYABLE_HERO_ORDER).toEqual(['yanlong', 'fengying', 'dihu', 'heixi', 'xueao', 'dihuang']);
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));

    // 地虎侠 U 地裂波 -> spawns earth_pillar projectiles & earth_crack effect
    engine.startCampaign('dihu', 0);
    advanceIdle(engine, 16);
    engine.update(0.05, { 1: idleInput({ skillUPressed: true }) });
    expect(engine.fighters[0].activeMove?.name).toBe('地裂波');
    advanceIdle(engine, 14);
    expect(engine.projectiles.some((pr) => pr.kind === 'earth_pillar')).toBe(true);

    // 黑犀侠 O 狂瀑扎 -> spawns water_tornado projectile
    engine.startCampaign('heixi', 0);
    advanceIdle(engine, 16);
    engine.update(0.05, { 1: idleInput({ skillOPressed: true }) });
    expect(engine.fighters[0].activeMove?.name).toBe('狂瀑扎');
    advanceIdle(engine, 14);
    expect(engine.projectiles.some((pr) => pr.kind === 'water_tornado')).toBe(true);

    // 雪獒侠 O 震雷削 -> spawns thunder_axe_wave projectile + lightning bolts
    engine.startCampaign('xueao', 0);
    advanceIdle(engine, 16);
    engine.update(0.05, { 1: idleInput({ skillOPressed: true }) });
    expect(engine.fighters[0].activeMove?.name).toBe('震雷削');
    advanceIdle(engine, 14);
    expect(engine.projectiles.some((pr) => pr.kind === 'thunder_axe_wave')).toBe(true);
  });

  it('supports J 5-hit punch, K 5-hit kick, cross-chaining, and special cancel with SuperStart freeze', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('yanlong', 0);
    const p1 = engine.fighters[0];
    expect(p1.energy).toBe(5);

    advanceIdle(engine, 16);
    expect(p1.state).toBe('idle');

    engine.update(0.05, { 1: idleInput({ attackPressed: true }) });
    expect(p1.activeMove?.id).toBe('p1');

    engine.update(0.05, { 1: idleInput({ kickPressed: true }) });
    advanceIdle(engine, 2);
    expect(p1.activeMove?.id).toBe('k2');

    advanceIdle(engine, 2);
    engine.update(0.05, { 1: idleInput({ skillUPressed: true }) });
    expect(p1.activeMove?.id).toBe('skill_u');
    expect(engine.superFreezeTimer).toBeGreaterThan(0.2);
    expect(engine.superFreezeHero).toBe('yanlong');
    expect(p1.energy).toBeLessThan(5);
  });

  it('Emperor Hero spawns TV five_seal_cards, casts 禅定印 (U) time-stop, and Ultimate Form (H) unlocks dual Golden Dragons', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('dihuang', 0);
    const p1 = engine.fighters[0];
    expect(engine.effects.some((fx) => fx.kind === 'emperor_henshin')).toBe(true);
    advanceIdle(engine, 22);

    const enemy = engine.spawnEnemy('grunt_mace', p1.x + 150, p1.z);
    advanceIdle(engine, 10);
    const beforeX = enemy.x;

    // Cast U 禅定印 time-stop
    engine.update(0.05, { 1: idleInput({ skillUPressed: true }) });
    expect(engine.timeStopTimer).toBeGreaterThan(3.0);
    expect(engine.timeStopOwner).toBe(1);
    advanceIdle(engine, 20);
    expect(enemy.x).toBe(beforeX);

    // Full awakening -> press H -> Ultimate Emperor Form -> O spawns five_seal_cards + dual Golden Dragons
    p1.awakening = 100;
    p1.energy = 10;
    p1.state = 'idle';
    p1.activeMove = null;
    engine.update(0.05, { 1: idleInput({ awakenPressed: true }) });
    expect(p1.transformed).toBe(true);

    advanceIdle(engine, 24);
    engine.update(0.05, { 1: idleInput({ skillOPressed: true }) });
    const ultMove = engine.fighters[0].activeMove;
    expect(ultMove?.id).toBe('skill_o_ult');
    expect(ultMove?.name).toBe('帝皇降魔歼灭斩');
    expect(engine.effects.some((fx) => fx.kind === 'five_seal_cards')).toBe(true);

    advanceIdle(engine, 14);
    const dragons = engine.projectiles.filter((pr) => pr.kind === 'golden_dragon');
    expect(dragons.length).toBe(2);
  });

  it('respects original 4399 knockdown protection and enforces buffed Boss HP values', () => {
    expect(ENEMIES.boss_wolf.maxHp).toBeGreaterThanOrEqual(2800);
    expect(ENEMIES.boss_heimoshou.maxHp).toBeGreaterThanOrEqual(8800);

    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCampaign('yanlong', 0);
    const p1 = engine.fighters[0];
    advanceIdle(engine, 16);

    const enemy = engine.spawnEnemy('grunt_mace', p1.x + 44, p1.z);
    enemy.state = 'knockdown';
    enemy.stateTimer = 0.7;
    enemy.knockdownProtectTimer = 0.7;
    const hpBefore = enemy.hp;

    engine.update(0.05, { 1: idleInput({ attackPressed: true }) });
    advanceIdle(engine, 4);
    expect(enemy.hp).toBe(hpBefore);
  });
});
