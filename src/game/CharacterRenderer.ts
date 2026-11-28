import { HEROES } from '../data/heroes';
import type { SpriteAtlas } from '../engine/SpriteAtlas';
import type {
  EnemyEntity,
  FighterEntity,
  FloatingText,
  Projectile,
  VisualEffect,
} from '../types/game';
import {
  drawArticulatedGoldenDragon,
  drawBaguaTaiji,
  drawEmperorHenshin,
  drawFiveElementCards,
  drawLightningBolt,
  FIVE_ELEMENTS,
} from './VfxSystem';

/** Native 1:1 660x460 Flash sprite scale — exact original 236.swf proportion! */
const HERO_SCALE = 1.0;
const ENEMY_BASE_SCALE = 0.96;

export class CharacterRenderer {
  private atlas: SpriteAtlas;

  constructor(atlas: SpriteAtlas) {
    this.atlas = atlas;
  }

  public resolveHeroAnim(f: FighterEntity): { key: string; time: number; loop: boolean } {
    if (f.state === 'dead') return { key: 'die', time: f.animTime, loop: false };
    if (f.state === 'knockdown') return { key: 'down', time: 0.4, loop: false };
    if (f.state === 'wakeup') return { key: 'getup', time: Math.max(0, 0.2 - f.stateTimer), loop: false };
    if (f.state === 'launched') return { key: 'launched', time: f.animTime, loop: true };
    if (f.state === 'hurt' || f.state === 'guard_broken') return { key: 'hurt', time: f.animTime, loop: true };
    if (f.state === 'dodge') return { key: 'dodge', time: Math.max(0, 0.24 - f.stateTimer), loop: false };
    if (f.state === 'dash') return { key: 'dash', time: f.animTime, loop: true };
    if (f.state === 'jump') return { key: f.vx !== 0 ? 'jump_f' : 'jump', time: f.animTime, loop: false };
    if (f.state === 'walk') return { key: 'walk_f', time: f.animTime, loop: true };

    if ((f.state === 'attack' || f.state === 'skill') && f.activeMove) {
      const m = f.activeMove.id;
      const map: Record<string, string> = {
        p1: 'p1',
        p2: 'p2',
        p3: 'p3',
        p4: 'p4',
        p5: 'p5',
        k1: 'k1',
        k2: 'k2',
        k3: 'k3',
        k4: 'k4',
        k5: 'k5',
        air_p: 'air_p',
        air_k: 'air_k',
        dash: 'dash_atk',
        cmd_down: 'cmd_down',
        cmd_spin: f.heroId === 'fengying' || f.heroId === 'dihu' ? 'cmd_spin' : 'cmd_down',
        cmd_k: 'cmd_k',
        skill_u: 'skill_u',
        skill_i: 'skill_i',
        skill_o: 'skill_o',
        skill_o_ult: 'skill_o',
      };
      return { key: map[m] ?? 'p1', time: f.moveElapsed, loop: false };
    }
    return { key: 'stand', time: f.animTime, loop: true };
  }

