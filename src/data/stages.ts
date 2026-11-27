import type { StageConfig, StageTheme } from '../types/game';

/** Native 660x460 stage coordinates: walkable deck zMin=296 .. zMax=424 */
export const STAGES: StageConfig[] = [
  {
    id: 1,
    code: '关卡 1',
    name: '苍翠山林·钢架铁桥',
    subtitle: '1:1 原版 236.swf 首关钢桥战场',
    theme: 'forest_bridge',
    width: 1860,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'heroic',
    bossId: 'boss_wolf',
    bossName: '恶狼兽',
    crates: [
      { x: 460, z: 340, drop: 'energy' },
      { x: 1040, z: 392, drop: 'hp' },
      { x: 1460, z: 332, drop: 'awakening' },
    ],
    waves: [
      {
        triggerX: 165,
        lockX: 60,
        spawns: [
          { archetype: 'grunt_mace', offsetX: 390, z: 355 },
          { archetype: 'grunt_mace', offsetX: 485, z: 398, delay: 0.3 },
          { archetype: 'grunt_mace', offsetX: 545, z: 325, delay: 0.65 },
        ],
      },
      {
        triggerX: 780,
        lockX: 620,
        spawns: [
          { archetype: 'grunt_mace', offsetX: 420, z: 330 },
          { archetype: 'grunt_claw', offsetX: 510, z: 396, delay: 0.3 },
          { archetype: 'grunt_mace', offsetX: -60, z: 365, delay: 0.65 },
          { archetype: 'ranger_spitter', offsetX: 560, z: 342, delay: 0.95 },
        ],
      },
      {
        triggerX: 1340,
        lockX: 1200,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_wolf', offsetX: 490, z: 360 },
          { archetype: 'grunt_mace', offsetX: 390, z: 320, delay: 0.6 },
          { archetype: 'grunt_mace', offsetX: 550, z: 404, delay: 0.9 },
        ],
      },
    ],
  },
  {
    id: 2,
    code: '关卡 2',
    name: '阳光市商业大街',
    subtitle: '清理突袭闹市的影界异能兽与魔蝎兽',
    theme: 'sunshine_street',
    width: 1920,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'heroic',
    bossId: 'boss_scorpion',
    bossName: '魔蝎兽',
    crates: [
      { x: 520, z: 386, drop: 'hp' },
      { x: 1120, z: 335, drop: 'energy' },
      { x: 1520, z: 400, drop: 'hp' },
    ],
    waves: [
      {
        triggerX: 180,
        lockX: 80,
        spawns: [
          { archetype: 'grunt_claw', offsetX: 400, z: 340 },
          { archetype: 'grunt_mace', offsetX: 495, z: 395, delay: 0.3 },
          { archetype: 'ranger_spitter', offsetX: 560, z: 322, delay: 0.65 },
        ],
      },
      {
        triggerX: 820,
        lockX: 660,
        spawns: [
          { archetype: 'brute_shield', offsetX: 440, z: 360 },
          { archetype: 'grunt_claw', offsetX: 520, z: 320, delay: 0.35 },
          { archetype: 'grunt_mace', offsetX: -60, z: 392, delay: 0.7 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 402, delay: 0.95 },
        ],
      },
      {
        triggerX: 1400,
        lockX: 1260,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_scorpion', offsetX: 500, z: 364 },
          { archetype: 'grunt_claw', offsetX: 410, z: 322, delay: 0.6 },
        ],
      },
    ],
  },
  {
    id: 3,
    code: '关卡 3',
    name: '城郊废弃化工厂',
    subtitle: '突破重装异能兽防线，迎战狂暴魔牛兽',
    theme: 'chemical_plant',
    width: 1960,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'tense',
    bossId: 'boss_bull',
    bossName: '魔牛兽',
    crates: [
      { x: 520, z: 336, drop: 'energy' },
      { x: 1140, z: 396, drop: 'hp' },
      { x: 1560, z: 342, drop: 'awakening' },
    ],
    waves: [
      {
        triggerX: 190,
        lockX: 90,
        spawns: [
          { archetype: 'grunt_mace', offsetX: 400, z: 335 },
          { archetype: 'brute_shield', offsetX: 490, z: 385, delay: 0.3 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 326, delay: 0.65 },
        ],
      },
      {
        triggerX: 860,
        lockX: 700,
        spawns: [
          { archetype: 'grunt_claw', offsetX: 420, z: 325 },
          { archetype: 'grunt_claw', offsetX: -60, z: 395, delay: 0.4 },
          { archetype: 'brute_shield', offsetX: 515, z: 360, delay: 0.6 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 402, delay: 0.9 },
        ],
      },
      {
        triggerX: 1440,
        lockX: 1300,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_bull', offsetX: 495, z: 364 },
          { archetype: 'grunt_mace', offsetX: 395, z: 320, delay: 0.7 },
        ],
      },
    ],
  },
  {
    id: 4,
    code: '关卡 4',
    name: '跨海港口巡逻舰',
    subtitle: '拦截影界主力突袭，正面决战界王兽',
    theme: 'sea_viaduct',
    width: 1980,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'tense',
    bossId: 'boss_jiewang',
    bossName: '界王兽',
    crates: [
      { x: 540, z: 388, drop: 'hp' },
      { x: 1180, z: 336, drop: 'energy' },
      { x: 1580, z: 396, drop: 'hp' },
    ],
    waves: [
      {
        triggerX: 200,
        lockX: 90,
        spawns: [
          { archetype: 'grunt_claw', offsetX: 410, z: 334 },
          { archetype: 'grunt_claw', offsetX: 485, z: 396, delay: 0.25 },
          { archetype: 'brute_shield', offsetX: 555, z: 360, delay: 0.6 },
        ],
      },
      {
        triggerX: 880,
        lockX: 720,
        spawns: [
          { archetype: 'ranger_spitter', offsetX: 430, z: 322 },
          { archetype: 'brute_shield', offsetX: 505, z: 372, delay: 0.35 },
          { archetype: 'grunt_mace', offsetX: -60, z: 356, delay: 0.7 },
          { archetype: 'grunt_claw', offsetX: 565, z: 404, delay: 0.95 },
        ],
      },
      {
        triggerX: 1460,
        lockX: 1320,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_jiewang', offsetX: 505, z: 364 },
          { archetype: 'grunt_claw', offsetX: 405, z: 325, delay: 0.6 },
        ],
      },
    ],
  },
  {
    id: 5,
    code: '关卡 5',
    name: '影界地下实验基地',
    subtitle: '双护法伏击战：恶木护法 & 恶火护法',
    theme: 'shadow_lab',
    width: 1980,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'boss',
    bossId: 'boss_fire_guardian',
    bossName: '恶木 & 恶火护法',
    crates: [
      { x: 520, z: 342, drop: 'energy' },
      { x: 1140, z: 388, drop: 'hp' },
      { x: 1560, z: 336, drop: 'hp' },
    ],
    waves: [
      {
        triggerX: 190,
        lockX: 90,
        spawns: [
          { archetype: 'brute_shield', offsetX: 430, z: 352 },
          { archetype: 'grunt_claw', offsetX: 515, z: 396, delay: 0.3 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 324, delay: 0.65 },
        ],
      },
      {
        triggerX: 860,
        lockX: 700,
        spawns: [
          { archetype: 'grunt_mace', offsetX: 405, z: 326 },
          { archetype: 'grunt_claw', offsetX: 495, z: 400, delay: 0.3 },
          { archetype: 'brute_shield', offsetX: -60, z: 365, delay: 0.65 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 334, delay: 0.95 },
        ],
      },
      {
        triggerX: 1460,
        lockX: 1320,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_wood_guardian', offsetX: 430, z: 332 },
          { archetype: 'boss_fire_guardian', offsetX: 540, z: 394, delay: 0.7 },
        ],
      },
    ],
  },
  {
    id: 6,
    code: '关卡 6',
    name: '夜幕悬崖遗迹',
    subtitle: '暗影围城：恶水护法 & 恶土护法联手阻击',
    theme: 'night_plaza',
    width: 1980,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'boss',
    bossId: 'boss_earth_guardian',
    bossName: '恶水 & 恶土护法',
    crates: [
      { x: 540, z: 384, drop: 'hp' },
      { x: 1160, z: 336, drop: 'awakening' },
      { x: 1580, z: 392, drop: 'hp' },
    ],
    waves: [
      {
        triggerX: 200,
        lockX: 90,
        spawns: [
          { archetype: 'grunt_claw', offsetX: 415, z: 330 },
          { archetype: 'brute_shield', offsetX: 505, z: 386, delay: 0.35 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 335, delay: 0.7 },
        ],
      },
      {
        triggerX: 880,
        lockX: 720,
        spawns: [
          { archetype: 'brute_shield', offsetX: 440, z: 342 },
          { archetype: 'brute_shield', offsetX: 525, z: 400, delay: 0.4 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 320, delay: 0.8 },
        ],
      },
      {
        triggerX: 1460,
        lockX: 1320,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_water_guardian', offsetX: 435, z: 332 },
          { archetype: 'boss_earth_guardian', offsetX: 540, z: 396, delay: 0.7 },
        ],
      },
    ],
  },
  {
    id: 7,
    code: '关卡 7',
    name: '黑暗神殿前庭',
    subtitle: '单挑暗影五护法之首·恶金护法',
    theme: 'dark_temple',
    width: 2020,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'boss',
    bossId: 'boss_metal_guardian',
    bossName: '恶金护法',
    crates: [
      { x: 540, z: 338, drop: 'energy' },
      { x: 1180, z: 396, drop: 'hp' },
      { x: 1600, z: 346, drop: 'awakening' },
    ],
    waves: [
      {
        triggerX: 200,
        lockX: 90,
        spawns: [
          { archetype: 'grunt_claw', offsetX: 410, z: 326 },
          { archetype: 'grunt_claw', offsetX: 495, z: 396, delay: 0.3 },
          { archetype: 'brute_shield', offsetX: 560, z: 360, delay: 0.6 },
        ],
      },
      {
        triggerX: 900,
        lockX: 740,
        spawns: [
          { archetype: 'brute_shield', offsetX: 430, z: 335 },
          { archetype: 'grunt_claw', offsetX: 515, z: 402, delay: 0.35 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 326, delay: 0.7 },
          { archetype: 'brute_shield', offsetX: -60, z: 374, delay: 1.0 },
        ],
      },
      {
        triggerX: 1500,
        lockX: 1360,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_metal_guardian', offsetX: 505, z: 364 },
          { archetype: 'grunt_claw', offsetX: 400, z: 324, delay: 0.7 },
        ],
      },
    ],
  },
  {
    id: 8,
    code: '最终关',
    name: '终焉黑域祭坛',
    subtitle: '光影终极决战 — 击败并五行封印终极黑魔兽！',
    theme: 'final_altar',
    width: 1860,
    zMin: 296,
    zMax: 422,
    bgmStyle: 'final',
    bossId: 'boss_heimoshou',
    bossName: '终极黑魔兽',
    crates: [
      { x: 480, z: 386, drop: 'hp' },
      { x: 960, z: 335, drop: 'awakening' },
      { x: 1360, z: 396, drop: 'hp' },
    ],
    waves: [
      {
        triggerX: 190,
        lockX: 90,
        spawns: [
          { archetype: 'brute_shield', offsetX: 415, z: 338 },
          { archetype: 'grunt_claw', offsetX: 505, z: 398, delay: 0.3 },
          { archetype: 'ranger_spitter', offsetX: 565, z: 330, delay: 0.6 },
        ],
      },
      {
        triggerX: 1280,
        lockX: 1200,
        isBossWave: true,
        spawns: [
          { archetype: 'boss_heimoshou', offsetX: 510, z: 364 },
        ],
      },
    ],
  },
];

export const PK_ARENAS: Array<{ theme: StageTheme; name: string; desc: string }> = [
  { theme: 'forest_bridge', name: '森林钢架铁桥', desc: '原版 236.swf 经典首关大桥' },
  { theme: 'sea_viaduct', name: '跨海港口舰桥', desc: '海风钢铁决斗场' },
  { theme: 'night_plaza', name: '夜幕悬崖遗迹', desc: '暗夜荒野擂台' },
  { theme: 'final_altar', name: '终焉黑域祭坛', desc: '光影五行能量结界' },
];
