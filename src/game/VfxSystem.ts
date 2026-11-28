import type { SpriteAtlas } from '../engine/SpriteAtlas';
import type { PlayableHeroId } from '../types/game';

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'ring' | 'shard' | 'orb' | 'petal';
}

export interface Afterimage {
  heroId: PlayableHeroId;
  animKey: string;
  animTime: number;
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  color: string;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  branches: number;
}

export const FIVE_ELEMENTS = [
  { char: '金', color: '#e6f4ff', glow: '#8cd8ff' },
  { char: '木', color: '#4cff8a', glow: '#14d468' },
  { char: '水', color: '#38cfff', glow: '#0088ff' },
  { char: '火', color: '#ff5226', glow: '#ff2200' },
  { char: '土', color: '#ffcc33', glow: '#e88b00' },
];

const MAX_PARTICLES = 220;
const MAX_AFTERIMAGES = 18;

/**
 * Pure Canvas 2D 60fps TV-Grade Tokusatsu VFX Engine.
 * Zero ctx.filter calls — uses additive 'lighter' blending & clean procedural geometry!
 */
export class VfxSystem {
  public particles: Particle[] = [];
  public afterimages: Afterimage[] = [];
  public bolts: LightningArc[] = [];

  clear(): void {
    this.particles.length = 0;
    this.afterimages.length = 0;
    this.bolts.length = 0;
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
  }

  spawnAfterimage(
    heroId: PlayableHeroId,
    animKey: string,
    animTime: number,
    x: number,
    y: number,
    z: number,
    facing: 1 | -1,
    color: string
  ): void {
    if (this.afterimages.length >= MAX_AFTERIMAGES) this.afterimages.shift();
    this.afterimages.push({
      heroId,
      animKey,
      animTime,
      x,
      y,
      z,
      facing,
      color,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  spawnHitBurst(x: number, y: number, z: number, color: string, heavy: boolean, heroId?: PlayableHeroId): void {
    const count = heavy ? 18 : 9;
    const fiveColors = heroId === 'dihuang';
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (heavy ? 180 : 110) + Math.random() * (heavy ? 240 : 130);
      const col = fiveColors
        ? FIVE_ELEMENTS[i % 5].color
        : i % 3 === 0
          ? '#ffffff'
          : color;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7 + (heavy ? 140 : 80),
        vz: (Math.random() - 0.5) * 55,
        size: (heavy ? 4.5 : 3) + Math.random() * 3.5,
        color: col,
        alpha: 1,
        life: (heavy ? 0.42 : 0.26) + Math.random() * 0.14,
        maxLife: heavy ? 0.52 : 0.36,
        gravity: heroId === 'dihu' ? 520 : 280,
        kind: heroId === 'dihu' ? 'shard' : heroId === 'heixi' ? 'orb' : 'spark',
      });
    }
    // Electric arcs for Xueao or Emperor heavy hits!
    if ((heroId === 'xueao' || (heroId === 'dihuang' && heavy)) && this.bolts.length < 18) {
      const boltsCount = heavy ? 3 : 1;
      for (let b = 0; b < boltsCount; b++) {
        const a = Math.random() * Math.PI * 2;
        const dist = heavy ? 78 : 46;
        this.bolts.push({
          x1: x,
          y1: z - y,
          x2: x + Math.cos(a) * dist,
          y2: z - y + Math.sin(a) * dist,
          color: heroId === 'dihuang' ? FIVE_ELEMENTS[b % 5].color : '#c4f2ff',
          life: 0.18,
          maxLife: 0.18,
          branches: 2,
        });
      }
    }
  }

