import './styles/main.css';
import { STAGES } from './data/stages';
import { AudioEngine } from './engine/audio';
import { InputManager } from './engine/input';
import { SpriteAtlas } from './engine/SpriteAtlas';
import {
  loadSave,
  persistSave,
  recordPkWin,
  recordSealedBoss,
  recordStageClear,
  updateP2Scheme,
} from './engine/save';
import { CharacterRenderer } from './game/CharacterRenderer';
import { renderFinisherOverlay } from './game/FinisherSystem';
import { GameEngine } from './game/GameEngine';
import { StageRenderer } from './game/StageRenderer';
import { HudOverlay } from './ui/HudOverlay';
import { ScreenManager, type SelectPayload } from './ui/Screens';
import type { ScreenState } from './types/game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const hudRoot = document.getElementById('hud-layer')!;
const screenRoot = document.getElementById('screen-layer')!;

let save = loadSave();
const input = new InputManager(save.p2KeyScheme);
input.attach(window);

const atlas = new SpriteAtlas();
void atlas.preloadMenuWarmup();

// Register lightweight Cache-First Service Worker for instant repeat visits on GitHub Pages
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

const audio = new AudioEngine(save.muted);
const stageRenderer = new StageRenderer(atlas);
const charRenderer = new CharacterRenderer(atlas);

let screenState: ScreenState = 'intro';
let lastLaunch: SelectPayload | null = null;
let introTimer = 3.2;

const engine = new GameEngine(input, audio, {
  onStageClear: (stageId, totalScore, isFinal) => {
    save = recordStageClear(save, stageId, totalScore);
    screens.updateSave(save);
    screenState = isFinal ? 'campaign_victory' : 'stage_clear';
    engine.setPaused(true);
    screens.renderStageClear(stageId, totalScore, isFinal);
  },
  onGameOver: (stageId, totalScore) => {
    save = { ...save, highScore: Math.max(save.highScore, totalScore) };
    persistSave(save);
    screens.updateSave(save);
    screenState = 'game_over';
    engine.setPaused(true);
    screens.renderGameOver(stageId, totalScore);
  },
  onPkMatchEnd: (winnerSlot, pk) => {
    if (winnerSlot === 1) {
      save = recordPkWin(save);
      screens.updateSave(save);
    }
    const winner = engine.fighters[winnerSlot - 1];
    screenState = 'pk_result';
    engine.setPaused(true);
    screens.renderPkResult(winner.name, winner.heroId, pk);
  },
  onBossSealed: (bossName) => {
    save = recordSealedBoss(save, bossName);
    screens.updateSave(save);
  },
});

const hud = new HudOverlay(hudRoot, {
  onToggleMute: () => {
    const muted = audio.toggleMute();
    save = { ...save, muted };
    persistSave(save);
    screens.updateSave(save);
  },
  onOpenPause: () => togglePause(),
  onBackToMenu: () => goToTitle(),
});

const screens = new ScreenManager(screenRoot, save, {
  onSkipIntro: () => {
    audio.unlock();
    audio.playUiClick();
    goToTitle();
  },
  onChooseMode: (mode) => {
    audio.unlock();
    audio.playUiClick();
    screenState = 'select';
    hud.hide();
    screens.renderSelect(mode);
  },
  onBackTitle: () => {
    audio.playUiClick();
    goToTitle();
  },
  onStartBattle: (payload) => {
    audio.unlock();
    lastLaunch = payload;
    void launchBattle(payload);
  },
  onToggleP2Scheme: (scheme) => {
    save = updateP2Scheme(save, scheme);
    input.setP2Scheme(scheme);
    screens.updateSave(save);
  },
  onToggleMute: () => {
    const muted = audio.toggleMute();
    save = { ...save, muted };
    persistSave(save);
    screens.updateSave(save);
  },
  onResume: () => togglePause(),
  onRestart: () => {
    if (lastLaunch) void launchBattle(lastLaunch);
  },
  onNextStage: () => {
    if (lastLaunch) {
      const next: SelectPayload = {
        ...lastLaunch,
        stageIndex: Math.min(7, lastLaunch.stageIndex + 1),
      };
      lastLaunch = next;
      void launchBattle(next);
    }
  },
});

function goToTitle(): void {
  screenState = 'title';
  engine.setPaused(true);
  hud.hide();
  audio.setBgm('title');
  screens.renderTitle();
}

let battleLaunchSeq = 0;

