import { ENEMIES } from '../data/enemies';
import { HEROES } from '../data/heroes';
import { STAGES } from '../data/stages';
import { AudioEngine } from '../engine/audio';
import { InputManager } from '../engine/input';
import {
  applyFighterHitToEnemy,
  applyHitToFighter,
  createFighter,
  isMoveInRange,
  nextUid,
  spawnMoveProjectiles,
} from './CombatSystem';
import { computeEnemyAI, computePkCpuInput } from './EnemyAI';
import { createFinisherState } from './FinisherSystem';
import {
  createSealingState,
  handleSealInput,
  SEAL_BONUS_SCORE,
  SEAL_TIMEOUT_HEAL_RATIO,
  shouldTriggerSeal,
  updateSealingTimer,
} from './SealingSystem';
import { VfxSystem } from './VfxSystem';
import type {
  BreakableCrate,
  CutinBanner,
  EnemyArchetype,
  EnemyEntity,
  FighterEntity,
  FinisherState,
  FloatingText,
  GameMode,
  HudSnapshot,
  MoveKind,
  MoveSpec,
  PickupItem,
  PkMatchState,
  PlayableHeroId,
  PlayerInputState,
  Projectile,
  SealingState,
  StageConfig,
  StageTheme,
  VisualEffect,
} from '../types/game';

export interface EngineCallbacks {
  onStageClear?: (stageId: number, totalScore: number, isFinal: boolean) => void;
  onGameOver?: (stageId: number, totalScore: number) => void;
  onPkMatchEnd?: (winnerSlot: 1 | 2, pk: PkMatchState) => void;
  onBossSealed?: (bossName: string) => void;
}

/** Exact native 236.swf logical width */
const LOGICAL_WIDTH = 660;
const GRAVITY = 1320;
const INPUT_BUFFER_WINDOW = 0.18;

export class GameEngine {
  public mode: GameMode = 'campaign';
  public stageIndex = 0;
  public stage: StageConfig = STAGES[0];
  public arenaTheme: StageTheme = 'forest_bridge';
  public cameraX = 0;
  public shakeTimer = 0;
  public shakeMagnitude = 0;
  public hitstopTimer = 0;
  public superFreezeTimer = 0;
  public superFreezeHero: PlayableHeroId | null = null;
  public timeStopTimer = 0;
  public timeStopOwner: 1 | 2 | 0 = 0;
  public elapsedTime = 0;

  public fighters: FighterEntity[] = [];
  public enemies: EnemyEntity[] = [];
  public projectiles: Projectile[] = [];
  public effects: VisualEffect[] = [];
  public texts: FloatingText[] = [];
  public pickups: PickupItem[] = [];
  public crates: BreakableCrate[] = [];

  public waveIndex = 0;
  public waveActive = false;
  public waveLocked = false;
  public waveLockX = 0;
  public pendingSpawns: Array<{ archetype: EnemyArchetype; x: number; z: number; delay: number }> = [];
  public stageCleared = false;
  public stageClearDelay = 0;

  public sealing: SealingState | null = null;
  public finisher: FinisherState | null = null;
  public vfx = new VfxSystem();
  public pk: PkMatchState | null = null;
  public cutin: CutinBanner | null = null;
  public bossWarningTimer = 0;

  public input: InputManager;
  public audio: AudioEngine;
  private callbacks: EngineCallbacks;
  private paused = false;
  private lastHitEnemyUid: string | null = null;
  private lastHitEnemyTimer = 0;
  private afterimageTick = 0;

