export type GameMode = 'campaign' | 'coop' | 'pk';
export type PlayableHeroId = 'yanlong' | 'fengying' | 'dihu' | 'heixi' | 'xueao' | 'dihuang';
export type RosterSlotId = PlayableHeroId;
export type P2KeyScheme = 'numpad' | 'compact';

export type ScreenState =
  | 'intro'
  | 'title'
  | 'select'
  | 'playing'
  | 'paused'
  | 'stage_clear'
  | 'campaign_victory'
  | 'pk_result'
  | 'game_over';

export type FighterState =
  | 'henshin'
  | 'idle'
  | 'walk'
  | 'dash'
  | 'jump'
  | 'attack'
  | 'skill'
  | 'guard'
  | 'dodge'
  | 'hurt'
  | 'launched'
  | 'knockdown'
  | 'wakeup'
  | 'guard_broken'
  | 'dead';

export type MoveKind =
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p5'
  | 'k1'
  | 'k2'
  | 'k3'
  | 'k4'
  | 'k5'
  | 'air_p'
  | 'air_k'
  | 'dash'
  | 'cmd_down'    // S + J
  | 'cmd_spin'    // SD + J
  | 'cmd_k'       // S + K / W + K
  | 'skill_u'     // U (1格必杀 + SuperStart)
  | 'skill_i'     // I (2格必杀 + SuperStart)
  | 'skill_o'     // O (3格终极必杀 + SuperStart)
  | 'skill_o_ult'; // 觉醒终极 O

export type ProjectileKind =
  | 'fire_shuriken'
  | 'fire_arrow'
  | 'wind_arrow'
  | 'wind_blade'
  | 'earth_pillar'
  | 'water_lance'
  | 'water_tornado'
  | 'thunder_chain'
  | 'thunder_axe_wave'
  | 'light_wave'
  | 'golden_dragon'
  | 'slash_wave'
  | 'enemy_orb';

export interface MoveSpec {
  id: MoveKind;
  name: string;
  keyHint: string;
  description: string;
  energyCost: number;
  damage: number;
  guardDamage: number;
  duration: number;
  hitStart: number;
  hitEnd: number;
  multiHits?: number;
  rangeX: number;
  rangeZ: number;
  rangeY: number;
  knockbackX: number;
  launchY: number;
  knockdown?: boolean;
  breaksSuperArmor?: boolean;
  hitsGrounded?: boolean;
  lungeSpeed?: number;
  invulnerable?: boolean;
  superStart?: boolean;
  projectile?: {
    kind: Exclude<ProjectileKind, 'enemy_orb'>;
    count: number;
    speed: number;
    width: number;
    height: number;
    piercing?: boolean;
    boomerang?: boolean;
    spreadAngle?: number;
  };
  timeStopDuration?: number;
  aoeRadius?: number;
  cutinText?: string;
  color: string;
}

export interface HeroPalette {
  primary: string;
  secondary: string;
  accent: string;
  visor: string;
  glow: string;
  weapon: string;
}

export interface HeroProfile {
  id: PlayableHeroId;
  name: string;
  enName: string;
  element: string;
  elementCode: string;
  tagline: string;
  henshinLine: string;
  finisherTitle: string;
  portraitUrl: string;
  maxHp: number;
  maxGuard: number;
  moveSpeed: number;
  dashSpeed: number;
  jumpForce: number;
  maxJumps: number;
  powerScale: number;
  perfectGuardParry?: boolean;
  palette: HeroPalette;
  moves: Record<MoveKind, MoveSpec>;
  uiMoveHints: Array<{ label: string; key: string; cost?: string }>;
}

export interface LockedRosterSlot {
  id: string;
  name: string;
  element: string;
  tagline: string;
  color: string;
}

