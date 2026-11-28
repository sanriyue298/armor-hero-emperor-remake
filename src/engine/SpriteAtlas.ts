import type { EnemyArchetype, PlayableHeroId, StageTheme } from '../types/game';

export interface SpriteFrameMeta {
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  hold: number;
}

export interface SpriteStripMeta {
  url: string;
  frames: SpriteFrameMeta[];
}

export interface OrigManifest {
  nativeWidth: number;
  nativeHeight: number;
  fps: number;
  heroes: Record<PlayableHeroId, Record<string, SpriteStripMeta>>;
  enemies: Record<string, Record<string, SpriteStripMeta>>;
  effects: Record<string, SpriteStripMeta>;
  stages: Record<string, { url: string; w: number; h: number; ox: number; oy: number }>;
  ui: Record<string, { url: string; w: number; h: number }>;
  audio: Record<string, string>;
}

export interface ResolvedFrame {
  img: HTMLImageElement;
  frame: SpriteFrameMeta;
}

const CURATED_SCENES: Record<string, string> = {
  stage1_forest: './orig/scenes/stage1_forest.jpg',
  stage1_truss: './orig/scenes/stage1_truss.webp',
  stage1_floor: './orig/scenes/stage1_floor_seamless.webp',
  stage1_railing: './orig/scenes/stage1_railing.webp',
  stage1_crate: './orig/scenes/tile_30_183x190.webp',
  stage2_cliff: './orig/scenes/stage2_cliff.jpg',
  stage3_storm: './orig/scenes/stage3_storm.jpg',
  stage3_factory: './orig/scenes/stage3_factory.webp',
  stage4_ship: './orig/scenes/stage4_ship.webp',
  stage4_port: './orig/scenes/stage4_port.webp',
  town_main: './orig/stages/town1_bgMain.jpg',
  town_mid: './orig/stages/town1_bgMiddle.jpg',
  cat_boss_bg: './orig/stages/bgMainCatBoss.jpg',
  boss1_bg: './orig/stages/bgMain1Boss.jpg',
};

const THEME_SCENE_KEYS: Record<StageTheme, string[]> = {
  forest_bridge: ['stage1_forest', 'stage1_truss', 'stage1_floor', 'stage1_railing', 'stage1_crate'],
  sunshine_street: ['town_mid', 'town_main', 'stage1_floor', 'stage1_crate'],
  chemical_plant: ['stage3_storm', 'stage3_factory', 'stage1_floor', 'stage1_crate'],
  sea_viaduct: ['stage3_storm', 'stage4_ship', 'stage1_floor', 'stage1_railing', 'stage1_crate'],
  shadow_lab: ['stage3_storm', 'stage3_factory', 'stage1_floor', 'stage1_crate'],
  night_plaza: ['stage2_cliff', 'cat_boss_bg', 'stage1_floor', 'stage1_crate'],
  dark_temple: ['stage2_cliff', 'boss1_bg', 'stage1_floor', 'stage1_crate'],
  final_altar: ['stage3_storm', 'boss1_bg', 'stage1_floor', 'stage1_crate'],
};

const CORE_HERO_KEYS = [
  'stand', 'walk_f', 'walk_b', 'dash', 'dodge', 'jump', 'jump_f', 'land',
  'p1', 'p2', 'p3', 'k1', 'k2', 'k3', 'air_p', 'air_k', 'dash_atk',
  'hurt', 'hurt2', 'launched', 'down', 'getup', 'die',
];

const CORE_EFFECT_KEYS = ['fire1', 'fire1_blue', 'boom1', 'super1', 'super_ci', 'yl_wave', 'fy_quan1'];

export const ENEMY_SPRITE_FAMILY: Record<EnemyArchetype, string> = {
  grunt_mace: 'goblin',
  grunt_claw: 'cat',
  ranger_spitter: 'spider',
  brute_shield: 'bull',
  boss_wolf: 'cat2',
  boss_scorpion: 'spider',
  boss_bull: 'bull2',
  boss_jiewang: 'bull3',
  boss_wood_guardian: 'goblin7',
  boss_fire_guardian: 'cat2',
  boss_water_guardian: 'goblin2',
  boss_earth_guardian: 'bull2',
  boss_metal_guardian: 'bull3',
  boss_heimoshou: 'bull3',
};

export class SpriteAtlas {
  public manifest: OrigManifest | null = null;
  public ready = false;
  private manifestPromise: Promise<void> | null = null;
  private images = new Map<string, HTMLImageElement>();
  private decoded = new Set<string>();
  private sceneImages = new Map<string, HTMLImageElement>();