  spawnSkillBurst(x: number, y: number, z: number, heroId: PlayableHeroId, color: string): void {
    const count = heroId === 'dihuang' ? 32 : 22;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const ang = (Math.PI * 2 * i) / count;
      const spd = 140 + Math.random() * 260;
      const col = heroId === 'dihuang' ? FIVE_ELEMENTS[i % 5].color : i % 4 === 0 ? '#ffffff' : color;
      this.particles.push({
        x,
        y: y + 36,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.abs(Math.sin(ang)) * 180 + 70,
        vz: Math.sin(ang) * 70,
        size: 3.5 + Math.random() * 4.5,
        color: col,
        alpha: 1,
        life: 0.48 + Math.random() * 0.25,
        maxLife: 0.72,
        gravity: 160,
        kind: heroId === 'heixi' ? 'orb' : heroId === 'dihu' ? 'shard' : 'spark',
      });
    }
    if (heroId === 'xueao' || heroId === 'dihuang') {
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2 + Math.random() * 0.4;
        this.bolts.push({
          x1: x,
          y1: z - y - 42,
          x2: x + Math.cos(a) * 125,
          y2: z - y - 42 + Math.sin(a) * 95,
          color: heroId === 'dihuang' ? FIVE_ELEMENTS[b % 5].color : '#d8f6ff',
          life: 0.34,
          maxLife: 0.34,
          branches: 3,
        });
      }
    }
  }

  spawnLightningColumn(x: number, z: number, color: string): void {
    this.bolts.push({
      x1: x + (Math.random() - 0.5) * 30,
      y1: 0,
      x2: x,
      y2: z,
      color,
      life: 0.32,
      maxLife: 0.32,
      branches: 4,
    });
  }

  renderAfterimages(ctx: CanvasRenderingContext2D, atlas: SpriteAtlas, camX: number): void {
    if (this.afterimages.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ghost of this.afterimages) {
      const resolved = atlas.getHeroFrame(ghost.heroId, ghost.animKey, ghost.animTime, false);
      if (!resolved) continue;
      const { img, frame } = resolved;
      const ratio = ghost.life / ghost.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.38;
      ctx.translate(ghost.x - camX, ghost.z - ghost.y);
      ctx.scale(ghost.facing, 1);
      ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, frame.ox, frame.oy - 10, frame.w, frame.h);
      ctx.restore();
    }
    ctx.restore();
  }

  renderParticlesAndBolts(ctx: CanvasRenderingContext2D, camX: number): void {
    if (this.particles.length === 0 && this.bolts.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      const sx = p.x - camX;
      const sy = p.z - p.y;
      ctx.globalAlpha = ratio * p.alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'shard') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(p.life * 14);
        ctx.fillRect(-p.size * 0.6, -p.size * 0.6, p.size * 1.2, p.size * 1.2);
        ctx.restore();
      } else if (p.kind === 'orb') {
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * (0.5 + ratio * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // High-speed directional spark streak
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * 0.55);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - p.vx * 0.032, sy + p.vy * 0.032);
        ctx.stroke();
      }
    }

    for (const b of this.bolts) {
      const ratio = Math.max(0, b.life / b.maxLife);
      drawLightningBolt(ctx, b.x1 - camX, b.y1, b.x2 - camX, b.y2, b.color, ratio, b.branches);
    }

    ctx.restore();
  }
}

/** Procedural jagged high-voltage lightning bolt with glowing core + branches */
export function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  alpha: number,
  branches = 2
): void {
  const segs = 7;
  const pts: Array<[number, number]> = [[x1, y1]];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = (Math.random() - 0.5) * Math.min(28, len * 0.24);
    pts.push([x1 + dx * t + nx * jitter, y1 + dy * t + ny * jitter]);
  }
  pts.push([x2, y2]);

  ctx.save();
  ctx.globalAlpha = alpha;
  // Outer glow stroke
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  // Blinding white core
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  // Secondary fork branches
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let b = 0; b < branches; b++) {
    const idx = 2 + (b % (segs - 2));
    const [bx, by] = pts[idx];
    const ang = Math.atan2(dy, dx) + (b % 2 === 0 ? 0.65 : -0.65);
    const blen = len * 0.26;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(ang) * blen * 0.5 + (Math.random() - 0.5) * 10, by + Math.sin(ang) * blen * 0.5);
    ctx.lineTo(bx + Math.cos(ang) * blen, by + Math.sin(ang) * blen);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * TV-Accurate Emperor Hero Bagua Taiji Sacred Array (乾坤八卦太极阵 + 五行古篆)
 * Used in 禅定印 (Time-Stop), Henshin, and Finisher Cutscene!
 */
