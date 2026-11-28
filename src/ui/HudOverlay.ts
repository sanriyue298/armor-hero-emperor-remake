import type { HudSnapshot, PlayableHeroId } from '../types/game';

export interface HudCallbacks {
  onToggleMute: () => void;
  onOpenPause: () => void;
  onBackToMenu: () => void;
}

const NAMEPLATE_URLS: Partial<Record<PlayableHeroId, string>> = {
  yanlong: './orig/ui/name_1322.png',
  fengying: './orig/ui/name_1314.png',
  dihu: './orig/ui/name_1330.png',
  heixi: './orig/ui/name_1338.png',
  xueao: './orig/ui/name_1346.png',
};

interface FighterDomRefs {
  bar: HTMLElement;
  dhLabel: HTMLElement | null;
  awakenBadge: HTMLElement;
  guardFill: HTMLElement;
  hpTrail: HTMLElement;
  hpFill: HTMLElement;
  enSegs: HTMLElement[];
  enFills: HTMLElement[];
  reviveTip: HTMLElement;
}

/**
 * Zero-thrashing Persistent DOM HUD:
 * Mounts the 236.swf slanted StateBarMc DOM ONCE per battle and patches only
 * numeric widths/classes per frame so <img> portraits NEVER reload or flicker
 * and main-thread layout stays at 60fps!
 */
export class HudOverlay {
  private root: HTMLElement;
  private callbacks: HudCallbacks;
  private layoutSig = '';

