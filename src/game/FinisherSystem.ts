import { HEROES } from '../data/heroes';
import type { FinisherState, PlayableHeroId } from '../types/game';
import {
  drawArticulatedGoldenDragon,
  drawBaguaTaiji,
  drawFiveElementCards,
  drawLightningBolt,
  FIVE_ELEMENTS,
} from './VfxSystem';

const STAGE_W = 660;
const STAGE_H = 460;

export function createFinisherState(params: {
  heroId: PlayableHeroId;
  skillName: string;
  targetName: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  heroX: number;
  heroZ: number;
  facing: 1 | -1;
  isSeal: boolean;
  isUltimate: boolean;
  onDoneKind: FinisherState['onDoneKind'];
  targetUid?: string;
  killerSlot: 1 | 2;
  pkWinnerSlot?: 1 | 2;
}): FinisherState {
  const profile = HEROES[params.heroId];
  const tagline =
    params.heroId === 'dihuang' && params.isUltimate
      ? '帝皇降魔歼灭斩 · 终极封印！'
      : profile.finisherTitle;

  return {
    active: true,
    heroId: params.heroId,
    heroName: profile.name,
    skillName: params.skillName,
    finisherTagline: tagline,
    targetName: params.targetName,
    targetX: params.targetX,
    targetY: params.targetY,
    targetZ: params.targetZ,
    heroX: params.heroX,
    heroZ: params.heroZ,
    facing: params.facing,
    color: profile.palette.glow,
    secondaryColor: profile.palette.accent,
    isSeal: params.isSeal,
    isUltimate: params.isUltimate,
    elapsed: 0,
    duration: 1.9,
    onDoneKind: params.onDoneKind,
    targetUid: params.targetUid,
    killerSlot: params.killerSlot,
    pkWinnerSlot: params.pkWinnerSlot,
  };
}

/**
 * Full-Screen TV Tokusatsu KO / Sealing Finisher Cutscene Renderer (660x460):
 *  - Phase 1 (0.00–0.45s): Speedlines + Sacred Crest + Giant Calligraphic Finisher Seal Stamp
 *  - Phase 2 (0.45–1.15s): Full-Screen Elemental Slash / Articulated Golden Dragon Cleave + Burning '封' Kanji
 *  - Phase 3 (1.15–1.90s): Iconic Back-Turned Tokusatsu Explosion + Light Motes Absorbed into Floating Seal Card + Widescreen K.O.
 */