export function drawBaguaTaiji(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  t: number,
  alpha = 0.85
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;

  // Radiant golden solar halo
  const halo = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.15);
  halo.addColorStop(0, 'rgba(255, 245, 160, 0.26)');
  halo.addColorStop(0.65, 'rgba(255, 198, 42, 0.14)');
  halo.addColorStop(1, 'rgba(255, 180, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Outer rotating double rings & Bagua 8-trigram bars
  ctx.save();
  ctx.rotate(t * 0.65);
  ctx.strokeStyle = '#ffe97a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 224, 96, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // 8 Bagua Trigrams (八卦卦象)
  const trigrams = [
    [1, 1, 1], [0, 0, 0], [1, 0, 1], [0, 1, 0],
    [1, 1, 0], [0, 0, 1], [0, 1, 1], [1, 0, 0],
  ];
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    const bars = trigrams[i];
    ctx.strokeStyle = '#fff5ad';
    ctx.lineWidth = 2.4;
    for (let b = 0; b < 3; b++) {
      const ry = -radius * (0.83 + b * 0.05);
      const halfW = radius * 0.11;
      ctx.beginPath();
      if (bars[b] === 1) {
        ctx.moveTo(-halfW, ry);
        ctx.lineTo(halfW, ry);
      } else {
        ctx.moveTo(-halfW, ry);
        ctx.lineTo(-halfW * 0.22, ry);
        ctx.moveTo(halfW * 0.22, ry);
        ctx.lineTo(halfW, ry);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // Counter-rotating Five-Element Kanji Medallions (金木水火土)
  ctx.save();
  ctx.rotate(-t * 0.55);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const mx = Math.cos(a) * radius * 0.62;
    const my = Math.sin(a) * radius * 0.62;
    const el = FIVE_ELEMENTS[i];
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(t * 0.55);
    ctx.fillStyle = 'rgba(18, 12, 4, 0.78)';
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.125, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = el.color;
    ctx.font = `900 ${Math.max(11, Math.round(radius * 0.14))}px "KaiTi", "STKaiti", "Microsoft YaHei", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.char, 0, 1);
    ctx.restore();
  }
  ctx.restore();

  // Center True Yin-Yang Taiji (双鱼太极图)
  const tr = radius * 0.34;
  ctx.save();
  ctx.rotate(t * 1.15);
  // Light (Yang) half
  ctx.fillStyle = 'rgba(255, 245, 168, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2);
  ctx.arc(0, tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, true);
  ctx.arc(0, -tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, false);
  ctx.closePath();
  ctx.fill();

  // Dark (Yin) half
  ctx.fillStyle = 'rgba(20, 26, 42, 0.82)';
  ctx.beginPath();
  ctx.arc(0, 0, tr, Math.PI / 2, -Math.PI / 2);
  ctx.arc(0, -tr / 2, tr / 2, -Math.PI / 2, Math.PI / 2, false);
  ctx.arc(0, tr / 2, tr / 2, -Math.PI / 2, Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();

  // Yin-Yang eyes
  ctx.fillStyle = 'rgba(20, 26, 42, 0.9)';
  ctx.beginPath();
  ctx.arc(0, -tr / 2, tr * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5a8';
  ctx.beginPath();
  ctx.arc(0, tr / 2, tr * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffe97a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, tr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * TV-Accurate Five-Element Sacred Seal Cards floating around Emperor Hero (五行必杀帖!)
 */
export function drawFiveElementCards(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  facing: 1 | -1,
  progress: number,
  t: number
): void {
  const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
  ctx.save();
  ctx.translate(cx + facing * 34, cy - 42);
  ctx.globalAlpha = Math.max(0, alpha);

  // Spinning solar aurora crest behind cards
  ctx.strokeStyle = '#ffe866';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 44 + progress * 24, 0, Math.PI * 2);
  ctx.stroke();

  // 5 Glowing Kanji Seal Cards arranged in an arc (金木水火土)
  for (let i = 0; i < 5; i++) {
    const el = FIVE_ELEMENTS[i];
    const baseAng = ((i - 2) * 0.56) + Math.sin(t * 6 + i) * 0.05;
    const rad = 46 + progress * 28;
    const kx = Math.cos(baseAng) * rad * facing;
    const ky = Math.sin(baseAng) * rad;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(baseAng * 0.35 * facing);
    ctx.fillStyle = 'rgba(18, 12, 4, 0.84)';
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 2.2;
    ctx.fillRect(-13, -19, 26, 38);
    ctx.strokeRect(-13, -19, 26, 38);
    ctx.strokeStyle = '#fff6b0';
    ctx.lineWidth = 1;
    ctx.strokeRect(-10, -16, 20, 32);
    ctx.fillStyle = el.color;
    ctx.font = '900 17px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.char, 0, 1);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * TV-Accurate Articulated 5-Clawed Golden Light Dragon (多节游动五爪光之金龙!)
 */
export function drawArticulatedGoldenDragon(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  dir: 1 | -1,
  t: number,
  scale = 1.0
): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(dir * scale, scale);
  ctx.globalCompositeOperation = 'lighter';

  const segments = 15;
  const pts: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < segments; i++) {
    const ratio = i / (segments - 1);
    const x = 68 - i * 13.5;
    const y = Math.sin(t * 16 - i * 0.62) * (9 + ratio * 15);
    const r = (1 - ratio * 0.72) * 19 + 4;
    pts.push({ x, y, r });
  }

  // Radiant golden energy aura along spine
  for (let i = segments - 1; i >= 0; i--) {
    const pt = pts[i];
    const grad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, pt.r * 1.9);
    grad.addColorStop(0, 'rgba(255, 252, 205, 0.92)');
    grad.addColorStop(0.45, 'rgba(255, 204, 36, 0.62)');
    grad.addColorStop(1, 'rgba(255, 130, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Golden dragon scale rings
    ctx.strokeStyle = i % 2 === 0 ? '#fff5ad' : '#ffba14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * 0.78, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.stroke();

    // Five-element trailing sparks on alternating segments
    if (i % 3 === 1) {
      const el = FIVE_ELEMENTS[(i + Math.floor(t * 10)) % 5];
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(pt.x - 4, pt.y + Math.sin(t * 24 + i) * 16, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Glowing 5-claw limbs on front & rear torso
  const drawClaw = (base: { x: number; y: number }, flipY: number) => {
    ctx.strokeStyle = '#ffe566';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x + 8, base.y + 18 * flipY);
    ctx.stroke();
    for (let c = -2; c <= 2; c++) {
      ctx.beginPath();
      ctx.moveTo(base.x + 8, base.y + 18 * flipY);
      ctx.lineTo(base.x + 15 + c * 2.4, base.y + (26 + Math.abs(c)) * flipY);
      ctx.stroke();
    }
  };
  drawClaw(pts[3], 1);
  drawClaw(pts[3], -1);
  drawClaw(pts[8], 1);

  // Fierce horned Golden Dragon Head
  const head = pts[0];
  ctx.save();
  ctx.translate(head.x, head.y);
  // Crown horns
  ctx.strokeStyle = '#fff5b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.lineTo(-24, -30);
  ctx.moveTo(-2, -14);
  ctx.lineTo(-14, -28);
  ctx.stroke();

  // Snout & mane
  ctx.fillStyle = '#ffe875';
  ctx.beginPath();
  ctx.moveTo(30, -2);
  ctx.quadraticCurveTo(14, -22, -14, -14);
  ctx.lineTo(-10, 14);
  ctx.quadraticCurveTo(16, 20, 30, 6);
  ctx.closePath();
  ctx.fill();

  // Blazing white-hot jaw flash
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(14, 1, 10, 0, Math.PI * 2);
  ctx.fill();

  // Cyan electric dragon eye
  ctx.fillStyle = '#26f0ff';
  ctx.fillRect(6, -9, 9, 4.5);

  // Flowing golden dragon whiskers
  ctx.strokeStyle = '#fff29c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, -4);
  ctx.quadraticCurveTo(6, -24 + Math.sin(t * 22) * 6, -22, -18 + Math.cos(t * 18) * 6);
  ctx.moveTo(22, 6);
  ctx.quadraticCurveTo(6, 24 + Math.cos(t * 22) * 6, -22, 20 + Math.sin(t * 18) * 6);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** TV-Accurate Emperor Hero Five-Element Henshin Beam Pillars */
export function drawEmperorHenshin(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  progress: number,
  t: number
): void {
  const alpha = Math.max(0, 1 - progress);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Five-element vertical light pillars converging inward
  for (let i = 0; i < 5; i++) {
    const el = FIVE_ELEMENTS[i];
    const spread = (1 - progress) * 76;
    const px = sx + Math.cos((i / 5) * Math.PI * 2 + progress * 4) * spread;
    const w = (16 - progress * 8);
    const grad = ctx.createLinearGradient(px - w, 0, px + w, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, el.color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = grad;
    ctx.fillRect(px - w, 0, w * 2, sy + 14);
  }

  // Center solar pillar + floor Bagua ring
  const cw = 42 * (1 - progress * 0.45);
  const cgrad = ctx.createLinearGradient(sx - cw, 0, sx + cw, 0);
  cgrad.addColorStop(0, 'rgba(255,255,255,0)');
  cgrad.addColorStop(0.5, '#fff6b0');
  cgrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = cgrad;
  ctx.fillRect(sx - cw, 0, cw * 2, sy + 14);

  // Squashed elliptical Bagua on the floor beneath feet
  ctx.save();
  ctx.translate(sx, sy + 2);
  ctx.scale(1, 0.34);
  drawBaguaTaiji(ctx, 0, 0, 74 + progress * 22, t * 2, alpha * 0.9);
  ctx.restore();

  ctx.restore();
}
