import { HEROES } from '../data/heroes';
import type {
  EnemyEntity,
  FighterEntity,
  FloatingText,
  MoveSpec,
  Projectile,
  VisualEffect,
} from '../types/game';

export interface HitResolutionContext {
  effects: VisualEffect[];
  texts: FloatingText[];
  onHitAudio: (heavy: boolean) => void;
  onParryAudio: () => void;
  onShake: (amount: number) => void;
  onHitstop: (sec: number) => void;
  onHitVfx?: (
    x: number,
    y: number,
    z: number,
    color: string,
    heavy: boolean,
    heroId?: FighterEntity['heroId']
  ) => void;
  pkDamageScale?: number;
}

let uidSeq = 1;
export function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}`;
}

export function createFighter(
  slot: 1 | 2,
  heroId: FighterEntity['heroId'],
  x: number,
  z: number,
  team: 1 | 2 = 1,
  isCpu = false
): FighterEntity {
  const profile = HEROES[heroId];
  return {
    slot,
    team,
    isCpu,
    heroId,
    name: profile.name,
    x,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: team === 1 ? 1 : -1,
    hp: profile.maxHp,
    maxHp: profile.maxHp,
    displayHp: profile.maxHp,
    guard: profile.maxGuard,
    maxGuard: profile.maxGuard,
    guardBrokenTimer: 0,
    energy: 5.0, // Starts at 5/10 cyan segments — exact homage to 236.swf!
    maxEnergy: 10.0,
    awakening: 0,
    transformed: false,
    transformTimer: 0,
    level: 1,
    xp: 0,
    xpToNext: 180,
    score: 0,
    state: 'henshin',
    stateTimer: 0.65,
    activeMove: null,
    moveElapsed: 0,
    moveHitIds: new Set(),
    moveHitStep: 0,
    punchStep: 0,
    kickStep: 0,
    comboWindow: 0,
    queuedAction: null,
    queueTimer: 0,
    comboHits: 0,
    comboDisplayTimer: 0,
    jumpsRemaining: profile.maxJumps,
    invulnTimer: 0.65,
    flashTimer: 0,
    knockdownProtectTimer: 0,
    hitstopTimer: 0,
    perfectGuardTimer: 0,
    aiThinkTimer: 0.25,
    aiTargetX: x,
    aiTargetZ: z,
    reviveTimer: 0,
    animTime: 0,
  };
}

export function spawnMoveProjectiles(
  fighter: FighterEntity,
  move: MoveSpec,
  projectiles: Projectile[]
): void {
  const spec = move.projectile;
  if (!spec) return;
  const profile = HEROES[fighter.heroId];
  const dmgMul =
    profile.powerScale *
    (1 + (fighter.level - 1) * 0.08) *
    (fighter.transformed ? 1.32 : 1.0);
  const perShotDmg = Math.round((move.damage / Math.max(1, spec.count)) * dmgMul);

  for (let i = 0; i < spec.count; i++) {
    const spreadOffset =
      spec.count === 1
        ? 0
        : (i - (spec.count - 1) / 2) * (spec.spreadAngle ?? 0.08);
    const vx = fighter.facing * spec.speed;
    const vz = spreadOffset * spec.speed * 0.4;
    projectiles.push({
      uid: nextUid('proj'),
      ownerTeam: fighter.team,
      ownerSlot: fighter.slot,
      kind: spec.kind,
      x: fighter.x + fighter.facing * 32,
      y: fighter.y + 38,
      z: fighter.z,
      vx,
      vy: 0,
      vz,
      width: spec.width,
      height: spec.height,
      damage: perShotDmg,
      guardDamage: Math.round(move.guardDamage / Math.max(1, spec.count)),
      knockbackX: move.knockbackX * 0.72,
      launchY: move.launchY * 0.65,
      piercing: Boolean(spec.piercing),
      boomerang: Boolean(spec.boomerang),
      returning: false,
      originX: fighter.x,
      life: spec.kind === 'golden_dragon' ? 1.45 : spec.boomerang ? 1.35 : 1.05,
      maxLife: spec.kind === 'golden_dragon' ? 1.45 : spec.boomerang ? 1.35 : 1.05,
      color: move.color,
      hitIds: new Set(),
    });
  }
}

export function isMoveInRange(
  attacker: FighterEntity,
  move: MoveSpec,
  targetX: number,
  targetY: number,
  targetZ: number
): boolean {
  const dx = targetX - attacker.x;
  const dz = Math.abs(targetZ - attacker.z);
  const dy = Math.abs(targetY - attacker.y);

  if (move.aoeRadius) {
    return Math.hypot(dx, dz * 1.4) <= move.aoeRadius && dy <= move.rangeY;
  }

  const inFront = attacker.facing === 1 ? dx >= -24 && dx <= move.rangeX : dx <= 24 && dx >= -move.rangeX;
  return inFront && dz <= move.rangeZ && dy <= move.rangeY;
}

export function applyFighterHitToEnemy(
  attacker: FighterEntity,
  enemy: EnemyEntity,
  move: MoveSpec,
  ctx: HitResolutionContext
): boolean {
  if (enemy.state === 'dead' || enemy.state === 'sealed' || enemy.state === 'dying_seal') {
    return false;
  }
  if (enemy.invulnTimer > 0) return false;

  // Authentic 4399 knockdown protection: knocked-down foes ignore standing basic hits!
  if (enemy.state === 'knockdown' && enemy.knockdownProtectTimer > 0 && !move.hitsGrounded) {
    return false;
  }

  const profile = HEROES[attacker.heroId];
  const multiDiv = Math.max(1, move.multiHits ?? 1);
  const dmgMul =
    profile.powerScale *
    (1 + (attacker.level - 1) * 0.08) *
    (attacker.transformed ? 1.32 : 1.0);
  const dmg = Math.max(8, Math.round((move.damage / multiDiv) * dmgMul));

  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.flashTimer = 0.13;

  // Gain energy (10-segment cyan bar) & awakening meter
  const energyGain = move.energyCost === 0 ? 0.34 : 0.08;
  attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + energyGain);
  attacker.awakening = Math.min(100, attacker.awakening + (move.energyCost === 0 ? 3.8 : 5.5));
  attacker.comboHits += 1;
  attacker.comboDisplayTimer = 2.6;
  attacker.score += Math.round(dmg * (1 + Math.min(1.5, attacker.comboHits * 0.05)));

  // Super armor check
  const breaksArmor = Boolean(move.breaksSuperArmor || move.energyCost >= 2 || attacker.transformed);
  if (enemy.superArmor > 0 && !breaksArmor) {
    enemy.superArmor = Math.max(0, enemy.superArmor - move.guardDamage);
  } else {
    if (enemy.superArmor > 0 && breaksArmor) {
      enemy.superArmor = 0;
      ctx.texts.push({
        uid: nextUid('txt'),
        x: enemy.x,
        y: enemy.y + 84,
        z: enemy.z,
        text: '破防！',
        color: '#ffe04d',
        size: 16,
        life: 0.72,
        maxLife: 0.72,
      });
    }
    const dir = attacker.facing;
    enemy.vx = dir * move.knockbackX;
    if (move.launchY > 0 || enemy.y > 0) {
      enemy.vy = Math.max(enemy.vy, move.launchY || 155);
      enemy.state = 'launched';
      enemy.stateTimer = 0.4;
    } else if (move.knockdown) {
      enemy.vy = 165;
      enemy.state = 'launched';
      enemy.stateTimer = 0.42;
    } else {
      enemy.state = 'hurt';
      enemy.stateTimer = 0.26;
    }
  }

  const heavy = dmg >= 65 || move.energyCost >= 2 || Boolean(move.knockdown);
  ctx.onHitAudio(heavy);
  ctx.onShake(heavy ? 6.5 : 2.8);
  ctx.onHitstop(heavy ? 0.048 : 0.022);
  ctx.onHitVfx?.(enemy.x, enemy.y + 42, enemy.z + 2, move.color, heavy, attacker.heroId);

  const isCoolHero =
    attacker.heroId === 'fengying' || attacker.heroId === 'heixi' || attacker.heroId === 'xueao';
  const fxKind: VisualEffect['kind'] = heavy
    ? 'explosion'
    : isCoolHero
      ? 'blue_fire'
      : 'impact';

  ctx.effects.push({
    uid: nextUid('fx'),
    kind: fxKind,
    x: enemy.x,
    y: enemy.y + 42,
    z: enemy.z + 2,
    radius: heavy ? 46 : 28,
    color: move.color,
    secondaryColor: '#ffffff',
    life: heavy ? 0.26 : 0.18,
    maxLife: heavy ? 0.26 : 0.18,
  });

  ctx.texts.push({
    uid: nextUid('txt'),
    x: enemy.x + (Math.random() - 0.5) * 18,
    y: enemy.y + 66,
    z: enemy.z,
    text: `${dmg}`,
    color: heavy ? '#ffd84d' : '#ffffff',
    size: heavy ? 19 : 14,
    life: 0.6,
    maxLife: 0.6,
  });

  return true;
}

export function applyHitToFighter(
  target: FighterEntity,
  damage: number,
  guardDamage: number,
  knockbackX: number,
  launchY: number,
  dir: 1 | -1,
  color: string,
  ctx: HitResolutionContext,
  attacker?: FighterEntity,
  hitsGrounded = false,
  breaksGuard = false
): boolean {
  if (target.state === 'dead' || target.invulnTimer > 0) return false;
  if (target.state === 'knockdown' && target.knockdownProtectTimer > 0 && !hitsGrounded) {
    return false;
  }

  const profile = HEROES[target.heroId];
  const scale = ctx.pkDamageScale ?? 1.0;

  // Check active Guard / Emperor Aurora Shield Perfect Parry!
  if (target.state === 'guard' && target.guard > 0) {
    const isPerfect = target.perfectGuardTimer > 0 && Boolean(profile.perfectGuardParry);
    if (isPerfect) {
      target.energy = Math.min(target.maxEnergy, target.energy + 1.4);
      target.awakening = Math.min(100, target.awakening + 10);
      target.guard = Math.min(target.maxGuard, target.guard + 12);
      ctx.onParryAudio();
      ctx.onHitstop(0.055);
      ctx.onShake(4.5);
      ctx.effects.push({
        uid: nextUid('fx'),
        kind: 'parry_spark',
        x: target.x + target.facing * 22,
        y: target.y + 42,
        z: target.z + 2,
        radius: 48,
        color: '#ffe866',
        secondaryColor: '#3bf0ff',
        life: 0.32,
        maxLife: 0.32,
      });
      ctx.texts.push({
        uid: nextUid('txt'),
        x: target.x,
        y: target.y + 78,
        z: target.z,
        text: '极光弹反！+1.4能',
        color: '#ffe966',
        size: 15,
        life: 0.8,
        maxLife: 0.8,
      });
      if (attacker && attacker.state !== 'dead') {
        attacker.vx = -dir * 155;
        attacker.state = 'hurt';
        attacker.stateTimer = 0.3;
      }
      return false;
    }

    const gDmg = breaksGuard ? guardDamage * 1.65 : guardDamage;
    target.guard = Math.max(0, target.guard - gDmg);
    const chip = Math.max(2, Math.round(damage * 0.14 * scale));
    target.hp = Math.max(1, target.hp - chip);
    target.vx = dir * knockbackX * 0.38;
    target.energy = Math.min(target.maxEnergy, target.energy + 0.22);
    ctx.onParryAudio();

    if (target.guard <= 0) {
      target.state = 'guard_broken';
      target.stateTimer = 1.0;
      target.guardBrokenTimer = 1.0;
      ctx.texts.push({
        uid: nextUid('txt'),
        x: target.x,
        y: target.y + 80,
        z: target.z,
        text: '防御崩解！',
        color: '#ff5252',
        size: 16,
        life: 0.85,
        maxLife: 0.85,
      });
    } else {
      ctx.texts.push({
        uid: nextUid('txt'),
        x: target.x,
        y: target.y + 74,
        z: target.z,
        text: `格挡 -${chip}`,
        color: '#63f57b',
        size: 13,
        life: 0.52,
        maxLife: 0.52,
      });
    }
    return false;
  }

  // Direct hit
  const finalDmg = Math.max(6, Math.round(damage * scale * (target.transformed ? 0.78 : 1.0)));
  target.hp = Math.max(0, target.hp - finalDmg);
  target.flashTimer = 0.15;
  target.energy = Math.min(target.maxEnergy, target.energy + 0.35);
  target.awakening = Math.min(100, target.awakening + 4.5);
  target.activeMove = null;

  if (attacker) {
    attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 0.32);
    attacker.awakening = Math.min(100, attacker.awakening + 4.5);
    attacker.comboHits += 1;
    attacker.comboDisplayTimer = 2.4;
  }

  if (target.hp <= 0) {
    target.state = 'dead';
    target.stateTimer = 0;
    target.vx = dir * 210;
    target.vy = 230;
    target.reviveTimer = 6.0;
    ctx.onHitAudio(true);
    ctx.onShake(9);
    ctx.onHitstop(0.075);
  } else {
    target.vx = dir * knockbackX;
    if (launchY > 0 || target.y > 0) {
      target.vy = Math.max(target.vy, launchY || 155);
      target.state = 'launched';
      target.stateTimer = 0.4;
    } else {
      target.state = 'hurt';
      target.stateTimer = 0.26;
    }
    ctx.onHitAudio(finalDmg >= 65);
    ctx.onShake(finalDmg >= 65 ? 6 : 3);
    ctx.onHitstop(finalDmg >= 65 ? 0.042 : 0.02);
  }

  const isCoolAttacker =
    attacker?.heroId === 'fengying' || attacker?.heroId === 'heixi' || attacker?.heroId === 'xueao';
  const fxKind: VisualEffect['kind'] =
    finalDmg >= 65
      ? 'explosion'
      : isCoolAttacker
        ? 'blue_fire'
        : 'impact';
  ctx.onHitVfx?.(target.x, target.y + 42, target.z + 2, color, finalDmg >= 65, attacker?.heroId);

  ctx.effects.push({
    uid: nextUid('fx'),
    kind: fxKind,
    x: target.x,
    y: target.y + 42,
    z: target.z + 2,
    radius: finalDmg >= 65 ? 42 : 26,
    color,
    secondaryColor: '#ffffff',
    life: 0.22,
    maxLife: 0.22,
  });

  ctx.texts.push({
    uid: nextUid('txt'),
    x: target.x,
    y: target.y + 68,
    z: target.z,
    text: `-${finalDmg}`,
    color: '#ff6464',
    size: finalDmg >= 65 ? 18 : 14,
    life: 0.62,
    maxLife: 0.62,
  });

  return true;
}