  async load(): Promise<void> {
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestPromise = this.loadManifestOnly();
    return this.manifestPromise;
  }

  private async loadManifestOnly(): Promise<void> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    try {
      const res = await fetch('./orig/manifest.json');
      if (!res.ok) return;
      this.manifest = (await res.json()) as OrigManifest;
      this.ready = true;
    } catch {
      // Headless or offline fallback
    }
  }

  /**
   * Quietly warms up Stage 1 backgrounds & manifest while user is on Title / ERP Select,
   * so clicking a hero enters battle near-instantly!
   */
  async preloadMenuWarmup(): Promise<void> {
    if (typeof window === 'undefined') return;
    await this.load();
    const warmupUrls: string[] = [];
    for (const key of THEME_SCENE_KEYS.forest_bridge) {
      const u = CURATED_SCENES[key];
      if (u) {
        this.sceneImages.set(key, this.loadImg(u));
        warmupUrls.push(u);
      }
    }
    await this.decodeBatch(warmupUrls, 3);
  }

  private loadImg(url: string): HTMLImageElement {
    const existing = this.images.get(url);
    if (existing) return existing;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    this.images.set(url, img);
    return img;
  }

  private ensureDecoded(url: string): Promise<void> {
    if (this.decoded.has(url)) return Promise.resolve();
    const img = this.loadImg(url);
    return new Promise<void>((resolve) => {
      const finish = () => {
        if (typeof img.decode === 'function') {
          img
            .decode()
            .catch(() => {})
            .finally(() => {
              this.decoded.add(url);
              resolve();
            });
        } else {
          this.decoded.add(url);
          resolve();
        }
      };
      if (img.complete && img.naturalWidth > 0) {
        finish();
      } else {
        img.addEventListener('load', finish, { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }
    });
  }

  private async decodeBatch(
    urls: string[],
    concurrency: number,
    onProgress?: (pct: number) => void
  ): Promise<void> {
    const queue = Array.from(new Set(urls)).filter((u) => !this.decoded.has(u));
    const total = queue.length;
    if (total === 0) {
      onProgress?.(100);
      return;
    }
    let done = 0;
    let cursor = 0;
    onProgress?.(8);
    const worker = async () => {
      while (cursor < queue.length) {
        const idx = cursor++;
        await this.ensureDecoded(queue[idx]);
        done += 1;
        onProgress?.(Math.min(100, Math.round((done / total) * 100)));
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
  }

  /**
   * Two-Phase Ultra-Fast Mega-Atlas Preloader:
   * - Phase 1 (awaited with progress bar): ONLY ~6–8 files (~600–900 KB total):
   *   current stage scene + hero core mega-atlas + HUD portrait + Wave 1 enemy mega-atlas.
   * - Phase 2 (silent background stream right after entering battle):
   *   hero skill mega-atlas + effects mega-atlas + later waves / Boss enemy mega-atlases.
   */
  async preloadBattle(
    heroes: PlayableHeroId[],
    wave1Archetypes: EnemyArchetype[],
    laterArchetypes: EnemyArchetype[],
    theme: StageTheme,
    onProgress?: (pct: number) => void
  ): Promise<void> {
    if (typeof window === 'undefined') return;
    await this.load();
    if (!this.manifest) return;

    const phase1Urls = new Set<string>();
    const phase2Urls = new Set<string>();

    // 1. Current stage scene layers (Phase 1 — often already warmed up from menu!)
    for (const key of THEME_SCENE_KEYS[theme] ?? THEME_SCENE_KEYS.forest_bridge) {
      const u = CURATED_SCENES[key];
      if (u) {
        this.sceneImages.set(key, this.loadImg(u));
        phase1Urls.add(u);
      }
    }

    // 2. Selected hero(es): core atlas in Phase 1 (1 file!), skills atlas in Phase 2 (1 file!)
    const uniqueHeroes = Array.from(new Set(heroes));
    for (const h of uniqueHeroes) {
      phase1Urls.add(`./orig/ui/hud_head_${h}.png`);
      if (h === 'yanlong') phase1Urls.add('./orig/ui/name_1322.png');
      if (h === 'fengying') phase1Urls.add('./orig/ui/name_1314.png');
      if (h === 'dihu') phase1Urls.add('./orig/ui/name_1330.png');
      if (h === 'heixi') phase1Urls.add('./orig/ui/name_1338.png');
      if (h === 'xueao') phase1Urls.add('./orig/ui/name_1346.png');

      const hMap = this.manifest.heroes[h];
      if (hMap) {
        for (const [animKey, strip] of Object.entries(hMap)) {
          if (CORE_HERO_KEYS.includes(animKey)) {
            phase1Urls.add(strip.url);
          } else {
            phase2Urls.add(strip.url);
          }
        }
      }
    }

    // 3. Wave 1 enemies in Phase 1 (usually 1 tiny 34KB atlas!), later waves / Boss in Phase 2
    const wave1Fams = new Set(wave1Archetypes.map((a) => ENEMY_SPRITE_FAMILY[a] ?? 'goblin'));
    for (const fam of wave1Fams) {
      const eMap = this.manifest.enemies[fam];
      if (eMap) {
        for (const strip of Object.values(eMap)) phase1Urls.add(strip.url);
      }
    }

    const laterFams = new Set(laterArchetypes.map((a) => ENEMY_SPRITE_FAMILY[a] ?? 'goblin'));
    for (const fam of laterFams) {
      if (wave1Fams.has(fam)) continue;
      const eMap = this.manifest.enemies[fam];
      if (eMap) {
        for (const strip of Object.values(eMap)) phase2Urls.add(strip.url);
      }
    }

    // 4. Hit/Super effects mega-atlas streams silently in Phase 2 (starts downloading immediately after Phase 1)
    for (const fxKey of CORE_EFFECT_KEYS) {
      const strip = this.manifest.effects[fxKey];
      if (strip) phase2Urls.add(strip.url);
    }

    // Await Phase 1 (~6–8 tiny files -> fast even on slow overseas connections!)
    await this.decodeBatch(Array.from(phase1Urls), 6, onProgress);

    // Fire-and-forget Phase 2 background stream while player plays Henshin intro & Wave 1
    const bgList = Array.from(phase2Urls).filter((u) => !phase1Urls.has(u));
    if (bgList.length > 0) {
      void this.decodeBatch(bgList, 3);
    }
  }

  getSceneImage(key: string): HTMLImageElement | null {
    let img = this.sceneImages.get(key);
    if (!img) {
      const url = CURATED_SCENES[key];
      if (!url) return null;
      img = this.loadImg(url);
      this.sceneImages.set(key, img);
    }
    if (img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  private pickFrame(strip: SpriteStripMeta | undefined, elapsedSec: number, loop: boolean): ResolvedFrame | null {
    if (!strip || strip.frames.length === 0) return null;
    let img = this.images.get(strip.url);
    if (!img) {
      img = this.loadImg(strip.url);
    }
    if (!img.complete || img.naturalWidth === 0) return null;

    const fps = this.manifest?.fps ?? 32;
    const totalTicks = strip.frames.reduce((acc, f) => acc + Math.max(1, f.hold), 0);
    const rawTick = Math.max(0, Math.floor(elapsedSec * fps));
    const tick = loop ? rawTick % totalTicks : Math.min(totalTicks - 1, rawTick);

    let acc = 0;
    for (const f of strip.frames) {
      acc += Math.max(1, f.hold);
      if (tick < acc) {
        return { img, frame: f };
      }
    }
    return { img, frame: strip.frames[strip.frames.length - 1] };
  }

  getHeroFrame(
    heroId: PlayableHeroId,
    animKey: string,
    elapsedSec: number,
    loop = true
  ): ResolvedFrame | null {
    const map = this.manifest?.heroes[heroId];
    if (!map) return null;
    const strip = map[animKey] ?? map.stand;
    const res = this.pickFrame(strip, elapsedSec, loop);
    // Graceful fallback to stand if Phase 2 skill atlas is still streaming in the first second
    if (!res && animKey !== 'stand' && map.stand) {
      return this.pickFrame(map.stand, elapsedSec, true);
    }
    return res;
  }

  getEnemyFrame(
    archetype: EnemyArchetype,
    animKey: string,
    elapsedSec: number,
    loop = true
  ): ResolvedFrame | null {
    const family = ENEMY_SPRITE_FAMILY[archetype] ?? 'goblin';
    const map = this.manifest?.enemies[family];
    if (!map) return null;
    const strip = map[animKey] ?? map.att1 ?? map.stand;
    return this.pickFrame(strip, elapsedSec, loop);
  }

  getEffectFrame(effectKey: string, elapsedSec: number, loop = true): ResolvedFrame | null {
    const strip = this.manifest?.effects[effectKey];
    return this.pickFrame(strip, elapsedSec, loop);
  }
}
