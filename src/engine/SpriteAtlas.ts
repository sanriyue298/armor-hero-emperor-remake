import type { EnemyArchetype, PlayableHeroId } from '../types/game';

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
  stage1_truss: './orig/scenes/stage1_truss.png',
  stage1_floor: './orig/scenes/stage1_floor_seamless.png',
  stage1_railing: './orig/scenes/stage1_railing.png',
  stage1_crate: './orig/scenes/tile_30_183x190.png',
  stage2_cliff: './orig/scenes/stage2_cliff.jpg',
  stage3_storm: './orig/scenes/stage3_storm.jpg',
  stage3_factory: './orig/scenes/stage3_factory.png',
  stage4_ship: './orig/scenes/stage4_ship.png',
  stage4_port: './orig/scenes/stage4_port.png',
  town_main: './orig/stages/town1_bgMain.jpg',
  town_mid: './orig/stages/town1_bgMiddle.jpg',
  cat_boss_bg: './orig/stages/bgMainCatBoss.jpg',
  boss1_bg: './orig/stages/bgMain1Boss.jpg',
  supper_yl: './orig/ui/supper_yl.png',
  supper_fy: './orig/ui/supper_fy.png',
  supper_dh: './orig/ui/supper_dh.png',
};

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
  private images = new Map<string, HTMLImageElement>();
  private sceneImages = new Map<string, HTMLImageElement>();

  async load(): Promise<void> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    try {
      const res = await fetch('./orig/manifest.json');
      if (!res.ok) return;
      this.manifest = (await res.json()) as OrigManifest;

      for (const [k, url] of Object.entries(CURATED_SCENES)) {
        this.sceneImages.set(k, this.loadImg(url));
      }
      for (const heroMap of Object.values(this.manifest.heroes)) {
        for (const strip of Object.values(heroMap)) {
          this.loadImg(strip.url);
        }
      }
      for (const enemyMap of Object.values(this.manifest.enemies)) {
        for (const strip of Object.values(enemyMap)) {
          this.loadImg(strip.url);
        }
      }
      for (const strip of Object.values(this.manifest.effects)) {
        this.loadImg(strip.url);
      }
      this.ready = true;
    } catch {
      // Headless or offline fallback
    }
  }

  private loadImg(url: string): HTMLImageElement {
    const existing = this.images.get(url);
    if (existing) return existing;
    const img = new Image();
    img.src = url;
    this.images.set(url, img);
    return img;
  }

  getSceneImage(key: string): HTMLImageElement | null {
    const img = this.sceneImages.get(key);
    if (img && img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  private pickFrame(strip: SpriteStripMeta | undefined, elapsedSec: number, loop: boolean): ResolvedFrame | null {
    if (!strip || strip.frames.length === 0) return null;
    const img = this.images.get(strip.url);
    if (!img || !img.complete || img.naturalWidth === 0) return null;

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
    return this.pickFrame(strip, elapsedSec, loop);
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