export function renderFinisherOverlay(
  ctx: CanvasRenderingContext2D,
  fin: FinisherState,
  camX: number
): void {
  const t = fin.elapsed;
  const dur = fin.duration;
  const p = Math.min(1, t / dur);
  const tx = Math.max(120, Math.min(STAGE_W - 120, fin.targetX - camX));
  const ty = Math.max(150, Math.min(STAGE_H - 95, fin.targetZ - fin.targetY - 38));

  ctx.save();

  // 1. Dramatic deep-cosmos elemental backdrop tint
  const bgAlpha = p < 0.85 ? 0.72 : ((1 - p) / 0.15) * 0.72;
  const bgGrad = ctx.createRadialGradient(STAGE_W / 2, STAGE_H / 2, 40, STAGE_W / 2, STAGE_H / 2, 420);
  bgGrad.addColorStop(0, `${fin.color}55`);
  bgGrad.addColorStop(0.55, 'rgba(6, 10, 22, 0.82)');
  bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0.94)');
  ctx.globalAlpha = Math.min(1, bgAlpha * 1.2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-20, -20, STAGE_W + 40, STAGE_H + 40);

  // 2. High-speed radial Tokusatsu speedlines
  ctx.save();
  ctx.translate(STAGE_W / 2, STAGE_H / 2);
  ctx.globalCompositeOperation = 'lighter';
  const lineCount = 42;
  for (let i = 0; i < lineCount; i++) {
    const a = (i / lineCount) * Math.PI * 2 + t * 0.8;
    const r0 = 75 + ((i * 37 + Math.floor(t * 280)) % 110);
    const r1 = 440;
    ctx.strokeStyle = fin.heroId === 'dihuang' ? FIVE_ELEMENTS[i % 5].color : i % 3 === 0 ? '#ffffff' : fin.color;
    ctx.globalAlpha = (p < 0.78 ? 0.45 : (1 - p) * 2) * (0.4 + (i % 3) * 0.25);
    ctx.lineWidth = i % 4 === 0 ? 3 : 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Emperor Hero signature giant Bagua Taiji + Five-Element Cards backdrop!
  if (fin.heroId === 'dihuang') {
    const baguaAlpha = p < 0.75 ? 0.88 : Math.max(0, (1 - p) * 3.5);
    drawBaguaTaiji(ctx, STAGE_W / 2, STAGE_H / 2, 168, t * 2.2, baguaAlpha);
    if (t < 1.2) {
      drawFiveElementCards(ctx, STAGE_W / 2 - fin.facing * 60, STAGE_H / 2 + 40, fin.facing, Math.min(1, t / 1.15), t);
    }
  } else {
    // Elemental Sacred Crest ring for the other 5 heroes
    ctx.save();
    ctx.translate(STAGE_W / 2, STAGE_H / 2);
    ctx.rotate(t * 1.4);
    ctx.globalAlpha = p < 0.75 ? 0.65 : Math.max(0, (1 - p) * 2.5);
    ctx.strokeStyle = fin.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 142, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ===== PHASE 1 (0.00–0.55s): Giant Calligraphic Finisher Seal Stamp =====
  if (t < 0.62) {
    const ph1 = Math.min(1, t / 0.24);
    const scale = 2.3 - ph1 * 1.3;
    const alpha = t < 0.48 ? Math.min(1, t * 6) : Math.max(0, (0.62 - t) / 0.14);
    ctx.save();
    ctx.translate(STAGE_W / 2, STAGE_H * 0.36);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Emblem kanji seal circle behind title
    ctx.fillStyle = 'rgba(10, 6, 4, 0.75)';
    ctx.strokeStyle = fin.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -4, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 30px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#120800';
    ctx.strokeText(fin.finisherTagline, 0, 0);
    const tGrad = ctx.createLinearGradient(0, -18, 0, 18);
    tGrad.addColorStop(0, '#ffffff');
    tGrad.addColorStop(0.45, fin.secondaryColor);
    tGrad.addColorStop(1, fin.color);
    ctx.fillStyle = tGrad;
    ctx.fillText(fin.finisherTagline, 0, 0);
    ctx.restore();
  }

  // ===== PHASE 2 (0.42–1.18s): Full-Screen Cleave / Golden Dragon Sweep + Burning '封' Kanji =====
  if (t >= 0.42 && t < 1.24) {
    const ph2 = Math.min(1, (t - 0.42) / 0.68);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (fin.heroId === 'dihuang') {
      // Giant TV Golden Dragon roaring across the entire screen right through the target!
      const startX = fin.facing === 1 ? -140 : STAGE_W + 140;
      const endX = fin.facing === 1 ? STAGE_W + 160 : -160;
      const dx = startX + (endX - startX) * ph2;
      const dy = STAGE_H * 0.25 + (ty - STAGE_H * 0.25) * Math.min(1, ph2 * 1.4);
      drawArticulatedGoldenDragon(ctx, dx, dy, fin.facing, t * 1.8, 1.55);
      if (fin.isUltimate) {
        drawArticulatedGoldenDragon(ctx, dx - fin.facing * 80, dy + 42, fin.facing, t * 1.8 + 1.2, 1.32);
      }
    }

    // Blinding diagonal slash beam across the screen
    const beamAlpha = ph2 < 0.7 ? 1 : (1 - ph2) / 0.3;
    ctx.globalAlpha = beamAlpha;
    const xA = fin.facing === 1 ? -40 : STAGE_W + 40;
    const yA = ty - 115;
    const xB = xA + (STAGE_W + 80) * fin.facing * Math.min(1, ph2 * 1.6);
    const yB = yA + 230 * Math.min(1, ph2 * 1.6);

    ctx.strokeStyle = fin.color;
    ctx.lineWidth = 34 * (1 - ph2 * 0.35);
    ctx.beginPath();
    ctx.moveTo(xA, yA);
    ctx.lineTo(xB, yB);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 11 * (1 - ph2 * 0.4);
    ctx.beginPath();
    ctx.moveTo(xA, yA);
    ctx.lineTo(xB, yB);
    ctx.stroke();

    // Lightning crackle for Xueao / Emperor
    if (fin.heroId === 'xueao' || fin.heroId === 'dihuang') {
      drawLightningBolt(ctx, xA, yA, tx, ty, fin.heroId === 'dihuang' ? '#ffe866' : '#c8f4ff', beamAlpha, 4);
      drawLightningBolt(ctx, tx, 10, tx, ty, '#ffffff', beamAlpha, 3);
    }

    // Giant burning '封' / '灭' kanji seal branded on target!
    if (ph2 > 0.28) {
      const sp = Math.min(1, (ph2 - 0.28) / 0.4);
      const sealChar = fin.isSeal || fin.onDoneKind !== 'pk_ko' ? '封' : '破';
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(1.6 - sp * 0.55, 1.6 - sp * 0.55);
      ctx.strokeStyle = fin.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '900 72px "KaiTi", "STKaiti", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff9c4';
      ctx.fillText(sealChar, 0, 4);
      ctx.restore();
    }
    ctx.restore();
  }

  // Dramatic white-gold hit flash right at impact transition (1.05–1.25s)
  if (t >= 1.02 && t <= 1.28) {
    const flash = 1 - Math.abs(t - 1.14) / 0.14;
    ctx.fillStyle = `rgba(255, 250, 220, ${Math.max(0, flash * 0.82)})`;
    ctx.fillRect(-20, -20, STAGE_W + 40, STAGE_H + 40);
  }

  // ===== PHASE 3 (1.12–1.90s): Iconic Back-Turned Explosion + Absorbed Seal Card + Widescreen K.O. =====
  if (t >= 1.12) {
    const ph3 = Math.min(1, (t - 1.12) / 0.78);

    // Expanding multi-ring elemental fireball explosion behind target
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ring = 0; ring < 3; ring++) {
      const rp = Math.max(0, ph3 - ring * 0.12);
      const rad = rp * (240 + ring * 55);
      ctx.globalAlpha = Math.max(0, (1 - rp) * 0.85);
      ctx.strokeStyle = ring === 0 ? '#ffffff' : ring === 1 ? fin.secondaryColor : fin.color;
      ctx.lineWidth = 10 - ring * 2.5;
      ctx.beginPath();
      ctx.arc(tx, ty, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Core explosion bloom
    const exGrad = ctx.createRadialGradient(tx, ty, 6, tx, ty, 140 * (0.4 + ph3 * 0.9));
    exGrad.addColorStop(0, `rgba(255, 255, 240, ${Math.max(0, 1 - ph3)})`);
    exGrad.addColorStop(0.45, `${fin.color}aa`);
    exGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.max(0, 1 - ph3 * 0.85);
    ctx.fillStyle = exGrad;
    ctx.beginPath();
    ctx.arc(tx, ty, 155 * (0.4 + ph3 * 0.9), 0, Math.PI * 2);
    ctx.fill();

    // 24 radiant particles spiraling inward into floating Magic Seal Card!
    const cardX = STAGE_W / 2;
    const cardY = STAGE_H * 0.44;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + ph3 * 5;
      const dist = (1 - ph3) * 185;
      const px = cardX + Math.cos(ang) * dist;
      const py = cardY + Math.sin(ang) * dist;
      ctx.globalAlpha = Math.min(1, ph3 * 2.5);
      ctx.fillStyle = fin.heroId === 'dihuang' ? FIVE_ELEMENTS[i % 5].color : fin.secondaryColor;
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Spinning Floating Sacred Seal Card (魔灵石光影封魔贴!)
    if (fin.onDoneKind !== 'pk_ko') {
      const spinX = Math.cos(ph3 * Math.PI * 3);
      ctx.save();
      ctx.translate(cardX, cardY);
      ctx.scale(Math.max(0.12, Math.abs(spinX)), 1);
      ctx.fillStyle = 'rgba(18, 14, 8, 0.9)';
      ctx.strokeStyle = '#ffe966';
      ctx.lineWidth = 3.5;
      ctx.fillRect(-34, -50, 68, 100);
      ctx.strokeRect(-34, -50, 68, 100);
      ctx.strokeStyle = fin.color;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-27, -43, 54, 86);
      ctx.fillStyle = '#fff5ad';
      ctx.font = '900 38px "KaiTi", "STKaiti", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('封', 0, -6);
      ctx.font = '800 11px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = fin.secondaryColor;
      ctx.fillText(fin.targetName.slice(0, 5), 0, 30);
      ctx.restore();
    }

    // Bold Widescreen "K.O." Banner Stamp
    const koScale = 1 + Math.max(0, 0.45 - ph3) * 1.4;
    ctx.save();
    ctx.translate(STAGE_W / 2, STAGE_H * 0.74);
    ctx.scale(koScale, koScale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 italic 44px "Microsoft YaHei", sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#120600';
    const mainLabel = fin.onDoneKind === 'pk_ko' ? 'K.O. · 必杀终结！' : 'K.O. · 必杀封印！';
    ctx.strokeText(mainLabel, 0, 0);
    const kGrad = ctx.createLinearGradient(0, -24, 0, 24);
    kGrad.addColorStop(0, '#ffffff');
    kGrad.addColorStop(0.5, '#ffe85c');
    kGrad.addColorStop(1, fin.color);
    ctx.fillStyle = kGrad;
    ctx.fillText(mainLabel, 0, 0);

    ctx.font = '800 14px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#e8f6ff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    const subLabel = `${fin.heroName} 【${fin.skillName}】 秒杀 ${fin.targetName}`;
    ctx.strokeText(subLabel, 0, 30);
    ctx.fillText(subLabel, 0, 30);
    ctx.restore();
  }

  // 4. Cinematic Widescreen Black Letterbox Bars (top & bottom)
  const barH = Math.min(40, t * 140);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#04060a';
  ctx.fillRect(-10, -10, STAGE_W + 20, barH + 10);
  ctx.fillRect(-10, STAGE_H - barH, STAGE_W + 20, barH + 10);
  ctx.fillStyle = fin.color;
  ctx.fillRect(0, barH - 2, STAGE_W, 2);
  ctx.fillRect(0, STAGE_H - barH, STAGE_W, 2);

  // Subtle skip prompt on bottom black bar
  ctx.fillStyle = 'rgba(225, 240, 255, 0.75)';
  ctx.font = '700 11px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('按 J / 空格 可跳过演出', STAGE_W - 14, STAGE_H - 14);

  ctx.restore();
}