export interface FighterEntity {
  slot: 1 | 2;
  team: 1 | 2;
  isCpu: boolean;
  heroId: PlayableHeroId;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  displayHp: number;
  guard: number;
  maxGuard: number;
  guardBrokenTimer: number;
  energy: number; // 0..10 (10 cyan segments, starts at 5 like 236.swf)
  maxEnergy: number;
  awakening: number; // 0..100
  transformed: boolean;
  transformTimer: number;
  level: number;
  xp: number;
  xpToNext: number;
  score: number;
  state: FighterState;
  stateTimer: number;
  activeMove: MoveSpec | null;
  moveElapsed: number;
  moveHitIds: Set<string>;
  moveHitStep: number;
  punchStep: number;
  kickStep: number;
  comboWindow: number;
  queuedAction: 'punch' | 'kick' | 'skill_u' | 'skill_i' | 'skill_o' | null;
  queueTimer: number;
  comboHits: number;
  comboDisplayTimer: number;
  jumpsRemaining: number;
  invulnTimer: number;
  flashTimer: number;
  knockdownProtectTimer: number;
  hitstopTimer: number;
  perfectGuardTimer: number;
  aiThinkTimer: number;
  aiTargetX: number;
  aiTargetZ: number;
  reviveTimer: number;
  animTime: number;
}

export type EnemyArchetype =
  | 'grunt_mace'
  | 'grunt_claw'
  | 'ranger_spitter'
  | 'brute_shield'
  | 'boss_wolf'
  | 'boss_scorpion'
  | 'boss_bull'
  | 'boss_jiewang'
  | 'boss_wood_guardian'
  | 'boss_fire_guardian'
  | 'boss_water_guardian'
  | 'boss_earth_guardian'
  | 'boss_metal_guardian'
  | 'boss_heimoshou';

export interface EnemyTemplate {
  id: EnemyArchetype;
  name: string;
  title: string;
  isBoss: boolean;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  superArmor: number;
  xpReward: number;
  scoreReward: number;
  scale: number;
  palette: {
    body: string;
    accent: string;
    weapon: string;
    eye: string;
  };
  ranged?: boolean;
  phase2Threshold?: number;
}

export interface EnemyEntity {
  uid: string;
  templateId: EnemyArchetype;
  name: string;
  title: string;
  isBoss: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  displayHp: number;
  superArmor: number;
  maxSuperArmor: number;
  state: 'spawn' | 'idle' | 'chase' | 'windup' | 'attack' | 'hurt' | 'launched' | 'knockdown' | 'dying_seal' | 'sealed' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  attackKind: 'melee' | 'heavy' | 'ranged' | 'charge';
  attackHitDone: boolean;
  invulnTimer: number;
  flashTimer: number;
  knockdownProtectTimer: number;
  phase: 1 | 2;
  scale: number;
  animTime: number;
}

export interface Projectile {
  uid: string;
  ownerTeam: 1 | 2;
  ownerSlot: 1 | 2 | 0;
  kind: ProjectileKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  width: number;
  height: number;
  damage: number;
  guardDamage: number;
  knockbackX: number;
  launchY: number;
  piercing: boolean;
  boomerang: boolean;
  returning: boolean;
  originX: number;
  life: number;
  maxLife: number;
  color: string;
  hitIds: Set<string>;
}

export interface VisualEffect {
  uid: string;
  kind:
    | 'slash'
    | 'impact'
    | 'explosion'
    | 'ring'
    | 'henshin_beam'
    | 'emperor_henshin'
    | 'taiji_timestop'
    | 'five_seal_cards'
    | 'dragon_aura'
    | 'earth_crack'
    | 'water_surge'
    | 'thunder_bolt'
    | 'seal_card'
    | 'parry_spark'
    | 'level_up'
    | 'super_ring'
    | 'blue_fire';
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
  secondaryColor?: string;
  life: number;
  maxLife: number;
  facing?: 1 | -1;
  text?: string;
}