  renderFighter(ctx: CanvasRenderingContext2D, f: FighterEntity, camX: number, t: number): void {
    const profile = HEROES[f.heroId];
    const sx = f.x - camX;
    const groundY = f.z;
    const sy = groundY - f.y;

    ctx.save();

    // Clean original Flash elliptical ground shadow
    const shadowScale = Math.max(0.42, 1 - f.y / 280);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(sx, groundY + 2, 26 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ultimate Emperor / Awakened radiant aura + floor Bagua ring!
    if (f.transformed) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (f.heroId === 'dihuang') {
        ctx.save();
        ctx.translate(sx, groundY + 2);
        ctx.scale(1, 0.32);
        drawBaguaTaiji(ctx, 0, 0, 58 + Math.sin(t * 8) * 4, t * 1.8, 0.72);
        ctx.restore();
      }
      const aura = ctx.createRadialGradient(sx, sy - 58, 10, sx, sy - 58, 78);
      aura.addColorStop(0, f.heroId === 'dihuang' ? 'rgba(255, 236, 118, 0.65)' : `${profile.palette.glow}77`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sx, sy - 58, 78 + Math.sin(t * 14) * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (f.invulnTimer > 0 && f.state !== 'henshin' && Math.floor(t * 22) % 2 === 0) {
      ctx.globalAlpha = 0.62;
    }

    const anim = this.resolveHeroAnim(f);
    const resolved = this.atlas.getHeroFrame(f.heroId, anim.key, anim.time, anim.loop);

    ctx.translate(sx, sy);
    ctx.scale(f.facing * HERO_SCALE, HERO_SCALE);

    if (resolved) {
      const { img, frame } = resolved;
      ctx.drawImage(
        img,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        frame.ox,
        frame.oy - 10,
        frame.w,
        frame.h
      );
      if (f.flashTimer > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55;
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          frame.ox,
          frame.oy - 10,
          frame.w,
          frame.h
        );
        ctx.restore();
      }
    } else {
      ctx.fillStyle = profile.palette.primary;
      ctx.fillRect(-16, -88, 32, 88);
    }

    // Active Guard / Emperor Aurora Shield / Heixi Water Shield Barrier overlay
    if (f.state === 'guard') {
      const shieldColor =
        f.heroId === 'dihuang'
          ? '#ffe866'
          : f.heroId === 'heixi'
            ? '#38cfff'
            : f.heroId === 'xueao'
              ? '#c4f0ff'
              : '#4df585';
      ctx.strokeStyle = shieldColor;
      ctx.fillStyle =
        f.heroId === 'dihuang'
          ? 'rgba(255, 224, 77, 0.34)'
          : f.heroId === 'heixi'
            ? 'rgba(30, 180, 255, 0.34)'
            : 'rgba(69, 230, 83, 0.24)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(24, -52, 14, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (f.heroId === 'dihuang') {
        // Golden Aurora Shield central solar crest
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(24, -52, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private resolveEnemyAnim(e: EnemyEntity): { key: string; time: number; loop: boolean } {
    if (e.state === 'dead' || e.state === 'sealed') return { key: 'die', time: Math.max(0, 0.85 - e.stateTimer), loop: false };
    if (e.state === 'knockdown') return { key: 'down', time: 0.3, loop: false };
    if (e.state === 'hurt' || e.state === 'launched' || e.state === 'dying_seal') return { key: 'hurt', time: e.animTime, loop: true };
    if (e.state === 'attack' || e.state === 'windup') {
      return { key: e.attackKind === 'heavy' || e.attackKind === 'charge' ? 'att2' : 'att1', time: e.animTime, loop: true };
    }
    if (e.state === 'chase') return { key: 'walk', time: e.animTime, loop: true };
    return { key: 'stand', time: e.animTime, loop: true };
  }

  renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, camX: number, t: number, frozen: boolean): void {
    const sx = e.x - camX;
    const groundY = e.z;
    const sy = groundY - e.y;
    const scale = ENEMY_BASE_SCALE * e.scale;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(sx, groundY + 2, 24 * e.scale, 8 * e.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.state === 'dead' || e.state === 'sealed') {
      ctx.globalAlpha = Math.max(0, e.stateTimer);
    }

    ctx.translate(sx, sy);
    if (e.state === 'dying_seal') {
      ctx.translate(Math.sin(t * 42) * 2.5, 0);
    }

    ctx.scale(e.facing * scale, scale);

    const anim = this.resolveEnemyAnim(e);
    const resolved = this.atlas.getEnemyFrame(e.templateId, anim.key, anim.time, anim.loop);

    if (resolved) {
      const { img, frame } = resolved;
      if (e.isBoss && e.phase === 2) {
        ctx.fillStyle = 'rgba(255, 46, 85, 0.28)';
        ctx.beginPath();
        ctx.arc(0, -48, 44, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(
        img,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        frame.ox,
        frame.oy - 10,
        frame.w,
        frame.h
      );
      if (e.flashTimer > 0 || frozen) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = e.flashTimer > 0 ? 0.55 : 0.28;
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          frame.ox,
          frame.oy - 10,
          frame.w,
          frame.h
        );
        ctx.restore();
      }
    } else {
      ctx.fillStyle = '#2d8a72';
      ctx.fillRect(-16, -78, 32, 78);
    }

    ctx.restore();

    // TV Emperor 禅定印 Stasis Chains wrapped around frozen enemies!
    if (frozen && e.state !== 'dead' && e.state !== 'sealed') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255, 232, 110, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 44 * e.scale, 26 * e.scale, 10 * e.scale, 0.35 + Math.sin(t * 3) * 0.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(72, 240, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 44 * e.scale, 26 * e.scale, 10 * e.scale, -0.35 - Math.sin(t * 3) * 0.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Heavy/charge telegraph exclamation mark
    if (e.state === 'windup' && (e.attackKind === 'heavy' || e.attackKind === 'charge')) {
      ctx.fillStyle = '#ffdf40';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', sx, sy - 98 * e.scale);
    }
  }

  renderProjectile(ctx: CanvasRenderingContext2D, p: Projectile, camX: number, t: number): void {
    const sx = p.x - camX;
    const sy = p.z - p.y;
    const dir: 1 | -1 = p.vx >= 0 ? 1 : -1;

    // TV-Accurate Emperor Hero Articulated 5-Clawed Golden Dragon!
    if (p.kind === 'golden_dragon') {
      drawArticulatedGoldenDragon(ctx, sx, sy, dir, t, 1.08);
      return;
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(dir, 1);

    // Authentic SWF projectile sprite strips for Yanlong & Fengying
    const origKey =
      p.kind === 'slash_wave'
        ? 'yl_wave'
        : p.kind === 'wind_blade'
          ? 'fy_quan1'
          : null;
    const resolved = origKey ? this.atlas.getEffectFrame(origKey, t, true) : null;

    if (resolved) {
      const { img, frame } = resolved;
      ctx.drawImage(
        img,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        -frame.w * 0.5,
        -frame.h * 0.5,
        frame.w,
        frame.h
      );
      ctx.restore();
      return;
    }

    ctx.globalCompositeOperation = 'lighter';

    if (p.kind === 'fire_shuriken') {
      ctx.rotate(t * 24);
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.fillStyle = '#ff6a1a';
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(15, -11, 24, 0);
        ctx.quadraticCurveTo(13, 6, 0, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'earth_pillar') {
      // Dihu 地虎侠: Jagged erupting golden-amber rock spike wave!
      const h = 58 + Math.sin(t * 25) * 8;
      const g = ctx.createLinearGradient(0, 26, 0, -h);
      g.addColorStop(0, '#c46800');
      g.addColorStop(0.55, '#ffb824');
      g.addColorStop(1, '#fff5b0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-22, 26);
      ctx.lineTo(-10, -h * 0.72);
      ctx.lineTo(4, -h);
      ctx.lineTo(18, -h * 0.55);
      ctx.lineTo(24, 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (p.kind === 'water_lance') {
      // Heixi 黑犀侠: High-pressure piercing azure hydro spear!
      const g = ctx.createLinearGradient(-46, 0, 38, 0);
      g.addColorStop(0, 'rgba(0, 120, 255, 0)');
      g.addColorStop(0.5, '#1eb8ff');
      g.addColorStop(1, '#e8fbff');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-46, -8);
      ctx.lineTo(18, -11);
      ctx.lineTo(42, 0);
      ctx.lineTo(18, 11);
      ctx.lineTo(-46, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(36, 0);
      ctx.stroke();
    } else if (p.kind === 'water_tornado') {
      // Heixi 黑犀侠 O 必杀: Giant swirling deep-ocean Water Tornado (狂瀑扎)!
      for (let r = 0; r < 6; r++) {
        const yOff = 48 - r * 20;
        const rx = 20 + r * 9 + Math.sin(t * 20 + r) * 5;
        ctx.strokeStyle = r % 2 === 0 ? '#38d2ff' : '#d6f7ff';
        ctx.lineWidth = 5 - r * 0.4;
        ctx.beginPath();
        ctx.ellipse(Math.sin(t * 18 + r) * 6, yOff, rx, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const core = ctx.createLinearGradient(0, 56, 0, -68);
      core.addColorStop(0, 'rgba(0, 130, 255, 0.72)');
      core.addColorStop(0.5, 'rgba(56, 210, 255, 0.55)');
      core.addColorStop(1, 'rgba(235, 252, 255, 0.85)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.moveTo(-16, 54);
      ctx.lineTo(-52, -62);
      ctx.lineTo(52, -62);
      ctx.lineTo(16, 54);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'thunder_chain') {
      // Xueao 雪獒侠: Crackling high-voltage silver lightning bolt projectile!
      drawLightningBolt(ctx, -38, 0, 36, 0, '#9ce6ff', 1, 3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(28, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'thunder_axe_wave') {
      // Xueao 雪獒侠 O 必杀: Giant silver-blue Lightning Axe Crescent Wave (震雷削)!
      ctx.strokeStyle = '#7cd8ff';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(-22, 0, 56, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(-18, 0, 54, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      drawLightningBolt(ctx, 18, -48, 22, 48, '#b8f0ff', 0.95, 3);
    } else if (p.kind === 'light_wave') {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(-14, 0, 38, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-10, 0, 36, -Math.PI * 0.38, Math.PI * 0.38);
      ctx.stroke();
    } else if (p.kind === 'fire_arrow' || p.kind === 'wind_arrow') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-28, -5);
      ctx.lineTo(20, -5);
      ctx.lineTo(32, 0);
      ctx.lineTo(20, 5);
      ctx.lineTo(-28, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-14, -2, 32, 4);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderEffect(ctx: CanvasRenderingContext2D, fx: VisualEffect, camX: number, t = 0): void {
    const progress = 1 - fx.life / fx.maxLife;
    const alpha = Math.max(0, fx.life / fx.maxLife);
    const sx = fx.x - camX;
    const sy = fx.z - fx.y;

    ctx.save();
    ctx.globalAlpha = alpha;

    // TV Emperor Five-Element Henshin Beam Pillars!
    if (fx.kind === 'emperor_henshin') {
      drawEmperorHenshin(ctx, sx, sy, progress, t);
      if (fx.text) {
        ctx.font = '900 18px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff5a8';
        ctx.strokeStyle = '#1a0a00';
        ctx.lineWidth = 3;
        ctx.strokeText(fx.text, sx, sy - 114 - progress * 18);
        ctx.fillText(fx.text, sx, sy - 114 - progress * 18);
      }
      ctx.restore();
      return;
    }

    // TV Emperor Five-Element Floating Seal Cards (五行必杀帖!)
    if (fx.kind === 'five_seal_cards') {
      drawFiveElementCards(ctx, sx, sy, fx.facing ?? 1, progress, t);
      ctx.restore();
      return;
    }

    // Original KOF-vs-DNF SuperStart burst ring (`eff_super1` + `eff_super_ci`)
    if (fx.kind === 'super_ring') {
      const ring = this.atlas.getEffectFrame('super1', progress * 0.42, false);
      const ci = this.atlas.getEffectFrame('super_ci', progress * 0.42, false);
      if (ring || ci) {
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        if (ring) {
          const { img, frame } = ring;
          ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, sx - frame.w / 2, sy - frame.h / 2, frame.w, frame.h);
        }
        if (ci) {
          const { img, frame } = ci;
          ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, sx - frame.w / 2, sy - frame.h / 2, frame.w, frame.h);
        }
        ctx.restore();
        return;
      }
    }

    // Authentic SWF explosion / red fire / blue wind-fire hit sprites
    if (fx.kind === 'explosion' || fx.kind === 'impact' || fx.kind === 'blue_fire') {
      const key = fx.kind === 'explosion' ? 'boom1' : fx.kind === 'blue_fire' ? 'fire1_blue' : 'fire1';
      const resolved = this.atlas.getEffectFrame(key, progress * 0.35, false);
      if (resolved) {
        const { img, frame } = resolved;
        const sc = fx.kind === 'explosion' ? 0.88 : 0.68;
        ctx.drawImage(
          img,
          frame.x,
          frame.y,
          frame.w,
          frame.h,
          sx - (frame.w * sc) / 2,
          sy - (frame.h * sc) / 2,
          frame.w * sc,
          frame.h * sc
        );
        ctx.restore();
        return;
      }
    }

    if (fx.kind === 'henshin_beam' || fx.kind === 'level_up') {
      const w = fx.radius * (1 - progress * 0.4);
      const grad = ctx.createLinearGradient(sx - w, 0, sx + w, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, fx.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - w, 0, w * 2, sy + 10);
      if (fx.text) {
        ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeText(fx.text, sx, sy - 108 - progress * 18);
        ctx.fillText(fx.text, sx, sy - 108 - progress * 18);
      }
    } else if (fx.kind === 'taiji_timestop') {
      const r = fx.radius * (0.45 + progress * 0.55);
      drawBaguaTaiji(ctx, sx, sy - 24, r, t * 1.6, alpha);
      if (fx.text) {
        ctx.font = '900 20px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff5a8';
        ctx.strokeStyle = '#180c00';
        ctx.lineWidth = 3.5;
        ctx.strokeText(fx.text, sx, sy - 108);
        ctx.fillText(fx.text, sx, sy - 108);
      }
    } else if (fx.kind === 'earth_crack') {
      // Dihu ground fissure + golden rock shockwave
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffbe24';
      ctx.lineWidth = 4 * alpha;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const len = fx.radius * (0.4 + progress * 0.75);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * len * 0.5, sy + Math.sin(a) * len * 0.22);
        ctx.lineTo(sx + Math.cos(a + 0.14) * len, sy + Math.sin(a + 0.14) * len * 0.34);
        ctx.stroke();
      }
    } else if (fx.kind === 'water_surge') {
      // Heixi azure splash ring
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#38d2ff';
      ctx.lineWidth = 6 * alpha;
      ctx.beginPath();
      ctx.ellipse(sx, sy, fx.radius * (0.35 + progress * 0.8), fx.radius * 0.32 * (0.35 + progress * 0.8), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'thunder_bolt') {
      ctx.globalCompositeOperation = 'lighter';
      drawLightningBolt(ctx, sx, sy - 180, sx, sy, fx.color, alpha, 4);
    } else if (fx.kind === 'seal_card') {
      ctx.translate(sx, sy - 16);
      ctx.fillStyle = 'rgba(255, 232, 102, 0.28)';
      ctx.strokeStyle = '#ffe966';
      ctx.lineWidth = 3;
      const w = 54 * (1 - progress * 0.35);
      const h = 78 * (1 - progress * 0.35);
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      if (fx.text) {
        ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff5a8';
        ctx.fillText(fx.text, 0, -60);
      }
    } else if (fx.kind === 'slash') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(sx, sy);
      ctx.scale(fx.facing ?? 1, 1);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 9 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.arc(2, 0, fx.radius * 0.94, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 5 * alpha;
      ctx.beginPath();
      ctx.arc(sx, sy, fx.radius * (0.35 + progress * 0.8), 0, Math.PI * 2);
      ctx.stroke();
      // Five-element ring accent for Emperor AOE (乾坤极光!)
      if (fx.color === '#ffd229' || fx.color === '#ffca18' || fx.color === '#fff066') {
        FIVE_ELEMENTS.forEach((el, idx) => {
          ctx.strokeStyle = el.color;
          ctx.lineWidth = 2 * alpha;
          ctx.beginPath();
          ctx.arc(sx, sy, fx.radius * (0.28 + progress * (0.65 + idx * 0.08)), 0, Math.PI * 2);
          ctx.stroke();
        });
      }
    }

    ctx.restore();
  }

  renderFloatingText(ctx: CanvasRenderingContext2D, ft: FloatingText, camX: number): void {
    const sx = ft.x - camX;
    const sy = ft.z - ft.y;
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = `900 ${ft.size}px "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(8, 12, 22, 0.9)';
    ctx.strokeText(ft.text, sx, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy);
    ctx.restore();
  }
}