async function launchBattle(payload: SelectPayload): Promise<void> {
  const seq = ++battleLaunchSeq;
  engine.setPaused(true);
  hud.hide();
  screens.renderLoading(0, '正在同步 ERP 光影铠甲数据...');

  const heroes = payload.mode === 'campaign' ? [payload.p1Hero] : [payload.p1Hero, payload.p2Hero];
  const stageCfg = STAGES[Math.max(0, Math.min(STAGES.length - 1, payload.stageIndex))];
  const theme = payload.mode === 'pk' ? payload.pkArena : stageCfg.theme;
  const wave1Archetypes =
    payload.mode === 'pk'
      ? []
      : (stageCfg.waves[0]?.spawns.map((s) => s.archetype) ?? []);
  const laterArchetypes =
    payload.mode === 'pk'
      ? []
      : stageCfg.waves.slice(1).flatMap((w) => w.spawns.map((s) => s.archetype));

  await atlas.preloadBattle(heroes, wave1Archetypes, laterArchetypes, theme, (pct) => {
    if (seq === battleLaunchSeq) {
      screens.renderLoading(pct, '正在同步 ERP 光影铠甲数据...');
    }
  });

  if (seq !== battleLaunchSeq) return;

  screenState = 'playing';
  screens.clear();
  input.clearAll();
  if (payload.mode === 'campaign') {
    engine.startCampaign(payload.p1Hero, payload.stageIndex);
  } else if (payload.mode === 'coop') {
    engine.startCoop(payload.p1Hero, payload.p2Hero, payload.stageIndex);
  } else {
    engine.startPk(payload.p1Hero, payload.p2Hero, payload.pkVsCpu, payload.pkArena);
  }
  canvas.focus();
}

function togglePause(): void {
  if (screenState === 'playing') {
    screenState = 'paused';
    engine.setPaused(true);
    screens.renderPause(engine.fighters[0]?.heroId ?? 'yanlong');
  } else if (screenState === 'paused') {
    screenState = 'playing';
    screens.clear();
    engine.setPaused(false);
    canvas.focus();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && (screenState === 'playing' || screenState === 'paused')) {
    e.preventDefault();
    togglePause();
  }
});

// Boot at Intro Cutscene (homage to 236.swf)
screens.renderIntro();

// Render pipeline
function renderScene(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (screenState !== 'playing' && screenState !== 'paused' && screenState !== 'stage_clear' && screenState !== 'campaign_victory' && screenState !== 'pk_result' && screenState !== 'game_over') {
    return;
  }

  ctx.save();
  if (engine.shakeTimer > 0 && engine.shakeMagnitude > 0) {
    const sx = (Math.random() - 0.5) * 2 * engine.shakeMagnitude;
    const sy = (Math.random() - 0.5) * 2 * engine.shakeMagnitude;
    ctx.translate(sx, sy);
  }

  stageRenderer.renderBackground(ctx, engine);

  // Render high-speed hero afterimages behind characters
  engine.vfx.renderAfterimages(ctx, atlas, engine.cameraX);

  // Depth-sorted entities (2.5D painter's algorithm by Z)
  type DrawItem = { z: number; draw: () => void };
  const drawList: DrawItem[] = [];

  for (const crate of engine.crates) {
    if (!crate.broken) {
      drawList.push({ z: crate.z, draw: () => stageRenderer.renderCrate(ctx, crate, engine.cameraX) });
    }
  }
  for (const item of engine.pickups) {
    drawList.push({ z: item.z, draw: () => stageRenderer.renderPickup(ctx, item, engine.cameraX, engine.elapsedTime) });
  }
  const frozen = engine.timeStopTimer > 0;
  for (const enemy of engine.enemies) {
    drawList.push({
      z: enemy.z,
      draw: () => charRenderer.renderEnemy(ctx, enemy, engine.cameraX, engine.elapsedTime, frozen),
    });
  }
  for (const fighter of engine.fighters) {
    drawList.push({
      z: fighter.z,
      draw: () => charRenderer.renderFighter(ctx, fighter, engine.cameraX, engine.elapsedTime),
    });
  }

  drawList.sort((a, b) => a.z - b.z);
  for (const item of drawList) item.draw();

  // Projectiles, foreground railing, visual effects & floating damage numbers on top
  for (const proj of engine.projectiles) {
    charRenderer.renderProjectile(ctx, proj, engine.cameraX, engine.elapsedTime);
  }
  stageRenderer.renderForeground(ctx, engine);
  for (const fx of engine.effects) {
    charRenderer.renderEffect(ctx, fx, engine.cameraX, engine.elapsedTime);
  }
  engine.vfx.renderParticlesAndBolts(ctx, engine.cameraX);
  for (const ft of engine.texts) {
    charRenderer.renderFloatingText(ctx, ft, engine.cameraX);
  }

  // Full-Screen TV Tokusatsu KO / Sealing Finisher Cutscene Overlay!
  if (engine.finisher?.active) {
    renderFinisherOverlay(ctx, engine.finisher, engine.cameraX);
  }

  ctx.restore();
}

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (screenState === 'intro') {
    introTimer -= dt;
    if (introTimer <= 0) {
      goToTitle();
    }
  } else if (screenState === 'playing') {
    engine.update(dt);
    hud.render(engine.getHudSnapshot());
  }

  renderScene();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