export interface FloatingText {
  uid: string;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface PickupItem {
  uid: string;
  kind: 'hp' | 'energy' | 'awakening';
  x: number;
  z: number;
  y: number;
  vy: number;
  life: number;
}

export interface BreakableCrate {
  uid: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  drop: 'hp' | 'energy' | 'awakening';
  broken: boolean;
  flashTimer: number;
}

export interface StageWave {
  triggerX: number;
  lockX: number;
  spawns: Array<{
    archetype: EnemyArchetype;
    offsetX: number;
    z: number;
    delay?: number;
  }>;
  isBossWave?: boolean;
}

export type StageTheme =
  | 'forest_bridge'
  | 'sunshine_street'
  | 'chemical_plant'
  | 'sea_viaduct'
  | 'shadow_lab'
  | 'night_plaza'
  | 'dark_temple'
  | 'final_altar';

export interface StageConfig {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  theme: StageTheme;
  width: number;
  zMin: number;
  zMax: number;
  waves: StageWave[];
  crates: Array<{ x: number; z: number; drop: 'hp' | 'energy' | 'awakening' }>;
  bossId: EnemyArchetype;
  bossName: string;
  bgmStyle: 'heroic' | 'tense' | 'boss' | 'final';
}

export interface SealingState {
  active: boolean;
  targetUid: string;
  bossName: string;
  timeRemaining: number;
  maxTime: number;
  sequence: Array<'J' | 'K' | 'O'>;
  progress: number;
  inProgressCutscene: boolean;
  cutsceneTimer: number;
}

/** Full-screen TV Tokusatsu KO / Sealing Finisher Cutscene */
export interface FinisherState {
  active: boolean;
  heroId: PlayableHeroId;
  heroName: string;
  skillName: string;
  finisherTagline: string;
  targetName: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  heroX: number;
  heroZ: number;
  facing: 1 | -1;
  color: string;
  secondaryColor: string;
  isSeal: boolean;
  isUltimate: boolean;
  elapsed: number;
  duration: number;
  onDoneKind: 'boss_kill' | 'boss_seal' | 'pk_ko';
  targetUid?: string;
  killerSlot: 1 | 2;
  pkWinnerSlot?: 1 | 2;
}

export interface PkMatchState {
  round: number;
  maxRounds: number;
  p1Wins: number;
  p2Wins: number;
  roundTimer: number;
  phase: 'intro' | 'fighting' | 'ko' | 'match_over';
  phaseTimer: number;
  bannerText: string;
  winnerSlot: 1 | 2 | null;
  arenaTheme: StageTheme;
  vsCpu: boolean;
}

export interface CutinBanner {
  heroId: PlayableHeroId;
  heroName: string;
  skillName: string;
  portraitUrl: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface SaveData {
  highScore: number;
  clearedStages: number[];
  sealedBosses: string[];
  pkWins: number;
  p2KeyScheme: P2KeyScheme;
  muted: boolean;
}

export interface PlayerInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  attackPressed: boolean; // J (拳 5连)
  kickPressed: boolean;   // K (腿 5连)
  jumpPressed: boolean;   // Space (跳跃)
  dodgeHeld: boolean;     // L 长按防御
  dodgePressed: boolean;  // L 瞬步翻滚闪避
  skillUPressed: boolean; // U (1格必杀)
  skillIPressed: boolean; // I (2格必杀)
  skillOPressed: boolean; // O (3格必杀)
  awakenPressed: boolean; // H (觉醒 / 封印)
  dashDir: -1 | 0 | 1;
  cmdDownAttack: boolean; // S + J
  cmdSpinAttack: boolean; // SD + J
  cmdDownKick: boolean;   // S + K / W + K
}

export interface HudSnapshot {
  mode: GameMode;
  stageNumber: number;
  stageName: string;
  waveIndex: number;
  waveCount: number;
  showGoArrow: boolean;
  timeStopActive: boolean;
  timeStopOwner: 1 | 2 | 0;
  finisherActive: boolean;
  fighters: Array<{
    slot: 1 | 2;
    heroId: PlayableHeroId;
    name: string;
    portraitUrl: string;
    hp: number;
    maxHp: number;
    displayHp: number;
    guard: number;
    maxGuard: number;
    guardBroken: boolean;
    energy: number;
    maxEnergy: number;
    awakening: number;
    transformed: boolean;
    level: number;
    score: number;
    comboHits: number;
    isCpu: boolean;
    alive: boolean;
    reviveTimer: number;
    accentColor: string;
  }>;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    displayHp: number;
    phase: 1 | 2;
    dyingForSeal: boolean;
  } | null;
  targetEnemy: {
    name: string;
    hp: number;
    maxHp: number;
    displayHp: number;
  } | null;
  sealing: SealingState | null;
  pk: PkMatchState | null;
  cutin: CutinBanner | null;
  muted: boolean;
}
