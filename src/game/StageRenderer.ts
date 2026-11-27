import type { SpriteAtlas } from '../engine/SpriteAtlas';
import type { GameEngine } from './GameEngine';
import type { BreakableCrate, PickupItem } from '../types/game';

/** Native 236.swf logical stage resolution */
export const STAGE_W = 660;
export const STAGE_H = 460;

export class StageRenderer {
  private atlas: SpriteAtlas;
  private floorCacheImg: HTMLImageElement | null = null;
  private floorPattern: CanvasPattern | null = null;

  constructor(atlas: SpriteAtlas) {
    this.atlas = atlas;
  }

  renderBackground(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const theme = engine.arenaTheme;
    const camX = engine.cameraX;
    const t = engine.elapsedTime;

    ctx.save();
    switch (theme) {
      case 'forest_bridge':
        this.drawOriginalStage1ForestBridge(ctx, camX);
        break;
      case 'sunshine_street':
        this.drawPhotographicStage(ctx, camX, 'town_mid', 'town_main', 'stage1_floor', '#203854');
        break;
      case 'chemical_plant':
        this.drawChemicalFactory(ctx, camX);
        break;
      case 'sea_viaduct':
        this.drawHarborShipStage(ctx, camX);
        break;
      case 'shadow_lab':
        this.drawPhotographicStage(ctx, camX, 'stage3_storm', 'stage3_factory', 'stage1_floor', '#0f1c2e', 'rgba(18, 86, 148, 0.25)');
        break;
      case 'night_plaza':
        this.drawPhotographicStage(ctx, camX, 'stage2_cliff', 'cat_boss_bg', 'stage1_floor', '#101628', 'rgba(12, 24, 58, 0.35)');
        break;
      case 'dark_temple':
        this.drawPhotographicStage(ctx, camX, 'stage2_cliff', 'boss1_bg', 'stage1_floor', '#190e26', 'rgba(72, 16, 98, 0.32)');
        break;
      case 'final_altar':
        this.drawPhotographicStage(ctx, camX, 'stage3_storm', 'boss1_bg', 'stage1_floor', '#12081c', 'rgba(92, 12, 54, 0.42)');
        break;
    }

    // Original KOF-vs-DNF SuperStart Black-Flash & Full-Screen Super Backdrop!
    if (engine.superFreezeTimer > 0 && engine.superFreezeHero) {
      const alpha = Math.min(0.88, engine.superFreezeTimer * 2.8);
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      const bgKey =
        engine.superFreezeHero === 'yanlong'
          ? 'supper_yl'
          : engine.superFreezeHero === 'fengying'
            ? 'supper_fy'
            : 'supper_dh';
      const supImg = this.atlas.getSceneImage(bgKey);
      if (supImg) {
        ctx.globalAlpha = Math.min(0.82, engine.superFreezeTimer * 2.4);
        ctx.drawImage(supImg, 0, 0, STAGE_W, STAGE_H);
        ctx.globalAlpha = 1;
      }
    }

    // Emperor Hero Time-Stop golden aura tint + rotating Taiji ring
    if (engine.timeStopTimer > 0) {
      const pulse = 0.2 + Math.sin(t * 7) * 0.05;
      ctx.fillStyle = `rgba(255, 224, 92, ${pulse})`;
      ctx.fillRect(-20, -20, STAGE_W + 40, STAGE_H + 40);
      ctx.save();
      ctx.translate(STAGE_W / 2, STAGE_H / 2);
      ctx.rotate(t * 1.1);
      ctx.strokeStyle = 'rgba(255, 240, 140, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 165 + Math.sin(t * 4) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 128, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /** Foreground bridge railing drawn OVER characters at bottom edge (exact 236.swf look!) */
  renderForeground(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.arenaTheme !== 'forest_bridge' && engine.arenaTheme !== 'sea_viaduct') return;
    const rail = this.atlas.getSceneImage('stage1_railing');
    if (!rail) return;
    const tileW = rail.naturalWidth;
    const off = -(engine.cameraX % tileW);
    ctx.save();
    for (let x = off - tileW; x < STAGE_W + tileW; x += tileW) {
      ctx.drawImage(rail, x, STAGE_H - 54, tileW, 54);
    }
    ctx.restore();
  }

  /** Stage 1: 100% PIXEL-EXACT 660x460 ORIGINAL 236.swf FOREST + STEEL TRUSS BRIDGE + SEAMLESS GRATING DECK */
  private drawOriginalStage1ForestBridge(ctx: CanvasRenderingContext2D, camX: number): void {
    const forest = this.atlas.getSceneImage('stage1_forest');
    const truss = this.atlas.getSceneImage('stage1_truss');
    const floor = this.atlas.getSceneImage('stage1_floor');

    // 1. Original lush green mountain forest hillside (parallax 0.28, overscanned against shake)
    ctx.fillStyle = '#1f361a';
    ctx.fillRect(-20, -24, STAGE_W + 40, 310);
    if (forest) {
      const fw = 740;
      const off = -((camX * 0.28) % fw);
      for (let x = off - fw; x < STAGE_W + fw; x += fw) {
        ctx.drawImage(forest, x, -42, fw, 345);
      }
    }

    // 2. Original rusted steel truss bridge girders (parallax 0.72)
    if (truss) {
      const tw = 740;
      const th = 240;
      const off = -((camX * 0.72) % tw);
      for (let x = off - tw; x < STAGE_W + tw; x += tw) {
        ctx.drawImage(truss, x, 102, tw, th);
      }
    }

    // 3. Seamless perforated steel grating deck (ZERO horizontal seams!)
    this.drawSeamlessFloor(ctx, floor, camX);
  }

  private drawChemicalFactory(ctx: CanvasRenderingContext2D, camX: number): void {
    const sky = this.atlas.getSceneImage('stage3_storm');
    const fac = this.atlas.getSceneImage('stage3_factory');
    const floor = this.atlas.getSceneImage('stage1_floor');

    if (sky) {
      const sw = 720;
      const off = -((camX * 0.25) % sw);
      for (let x = off - sw; x < STAGE_W + sw; x += sw) ctx.drawImage(sky, x, 0, sw, 295);
    } else {
      ctx.fillStyle = '#2d333b';
      ctx.fillRect(0, 0, STAGE_W, 295);
    }
    if (fac) {
      const fw = 580;
      const off = -((camX * 0.65) % fw);
      for (let x = off - fw; x < STAGE_W + fw; x += fw) ctx.drawImage(fac, x, 88, fw, 200);
    }
    this.drawSeamlessFloor(ctx, floor, camX);
  }

  private drawHarborShipStage(ctx: CanvasRenderingContext2D, camX: number): void {
    const sky = this.atlas.getSceneImage('stage3_storm');
    const ship = this.atlas.getSceneImage('stage4_ship');
    const floor = this.atlas.getSceneImage('stage1_floor');

    if (sky) {
      const sw = 720;
      const off = -((camX * 0.22) % sw);
      for (let x = off - sw; x < STAGE_W + sw; x += sw) ctx.drawImage(sky, x, 0, sw, 295);
    }
    if (ship) {
      const sw = 680;
      const off = -((camX * 0.55) % (sw + 140));
      for (let x = off - sw; x < STAGE_W + sw; x += sw + 140) ctx.drawImage(ship, x, 34, sw, 260);
    }
    this.drawSeamlessFloor(ctx, floor, camX);
  }

  private drawPhotographicStage(
    ctx: CanvasRenderingContext2D,
    camX: number,
    skyKey: string,
    midKey: string,
    floorKey: string,
    fallbackColor: string,
    tint?: string
  ): void {
    const sky = this.atlas.getSceneImage(skyKey);
    const mid = this.atlas.getSceneImage(midKey);
    const floor = this.atlas.getSceneImage(floorKey);

    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    if (sky) {
      const sw = 720;
      const off = -((camX * 0.25) % sw);
      for (let x = off - sw; x < STAGE_W + sw; x += sw) ctx.drawImage(sky, x, 0, sw, 300);
    }
    if (mid) {
      const mw = 680;
      const off = -((camX * 0.5) % mw);
      for (let x = off - mw; x < STAGE_W + mw; x += mw) ctx.drawImage(mid, x, 46, mw, 240);
    }
    this.drawSeamlessFloor(ctx, floor, camX);

    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
  }

  private drawSeamlessFloor(ctx: CanvasRenderingContext2D, floor: HTMLImageElement | null, camX: number): void {
    const deckTop = 264;
    ctx.fillStyle = '#332f2c';
    ctx.fillRect(-20, deckTop, STAGE_W + 40, STAGE_H - deckTop + 24);
    if (!floor) return;

    // Build GPU-cached CanvasPattern once -> 1 fillRect instead of 35 drawImage calls/frame!
    if (this.floorCacheImg !== floor || !this.floorPattern) {
      const tile = document.createElement('canvas');
      tile.width = 196;
      tile.height = 40;
      const tctx = tile.getContext('2d');
      if (tctx) {
        tctx.drawImage(floor, 0, 0, 196, 40);
        this.floorPattern = ctx.createPattern(tile, 'repeat');
        this.floorCacheImg = floor;
      }
    }

    if (this.floorPattern) {
      const offX = -(camX % 196);
      ctx.save();
      ctx.translate(offX, deckTop);
      ctx.fillStyle = this.floorPattern;
      ctx.fillRect(-220, 0, STAGE_W + 440, STAGE_H - deckTop + 24);
      ctx.restore();
    }

    // Subtle metallic depth shading
    const shade = ctx.createLinearGradient(0, deckTop, 0, STAGE_H);
    shade.addColorStop(0, 'rgba(0,0,0,0.22)');
    shade.addColorStop(0.15, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = shade;
    ctx.fillRect(-20, deckTop, STAGE_W + 40, STAGE_H - deckTop + 24);
  }

  renderCrate(ctx: CanvasRenderingContext2D, crate: BreakableCrate, camX: number): void {
    if (crate.broken) return;
    const sx = crate.x - camX;
    const sy = crate.z;
    const prop = this.atlas.getSceneImage('stage1_crate');

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (prop) {
      ctx.drawImage(prop, sx - 28, sy - 58, 56, 60);
      if (crate.flashTimer > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.drawImage(prop, sx - 28, sy - 58, 56, 60);
      }
    } else {
      ctx.fillStyle = crate.flashTimer > 0 ? '#ffffff' : '#8a5828';
      ctx.fillRect(sx - 18, sy - 34, 36, 34);
    }
    ctx.restore();
  }

  renderPickup(ctx: CanvasRenderingContext2D, item: PickupItem, camX: number, t: number): void {
    const sx = item.x - camX;
    const bob = Math.sin(t * 6) * 3;
    const sy = item.z - item.y - 14 + bob;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, item.z + 2, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const color = item.kind === 'hp' ? '#3ef074' : item.kind === 'energy' ? '#1ee0ff' : '#ffd43b';
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09131f';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.kind === 'hp' ? 'HP' : item.kind === 'energy' ? 'EN' : '皇', sx, sy + 1);
    ctx.restore();
  }
}
