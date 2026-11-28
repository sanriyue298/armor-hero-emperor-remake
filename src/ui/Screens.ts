import { HEROES, PLAYABLE_HERO_ORDER } from '../data/heroes';
import { PK_ARENAS, STAGES } from '../data/stages';
import type {
  GameMode,
  P2KeyScheme,
  PkMatchState,
  PlayableHeroId,
  SaveData,
  StageTheme,
} from '../types/game';

export interface SelectPayload {
  mode: GameMode;
  p1Hero: PlayableHeroId;
  p2Hero: PlayableHeroId;
  stageIndex: number;
  pkVsCpu: boolean;
  pkArena: StageTheme;
}

export interface ScreenCallbacks {
  onSkipIntro: () => void;
  onChooseMode: (mode: GameMode) => void;
  onBackTitle: () => void;
  onStartBattle: (payload: SelectPayload) => void;
  onToggleP2Scheme: (scheme: P2KeyScheme) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNextStage: () => void;
}

const ORIG_EMBLEMS: Record<PlayableHeroId, string> = {
  yanlong: './orig/ui/emblem_1318.png',
  fengying: './orig/ui/emblem_1310.png',
  dihu: './orig/ui/emblem_1326.png',
  heixi: './orig/ui/emblem_1334.png',
  xueao: './orig/ui/emblem_1342.png',
  dihuang: './orig/ui/emblem_1350.png',
};

const ORIG_NAMEPLATES: Partial<Record<PlayableHeroId, string>> = {
  yanlong: './orig/ui/name_1322.png',
  fengying: './orig/ui/name_1314.png',
  dihu: './orig/ui/name_1330.png',
  heixi: './orig/ui/name_1338.png',
  xueao: './orig/ui/name_1346.png',
};

const ORIG_STANDS: Record<PlayableHeroId, string> = {
  yanlong: './orig/ui/stand_yanlong.webp',
  fengying: './orig/ui/stand_fengying.webp',
  dihu: './orig/ui/stand_dihu.webp',
  heixi: './orig/ui/stand_heixi.webp',
  xueao: './orig/ui/stand_xueao.webp',
  dihuang: './orig/ui/stand_dihuang.webp',
};

const ORIG_CARDS: Record<PlayableHeroId, string> = {
  yanlong: './orig/ui/card_yanlong.png',
  fengying: './orig/ui/card_slot2.png',
  dihu: './orig/ui/card_dihu.png',
  heixi: './orig/ui/card_heixi.png',
  xueao: './orig/ui/card_xueao.png',
  dihuang: './orig/ui/card_dihuang.png',
};

export class ScreenManager {
  private root: HTMLElement;
  private callbacks: ScreenCallbacks;

  private selectMode: GameMode = 'campaign';
  private p1Hero: PlayableHeroId = 'yanlong';
  private p2Hero: PlayableHeroId = 'dihuang';
  private selectingSlot: 1 | 2 = 1;
  private previewHero: PlayableHeroId = 'yanlong';
  private stageIndex = 0;
  private pkVsCpu = true;
  private pkArena: StageTheme = 'forest_bridge';
  private showArchiveModal = false;
  private showControlsModal = false;
  private save: SaveData;