  constructor(input: InputManager, audio: AudioEngine, callbacks: EngineCallbacks = {}) {
    this.input = input;
    this.audio = audio;
    this.callbacks = callbacks;
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  isPaused(): boolean {
    return this.paused;
  }

  startCampaign(p1Hero: PlayableHeroId, stageIdx = 0): void {
    this.mode = 'campaign';
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIdx));
    this.stage = STAGES[this.stageIndex];
    this.arenaTheme = this.stage.theme;
    this.resetWorldState();
    this.fighters = [createFighter(1, p1Hero, 130, 360, 1, false)];
    this.spawnHenshinEffects();
    this.initStageEntities();
    this.audio.playHenshin();
    this.audio.setBgm(this.stage.bgmStyle);
  }

  startCoop(p1Hero: PlayableHeroId, p2Hero: PlayableHeroId, stageIdx = 0): void {
    this.mode = 'coop';
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIdx));
    this.stage = STAGES[this.stageIndex];
    this.arenaTheme = this.stage.theme;
    this.resetWorldState();
    this.fighters = [
      createFighter(1, p1Hero, 120, 344, 1, false),
      createFighter(2, p2Hero, 175, 392, 1, false),
    ];
    this.spawnHenshinEffects();
    this.initStageEntities();
    this.audio.playHenshin();
    this.audio.setBgm(this.stage.bgmStyle);
  }

  startPk(
    p1Hero: PlayableHeroId,
    p2Hero: PlayableHeroId,
    vsCpu: boolean,
    arenaTheme: StageTheme = 'forest_bridge'
  ): void {
    this.mode = 'pk';
    this.stageIndex = 0;
    this.stage = {
      ...STAGES[0],
      id: 0,
      code: 'P K 竞技场',
      name: '光影铠甲 1v1 决斗',
      theme: arenaTheme,
      width: LOGICAL_WIDTH,
      waves: [],
      crates: [],
    };
    this.arenaTheme = arenaTheme;
    this.resetWorldState();

    this.pk = {
      round: 1,
      maxRounds: 3,
      p1Wins: 0,
      p2Wins: 0,
      roundTimer: 99,
      phase: 'intro',
      phaseTimer: 1.55,
      bannerText: 'ROUND 1',
      winnerSlot: null,
      arenaTheme,
      vsCpu,
    };

    this.fighters = [
      createFighter(1, p1Hero, 170, 362, 1, false),
      createFighter(2, p2Hero, 490, 362, 2, vsCpu),
    ];
    this.fighters[0].facing = 1;
    this.fighters[1].facing = -1;
    this.spawnHenshinEffects();
    this.audio.playHenshin();
    this.audio.setBgm('pk');
  }

  private resetPkRound(): void {
    if (!this.pk || this.fighters.length < 2) return;
    const p1Hero = this.fighters[0].heroId;
    const p2Hero = this.fighters[1].heroId;
    const vsCpu = this.pk.vsCpu;
    this.projectiles = [];
    this.effects = [];
    this.texts = [];
    this.superFreezeTimer = 0;
    this.superFreezeHero = null;
    this.timeStopTimer = 0;
    this.timeStopOwner = 0;
    this.cutin = null;
    this.fighters = [
      createFighter(1, p1Hero, 170, 362, 1, false),
      createFighter(2, p2Hero, 490, 362, 2, vsCpu),
    ];
    this.fighters[0].facing = 1;
    this.fighters[1].facing = -1;
    this.pk.roundTimer = 99;
    this.pk.phase = 'intro';
    this.pk.phaseTimer = 1.45;
    this.pk.bannerText = `ROUND ${this.pk.round}`;
    this.spawnHenshinEffects();
    this.audio.playHenshin();
  }

  private resetWorldState(): void {
    this.cameraX = 0;
    this.shakeTimer = 0;
    this.shakeMagnitude = 0;
    this.hitstopTimer = 0;
    this.superFreezeTimer = 0;
    this.superFreezeHero = null;
    this.timeStopTimer = 0;
    this.timeStopOwner = 0;
    this.elapsedTime = 0;
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.texts = [];
    this.pickups = [];
    this.crates = [];
    this.waveIndex = 0;
    this.waveActive = false;
    this.waveLocked = false;
    this.waveLockX = 0;
    this.pendingSpawns = [];
    this.stageCleared = false;
    this.stageClearDelay = 0;
    this.sealing = null;
    this.finisher = null;
    this.vfx.clear();
    this.pk = null;
    this.cutin = null;
    this.bossWarningTimer = 0;
    this.lastHitEnemyUid = null;
    this.lastHitEnemyTimer = 0;
    this.afterimageTick = 0;
    this.paused = false;
  }

  private initStageEntities(): void {
    this.crates = this.stage.crates.map((c) => ({
      uid: nextUid('crate'),
      x: c.x,
      z: c.z,
      hp: 60,
      maxHp: 60,
      drop: c.drop,
      broken: false,
      flashTimer: 0,
    }));
  }

  private spawnHenshinEffects(): void {
    for (const f of this.fighters) {
      const profile = HEROES[f.heroId];
      this.effects.push({
        uid: nextUid('fx'),
        kind: f.heroId === 'dihuang' ? 'emperor_henshin' : 'henshin_beam',
        x: f.x,
        y: 0,
        z: f.z,
        radius: 62,
        color: profile.palette.glow,
        secondaryColor: '#ffffff',
        life: f.heroId === 'dihuang' ? 0.92 : 0.65,
        maxLife: f.heroId === 'dihuang' ? 0.92 : 0.65,
        text: profile.henshinLine,
      });
      this.vfx.spawnSkillBurst(f.x, 12, f.z, f.heroId, profile.palette.glow);
    }
  }

  private makeHitContext() {
    return {
      effects: this.effects,
      texts: this.texts,
      onHitAudio: (heavy: boolean) => this.audio.playHit(heavy),
      onParryAudio: () => this.audio.playParry(),
      onShake: (amt: number) => {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, amt);
        this.shakeTimer = Math.max(this.shakeTimer, 0.14);
      },
      onHitstop: (sec: number) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, sec);
      },
      onHitVfx: (
        x: number,
        y: number,
        z: number,
        color: string,
        heavy: boolean,
        heroId?: PlayableHeroId
      ) => {
        this.vfx.spawnHitBurst(x, y, z, color, heavy, heroId);
      },
      pkDamageScale: this.mode === 'pk' ? 0.72 : 1.0,
    };
  }

  /** Step simulation with explicit dt (supports deterministic testing!) */
  update(rawDt: number, overrideInputs?: Partial<Record<1 | 2, PlayerInputState>>): void {
    if (this.paused) return;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakeMagnitude = 0;
    }

    if (this.cutin) {
      this.cutin.timer -= dt;
      if (this.cutin.timer <= 0) this.cutin = null;
    }

    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer = Math.max(0, this.bossWarningTimer - dt);
    }

    if (this.lastHitEnemyTimer > 0) {
      this.lastHitEnemyTimer = Math.max(0, this.lastHitEnemyTimer - dt);
      if (this.lastHitEnemyTimer <= 0) this.lastHitEnemyUid = null;
    }

    // Full-Screen TV Tokusatsu KO / Sealing Finisher Cutscene!
    if (this.finisher?.active) {
      this.finisher.elapsed += dt;
      this.vfx.update(dt);
      const inp1 = overrideInputs?.[1] ?? this.input.samplePlayer(1, this.mode, this.elapsedTime);
      const inp2 = overrideInputs?.[2] ?? this.input.samplePlayer(2, this.mode, this.elapsedTime);
      const skipRequested =
        this.finisher.elapsed >= 0.55 &&
        (inp1.attackPressed || inp1.jumpPressed || inp2.attackPressed || inp2.jumpPressed);

      if (this.finisher.elapsed >= this.finisher.duration || skipRequested) {
        this.completeFinisher();
      }
      this.updateDisplayBars(dt);
      this.input.endFrame();
      return;
    }

    // Authentic KOF-vs-DNF SuperStart black-flash freeze!
    if (this.superFreezeTimer > 0) {
      this.superFreezeTimer = Math.max(0, this.superFreezeTimer - dt);
      if (this.superFreezeTimer <= 0) {
        this.superFreezeHero = null;
      }
      this.vfx.update(dt);
      this.updateEffectsAndTexts(dt);
      this.updateDisplayBars(dt);
      this.input.endFrame();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateDisplayBars(dt);
      this.input.endFrame();
      return;
    }

    if (this.timeStopTimer > 0) {
      this.timeStopTimer = Math.max(0, this.timeStopTimer - dt);
      if (this.timeStopTimer <= 0) this.timeStopOwner = 0;
    }

    // Sample player inputs
    const inputs: Record<1 | 2, PlayerInputState> = {
      1: overrideInputs?.[1] ?? this.input.samplePlayer(1, this.mode, this.elapsedTime),
      2:
        overrideInputs?.[2] ??
        (this.fighters[1]?.isCpu
          ? computePkCpuInput(this.fighters[1], this.fighters[0], dt)
          : this.input.samplePlayer(2, this.mode, this.elapsedTime)),
    };

    // Handle active Boss Sealing QTE
    if (this.sealing?.active) {
      this.updateSealing(dt, inputs);
      this.updateEffectsAndTexts(dt);
      this.updateDisplayBars(dt);
      this.input.endFrame();
      return;
    }

    // Handle PK match phases
    if (this.mode === 'pk' && this.pk) {
      this.updatePkPhase(dt);
      if (this.pk.phase !== 'fighting') {
        for (const f of this.fighters) {
          this.updateFighterPassive(f, dt);
        }
        this.updateEffectsAndTexts(dt);
        this.updateDisplayBars(dt);
        this.input.endFrame();
        return;
      }
    }

    // Update fighters
    for (const f of this.fighters) {
      const fighterTimeScale =
        this.mode === 'pk' && this.timeStopTimer > 0 && this.timeStopOwner !== f.slot
          ? 0.25
          : 1.0;
      this.updateFighter(f, inputs[f.slot], dt * fighterTimeScale);
    }

    // Campaign / Co-op systems
    if (this.mode !== 'pk') {
      this.updateWaves(dt);
      this.updateEnemies(dt);
      this.updatePickups(dt);
      this.checkCoopRevive(dt);
      this.checkCampaignOutcomes(dt);
    } else {
      this.checkPkRoundOutcome();
    }

    this.updateProjectiles(dt);
    this.vfx.update(dt);
    this.updateEffectsAndTexts(dt);
    this.updateCamera(dt);
    this.updateDisplayBars(dt);
    this.input.endFrame();
  }

  private completeFinisher(): void {
    const fin = this.finisher;
    this.finisher = null;
    if (!fin) return;

    if (fin.onDoneKind === 'boss_seal' || fin.onDoneKind === 'boss_kill') {
      const boss = this.enemies.find((e) => e.uid === fin.targetUid);
      const killer =
        this.fighters.find((f) => f.slot === fin.killerSlot) ??
        this.fighters.find((f) => f.state !== 'dead') ??
        this.fighters[0];
      if (boss && boss.state !== 'dead' && boss.state !== 'sealed') {
        const isSeal = fin.onDoneKind === 'boss_seal';
        this.killEnemy(boss, killer, isSeal);
        if (isSeal) {
          this.callbacks.onBossSealed?.(boss.name);
        }
      }
    } else if (fin.onDoneKind === 'pk_ko' && fin.pkWinnerSlot) {
      this.resolvePkRoundWin(fin.pkWinnerSlot, 'K.O.!');
    }
  }

  private updatePkPhase(dt: number): void {
    const pk = this.pk!;
    if (pk.phase === 'intro') {
      pk.phaseTimer -= dt;
      if (pk.phaseTimer <= 0.45) pk.bannerText = 'FIGHT!';
      if (pk.phaseTimer <= 0) {
        pk.phase = 'fighting';
        pk.bannerText = '';
      }
    } else if (pk.phase === 'fighting') {
      pk.roundTimer = Math.max(0, pk.roundTimer - dt);
      if (pk.roundTimer <= 0) {
        const r1 = this.fighters[0].hp / this.fighters[0].maxHp;
        const r2 = this.fighters[1].hp / this.fighters[1].maxHp;
        this.resolvePkRoundWin(r1 >= r2 ? 1 : 2, 'TIME UP!');
      }
    } else if (pk.phase === 'ko') {
      pk.phaseTimer -= dt;
      if (pk.phaseTimer <= 0) {
        if (pk.p1Wins >= 2 || pk.p2Wins >= 2) {
          pk.phase = 'match_over';
          pk.winnerSlot = pk.p1Wins >= 2 ? 1 : 2;
          pk.bannerText = `${this.fighters[pk.winnerSlot - 1].name} 获胜！`;
          this.callbacks.onPkMatchEnd?.(pk.winnerSlot, pk);
        } else {
          pk.round += 1;
          this.resetPkRound();
        }
      }
    }
  }

  private checkPkRoundOutcome(): void {
    const pk = this.pk;
    if (!pk || pk.phase !== 'fighting' || this.fighters.length < 2 || this.finisher?.active) return;
    const p1Dead = this.fighters[0].state === 'dead';
    const p2Dead = this.fighters[1].state === 'dead';
    if (p1Dead || p2Dead) {
      const winnerSlot: 1 | 2 = p2Dead ? 1 : 2;
      const winner = this.fighters[winnerSlot - 1];
      const loser = this.fighters[winnerSlot === 1 ? 1 : 0];
      this.audio.playKo();
      this.audio.playUltimate();
      this.finisher = createFinisherState({
        heroId: winner.heroId,
        skillName: winner.activeMove?.name ?? HEROES[winner.heroId].moves.skill_o.name,
        targetName: loser.name,
        targetX: loser.x,
        targetY: loser.y,
        targetZ: loser.z,
        heroX: winner.x,
        heroZ: winner.z,
        facing: winner.facing,
        isSeal: false,
        isUltimate: winner.transformed,
        onDoneKind: 'pk_ko',
        killerSlot: winnerSlot,
        pkWinnerSlot: winnerSlot,
      });
    }
  }

  private resolvePkRoundWin(winner: 1 | 2, banner: string): void {
    const pk = this.pk!;
    pk.phase = 'ko';
    pk.phaseTimer = 2.0;
    pk.bannerText = banner;
    if (winner === 1) pk.p1Wins += 1;
    else pk.p2Wins += 1;
    this.audio.playKo();
    this.shakeMagnitude = 8;
    this.shakeTimer = 0.25;
  }

  private updateFighterPassive(f: FighterEntity, dt: number): void {
    f.animTime += dt;
    if (f.state === 'henshin') {
      f.stateTimer -= dt;
      if (f.stateTimer <= 0) {
        f.state = 'idle';
        f.invulnTimer = 0;
      }
    }
  }

  private updateFighter(f: FighterEntity, inp: PlayerInputState, dt: number): void {
    const profile = HEROES[f.heroId];
    f.animTime += dt;
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    if (f.knockdownProtectTimer > 0) f.knockdownProtectTimer = Math.max(0, f.knockdownProtectTimer - dt);
    if (f.perfectGuardTimer > 0) f.perfectGuardTimer = Math.max(0, f.perfectGuardTimer - dt);

    if (f.queueTimer > 0) {
      f.queueTimer = Math.max(0, f.queueTimer - dt);
      if (f.queueTimer <= 0) f.queuedAction = null;
    }

    if (f.comboWindow > 0) {
      f.comboWindow = Math.max(0, f.comboWindow - dt);
      if (f.comboWindow <= 0) {
        f.punchStep = 0;
        f.kickStep = 0;
      }
    }

    if (f.comboDisplayTimer > 0) {
      f.comboDisplayTimer = Math.max(0, f.comboDisplayTimer - dt);
      if (f.comboDisplayTimer <= 0) f.comboHits = 0;
    }

    // Passive energy & guard regeneration
    if (f.state !== 'dead') {
      f.energy = Math.min(f.maxEnergy, f.energy + dt * 0.18);
      if (f.state !== 'guard' && f.state !== 'guard_broken') {
        f.guard = Math.min(f.maxGuard, f.guard + dt * 14);
      }
    }

    // Transformation timer (Ultimate Emperor / Awakened form)
    if (f.transformed) {
      f.transformTimer -= dt;
      f.awakening = Math.max(0, (f.transformTimer / 18) * 100);
      if (f.transformTimer <= 0) {
        f.transformed = false;
        f.awakening = 0;
        if (this.mode !== 'pk') this.audio.setBgm(this.stage.bgmStyle);
        else this.audio.setBgm('pk');
      }
    }

    if (f.state === 'dead') {
      this.integrateVertical(f, dt);
      return;
    }

    // State timers
    if (f.state === 'henshin' || f.state === 'hurt' || f.state === 'wakeup' || f.state === 'guard_broken' || f.state === 'dodge') {
      f.stateTimer -= dt;
      if (f.state === 'dodge') {
        f.x += f.vx * dt;
        this.afterimageTick += dt;
        if (this.afterimageTick >= 0.048) {
          this.afterimageTick = 0;
          this.vfx.spawnAfterimage(
            f.heroId,
            'dodge',
            Math.max(0, 0.24 - f.stateTimer),
            f.x,
            f.y,
            f.z,
            f.facing,
            profile.palette.glow
          );
        }
      } else {
        f.vx *= Math.pow(0.08, dt);
        f.x += f.vx * dt;
      }
      if (f.stateTimer <= 0) {
        f.state = f.y > 0 ? 'jump' : 'idle';
        f.vx = 0;
      }
      this.integrateVertical(f, dt);
      this.clampFighterBounds(f);
      return;
    }

    if (f.state === 'launched') {
      f.x += f.vx * dt;
      f.vx *= Math.pow(0.45, dt);
      const landed = this.integrateVertical(f, dt);
      if (landed) {
        f.state = 'knockdown';
        f.stateTimer = 0.62;
        f.knockdownProtectTimer = 0.62;
        f.vx = 0;
      }
      this.clampFighterBounds(f);
      return;
    }

    if (f.state === 'knockdown') {
      f.stateTimer -= dt;
      if (f.stateTimer <= 0) {
        f.state = 'wakeup';
        f.stateTimer = 0.2;
        f.invulnTimer = 0.45;
      }
      return;
    }

    // Emit high-speed hero afterimages during dash or flashy specials!
    if (f.state === 'dash' || f.state === 'skill') {
      this.afterimageTick += dt;
      if (this.afterimageTick >= 0.048) {
        this.afterimageTick = 0;
        const aKey =
          f.state === 'dash'
            ? 'dash'
            : f.activeMove?.id === 'skill_o_ult'
              ? 'skill_o'
              : (f.activeMove?.id ?? 'stand');
        this.vfx.spawnAfterimage(
          f.heroId,
          aKey,
          f.state === 'skill' ? f.moveElapsed : f.animTime,
          f.x,
          f.y,
          f.z,
          f.facing,
          profile.palette.glow
        );
      }
    }

    // Active attack or skill execution (with KOF/DNF cancel & 180ms pre-input buffer!)
    if ((f.state === 'attack' || f.state === 'skill') && f.activeMove) {
      this.updateActiveMove(f, inp, dt);
      this.integrateVertical(f, dt);
      this.clampFighterBounds(f);
      return;
    }

    // Awakening / Ultimate Emperor Form activation (H)
    if (inp.awakenPressed && f.awakening >= 100 && !f.transformed) {
      this.activateTransformation(f);
      return;
    }

    // Check Specials (O / I / U)
    if (inp.skillOPressed) {
      const move = f.transformed ? profile.moves.skill_o_ult : profile.moves.skill_o;
      if (this.tryStartMove(f, move, true)) return;
    }
    if (inp.skillIPressed) {
      if (this.tryStartMove(f, profile.moves.skill_i, true)) return;
    }
    if (inp.skillUPressed) {
      if (this.tryStartMove(f, profile.moves.skill_u, true)) return;
    }

    // Dodge roll (L + direction) or Guard (Hold L — Emperor Aurora Shield Perfect Parry)
    const movingDirX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (inp.dodgePressed && movingDirX !== 0 && f.y === 0) {
      this.startDodgeRoll(f, movingDirX > 0 ? 1 : -1);
      return;
    }
    if (inp.dodgeHeld && f.y === 0 && f.guard > 0) {
      if (f.state !== 'guard') {
        f.perfectGuardTimer = 0.24;
      }
      f.state = 'guard';
      f.vx = 0;
      f.vz = 0;
      return;
    } else if (f.state === 'guard') {
      f.state = 'idle';
    }

    // KOF/DNF Dual-Button J (5-hit Punch + Command Moves)
    if (inp.attackPressed) {
      if (f.y > 0) {
        if (this.tryStartMove(f, profile.moves.air_p, false)) return;
      } else if (f.state === 'dash') {
        if (this.tryStartMove(f, profile.moves.dash, false)) return;
      } else if (inp.cmdSpinAttack) {
        if (this.tryStartMove(f, profile.moves.cmd_spin, false)) return;
      } else if (inp.cmdDownAttack) {
        if (this.tryStartMove(f, profile.moves.cmd_down, false)) return;
      } else {
        const nextStep = (f.punchStep % 5) + 1;
        f.punchStep = nextStep;
        f.kickStep = 0;
        f.comboWindow = 0.62;
        const moveKey = `p${nextStep}` as MoveKind;
        if (this.tryStartMove(f, profile.moves[moveKey], false)) return;
      }
    }

    // KOF/DNF Dual-Button K (5-hit Kick + S+K Launcher)
    if (inp.kickPressed) {
      if (f.y > 0) {
        if (this.tryStartMove(f, profile.moves.air_k, false)) return;
      } else if (inp.cmdDownKick) {
        if (this.tryStartMove(f, profile.moves.cmd_k, false)) return;
      } else {
        const nextStep = (f.kickStep % 5) + 1;
        f.kickStep = nextStep;
        f.punchStep = 0;
        f.comboWindow = 0.62;
        const moveKey = `k${nextStep}` as MoveKind;
        if (this.tryStartMove(f, profile.moves[moveKey], false)) return;
      }
    }

    // Jump (Space) — Fengying & Emperor support double jump!
    if (inp.jumpPressed && f.jumpsRemaining > 0) {
      f.vy = profile.jumpForce;
      f.jumpsRemaining -= 1;
      f.state = 'jump';
      this.audio.playJump();
    }

    // Double-tap Dash (A/D)
    if (inp.dashDir !== 0 && f.y === 0) {
      f.facing = inp.dashDir;
      f.state = 'dash';
      f.stateTimer = 0.28;
      f.vx = inp.dashDir * profile.dashSpeed;
      this.audio.playJump();
    }

    // Movement
    if (f.state === 'dash') {
      f.stateTimer -= dt;
      f.x += f.vx * dt;
      if (f.stateTimer <= 0 || (movingDirX !== 0 && movingDirX !== f.facing)) {
        f.state = 'idle';
      }
    } else {
      const moveX = movingDirX;
      const moveZ = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
      if (moveX !== 0) f.facing = moveX > 0 ? 1 : -1;
      const speedMul = f.transformed ? 1.16 : 1.0;
      f.vx = moveX * profile.moveSpeed * speedMul;
      f.vz = moveZ * profile.moveSpeed * 0.62 * speedMul;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      if (f.y === 0) {
        f.state = moveX !== 0 || moveZ !== 0 ? 'walk' : 'idle';
      }
    }

    const landed = this.integrateVertical(f, dt);
    if (landed && f.state === 'jump') {
      f.state = 'idle';
    }
    this.clampFighterBounds(f);
  }

  private startDodgeRoll(f: FighterEntity, dir: 1 | -1): void {
    const profile = HEROES[f.heroId];
    f.facing = dir;
    f.activeMove = null;
    f.queuedAction = null;
    f.queueTimer = 0;
    f.state = 'dodge';
    f.stateTimer = 0.24;
    f.invulnTimer = 0.28;
    f.vx = dir * profile.dashSpeed * 1.1;
    this.audio.playJump();
  }

  private activateTransformation(f: FighterEntity): void {
    const profile = HEROES[f.heroId];
    f.transformed = true;
    f.transformTimer = 18.0;
    f.invulnTimer = 0.85;
    f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.2));
    f.energy = Math.min(f.maxEnergy, f.energy + 3.0);
    f.state = 'henshin';
    f.stateTimer = 0.55;
    this.superFreezeTimer = 0.26;
    this.superFreezeHero = f.heroId;

    const title = f.heroId === 'dihuang' ? '终极帝皇形态 · 帝皇战戟降临！' : `${f.name} · 铠甲觉醒！`;
    this.cutin = {
      heroId: f.heroId,
      heroName: f.name,
      skillName: title,
      portraitUrl: profile.portraitUrl,
      color: profile.palette.glow,
      timer: 1.2,
      maxTimer: 1.2,
    };
    this.effects.push({
      uid: nextUid('fx'),
      kind: 'super_ring',
      x: f.x,
      y: 44,
      z: f.z + 2,
      radius: 90,
      color: profile.palette.glow,
      secondaryColor: '#ffffff',
      life: 0.45,
      maxLife: 0.45,
    });
    this.effects.push({
      uid: nextUid('fx'),
      kind: f.heroId === 'dihuang' ? 'emperor_henshin' : 'henshin_beam',
      x: f.x,
      y: 0,
      z: f.z,
      radius: 82,
      color: profile.palette.glow,
      secondaryColor: '#ffffff',
      life: 0.95,
      maxLife: 0.95,
      text: title,
    });
    this.vfx.spawnSkillBurst(f.x, 20, f.z, f.heroId, profile.palette.glow);
    this.audio.playUltimate();
    if (f.heroId === 'dihuang') {
      this.audio.setBgm('emperor');
    }
  }

  private tryStartMove(f: FighterEntity, move: MoveSpec, isSkill: boolean): boolean {
    if (f.energy + 0.001 < move.energyCost) {
      this.texts.push({
        uid: nextUid('txt'),
        x: f.x,
        y: f.y + 76,
        z: f.z,
        text: `能量不足 (${move.energyCost}格)`,
        color: '#88d8ff',
        size: 13,
        life: 0.55,
        maxLife: 0.55,
      });
      return false;
    }

    f.energy = Math.max(0, f.energy - move.energyCost);
    f.activeMove = move;
    f.moveElapsed = 0;
    f.moveHitIds = new Set();
    f.moveHitStep = 0;
    f.queuedAction = null;
    f.queueTimer = 0;
    f.state = isSkill ? 'skill' : 'attack';
    f.stateTimer = move.duration;
    if (move.invulnerable) {
      f.invulnTimer = Math.max(f.invulnTimer, move.duration * 0.85);
    }

    // Authentic KOF-vs-DNF SuperStart black-flash & signature hero TV special effects!
    if (move.superStart) {
      this.superFreezeTimer = 0.28;
      this.superFreezeHero = f.heroId;
      this.effects.push({
        uid: nextUid('fx'),
        kind: 'super_ring',
        x: f.x,
        y: f.y + 44,
        z: f.z + 2,
        radius: 82,
        color: move.color,
        secondaryColor: '#ffffff',
        life: 0.42,
        maxLife: 0.42,
      });
      this.vfx.spawnSkillBurst(f.x, f.y, f.z, f.heroId, move.color);

      // TV-Accurate Emperor Hero Five-Element Seal Cards on O / I!
      if (f.heroId === 'dihuang' && (move.id === 'skill_o' || move.id === 'skill_o_ult' || move.id === 'skill_i')) {
        this.effects.push({
          uid: nextUid('fx'),
          kind: 'five_seal_cards',
          x: f.x,
          y: f.y,
          z: f.z + 3,
          radius: 90,
          color: '#ffe866',
          life: 0.92,
          maxLife: 0.92,
          facing: f.facing,
        });
      } else if (f.heroId === 'dihu') {
        this.effects.push({
          uid: nextUid('fx'),
          kind: 'earth_crack',
          x: f.x + f.facing * 52,
          y: 0,
          z: f.z,
          radius: move.id === 'skill_o' || move.id === 'skill_o_ult' ? 175 : 115,
          color: '#ffb41a',
          life: 0.65,
          maxLife: 0.65,
        });
      } else if (f.heroId === 'heixi') {
        this.effects.push({
          uid: nextUid('fx'),
          kind: 'water_surge',
          x: f.x + f.facing * 45,
          y: 0,
          z: f.z,
          radius: move.id === 'skill_o' || move.id === 'skill_o_ult' ? 165 : 115,
          color: '#29d2ff',
          life: 0.65,
          maxLife: 0.65,
        });
      } else if (f.heroId === 'xueao') {
        const count = move.id === 'skill_i' ? 3 : 2;
        for (let b = 0; b < count; b++) {
          this.vfx.spawnLightningColumn(f.x + f.facing * (70 + b * 62), f.z, '#b8f2ff');
        }
      }
    }

    if (move.timeStopDuration) {
      this.timeStopTimer = this.mode === 'pk' ? 1.8 : move.timeStopDuration;
      this.timeStopOwner = f.slot;
      this.audio.playTimeStop();
      this.effects.push({
        uid: nextUid('fx'),
        kind: 'taiji_timestop',
        x: f.x,
        y: 0,
        z: f.z,
        radius: 220,
        color: '#ffe866',
        secondaryColor: '#2de4ff',
        life: 1.3,
        maxLife: 1.3,
        text: '禅定印 · 时空冻结',
      });
    } else if (move.cutinText) {
      const profile = HEROES[f.heroId];
      this.cutin = {
        heroId: f.heroId,
        heroName: f.name,
        skillName: move.cutinText,
        portraitUrl: profile.portraitUrl,
        color: move.color,
        timer: 1.05,
        maxTimer: 1.05,
      };
      this.audio.playUltimate();
      this.shakeMagnitude = 7.5;
      this.shakeTimer = 0.22;
    } else if (isSkill) {
      this.audio.playSkill();
    } else {
      this.audio.playSlash();
    }

    return true;
  }

  private updateActiveMove(f: FighterEntity, inp: PlayerInputState, dt: number): void {
    const move = f.activeMove!;
    const profile = HEROES[f.heroId];
    const prevElapsed = f.moveElapsed;
    f.moveElapsed += dt;

    // 180ms pre-input buffer during normal attacks!
    if (f.state === 'attack') {
      if (inp.skillOPressed) {
        f.queuedAction = 'skill_o';
        f.queueTimer = INPUT_BUFFER_WINDOW;
      } else if (inp.skillIPressed) {
        f.queuedAction = 'skill_i';
        f.queueTimer = INPUT_BUFFER_WINDOW;
      } else if (inp.skillUPressed) {
        f.queuedAction = 'skill_u';
        f.queueTimer = INPUT_BUFFER_WINDOW;
      } else if (inp.kickPressed) {
        f.queuedAction = 'kick';
        f.queueTimer = INPUT_BUFFER_WINDOW;
      } else if (inp.attackPressed) {
        f.queuedAction = 'punch';
        f.queueTimer = INPUT_BUFFER_WINDOW;
      }
    }

    // Forward lunge during active frames
    if (move.lungeSpeed && f.moveElapsed >= move.hitStart * 0.5 && f.moveElapsed <= move.hitEnd) {
      f.x += f.facing * move.lungeSpeed * dt;
    }

    // Spawn projectiles at hitStart
    if (move.projectile && prevElapsed < move.hitStart && f.moveElapsed >= move.hitStart) {
      spawnMoveProjectiles(f, move, this.projectiles);
    }

    // Spawn slash/ring visual at hitStart
    if (prevElapsed < move.hitStart && f.moveElapsed >= move.hitStart) {
      this.effects.push({
        uid: nextUid('fx'),
        kind: move.aoeRadius ? 'ring' : 'slash',
        x: f.x + (move.aoeRadius ? 0 : f.facing * (move.rangeX * 0.48)),
        y: f.y + 40,
        z: f.z + 1,
        radius: move.aoeRadius ?? move.rangeX * 0.55,
        color: move.color,
        secondaryColor: '#ffffff',
        life: 0.22,
        maxLife: 0.22,
        facing: f.facing,
      });
    }

    // Active hit frames (supports multi-hit moves!)
    if (f.moveElapsed >= move.hitStart && f.moveElapsed <= move.hitEnd) {
      const multi = Math.max(1, move.multiHits ?? 1);
      const span = Math.max(0.05, move.hitEnd - move.hitStart);
      const currentStep = Math.min(multi - 1, Math.floor(((f.moveElapsed - move.hitStart) / span) * multi));
      if (currentStep > f.moveHitStep) {
        f.moveHitStep = currentStep;
        f.moveHitIds.clear();
      }
      this.evaluateFighterMoveHits(f, move);
    }

    // KOF/DNF Cancel system: normals can cancel into specials / commands / dodge once hitStart passes!
    const isNormalChain =
      f.state === 'attack' &&
      (move.id.startsWith('p') || move.id.startsWith('k') || move.id === 'dash');

    if (isNormalChain && f.moveElapsed >= move.hitStart) {
      // Special cancel (direct or buffered)
      if (inp.skillOPressed || f.queuedAction === 'skill_o') {
        const ult = f.transformed ? profile.moves.skill_o_ult : profile.moves.skill_o;
        if (this.tryStartMove(f, ult, true)) return;
      }
      if (inp.skillIPressed || f.queuedAction === 'skill_i') {
        if (this.tryStartMove(f, profile.moves.skill_i, true)) return;
      }
      if (inp.skillUPressed || f.queuedAction === 'skill_u') {
        if (this.tryStartMove(f, profile.moves.skill_u, true)) return;
      }

      // Command move cancel
      if (f.y === 0) {
        if (inp.attackPressed && inp.cmdSpinAttack) {
          if (this.tryStartMove(f, profile.moves.cmd_spin, false)) return;
        }
        if (inp.attackPressed && inp.cmdDownAttack) {
          if (this.tryStartMove(f, profile.moves.cmd_down, false)) return;
        }
        if (inp.kickPressed && inp.cmdDownKick) {
          if (this.tryStartMove(f, profile.moves.cmd_k, false)) return;
        }
        // Dodge roll cancel
        const movingDirX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (inp.dodgePressed && movingDirX !== 0) {
          this.startDodgeRoll(f, movingDirX > 0 ? 1 : -1);
          return;
        }
      }
    }

    // Punch (p1..p5) & Kick (k1..k5) seamless chaining + cross-chaining once hitEnd passes!
    if (
      f.state === 'attack' &&
      (move.id.startsWith('p') || move.id.startsWith('k')) &&
      f.moveElapsed >= move.hitEnd
    ) {
      const currentNum = Number(move.id.slice(1));
      const wantPunch = inp.attackPressed || f.queuedAction === 'punch';
      const wantKick = inp.kickPressed || f.queuedAction === 'kick';

      if (currentNum < 5 && (wantPunch || wantKick)) {
        const nextNum = currentNum + 1;
        f.comboWindow = 0.62;
        if (wantKick) {
          f.kickStep = nextNum;
          f.punchStep = 0;
          const nextKey = `k${nextNum}` as MoveKind;
          if (this.tryStartMove(f, profile.moves[nextKey], false)) return;
        } else {
          f.punchStep = nextNum;
          f.kickStep = 0;
          const nextKey = `p${nextNum}` as MoveKind;
          if (this.tryStartMove(f, profile.moves[nextKey], false)) return;
        }
      }
    }

    if (f.moveElapsed >= move.duration) {
      f.activeMove = null;
      f.state = f.y > 0 ? 'jump' : 'idle';
    }
  }

  private evaluateFighterMoveHits(attacker: FighterEntity, move: MoveSpec): void {
    const ctx = this.makeHitContext();

    if (this.mode === 'pk') {
      for (const target of this.fighters) {
        if (target.team === attacker.team || fHitCheck(attacker, target.slot)) continue;
        if (isMoveInRange(attacker, move, target.x, target.y, target.z)) {
          attacker.moveHitIds.add(`fighter_${target.slot}`);
          const profile = HEROES[attacker.heroId];
          const dmg =
            (move.damage / Math.max(1, move.multiHits ?? 1)) *
            profile.powerScale *
            (attacker.transformed ? 1.25 : 1.0);
          applyHitToFighter(
            target,
            dmg,
            move.guardDamage / Math.max(1, move.multiHits ?? 1),
            move.knockbackX,
            move.launchY,
            attacker.facing,
            move.color,
            ctx,
            attacker,
            Boolean(move.hitsGrounded),
            Boolean(move.breaksSuperArmor)
          );
        }
      }
      return;
    }

    // Hit enemies
    for (const enemy of this.enemies) {
      if (attacker.moveHitIds.has(enemy.uid)) continue;
      if (isMoveInRange(attacker, move, enemy.x, enemy.y, enemy.z)) {
        attacker.moveHitIds.add(enemy.uid);
        const landed = applyFighterHitToEnemy(attacker, enemy, move, ctx);
        if (landed) {
          this.handleEnemyPostDamage(attacker, enemy);
        }
      }
    }

    // Hit breakable supply crates
    for (const crate of this.crates) {
      if (crate.broken || attacker.moveHitIds.has(crate.uid)) continue;
      if (isMoveInRange(attacker, move, crate.x, 0, crate.z)) {
        attacker.moveHitIds.add(crate.uid);
        crate.hp -= Math.max(25, move.damage);
        crate.flashTimer = 0.14;
        this.audio.playHit(false);
        if (crate.hp <= 0) {
          crate.broken = true;
          this.pickups.push({
            uid: nextUid('pick'),
            kind: crate.drop,
            x: crate.x,
            z: crate.z,
            y: 22,
            vy: 210,
            life: 16,
          });
          this.effects.push({
            uid: nextUid('fx'),
            kind: 'explosion',
            x: crate.x,
            y: 22,
            z: crate.z,
            radius: 36,
            color: '#f2b84b',
            life: 0.24,
            maxLife: 0.24,
          });
        }
      }
    }
  }

  private handleEnemyPostDamage(attacker: FighterEntity, enemy: EnemyEntity): void {
    // Track last hit non-boss enemy for original EnemyHpBarMc HUD!
    if (!enemy.isBoss) {
      this.lastHitEnemyUid = enemy.uid;
      this.lastHitEnemyTimer = 3.5;
    }

    // Check Boss Residual HP Sealing QTE trigger (<=15% HP)
    if (!this.sealing && shouldTriggerSeal(enemy)) {
      enemy.state = 'dying_seal';
      enemy.vx = 0;
      enemy.vy = 0;
      enemy.y = 0;
      this.sealing = createSealingState(enemy);
      this.texts.push({
        uid: nextUid('txt'),
        x: enemy.x,
        y: 96,
        z: enemy.z,
        text: '濒死失衡！按 J→K→O 或 H 光影封印！',
        color: '#ffe966',
        size: 16,
        life: 1.5,
        maxLife: 1.5,
      });
      return;
    }

    if (enemy.hp <= 0 && enemy.state !== 'dead' && enemy.state !== 'sealed') {
      if (enemy.isBoss && !this.finisher?.active) {
        // Trigger full-screen TV Tokusatsu KO Finisher animation on Boss kill!
        enemy.hp = 0;
        enemy.state = 'dying_seal';
        this.audio.playSealComplete();
        this.finisher = createFinisherState({
          heroId: attacker.heroId,
          skillName: attacker.activeMove?.name ?? HEROES[attacker.heroId].moves.skill_o.name,
          targetName: enemy.name,
          targetX: enemy.x,
          targetY: enemy.y,
          targetZ: enemy.z,
          heroX: attacker.x,
          heroZ: attacker.z,
          facing: attacker.facing,
          isSeal: false,
          isUltimate: attacker.transformed,
          onDoneKind: 'boss_kill',
          targetUid: enemy.uid,
          killerSlot: attacker.slot,
        });
        return;
      }
      this.killEnemy(enemy, attacker, false);
    }
  }

  private killEnemy(enemy: EnemyEntity, killer: FighterEntity, sealed: boolean): void {
    const tpl = ENEMIES[enemy.templateId];
    enemy.hp = 0;
    enemy.state = sealed ? 'sealed' : 'dead';
    enemy.stateTimer = 0.85;
    killer.score += tpl.scoreReward + (sealed ? SEAL_BONUS_SCORE : 0);

    // Grant XP to all living teammates
    for (const f of this.fighters) {
      if (f.state === 'dead') continue;
      f.xp += tpl.xpReward;
      while (f.xp >= f.xpToNext) {
        f.xp -= f.xpToNext;
        f.level += 1;
        f.xpToNext = Math.round(f.xpToNext * 1.38);
        f.maxHp += 80;
        f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.35));
        this.effects.push({
          uid: nextUid('fx'),
          kind: 'level_up',
          x: f.x,
          y: 0,
          z: f.z,
          radius: 60,
          color: '#4ef78a',
          life: 0.9,
          maxLife: 0.9,
          text: `LEVEL UP! Lv.${f.level}`,
        });
        this.audio.playSealStep();
      }
    }

    // Chance to drop HP or Energy pickup
    if (!enemy.isBoss && Math.random() < 0.28) {
      this.pickups.push({
        uid: nextUid('pick'),
        kind: Math.random() < 0.6 ? 'hp' : 'energy',
        x: enemy.x,
        z: enemy.z,
        y: 24,
        vy: 195,
        life: 14,
      });
    }
  }

  private updateSealing(dt: number, inputs: Record<1 | 2, PlayerInputState>): void {
    const seal = this.sealing!;
    const pressed = {
      j: inputs[1].attackPressed || inputs[2].attackPressed,
      k: inputs[1].kickPressed || inputs[2].kickPressed || inputs[1].jumpPressed || inputs[2].jumpPressed,
      o: inputs[1].skillOPressed || inputs[2].skillOPressed,
      h: inputs[1].awakenPressed || inputs[2].awakenPressed,
    };

    const stepRes = handleSealInput(seal, pressed);
    if (stepRes === 'step') {
      this.audio.playSealStep();
      this.shakeMagnitude = 4.5;
      this.shakeTimer = 0.12;
    } else if (stepRes === 'complete') {
      this.audio.playSealComplete();
      this.shakeMagnitude = 10;
      this.shakeTimer = 0.32;
      const boss = this.enemies.find((e) => e.uid === seal.targetUid);
      const killer = this.fighters.find((f) => f.state !== 'dead') ?? this.fighters[0];
      if (boss) {
        // Launch full-screen TV Tokusatsu Sealing Finisher Cutscene!
        this.sealing = null;
        this.finisher = createFinisherState({
          heroId: killer.heroId,
          skillName: HEROES[killer.heroId].moves.skill_o.name,
          targetName: boss.name,
          targetX: boss.x,
          targetY: boss.y,
          targetZ: boss.z,
          heroX: killer.x,
          heroZ: killer.z,
          facing: killer.facing,
          isSeal: true,
          isUltimate: killer.transformed,
          onDoneKind: 'boss_seal',
          targetUid: boss.uid,
          killerSlot: killer.slot,
        });
        return;
      }
    }

    const timerRes = updateSealingTimer(seal, dt);
    if (timerRes === 'sealed_done') {
      const boss = this.enemies.find((e) => e.uid === seal.targetUid);
      if (boss) {
        const killer = this.fighters.find((f) => f.state !== 'dead') ?? this.fighters[0];
        this.killEnemy(boss, killer, true);
        this.callbacks.onBossSealed?.(boss.name);
      }
      this.sealing = null;
    } else if (timerRes === 'timeout') {
      const boss = this.enemies.find((e) => e.uid === seal.targetUid);
      if (boss) {
        const heal = Math.round(boss.maxHp * SEAL_TIMEOUT_HEAL_RATIO);
        boss.hp = Math.min(boss.maxHp, boss.hp + heal);
        boss.state = 'idle';
        boss.phase = 2;
        boss.superArmor = boss.maxSuperArmor;
        this.texts.push({
          uid: nextUid('txt'),
          x: boss.x,
          y: 94,
          z: boss.z,
          text: `封印失败！BOSS 狂暴回血 +${heal}`,
          color: '#ff4252',
          size: 16,
          life: 1.35,
          maxLife: 1.35,
        });
      }
      this.sealing = null;
    }
  }

  private updateWaves(dt: number): void {
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      this.pendingSpawns[i].delay -= dt;
      if (this.pendingSpawns[i].delay <= 0) {
        const sp = this.pendingSpawns.splice(i, 1)[0];
        this.spawnEnemy(sp.archetype, sp.x, sp.z);
      }
    }

    const leadX = Math.max(...this.fighters.map((f) => f.x));

    if (!this.waveActive && this.waveIndex < this.stage.waves.length) {
      const wave = this.stage.waves[this.waveIndex];
      if (leadX >= wave.triggerX) {
        this.waveActive = true;
        this.waveLocked = true;
        this.waveLockX = wave.lockX;
        if (wave.isBossWave) {
          this.bossWarningTimer = 2.1;
          this.audio.setBgm(this.stage.id === STAGES.length ? 'final' : 'boss');
        }
        const scaleCount = this.mode === 'coop' ? 1.25 : 1.0;
        for (const sp of wave.spawns) {
          const sx = Math.max(wave.lockX + 24, Math.min(this.stage.width - 34, wave.lockX + sp.offsetX));
          this.pendingSpawns.push({
            archetype: sp.archetype,
            x: sx,
            z: sp.z,
            delay: sp.delay ?? 0,
          });
        }
        if (scaleCount > 1 && !wave.isBossWave) {
          this.pendingSpawns.push(
            {
              archetype: wave.spawns[0].archetype,
              x: Math.min(this.stage.width - 40, wave.lockX + 560),
              z: 372,
              delay: 0.85,
            },
            {
              archetype: wave.spawns[1]?.archetype ?? wave.spawns[0].archetype,
              x: Math.max(wave.lockX + 24, wave.lockX - 30),
              z: 344,
              delay: 1.9,
            }
          );
        }
      }
    }

    if (this.waveActive) {
      const aliveEnemies = this.enemies.filter((e) => e.state !== 'dead' && e.state !== 'sealed');
      if (aliveEnemies.length === 0 && this.pendingSpawns.length === 0) {
        this.waveActive = false;
        this.waveLocked = false;
        this.waveIndex += 1;
        if (this.waveIndex >= this.stage.waves.length) {
          this.stageCleared = true;
          this.stageClearDelay = 1.65;
        }
      }
    }
  }

  public spawnEnemy(archetype: EnemyArchetype, x: number, z: number): EnemyEntity {
    const tpl = ENEMIES[archetype];
    const coopHpMul = this.mode === 'coop' ? 1.3 : 1.0;
    const maxHp = Math.round(tpl.maxHp * coopHpMul);
    const enemy: EnemyEntity = {
      uid: nextUid('en'),
      templateId: archetype,
      name: tpl.name,
      title: tpl.title,
      isBoss: tpl.isBoss,
      x,
      y: 0,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: -1,
      hp: maxHp,
      maxHp,
      displayHp: maxHp,
      superArmor: tpl.superArmor,
      maxSuperArmor: tpl.superArmor,
      state: 'spawn',
      stateTimer: 0.35,
      attackCooldown: 0.7 + Math.random() * 0.5,
      attackKind: 'melee',
      attackHitDone: false,
      invulnTimer: 0.25,
      flashTimer: 0,
      knockdownProtectTimer: 0,
      phase: 1,
      scale: tpl.scale,
      animTime: Math.random() * 5,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private updateEnemies(dt: number): void {
    const frozen = this.timeStopTimer > 0;
    const ctx = this.makeHitContext();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
      if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);
      if (e.knockdownProtectTimer > 0) e.knockdownProtectTimer = Math.max(0, e.knockdownProtectTimer - dt);

      if (e.state === 'dead' || e.state === 'sealed') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      if (e.state === 'dying_seal') {
        e.animTime += dt;
        continue;
      }

      if (frozen) continue;

      e.animTime += dt;

      if (e.state === 'spawn') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'idle';
        continue;
      }

      if (e.state === 'hurt') {
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.08, dt);
        e.x += e.vx * dt;
        if (e.stateTimer <= 0) {
          e.state = 'idle';
          e.vx = 0;
        }
        this.clampEnemyBounds(e);
        continue;
      }

      if (e.state === 'launched') {
        e.x += e.vx * dt;
        e.vx *= Math.pow(0.42, dt);
        e.vy -= GRAVITY * dt;
        e.y += e.vy * dt;
        if (e.y <= 0) {
          e.y = 0;
          e.vy = 0;
          e.vx = 0;
          e.state = 'knockdown';
          e.stateTimer = 0.7;
          e.knockdownProtectTimer = 0.7;
        }
        this.clampEnemyBounds(e);
        continue;
      }

      if (e.state === 'knockdown') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'idle';
        }
        continue;
      }

      const tpl = ENEMIES[e.templateId];

      if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = e.attackKind === 'charge' ? 0.42 : 0.3;
          e.attackHitDone = false;
        }
        continue;
      }

      if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.attackKind === 'charge') {
          e.x += e.facing * tpl.speed * 2.2 * dt;
        }
        if (!e.attackHitDone && e.stateTimer <= 0.2) {
          e.attackHitDone = true;
          if (e.attackKind === 'ranged') {
            this.projectiles.push({
              uid: nextUid('eproj'),
              ownerTeam: 2,
              ownerSlot: 0,
              kind: 'enemy_orb',
              x: e.x + e.facing * 28,
              y: 38,
              z: e.z,
              vx: e.facing * (e.phase === 2 ? 360 : 285),
              vy: 0,
              vz: 0,
              width: 26,
              height: 26,
              damage: Math.round(tpl.damage * (e.phase === 2 ? 1.15 : 1.0)),
              guardDamage: 22,
              knockbackX: 105,
              launchY: 80,
              piercing: false,
              boomerang: false,
              returning: false,
              originX: e.x,
              life: 1.8,
              maxLife: 1.8,
              color: tpl.palette.weapon,
              hitIds: new Set(),
            });
          } else {
            const reachX = Math.round((e.attackKind === 'heavy' ? tpl.attackRange + 24 : tpl.attackRange) * 0.8);
            for (const f of this.fighters) {
              const dx = f.x - e.x;
              const dz = Math.abs(f.z - e.z);
              const inFront = e.facing === 1 ? dx >= -20 && dx <= reachX : dx <= 20 && dx >= -reachX;
              if (inFront && dz <= 36 && f.y <= 78) {
                const dmg = Math.round(
                  tpl.damage * (e.attackKind === 'heavy' ? 1.35 : 1.0) * (e.phase === 2 ? 1.15 : 1.0)
                );
                applyHitToFighter(
                  f,
                  dmg,
                  e.attackKind === 'heavy' ? 38 : 22,
                  e.attackKind === 'heavy' ? 195 : 105,
                  e.attackKind === 'heavy' ? 190 : 0,
                  e.facing,
                  tpl.palette.weapon,
                  ctx,
                  undefined,
                  false,
                  e.attackKind === 'heavy'
                );
              }
            }
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'idle';
          e.attackCooldown = tpl.attackCooldown * (e.phase === 2 ? 0.78 : 1.0);
        }
        this.clampEnemyBounds(e);
        continue;
      }

      // AI chase / initiate attack
      const ai = computeEnemyAI(e, this.fighters, dt);
      if (ai.startAttack) {
        e.state = 'windup';
        e.attackKind = ai.startAttack;
        e.stateTimer = ai.startAttack === 'heavy' ? 0.52 : ai.startAttack === 'charge' ? 0.45 : 0.34;
        continue;
      }
      e.x += ai.moveX * dt;
      e.z += ai.moveZ * dt;
      e.state = Math.abs(ai.moveX) > 2 || Math.abs(ai.moveZ) > 2 ? 'chase' : 'idle';
      this.clampEnemyBounds(e);
    }
  }

  private updateProjectiles(dt: number): void {
    const ctx = this.makeHitContext();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const isFrozen =
        this.timeStopTimer > 0 &&
        (p.ownerSlot === 0 || (this.mode === 'pk' && p.ownerSlot !== this.timeStopOwner));
      if (isFrozen) continue;

      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Boomerang return (Yanlong S+J 烈焰镖!) scaled for 660px width
      if (p.boomerang && !p.returning && Math.abs(p.x - p.originX) >= 235) {
        p.returning = true;
        p.vx = -p.vx;
        p.hitIds.clear();
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;

      let remove = false;
      if (p.ownerTeam === 1 && this.mode !== 'pk') {
        const owner = this.fighters.find((f) => f.slot === p.ownerSlot) ?? this.fighters[0];
        for (const e of this.enemies) {
          if (p.hitIds.has(e.uid) || e.state === 'dead' || e.state === 'sealed' || e.state === 'dying_seal') continue;
          if (Math.abs(e.x - p.x) <= p.width * 0.68 && Math.abs(e.z - p.z) <= 38 && Math.abs(e.y + 36 - p.y) <= p.height) {
            p.hitIds.add(e.uid);
            const syntheticMove: MoveSpec = {
              id: 'skill_i',
              name: p.kind,
              keyHint: '',
              description: '',
              energyCost: 1,
              damage: p.damage,
              guardDamage: p.guardDamage,
              duration: 0.1,
              hitStart: 0,
              hitEnd: 0.1,
              rangeX: p.width,
              rangeZ: 38,
              rangeY: p.height,
              knockbackX: p.knockbackX,
              launchY: p.launchY,
              hitsGrounded: true,
              breaksSuperArmor: p.kind === 'golden_dragon' || p.kind === 'slash_wave',
              color: p.color,
            };
            const landed = applyFighterHitToEnemy(owner, e, syntheticMove, ctx);
            if (landed) this.handleEnemyPostDamage(owner, e);
            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      } else {
        const attacker = p.ownerSlot ? this.fighters.find((f) => f.slot === p.ownerSlot) : undefined;
        for (const f of this.fighters) {
          if (f.team === p.ownerTeam || p.hitIds.has(`f_${f.slot}`)) continue;
          if (Math.abs(f.x - p.x) <= p.width * 0.65 && Math.abs(f.z - p.z) <= 36 && Math.abs(f.y + 38 - p.y) <= p.height) {
            p.hitIds.add(`f_${f.slot}`);
            applyHitToFighter(
              f,
              p.damage,
              p.guardDamage,
              p.knockbackX,
              p.launchY,
              p.vx >= 0 ? 1 : -1,
              p.color,
              ctx,
              attacker,
              true,
              p.kind === 'golden_dragon'
            );
            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) this.projectiles.splice(i, 1);
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.life -= dt;
      if (item.y > 0 || item.vy !== 0) {
        item.vy -= GRAVITY * 0.7 * dt;
        item.y = Math.max(0, item.y + item.vy * dt);
        if (item.y === 0) item.vy = 0;
      }
      if (item.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      for (const f of this.fighters) {
        if (f.state === 'dead') continue;
        if (Math.abs(f.x - item.x) <= 36 && Math.abs(f.z - item.z) <= 32) {
          if (item.kind === 'hp') {
            const heal = Math.round(f.maxHp * 0.3);
            f.hp = Math.min(f.maxHp, f.hp + heal);
            this.texts.push({ uid: nextUid('txt'), x: f.x, y: 76, z: f.z, text: `+${heal} HP`, color: '#5eff88', size: 15, life: 0.8, maxLife: 0.8 });
          } else if (item.kind === 'energy') {
            f.energy = Math.min(f.maxEnergy, f.energy + 3.0);
            this.texts.push({ uid: nextUid('txt'), x: f.x, y: 76, z: f.z, text: '+3 能量', color: '#29e3ff', size: 15, life: 0.8, maxLife: 0.8 });
          } else {
            f.awakening = Math.min(100, f.awakening + 45);
            this.texts.push({ uid: nextUid('txt'), x: f.x, y: 76, z: f.z, text: '+45% 觉醒', color: '#ffe34d', size: 15, life: 0.8, maxLife: 0.8 });
          }
          this.audio.playSealStep();
          this.pickups.splice(i, 1);
          break;
        }
      }
    }
  }

  private checkCoopRevive(dt: number): void {
    if (this.mode !== 'coop' || this.fighters.length < 2) return;
    const anyAlive = this.fighters.some((f) => f.state !== 'dead');
    if (!anyAlive) return;
    for (const f of this.fighters) {
      if (f.state === 'dead') {
        f.reviveTimer -= dt;
        if (f.reviveTimer <= 0) {
          f.state = 'henshin';
          f.stateTimer = 0.6;
          f.invulnTimer = 1.6;
          f.hp = Math.round(f.maxHp * 0.5);
          f.y = 0;
          this.texts.push({
            uid: nextUid('txt'),
            x: f.x,
            y: 84,
            z: f.z,
            text: '铠甲重聚复活！',
            color: '#52f5ff',
            size: 16,
            life: 1.0,
            maxLife: 1.0,
          });
        }
      }
    }
  }

  private checkCampaignOutcomes(dt: number): void {
    const allDead = this.fighters.every((f) => f.state === 'dead');
    if (allDead) {
      const totalScore = this.fighters.reduce((s, f) => s + f.score, 0);
      this.callbacks.onGameOver?.(this.stage.id, totalScore);
      return;
    }

    if (this.stageCleared) {
      this.stageClearDelay -= dt;
      if (this.stageClearDelay <= 0) {
        this.stageCleared = false;
        const totalScore = this.fighters.reduce((s, f) => s + f.score, 0);
        this.callbacks.onStageClear?.(this.stage.id, totalScore, this.stageIndex >= STAGES.length - 1);
      }
    }
  }

  private integrateVertical(f: FighterEntity, dt: number): boolean {
    if (f.y > 0 || f.vy !== 0) {
      f.vy -= GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.jumpsRemaining = HEROES[f.heroId].maxJumps;
        return true;
      }
    }
    return false;
  }

  private clampFighterBounds(f: FighterEntity): void {
    const minX = this.waveLocked ? this.waveLockX + 24 : 28;
    const maxX = this.waveLocked
      ? Math.min(this.stage.width - 28, this.waveLockX + LOGICAL_WIDTH - 24)
      : this.stage.width - 28;
    f.x = Math.max(minX, Math.min(maxX, f.x));
    f.z = Math.max(this.stage.zMin, Math.min(this.stage.zMax, f.z));
  }

  private clampEnemyBounds(e: EnemyEntity): void {
    const minX = this.waveLocked ? this.waveLockX + 18 : 24;
    const maxX = this.waveLocked
      ? Math.min(this.stage.width - 18, this.waveLockX + LOGICAL_WIDTH - 18)
      : this.stage.width - 18;
    e.x = Math.max(minX, Math.min(maxX, e.x));
    e.z = Math.max(this.stage.zMin, Math.min(this.stage.zMax, e.z));
  }

  private updateCamera(dt: number): void {
    if (this.mode === 'pk') {
      this.cameraX = 0;
      return;
    }
    const living = this.fighters.filter((f) => f.state !== 'dead');
    const avgX =
      living.length > 0
        ? living.reduce((acc, f) => acc + f.x, 0) / living.length
        : this.fighters[0].x;
    const targetCam = this.waveLocked
      ? this.waveLockX
      : Math.max(0, Math.min(this.stage.width - LOGICAL_WIDTH, avgX - LOGICAL_WIDTH * 0.36));
    this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 6.5);
  }

  private updateEffectsAndTexts(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += 32 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (const c of this.crates) {
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
    }
  }

  private updateDisplayBars(dt: number): void {
    for (const f of this.fighters) {
      f.displayHp += (f.hp - f.displayHp) * Math.min(1, dt * 7);
    }
    for (const e of this.enemies) {
      e.displayHp += (e.hp - e.displayHp) * Math.min(1, dt * 7);
    }
  }

  getHudSnapshot(): HudSnapshot {
    const activeBoss = this.enemies.find((e) => e.isBoss && e.state !== 'dead' && e.state !== 'sealed') ?? null;
    const hitTarget =
      !activeBoss && this.lastHitEnemyUid && this.lastHitEnemyTimer > 0
        ? this.enemies.find(
            (e) => e.uid === this.lastHitEnemyUid && !e.isBoss && e.state !== 'dead' && e.state !== 'sealed'
          ) ?? null
        : null;

    return {
      mode: this.mode,
      stageNumber: this.stage.id,
      stageName: this.stage.name,
      waveIndex: this.waveIndex,
      waveCount: this.stage.waves.length,
      showGoArrow: this.mode !== 'pk' && !this.waveLocked && !this.stageCleared && this.waveIndex > 0,
      timeStopActive: this.timeStopTimer > 0,
      timeStopOwner: this.timeStopOwner,
      finisherActive: Boolean(this.finisher?.active),
      fighters: this.fighters.map((f) => {
        const p = HEROES[f.heroId];
        return {
          slot: f.slot,
          heroId: f.heroId,
          name: f.transformed && f.heroId === 'dihuang' ? '终极帝皇侠' : f.name,
          portraitUrl: p.portraitUrl,
          hp: Math.ceil(f.hp),
          maxHp: f.maxHp,
          displayHp: f.displayHp,
          guard: f.guard,
          maxGuard: f.maxGuard,
          guardBroken: f.state === 'guard_broken',
          energy: f.energy,
          maxEnergy: f.maxEnergy,
          awakening: f.awakening,
          transformed: f.transformed,
          level: f.level,
          score: f.score,
          comboHits: f.comboHits,
          isCpu: f.isCpu,
          alive: f.state !== 'dead',
          reviveTimer: f.reviveTimer,
          accentColor: p.palette.glow,
        };
      }),
      boss: activeBoss
        ? {
            name: activeBoss.name,
            title: activeBoss.title,
            hp: Math.ceil(activeBoss.hp),
            maxHp: activeBoss.maxHp,
            displayHp: activeBoss.displayHp,
            phase: activeBoss.phase,
            dyingForSeal: activeBoss.state === 'dying_seal',
          }
        : null,
      targetEnemy: hitTarget
        ? {
            name: hitTarget.name,
            hp: Math.ceil(hitTarget.hp),
            maxHp: hitTarget.maxHp,
            displayHp: hitTarget.displayHp,
          }
        : null,
      sealing: this.sealing ? { ...this.sealing } : null,
      pk: this.pk ? { ...this.pk } : null,
      cutin: this.cutin ? { ...this.cutin } : null,
      muted: this.audio.isMuted(),
    };
  }
}

function fHitCheck(attacker: FighterEntity, targetSlot: 1 | 2): boolean {
  return attacker.moveHitIds.has(`fighter_${targetSlot}`);
}
