import { describe, expect, it } from 'vitest';
import { STAGES } from '../data/stages';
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

describe('Game Modes, Buffed Waves & Full-Screen TV KO Finisher Cutscene', () => {
  it('supports all 8 campaign stages with expanded enemy hordes (>=7 enemies in Stage 1 Wave 1)', () => {
    expect(STAGES.length).toBe(8);
    expect(STAGES[0].theme).toBe('forest_bridge');
    expect(STAGES[0].waves[0].spawns.length).toBeGreaterThanOrEqual(7);
    expect(STAGES[7].bossId).toBe('boss_heimoshou');
  });

  it('triggers Boss Sealing QTE -> TV Full-Screen Finisher Cutscene -> seals boss for +5000 bonus score', () => {
    let sealedBoss = '';
    const engine = new GameEngine(new InputManager(), new AudioEngine(true), {
      onBossSealed: (name) => {
        sealedBoss = name;
      },
    });
    engine.startCampaign('dihuang', 0);
    for (let i = 0; i < 20; i++) engine.update(0.05, { 1: idleInput() });

    const p1 = engine.fighters[0];
    const boss = engine.spawnEnemy('boss_wolf', p1.x + 52, p1.z);
    boss.state = 'idle';
    boss.invulnTimer = 0;
    boss.hp = Math.round(boss.maxHp * 0.14);
    const scoreBefore = p1.score;

    // One hit puts boss into dying_seal state and activates Sealing QTE
    engine.update(0.05, { 1: idleInput({ attackPressed: true }) });
    for (let i = 0; i < 4; i++) engine.update(0.05, { 1: idleInput() });

    expect(engine.sealing?.active).toBe(true);
    expect(boss.state).toBe('dying_seal');

    // Complete J -> K -> O sequence -> launches full-screen TV Finisher Cutscene!
    engine.update(0.05, { 1: idleInput({ attackPressed: true }) });
    expect(engine.sealing?.progress).toBe(1);
    engine.update(0.05, { 1: idleInput({ kickPressed: true }) });
    expect(engine.sealing?.progress).toBe(2);
    engine.update(0.05, { 1: idleInput({ skillOPressed: true }) });
    expect(engine.finisher?.active).toBe(true);
    expect(engine.finisher?.isSeal).toBe(true);

    // Let full 1.9s TV Finisher Cutscene finish
    for (let i = 0; i < 42; i++) engine.update(0.05, { 1: idleInput() });
    expect(engine.finisher).toBeNull();
    expect(sealedBoss).toBe('恶狼兽');
    expect(p1.score).toBeGreaterThanOrEqual(scoreBefore + 5000);
  });

  it('runs Local 2-Player Co-op with any of the 6 unlocked heroes (e.g. 地虎侠 + 雪獒侠)', () => {
    const engine = new GameEngine(new InputManager(), new AudioEngine(true));
    engine.startCoop('dihu', 'xueao', 0);
    expect(engine.fighters.length).toBe(2);
    expect(engine.fighters[0].heroId).toBe('dihu');
    expect(engine.fighters[1].heroId).toBe('xueao');

    for (let i = 0; i < 16; i++) engine.update(0.05, { 1: idleInput(), 2: idleInput() });
    const p1Start = engine.fighters[0].x;
    const p2Start = engine.fighters[1].x;

    for (let i = 0; i < 6; i++) {
      engine.update(0.05, {
        1: idleInput({ right: true }),
        2: idleInput({ left: true }),
      });
    }
    expect(engine.fighters[0].x).toBeGreaterThan(p1Start);
    expect(engine.fighters[1].x).toBeLessThan(p2Start);
  });

  it('runs PK 1v1 Best-of-3 with TV KO Finisher Cutscene on round KOs', () => {
    let winner: 1 | 2 | null = null;
    const engine = new GameEngine(new InputManager(), new AudioEngine(true), {
      onPkMatchEnd: (slot) => {
        winner = slot;
      },
    });
    engine.startPk('dihuang', 'heixi', false, 'forest_bridge');
    expect(engine.pk?.round).toBe(1);

    for (let i = 0; i < 36; i++) engine.update(0.05, { 1: idleInput(), 2: idleInput() });
    expect(engine.pk?.phase).toBe('fighting');

    // KO P2 in Round 1 -> triggers TV Finisher Cutscene first!
    engine.fighters[1].hp = 0;
    engine.fighters[1].state = 'dead';
    engine.update(0.05, { 1: idleInput(), 2: idleInput() });
    expect(engine.finisher?.active).toBe(true);

    // Finish 1.9s Finisher Cutscene -> enters KO phase with p1Wins=1
    for (let i = 0; i < 42; i++) engine.update(0.05, { 1: idleInput(), 2: idleInput() });
    expect(engine.pk?.p1Wins).toBe(1);
    expect(engine.pk?.phase).toBe('ko');

    // Advance into Round 2 fighting
    for (let i = 0; i < 85; i++) engine.update(0.05, { 1: idleInput(), 2: idleInput() });
    expect(engine.pk?.round).toBe(2);
    expect(engine.pk?.phase).toBe('fighting');

    // KO P2 in Round 2 -> Finisher Cutscene -> match win!
    engine.fighters[1].hp = 0;
    engine.fighters[1].state = 'dead';
    engine.update(0.05, { 1: idleInput(), 2: idleInput() });
    for (let i = 0; i < 95; i++) engine.update(0.05, { 1: idleInput(), 2: idleInput() });

    expect(engine.pk?.p1Wins).toBe(2);
    expect(engine.pk?.phase).toBe('match_over');
    expect(winner).toBe(1);
  });
});