  constructor(root: HTMLElement, save: SaveData, callbacks: ScreenCallbacks) {
    this.root = root;
    this.save = save;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  updateSave(save: SaveData): void {
    this.save = save;
  }

  clear(): void {
    this.root.innerHTML = '';
    this.root.style.pointerEvents = 'none';
  }

  private enablePointer(): void {
    this.root.style.pointerEvents = 'auto';
  }

  renderLoading(pct: number, label = '正在同步 ERP 光影铠甲数据...'): void {
    this.enablePointer();
    const existingFill = this.root.querySelector<HTMLElement>('[data-load-fill]');
    const existingPct = this.root.querySelector<HTMLElement>('[data-load-pct]');
    if (existingFill && existingPct) {
      existingFill.style.width = `${pct}%`;
      existingPct.textContent = `${pct}%`;
      return;
    }
    this.root.innerHTML = `
      <div class="screen erp-loading-screen">
        <div class="erp-load-box">
          <img class="erp-load-logo" src="./orig/ui/erp_logo_1249.png" alt="ERP" />
          <div class="erp-load-title">${label}</div>
          <div class="erp-load-track"><div class="erp-load-fill" data-load-fill style="width:${pct}%"></div></div>
          <div class="erp-load-pct" data-load-pct>${pct}%</div>
        </div>
      </div>
    `;
  }

  renderIntro(): void {
    this.enablePointer();
    this.root.innerHTML = `
      <div class="screen intro-screen">
        <div class="intro-planet-wrap">
          <div class="intro-orb"></div>
          <div class="intro-emblem">光影五行 · 太阳之晶</div>
          <h1 class="intro-title">铠甲勇士激斗传</h1>
          <p class="intro-sub">炎龙登场 · 帝皇降临</p>
        </div>
        <button class="intro-skip-btn" data-action="skip-intro">--跳 过--</button>
      </div>
    `;
  }

  /** 1:1 Authentic 236.swf Title Screen (step_10.png): full title_bg.png + borderless gold calligraphy menu! */
  renderTitle(): void {
    this.enablePointer();
    const archiveHtml = this.showArchiveModal
      ? `
        <div class="erp-modal-backdrop">
          <div class="erp-modal">
            <div class="erp-modal-head">
              <h3>光影封印档案</h3>
              <button class="erp-close" data-action="close-modals">✕</button>
            </div>
            <div class="archive-stats">
              <div><span>最高战绩分</span><strong>${this.save.highScore.toLocaleString()}</strong></div>
              <div><span>主线进度</span><strong>${this.save.clearedStages.length}/${STAGES.length} 关</strong></div>
              <div><span>已封印 BOSS</span><strong>${this.save.sealedBosses.length}/8</strong></div>
              <div><span>PK 胜场</span><strong>${this.save.pkWins} 胜</strong></div>
            </div>
            <div class="archive-bosses">
              ${
                this.save.sealedBosses.length > 0
                  ? this.save.sealedBosses.map((b) => `<span class="seal-pill">✦ ${b}</span>`).join('')
                  : '<p class="muted-tip">BOSS 血量降至 15% 以下时完成光影封印贴 QTE 即可收录！</p>'
              }
            </div>
          </div>
        </div>
      `
      : '';

    const controlsHtml = this.showControlsModal
      ? `
        <div class="erp-modal-backdrop">
          <div class="erp-modal wide">
            <div class="erp-modal-head">
              <h3>原版 KOF/DNF 双键操作指南</h3>
              <button class="erp-close" data-action="close-modals">✕</button>
            </div>
            <div class="controls-grid">
              <div class="ctrl-col">
                <h4>1P 操作（原版手感）</h4>
                <ul>
                  <li><b>W A S D</b>：移动 / 双击左右疾跑</li>
                  <li><b>J</b>：5 段拳连击 / 冲刺斩 / 跳拳</li>
                  <li><b>K</b>：5 段腿连击 / 跳踢（可与拳自由串联）</li>
                  <li><b>Space 空格</b>：跳跃（风鹰/帝皇支持二段跳）</li>
                  <li><b>L</b>：无敌翻滚闪避 / 原地长按防御（帝皇盾弹反）</li>
                  <li><b>S+J / SD+J / S+K</b>：烈焰镖 / 风鹰轮 / 光盾冲击 / 浮空腿</li>
                  <li><b>U / I / O</b>：三大必杀（1 / 2 / 3 格能量，含黑屏特写）</li>
                  <li><b>H</b>：满觉醒终极帝皇形态 / 残血封印贴</li>
                </ul>
              </div>
              <div class="ctrl-col">
                <h4>2P 操作（双人合作 / PK 对战）</h4>
                <div class="scheme-switch">
                  <button class="scheme-btn ${this.save.p2KeyScheme === 'numpad' ? 'active' : ''}" data-action="scheme-numpad">小键盘 (1~6/0)</button>
                  <button class="scheme-btn ${this.save.p2KeyScheme === 'compact' ? 'active' : ''}" data-action="scheme-compact">笔记本 (, . / ; ' [)</button>
                </div>
                <ul>
                  <li><b>↑ ↓ ← →</b>：移动 / 双击疾跑</li>
                  <li><b>${this.save.p2KeyScheme === 'numpad' ? '小键盘 1 / 2' : ', / .'}</b>：拳 5 连 / 腿 5 连</li>
                  <li><b>${this.save.p2KeyScheme === 'numpad' ? '小键盘 0' : 'RightShift'}</b>：跳跃</li>
                  <li><b>${this.save.p2KeyScheme === 'numpad' ? '小键盘 3' : '/'}</b>：翻滚闪避 / 防御</li>
                  <li><b>${this.save.p2KeyScheme === 'numpad' ? '小键盘 4 / 5 / 6' : `; / ' / [`}</b>：必杀 U / I / O</li>
                  <li><b>${this.save.p2KeyScheme === 'numpad' ? 'Enter' : ']'}</b>：觉醒变身 / 封印贴</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      `
      : '';

    this.root.innerHTML = `
      <div class="screen orig-title-screen">
        <img class="orig-title-bg" src="./orig/ui/title_bg.webp" alt="铠甲勇士激斗传" />
        <nav class="orig-title-menu">
          <button class="orig-gold-link" data-action="mode-campaign">- 开始游戏 -</button>
          <button class="orig-gold-link" data-action="mode-coop">- 双人模式 -</button>
          <button class="orig-gold-link" data-action="mode-pk">- P K模式 -</button>
        </nav>
        <!-- Unobtrusive corner icon triggers preserving pure 236.swf title composition -->
        <div class="orig-title-corner">
          <button class="orig-sq-btn" data-action="open-controls" title="操作说明 & 2P 键位">⌨</button>
          <button class="orig-sq-btn" data-action="open-archive" title="光影封印档案">★</button>
          <button class="orig-sq-btn" data-action="toggle-mute" title="开关音效">${this.save.muted ? '🔇' : '🔊'}</button>
        </div>
        ${archiveHtml}
        ${controlsHtml}
      </div>
    `;
  }

  /** 1:1 Authentic 236.swf ERP 6-Slot SelectRole Console (matching step_14.png & step_28.png!) */
  renderSelect(mode?: GameMode): void {
    if (mode) {
      this.selectMode = mode;
      this.selectingSlot = 1;
      this.previewHero = this.p1Hero;
    }
    this.enablePointer();
    const hero = HEROES[this.previewHero];
    const npUrl = ORIG_NAMEPLATES[this.previewHero];

    // All 6 Armor Heroes unlocked in exact original ERP order!
    const NEW_IDS = new Set<PlayableHeroId>(['dihu', 'heixi', 'xueao', 'dihuang']);
    const renderUnlockedCard = (id: PlayableHeroId): string => {
      const h = HEROES[id];
      const isP1 = this.selectMode !== 'campaign' && this.p1Hero === id && this.selectingSlot === 2;
      const isPreview = this.previewHero === id;
      return `
        <button class="erp-orig-card unlocked ${isPreview ? 'active' : ''} ${id === 'dihuang' ? 'emperor' : ''}" data-select-hero="${id}" data-hover-hero="${id}">
          <img src="${ORIG_CARDS[id]}" alt="${h.name}" />
          ${NEW_IDS.has(id) ? '<span class="erp-new-dot">NEW</span>' : ''}
          ${isP1 ? '<span class="erp-p1-mark">1P</span>' : ''}
        </button>
      `;
    };

    const modeHintHtml =
      this.selectMode === 'campaign'
        ? `<div class="erp-stage-mini">
            <span>关卡:</span>
            ${STAGES.map((st, i) => `<button class="erp-st-dot ${this.stageIndex === i ? 'on' : ''}" data-stage-idx="${i}" title="${st.name}">${st.id}</button>`).join('')}
          </div>`
        : this.selectMode === 'coop'
          ? `<div class="erp-stage-mini">
              <strong class="erp-slot-prompt">请点击选择 ${this.selectingSlot}P 铠甲</strong>
              <span>关卡:</span>
              ${STAGES.slice(0, 4).map((st, i) => `<button class="erp-st-dot ${this.stageIndex === i ? 'on' : ''}" data-stage-idx="${i}">${st.id}</button>`).join('')}
            </div>`
          : `<div class="erp-stage-mini">
              <strong class="erp-slot-prompt">点击选 ${this.selectingSlot === 1 ? '1P' : this.pkVsCpu ? 'CPU对手' : '2P'}</strong>
              <button class="erp-st-dot ${this.pkVsCpu ? 'on' : ''}" data-action="pk-cpu">AI</button>
              <button class="erp-st-dot ${!this.pkVsCpu ? 'on' : ''}" data-action="pk-p2">2P</button>
              ${PK_ARENAS.map((a, i) => `<button class="erp-st-dot ${this.pkArena === a.theme ? 'on' : ''}" data-pk-arena="${a.theme}" title="${a.name}">场${i + 1}</button>`).join('')}
            </div>`;

    const origMoveMap: Record<PlayableHeroId, string[]> = {
      yanlong: ['拳/腿5连：j / k键', '跳跃/闪避：空格 / l键', '烈焰镖：s+j', '封魔斩：u键', '烈焰弓：i键', '火焰拳：o键'],
      fengying: ['拳/腿5连：j / k键', '二段跳/闪避：空格 / l键', '风鹰轮：sd+j', '风鹰剑：u键', '风鹰弩：i键', '穿风刺：o键'],
      dihu: ['裂地爪/腿：j / k键', '高弹二段跳：空格', '裂地爪突刺：s+j', '地裂岩柱：u键', '崩山连斩：i键', '裂地劈：o键'],
      heixi: ['流星枪/腿：j / k键', '水甲厚盾：长按 l键', '水甲盾冲撞：s+j', '狂瀑顶：u键', '怒涛连刺：i键', '狂瀑扎：o键'],
      xueao: ['震雷斧/腿：j / k键', '雷链甩击：s+j', '升空雷斧：s+k', '雷网横扫：u键', '天降落雷：i键', '震雷削：o键'],
      dihuang: ['极光剑盾：j / k / l弹反', '光盾冲击：s+j', '禅定印(时停)：u键', '乾坤极光：i键', '五圣必杀：o键', '终极帝皇：h键'],
    };
    const origMoveLines = origMoveMap[this.previewHero];

    this.root.innerHTML = `
      <div class="screen erp-orig-screen">
        <!-- Upper 82%: Left Main Glass Display + Right Narrow Sidebar -->
        <div class="erp-orig-upper">
          <div class="erp-orig-stage">
            <div class="erp-orig-glass">
              <div class="erp-orig-banner">光 影 铠 甲</div>
              <img class="erp-watermark" src="./orig/ui/erp_logo_1249.png" alt="" />
              ${modeHintHtml}

              <div class="erp-hero-showcase">
                <div class="erp-showcase-left">
                  <div class="erp-emblem-stack">
                    <img class="erp-emblem-img" src="${ORIG_EMBLEMS[this.previewHero]}" alt="${hero.element}" />
                    ${
                      npUrl
                        ? `<img class="erp-emblem-name" src="${npUrl}" alt="${hero.name}" />`
                        : `<div class="erp-emblem-name-dh">帝皇侠</div>`
                    }
                  </div>
                  <div class="erp-raw-moves">
                    <div class="erp-raw-tagline">${hero.tagline}</div>
                    <div class="erp-raw-head">操作方法:</div>
                    ${origMoveLines.map((l) => `<div>${l}</div>`).join('')}
                  </div>
                </div>

                <div class="erp-showcase-right">
                  <img class="erp-stand-art" src="${ORIG_STANDS[this.previewHero]}" alt="${hero.name}" />
                </div>
              </div>
            </div>
          </div>

          <!-- Right 22% Narrow Cyan ERP Tech Sidebar (exact step_14.png layout!) -->
          <aside class="erp-orig-sidebar">
            <div class="erp-side-title">选择人物</div>
            <div class="erp-side-taiji">
              <div class="taiji-disc">☯</div>
            </div>
            <div class="erp-side-icons">
              <div>⚔</div><div>🛡</div>
              <div>☀</div><div>🔥</div>
            </div>
            <div class="erp-side-eq">
              <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <div class="erp-side-desc">${hero.tagline}</div>
            <div class="erp-side-logo-box">
              <img src="./orig/ui/erp_logo_1249.png" alt="ERP" />
            </div>
          </aside>
        </div>

        <!-- Bottom 18%: Return ERP Button + 6 Original Horizontal Hero Cards -->
        <div class="erp-orig-bottom">
          <button class="erp-return-btn" data-action="back-title">
            <img src="./orig/ui/erp_logo_1249.png" alt="ERP" />
            <span>返回开始界面</span>
          </button>
          <div class="erp-six-strip">
            ${PLAYABLE_HERO_ORDER.map((id) => renderUnlockedCard(id)).join('')}
          </div>
        </div>
      </div>
    `;
  }

  renderPause(heroId: PlayableHeroId): void {
    this.enablePointer();
    const hero = HEROES[heroId];
    this.root.innerHTML = `
      <div class="screen modal-overlay">
        <div class="erp-modal wide">
          <div class="erp-modal-head">
            <h3>战斗暂停 · ${hero.name}出招表</h3>
            <button class="erp-close" data-action="resume">继续 (Esc)</button>
          </div>
          <div class="erp-moves-list two-col">
            ${hero.uiMoveHints
              .map(
                (m) => `
                  <div class="erp-move-item">
                    <span class="m-name">${m.label}</span>
                    <span class="m-keys"><kbd>${m.key}</kbd>${m.cost ? `<em>${m.cost}</em>` : ''}</span>
                  </div>
                `
              )
              .join('')}
          </div>
          <div class="scheme-switch" style="margin-top:10px;">
            <span class="opt-label">2P 键位方案：</span>
            <button class="scheme-btn ${this.save.p2KeyScheme === 'numpad' ? 'active' : ''}" data-action="scheme-numpad">小键盘 (1~6/0)</button>
            <button class="scheme-btn ${this.save.p2KeyScheme === 'compact' ? 'active' : ''}" data-action="scheme-compact">笔记本 (, . / ; ' [)</button>
          </div>
          <div class="modal-actions">
            <button class="erp-launch-btn" data-action="resume">继续战斗</button>
            <button class="erp-back-btn" data-action="restart">重新开始</button>
            <button class="erp-back-btn" data-action="back-title">返回标题</button>
          </div>
        </div>
      </div>
    `;
  }

  renderStageClear(stageId: number, score: number, isFinal: boolean): void {
    this.enablePointer();
    const st = STAGES[stageId - 1] ?? STAGES[0];
    this.root.innerHTML = `
      <div class="screen modal-overlay">
        <div class="erp-modal center-modal">
          <div class="result-badge ${isFinal ? 'gold' : 'cyan'}">${isFinal ? '✦ 终极光影胜利 · 全战役通关 ✦' : `${st.code} CLEAR!`}</div>
          <h2>${isFinal ? '终极黑魔兽已被彻底封印！' : `${st.name} 通关！`}</h2>
          <p class="result-score">战绩分数：<strong>${score.toLocaleString()}</strong></p>
          <div class="modal-actions">
            ${!isFinal ? '<button class="erp-launch-btn" data-action="next-stage">下一关 ➔</button>' : ''}
            <button class="erp-back-btn" data-action="restart">重玩本关</button>
            <button class="erp-back-btn" data-action="back-title">返回标题</button>
          </div>
        </div>
      </div>
    `;
  }

  renderPkResult(winnerName: string, winnerHero: PlayableHeroId, pk: PkMatchState): void {
    this.enablePointer();
    this.root.innerHTML = `
      <div class="screen modal-overlay">
        <div class="erp-modal center-modal">
          <div class="result-badge gold">★ P K 决斗胜者 ★</div>
          <img class="winner-stand" src="${ORIG_STANDS[winnerHero]}" alt="${winnerName}" />
          <h2>${winnerName} 获胜！</h2>
          <p class="result-score">大比分：<strong>${pk.p1Wins} : ${pk.p2Wins}</strong></p>
          <div class="modal-actions">
            <button class="erp-launch-btn" data-action="restart">再来一局</button>
            <button class="erp-back-btn" data-action="mode-pk">重新选人</button>
            <button class="erp-back-btn" data-action="back-title">返回标题</button>
          </div>
        </div>
      </div>
    `;
  }

  renderGameOver(stageId: number, score: number): void {
    this.enablePointer();
    this.root.innerHTML = `
      <div class="screen modal-overlay">
        <div class="erp-modal center-modal danger">
          <div class="result-badge red">铠甲能量耗尽</div>
          <h2>止步于 关卡 ${stageId}</h2>
          <p class="result-score">本局战绩：<strong>${score.toLocaleString()}</strong></p>
          <div class="modal-actions">
            <button class="erp-launch-btn" data-action="restart">立即重战</button>
            <button class="erp-back-btn" data-action="back-title">返回标题</button>
          </div>
        </div>
      </div>
    `;
  }

  private launchNow(): void {
    this.callbacks.onStartBattle({
      mode: this.selectMode,
      p1Hero: this.p1Hero,
      p2Hero: this.p2Hero,
      stageIndex: this.stageIndex,
      pkVsCpu: this.pkVsCpu,
      pkArena: this.pkArena,
    });
  }

  private bindEvents(): void {
    // Authentic 236.swf hover-to-preview on ERP 6-slot cards!
    this.root.addEventListener('mouseover', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-hover-hero]');
      if (!btn) return;
      const id = btn.dataset.hoverHero as PlayableHeroId;
      if (id && id !== this.previewHero) {
        this.previewHero = id;
        this.renderSelect();
      }
    });

    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const heroBtn = target.closest<HTMLElement>('[data-select-hero]');
      if (heroBtn) {
        const id = heroBtn.dataset.selectHero as PlayableHeroId;
        this.previewHero = id;
        if (this.selectMode === 'campaign') {
          this.p1Hero = id;
          // Exact 236.swf behavior: clicking unlocked portrait immediately starts the stage!
          this.launchNow();
        } else if (this.selectingSlot === 1) {
          this.p1Hero = id;
          this.selectingSlot = 2;
          this.renderSelect();
        } else {
          this.p2Hero = id;
          this.launchNow();
        }
        return;
      }

      const stageBtn = target.closest<HTMLElement>('[data-stage-idx]');
      if (stageBtn) {
        this.stageIndex = Number(stageBtn.dataset.stageIdx) || 0;
        this.renderSelect();
        return;
      }

      const arenaBtn = target.closest<HTMLElement>('[data-pk-arena]');
      if (arenaBtn) {
        this.pkArena = arenaBtn.dataset.pkArena as StageTheme;
        this.renderSelect();
        return;
      }

      const actBtn = target.closest<HTMLElement>('[data-action]');
      if (!actBtn) return;
      const act = actBtn.dataset.action;

      switch (act) {
        case 'skip-intro':
          this.callbacks.onSkipIntro();
          break;
        case 'mode-campaign':
          this.callbacks.onChooseMode('campaign');
          break;
        case 'mode-coop':
          this.callbacks.onChooseMode('coop');
          break;
        case 'mode-pk':
          this.callbacks.onChooseMode('pk');
          break;
        case 'back-title':
          this.showArchiveModal = false;
          this.showControlsModal = false;
          this.callbacks.onBackTitle();
          break;
        case 'open-archive':
          this.showArchiveModal = true;
          this.showControlsModal = false;
          this.renderTitle();
          break;
        case 'open-controls':
          this.showControlsModal = true;
          this.showArchiveModal = false;
          this.renderTitle();
          break;
        case 'close-modals':
          this.showArchiveModal = false;
          this.showControlsModal = false;
          this.renderTitle();
          break;
        case 'toggle-mute':
          this.callbacks.onToggleMute();
          this.renderTitle();
          break;
        case 'scheme-numpad':
          this.callbacks.onToggleP2Scheme('numpad');
          if (this.showControlsModal) this.renderTitle();
          else this.renderPause(this.p1Hero);
          break;
        case 'scheme-compact':
          this.callbacks.onToggleP2Scheme('compact');
          if (this.showControlsModal) this.renderTitle();
          else this.renderPause(this.p1Hero);
          break;
        case 'pk-cpu':
          this.pkVsCpu = true;
          this.renderSelect();
          break;
        case 'pk-p2':
          this.pkVsCpu = false;
          this.renderSelect();
          break;
        case 'resume':
          this.callbacks.onResume();
          break;
        case 'restart':
          this.callbacks.onRestart();
          break;
        case 'next-stage':
          this.callbacks.onNextStage();
          break;
      }
    });
  }
}