  private fRefs: Array<FighterDomRefs | null> = [null, null];
  private pkClockEl: HTMLElement | null = null;
  private pkRoundEl: HTMLElement | null = null;
  private pkPips: HTMLElement[] = [];
  private pkBannerEl: HTMLElement | null = null;
  private enemyWrap: HTMLElement | null = null;
  private enemyName: HTMLElement | null = null;
  private enemyRage: HTMLElement | null = null;
  private enemyTrail: HTMLElement | null = null;
  private enemyFill: HTMLElement | null = null;
  private enemySealTick: HTMLElement | null = null;
  private comboWrap: HTMLElement | null = null;
  private comboNum: HTMLElement | null = null;
  private goArrow: HTMLElement | null = null;
  private timeStopTag: HTMLElement | null = null;
  private cutinWrap: HTMLElement | null = null;
  private cutinText: HTMLElement | null = null;
  private sealWrap: HTMLElement | null = null;
  private muteBtn: HTMLElement | null = null;
  private lastSealKey = '';

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-hud-action]');
      if (!btn) return;
      const action = btn.dataset.hudAction;
      if (action === 'mute') this.callbacks.onToggleMute();
      else if (action === 'pause') this.callbacks.onOpenPause();
      else if (action === 'menu') this.callbacks.onBackToMenu();
    });
  }

  hide(): void {
    this.root.innerHTML = '';
    this.layoutSig = '';
    this.lastSealKey = '';
    this.fRefs = [null, null];
  }

  private mountLayout(snap: HudSnapshot): void {
    const f1 = snap.fighters[0];
    const f2 = snap.fighters[1];

    const buildBar = (f: HudSnapshot['fighters'][number], side: 'left' | 'right', idx: number): string => {
      const npUrl = NAMEPLATE_URLS[f.heroId];
      const nameplateHtml = npUrl
        ? `<img class="orig-nameplate-img" src="${npUrl}" alt="${f.name}" />`
        : `<span class="orig-nameplate-dh" data-dh-name="${idx}">帝皇侠</span>`;

      let segs = '';
      for (let i = 0; i < 10; i++) {
        segs += `<div class="orig-en-seg" data-seg="${idx}-${i}"><span style="width:0%"></span></div>`;
      }

      return `
        <div class="orig-hud-bar ${side}" data-fbar="${idx}">
          <div class="orig-hud-wing-bg"></div>
          <div class="orig-hud-head">
            <img class="orig-head-img" src="${f.portraitUrl}" alt="${f.name}" />
            ${nameplateHtml}
            <span class="orig-h-ready" data-awaken="${idx}" style="display:none" title="按 H 觉醒">H 觉醒!</span>
          </div>
          <div class="orig-hud-tracks">
            <div class="orig-green-track"><div class="orig-green-fill" data-guard="${idx}" style="width:100%"></div></div>
            <div class="orig-hp-track">
              <div class="orig-hp-trail" data-hptrail="${idx}" style="width:100%"></div>
              <div class="orig-hp-fill" data-hpfill="${idx}" style="width:100%"></div>
            </div>
            <div class="orig-energy-row">${segs}</div>
          </div>
          <div class="orig-revive-tip" data-revive="${idx}" style="display:none"></div>
        </div>
      `;
    };

    const pkCenterHtml =
      snap.mode === 'pk'
        ? `
        <div class="orig-pk-center">
          <div class="pk-pips">
            <span class="pip" data-pip="0"></span>
            <span class="pip" data-pip="1"></span>
          </div>
          <div class="pk-clock">
            <small data-pk-round>R1</small>
            <strong data-pk-clock>99</strong>
          </div>
          <div class="pk-pips">
            <span class="pip" data-pip="2"></span>
            <span class="pip" data-pip="3"></span>
          </div>
        </div>
      `
        : '';

    this.root.innerHTML = `
      <div class="orig-hud-top">
        ${f1 ? buildBar(f1, 'left', 0) : ''}
        ${pkCenterHtml}
        ${f2 ? buildBar(f2, 'right', 1) : ''}
      </div>
      <div class="orig-enemy-hp" data-enemy-wrap style="display:none">
        <div class="en-hp-head">
          <span class="en-hp-name" data-enemy-name></span>
          <span class="en-hp-rage" data-enemy-rage style="display:none">狂暴</span>
        </div>
        <div class="en-hp-track">
          <div class="en-hp-trail" data-enemy-trail style="width:100%"></div>
          <div class="en-hp-fill" data-enemy-fill style="width:100%"></div>
          <i class="en-seal-tick" data-enemy-seal style="display:none"></i>
        </div>
      </div>
      <div class="orig-counter-mc" data-combo-wrap style="display:none"><strong data-combo-num>0</strong><span>HITS</span></div>
      <div class="orig-go-arrow" data-go-arrow style="display:none">GO ➔</div>
      <div class="orig-timestop-tag" data-timestop style="display:none">☯ 禅定印 · 时空冻结</div>
      <div class="orig-pk-banner" data-pk-banner style="display:none"></div>
      <div class="orig-super-cutin" data-cutin-wrap style="display:none"><strong data-cutin-text></strong></div>
      <div data-seal-wrap></div>
      <div class="orig-stage-label">${snap.mode === 'pk' ? 'PK竞技场' : `关卡${snap.stageNumber}`}</div>
      <div class="orig-util-icons">
        <button class="orig-sq-btn" data-hud-action="menu" title="返回开始界面">◀</button>
        <button class="orig-sq-btn" data-hud-action="pause" title="暂停 / 出招表 (Esc)">❚❚</button>
        <button class="orig-sq-btn" data-hud-action="mute" data-mute-btn title="音效开关">${snap.muted ? '🔇' : '🔊'}</button>
      </div>
    `;

    this.fRefs = [0, 1].map((idx) => {
      const bar = this.root.querySelector<HTMLElement>(`[data-fbar="${idx}"]`);
      if (!bar) return null;
      const enSegs: HTMLElement[] = [];
      const enFills: HTMLElement[] = [];
      for (let i = 0; i < 10; i++) {
        const seg = bar.querySelector<HTMLElement>(`[data-seg="${idx}-${i}"]`)!;
        enSegs.push(seg);
        enFills.push(seg.firstElementChild as HTMLElement);
      }
      return {
        bar,
        dhLabel: bar.querySelector<HTMLElement>(`[data-dh-name="${idx}"]`),
        awakenBadge: bar.querySelector<HTMLElement>(`[data-awaken="${idx}"]`)!,
        guardFill: bar.querySelector<HTMLElement>(`[data-guard="${idx}"]`)!,
        hpTrail: bar.querySelector<HTMLElement>(`[data-hptrail="${idx}"]`)!,
        hpFill: bar.querySelector<HTMLElement>(`[data-hpfill="${idx}"]`)!,
        enSegs,
        enFills,
        reviveTip: bar.querySelector<HTMLElement>(`[data-revive="${idx}"]`)!,
      };
    });

    this.pkClockEl = this.root.querySelector<HTMLElement>('[data-pk-clock]');
    this.pkRoundEl = this.root.querySelector<HTMLElement>('[data-pk-round]');
    this.pkPips = [0, 1, 2, 3]
      .map((i) => this.root.querySelector<HTMLElement>(`[data-pip="${i}"]`))
      .filter((x): x is HTMLElement => Boolean(x));
    this.pkBannerEl = this.root.querySelector<HTMLElement>('[data-pk-banner]');
    this.enemyWrap = this.root.querySelector<HTMLElement>('[data-enemy-wrap]');
    this.enemyName = this.root.querySelector<HTMLElement>('[data-enemy-name]');
    this.enemyRage = this.root.querySelector<HTMLElement>('[data-enemy-rage]');
    this.enemyTrail = this.root.querySelector<HTMLElement>('[data-enemy-trail]');
    this.enemyFill = this.root.querySelector<HTMLElement>('[data-enemy-fill]');
    this.enemySealTick = this.root.querySelector<HTMLElement>('[data-enemy-seal]');
    this.comboWrap = this.root.querySelector<HTMLElement>('[data-combo-wrap]');
    this.comboNum = this.root.querySelector<HTMLElement>('[data-combo-num]');
    this.goArrow = this.root.querySelector<HTMLElement>('[data-go-arrow]');
    this.timeStopTag = this.root.querySelector<HTMLElement>('[data-timestop]');
    this.cutinWrap = this.root.querySelector<HTMLElement>('[data-cutin-wrap]');
    this.cutinText = this.root.querySelector<HTMLElement>('[data-cutin-text]');
    this.sealWrap = this.root.querySelector<HTMLElement>('[data-seal-wrap]');
    this.muteBtn = this.root.querySelector<HTMLElement>('[data-mute-btn]');
    this.lastSealKey = '';
  }

  render(snap: HudSnapshot): void {
    // Hide HUD cleanly during full-screen cinematic KO Finisher cutscene
    this.root.style.opacity = snap.finisherActive ? '0' : '1';
    if (snap.finisherActive) return;

    const f1 = snap.fighters[0];
    const f2 = snap.fighters[1];
    const sig = `${snap.mode}|${snap.stageNumber}|${f1?.heroId ?? ''}|${f2?.heroId ?? ''}`;
    if (sig !== this.layoutSig) {
      this.layoutSig = sig;
      this.mountLayout(snap);
    }

    // Patch fighter bars in-place (ZERO DOM destruction!)
    snap.fighters.forEach((f, idx) => {
      const r = this.fRefs[idx];
      if (!r) return;
      r.bar.classList.toggle('transformed', f.transformed);
      r.bar.classList.toggle('down', !f.alive);
      if (r.dhLabel) {
        r.dhLabel.textContent = f.transformed ? '终极帝皇' : '帝皇侠';
      }
      const awakenReady = f.awakening >= 100 && !f.transformed;
      r.awakenBadge.style.display = awakenReady ? '' : 'none';

      const hpPct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
      const trailPct = Math.max(hpPct, Math.min(100, (f.displayHp / f.maxHp) * 100));
      const guardPct = Math.max(0, Math.min(100, (f.guard / f.maxGuard) * 100));
      r.hpFill.style.width = `${hpPct.toFixed(1)}%`;
      r.hpTrail.style.width = `${trailPct.toFixed(1)}%`;
      r.guardFill.style.width = `${guardPct.toFixed(1)}%`;
      r.guardFill.classList.toggle('broken', f.guardBroken);

      const fullSegs = Math.floor(f.energy + 0.0001);
      const fracSeg = Math.max(0, Math.min(1, f.energy - fullSegs));
      for (let i = 0; i < 10; i++) {
        const fill = i < fullSegs ? 100 : i === fullSegs ? Math.round(fracSeg * 100) : 0;
        r.enSegs[i].classList.toggle('full', fill >= 100);
        r.enFills[i].style.width = `${fill}%`;
      }

      if (!f.alive && snap.mode === 'coop') {
        r.reviveTip.style.display = '';
        r.reviveTip.textContent = `复活 ${Math.ceil(f.reviveTimer)}s`;
      } else {
        r.reviveTip.style.display = 'none';
      }
    });

    // Target / Boss HP bar
    const target = snap.boss ?? snap.targetEnemy;
    if (this.enemyWrap) {
      if (snap.mode !== 'pk' && target) {
        this.enemyWrap.style.display = '';
        this.enemyWrap.classList.toggle('sealing', Boolean(snap.boss?.dyingForSeal));
        if (this.enemyName) {
          this.enemyName.textContent = snap.boss
            ? `${target.name}  ${target.hp} / ${target.maxHp}`
            : target.name;
        }
        if (this.enemyRage) this.enemyRage.style.display = snap.boss?.phase === 2 ? '' : 'none';
        if (this.enemyFill) this.enemyFill.style.width = `${Math.max(0, (target.hp / target.maxHp) * 100).toFixed(1)}%`;
        if (this.enemyTrail) this.enemyTrail.style.width = `${Math.max(0, (target.displayHp / target.maxHp) * 100).toFixed(1)}%`;
        if (this.enemySealTick) this.enemySealTick.style.display = snap.boss ? '' : 'none';
      } else {
        this.enemyWrap.style.display = 'none';
      }
    }

    // Combo counter
    const topCombo = Math.max(f1?.comboHits ?? 0, f2?.comboHits ?? 0);
    if (this.comboWrap && this.comboNum) {
      if (topCombo >= 2) {
        this.comboWrap.style.display = '';
        this.comboNum.textContent = String(topCombo);
      } else {
        this.comboWrap.style.display = 'none';
      }
    }

    // PK center clock & banner
    if (snap.pk) {
      if (this.pkRoundEl) this.pkRoundEl.textContent = `R${snap.pk.round}`;
      if (this.pkClockEl) this.pkClockEl.textContent = String(Math.ceil(snap.pk.roundTimer));
      if (this.pkPips.length === 4) {
        this.pkPips[0].classList.toggle('won', snap.pk.p1Wins >= 1);
        this.pkPips[1].classList.toggle('won', snap.pk.p1Wins >= 2);
        this.pkPips[2].classList.toggle('won', snap.pk.p2Wins >= 1);
        this.pkPips[3].classList.toggle('won', snap.pk.p2Wins >= 2);
      }
      if (this.pkBannerEl) {
        if (snap.pk.bannerText) {
          this.pkBannerEl.style.display = '';
          this.pkBannerEl.textContent = snap.pk.bannerText;
        } else {
          this.pkBannerEl.style.display = 'none';
        }
      }
    }

    // Indicators
    if (this.goArrow) this.goArrow.style.display = snap.showGoArrow ? '' : 'none';
    if (this.timeStopTag) this.timeStopTag.style.display = snap.timeStopActive ? '' : 'none';

    // Cut-in banner
    if (this.cutinWrap && this.cutinText) {
      if (snap.cutin) {
        this.cutinWrap.style.display = '';
        this.cutinWrap.style.setProperty('--cutin-color', snap.cutin.color);
        this.cutinText.textContent = snap.cutin.skillName;
      } else {
        this.cutinWrap.style.display = 'none';
      }
    }

    // Mute icon
    if (this.muteBtn) {
      this.muteBtn.textContent = snap.muted ? '🔇' : '🔊';
    }

    // Boss Sealing QTE (only updates while active)
    if (this.sealWrap) {
      const sealKey = snap.sealing?.active
        ? `${snap.sealing.progress}|${Math.ceil(snap.sealing.timeRemaining * 10)}|${snap.sealing.bossName}`
        : '';
      if (sealKey !== this.lastSealKey) {
        this.lastSealKey = sealKey;
        if (snap.sealing?.active) {
          this.sealWrap.innerHTML = `
            <div class="hud-seal-overlay">
              <div class="seal-card-box">
                <div class="seal-title">✦ 光影封印贴 QTE ✦</div>
                <div class="seal-sub">目标：${snap.sealing.bossName}（按序输入或连按 <b>H</b>）</div>
                <div class="seal-keys">
                  ${snap.sealing.sequence
                    .map(
                      (k, idx) =>
                        `<span class="seal-key ${idx < snap.sealing!.progress ? 'done' : idx === snap.sealing!.progress ? 'next' : ''}">${k}</span>`
                    )
                    .join('<span class="seal-arrow">➔</span>')}
                </div>
                <div class="seal-timer-bar">
                  <div style="width:${Math.max(0, (snap.sealing.timeRemaining / snap.sealing.maxTime) * 100)}%"></div>
                </div>
              </div>
            </div>
          `;
        } else {
          this.sealWrap.innerHTML = '';
        }
      }
    }
  }
}
