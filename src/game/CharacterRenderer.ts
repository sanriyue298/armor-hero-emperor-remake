import { HEROES } from '../data/heroes';
import type { SpriteAtlas } from '../engine/SpriteAtlas';
import type {
  EnemyEntity,
  FighterEntity,
  FloatingText,
  Projectile,
  VisualEffect,
} from '../types/game';

/** Native 1:1 660x460 Flash sprite scale — exact original 236.swf proportion! */
const HERO_SCALE = 1.0;
const ENEMY_BASE_SCALE = 0.96;

export class CharacterRenderer {
  private atlas: SpriteAtlas;

  constructor(atlas: SpriteAtlas) {
    this.atlas = atlas;
  }

  private resolveHeroAnim(f: FighterEntity): { key: string; time: number; loop: boolean } {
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
        cmd_spin: f.heroId === 'fengying' ? 'cmd_spin' : 'cmd_down',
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

    // Clean original Flash elliptical ground shadow (NO colored rings!)
    const shadowScale = Math.max(0.42, 1 - f.y / 280);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(sx, groundY + 2, 26 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ultimate Emperor / Awakened golden aura behind sprite
    if (f.transformed) {
      const aura = ctx.createRadialGradient(sx, sy - 58, 10, sx, sy - 58, 72);
      aura.addColorStop(0, f.heroId === 'dihuang' ? 'rgba(255, 228, 92, 0.62)' : `${profile.palette.glow}77`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sx, sy - 58, 72 + Math.sin(t * 14) * 5, 0, Math.PI * 2);
      ctx.fill();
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
      // Avoid expensive per-frame Canvas ctx.filter drop-shadow/brightness stalls!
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

    // Active Guard / Emperor Aurora Shield Barrier overlay
    if (f.state === 'guard') {
      ctx.strokeStyle = f.heroId === 'dihuang' ? '#ffe866' : '#4df585';
      ctx.fillStyle = f.heroId === 'dihuang' ? 'rgba(255, 224, 77, 0.30)' : 'rgba(69, 230, 83, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(24, -52, 12, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
        ctx.globalAlpha = e.flashTimer > 0 ? 0.55 : 0.25;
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

    // Heavy/charge telegraph exclamation mark only (NO boxy mini HP bars above minions!)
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
    const dir = p.vx >= 0 ? 1 : -1;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(dir, 1);

    // Authentic SWF projectile sprite strips at 1:1 scale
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

    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;

    if (p.kind === 'fire_shuriken') {
      // Spinning 3-blade Yanlong 烈焰镖 boomerang!
      ctx.rotate(t * 22);
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.fillStyle = '#ff6a1a';
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(14, -10, 22, 0);
        ctx.quadraticCurveTo(12, 6, 0, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'golden_dragon') {
      // Emperor Hero 五爪光之金龙!
      const grad = ctx.createLinearGradient(-85, 0, 85, 0);
      grad.addColorStop(0, 'rgba(255, 200, 30, 0)');
      grad.addColorStop(0.45, '#ffd433');
      grad.addColorStop(1, '#fff9c4');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-85, -22 + Math.sin(t * 22) * 6);
      ctx.quadraticCurveTo(0, -48, 85, 0);
      ctx.quadraticCurveTo(0, 48, -85, 22 + Math.sin(t * 22) * 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3a1';
      ctx.beginPath();
      ctx.arc(58, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#26f0ff';
      ctx.fillRect(62, -8, 10, 5);
    } else if (p.kind === 'light_wave') {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(-14, 0, 34, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-11, 0, 32, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();
    } else if (p.kind === 'fire_arrow' || p.kind === 'wind_arrow') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.lineTo(18, -4);
      ctx.lineTo(28, 0);
      ctx.lineTo(18, 4);
      ctx.lineTo(-24, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-12, -1.5, 28, 3);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderEffect(ctx: CanvasRenderingContext2D, fx: VisualEffect, camX: number): void {
    const progress = 1 - fx.life / fx.maxLife;
    const alpha = Math.max(0, fx.life / fx.maxLife);
    const sx = fx.x - camX;
    const sy = fx.z - fx.y;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Original KOF-vs-DNF SuperStart burst ring (`eff_super1` + `eff_super_ci`)!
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

    // Authentic SWF explosion / red fire / blue wind-fire hit sprites!
    if (fx.kind === 'explosion' || fx.kind === 'impact' || fx.kind === 'blue_fire') {
      const key = fx.kind === 'explosion' ? 'boom1' : fx.kind === 'blue_fire' ? 'fire1_blue' : 'fire1';
      const resolved = this.atlas.getEffectFrame(key, progress * 0.35, false);
      if (resolved) {
        const { img, frame } = resolved;
        const sc = fx.kind === 'explosion' ? 0.85 : 0.65;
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
        ctx.shadowColor = fx.color;
        ctx.shadowBlur = 10;
        ctx.fillText(fx.text, sx, sy - 108 - progress * 18);
      }
    } else if (fx.kind === 'taiji_timestop') {
      const r = fx.radius * (0.4 + progress * 0.65);
      ctx.translate(sx, sy);
      ctx.rotate(progress * Math.PI * 1.5);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      if (fx.text) {
        ctx.rotate(-progress * Math.PI * 1.5);
        ctx.font = 'bold 19px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff5a8';
        ctx.fillText(fx.text, 0, -96);
      }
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
      ctx.translate(sx, sy);
      ctx.scale(fx.facing ?? 1, 1);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 6 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath();
      ctx.arc(sx, sy, fx.radius * (0.35 + progress * 0.8), 0, Math.PI * 2);
      ctx.stroke();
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
