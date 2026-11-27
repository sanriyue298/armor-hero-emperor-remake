import type { HudSnapshot, PlayableHeroId } from '../types/game';

export interface HudCallbacks {
  onToggleMute: () => void;
  onOpenPause: () => void;
  onBackToMenu: () => void;
}

const NAMEPLATE_URLS: Partial<Record<PlayableHeroId, string>> = {
  yanlong: './orig/ui/name_1322.png',
  fengying: './orig/ui/name_1314.png',
};

export class HudOverlay {
  private root: HTMLElement;
  private callbacks: HudCallbacks;
  private lastKey = '';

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
    this.lastKey = '';
  }

  render(snap: HudSnapshot): void {
    const f1 = snap.fighters[0];
    const f2 = snap.fighters[1];
    const target = snap.boss ?? snap.targetEnemy;

    const key = JSON.stringify([
      snap.mode,
      snap.stageNumber,
      snap.showGoArrow,
      snap.timeStopActive,
      snap.muted,
      f1?.hp,
      Math.round((f1?.displayHp ?? 0) / 4),
      Math.round(f1?.guard ?? 0),
      Math.floor((f1?.energy ?? 0) * 10),
      Math.floor(f1?.awakening ?? 0),
      f1?.transformed,
      f1?.comboHits,
      f1?.alive,
      Math.ceil(f1?.reviveTimer ?? 0),
      f2?.hp,
      Math.round((f2?.displayHp ?? 0) / 4),
      Math.round(f2?.guard ?? 0),
      Math.floor((f2?.energy ?? 0) * 10),
      Math.floor(f2?.awakening ?? 0),
      f2?.transformed,
      f2?.comboHits,
      f2?.alive,
      Math.ceil(f2?.reviveTimer ?? 0),
      target?.name,
      target?.hp,
      target?.maxHp,
      snap.sealing?.progress,
      Math.ceil((snap.sealing?.timeRemaining ?? 0) * 10),
      snap.sealing?.inProgressCutscene,
      snap.pk?.round,
      snap.pk?.p1Wins,
      snap.pk?.p2Wins,
      Math.ceil(snap.pk?.roundTimer ?? 0),
      snap.pk?.bannerText,
      snap.cutin?.skillName,
    ]);

    if (key === this.lastKey) return;
    this.lastKey = key;

    /** 1:1 Authentic 236.swf StateBarMc Slanted Metallic Wing HUD (NO boxy dark container!) */
    const renderStateBar = (f: HudSnapshot['fighters'][number], side: 'left' | 'right'): string => {
      const hpPct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
      const trailPct = Math.max(hpPct, Math.min(100, (f.displayHp / f.maxHp) * 100));
      const guardPct = Math.max(0, Math.min(100, (f.guard / f.maxGuard) * 100));
      const fullSegs = Math.floor(f.energy + 0.0001);
      const fracSeg = Math.max(0, Math.min(1, f.energy - fullSegs));

      let segsHtml = '';
      for (let i = 0; i < 10; i++) {
        const fill = i < fullSegs ? 100 : i === fullSegs ? Math.round(fracSeg * 100) : 0;
        segsHtml += `<div class="orig-en-seg ${fill >= 100 ? 'full' : ''}"><span style="width:${fill}%"></span></div>`;
      }

      const npUrl = NAMEPLATE_URLS[f.heroId];
      const nameplateHtml = npUrl
        ? `<img class="orig-nameplate-img" src="${npUrl}" alt="${f.name}" />`
        : `<span class="orig-nameplate-dh">${f.transformed ? '终极帝皇' : '帝皇侠'}</span>`;

      const awakenReady = f.awakening >= 100 && !f.transformed;

      return `
        <div class="orig-hud-bar ${side} ${f.transformed ? 'transformed' : ''} ${!f.alive ? 'down' : ''}">
          <!-- Metallic Silver-White Wing Backdrop (1:1 StateBarMc geometry) -->
          <div class="orig-hud-wing-bg"></div>

          <!-- Portrait & Stylized Nameplate -->
          <div class="orig-hud-head">
            <img class="orig-head-img" src="${f.portraitUrl}" alt="${f.name}" />
            ${nameplateHtml}
            ${awakenReady ? `<span class="orig-h-ready" title="按 H 觉醒">H 觉醒!</span>` : ''}
          </div>

          <!-- 3 Exact Slanted Tracks: Green Guard / Yellow-Orange HP / 10 Cyan Segments -->
          <div class="orig-hud-tracks">
            <div class="orig-green-track">
              <div class="orig-green-fill ${f.guardBroken ? 'broken' : ''}" style="width:${guardPct}%"></div>
            </div>
            <div class="orig-hp-track">
              <div class="orig-hp-trail" style="width:${trailPct}%"></div>
              <div class="orig-hp-fill" style="width:${hpPct}%"></div>
            </div>
            <div class="orig-energy-row">${segsHtml}</div>
          </div>

          ${!f.alive && snap.mode === 'coop' ? `<div class="orig-revive-tip">复活 ${Math.ceil(f.reviveTimer)}s</div>` : ''}
        </div>
      `;
    };

    const pkCenterHtml = snap.pk
      ? `
        <div class="orig-pk-center">
          <div class="pk-pips">
            <span class="pip ${snap.pk.p1Wins >= 1 ? 'won' : ''}"></span>
            <span class="pip ${snap.pk.p1Wins >= 2 ? 'won' : ''}"></span>
          </div>
          <div class="pk-clock">
            <small>R${snap.pk.round}</small>
            <strong>${Math.ceil(snap.pk.roundTimer)}</strong>
          </div>
          <div class="pk-pips">
            <span class="pip ${snap.pk.p2Wins >= 1 ? 'won' : ''}"></span>
            <span class="pip ${snap.pk.p2Wins >= 2 ? 'won' : ''}"></span>
          </div>
        </div>
      `
      : '';

    // Authentic CounterMc right-side hit counter
    const topCombo = Math.max(f1?.comboHits ?? 0, f2?.comboHits ?? 0);
    const counterHtml =
      topCombo >= 2
        ? `<div class="orig-counter-mc"><strong>${topCombo}</strong><span>HITS</span></div>`
        : '';

    // Authentic EnemyHpBarMc (shows active target / boss cleanly without cluttering minions' heads!)
    const targetBarHtml =
      snap.mode !== 'pk' && target
        ? `
          <div class="orig-enemy-hp ${snap.boss?.dyingForSeal ? 'sealing' : ''}">
            <div class="en-hp-head">
              <span class="en-hp-name">${target.name}</span>
              ${snap.boss?.phase === 2 ? '<span class="en-hp-rage">狂暴</span>' : ''}
            </div>
            <div class="en-hp-track">
              <div class="en-hp-trail" style="width:${Math.max(0, (target.displayHp / target.maxHp) * 100)}%"></div>
              <div class="en-hp-fill" style="width:${Math.max(0, (target.hp / target.maxHp) * 100)}%"></div>
              ${snap.boss ? '<i class="en-seal-tick"></i>' : ''}
            </div>
          </div>
        `
        : '';

    const sealHtml = snap.sealing?.active
      ? `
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
      `
      : '';

    const cutinHtml = snap.cutin
      ? `
        <div class="orig-super-cutin" style="--cutin-color:${snap.cutin.color}">
          <strong>${snap.cutin.skillName}</strong>
        </div>
      `
      : '';

    const pkBannerHtml =
      snap.pk && snap.pk.bannerText ? `<div class="orig-pk-banner">${snap.pk.bannerText}</div>` : '';
    const goHtml = snap.showGoArrow ? `<div class="orig-go-arrow">GO ➔</div>` : '';
    const timeStopHtml = snap.timeStopActive
      ? `<div class="orig-timestop-tag">☯ 禅定印 · 时空冻结</div>`
      : '';

    this.root.innerHTML = `
      <div class="orig-hud-top">
        ${f1 ? renderStateBar(f1, 'left') : ''}
        ${pkCenterHtml}
        ${f2 ? renderStateBar(f2, 'right') : ''}
      </div>
      ${targetBarHtml}
      ${counterHtml}
      ${goHtml}
      ${timeStopHtml}
      ${pkBannerHtml}
      ${cutinHtml}
      ${sealHtml}
      <!-- Exact 236.swf bottom-left subtle stage label -->
      <div class="orig-stage-label">
        ${snap.mode === 'pk' ? 'PK竞技场' : `关卡${snap.stageNumber}`}
      </div>
      <!-- Exact 236.swf bottom-right 3 compact blue square icon buttons -->
      <div class="orig-util-icons">
        <button class="orig-sq-btn" data-hud-action="menu" title="返回开始界面">◀</button>
        <button class="orig-sq-btn" data-hud-action="pause" title="暂停 / 出招表 (Esc)">❚❚</button>
        <button class="orig-sq-btn" data-hud-action="mute" title="音效开关">${snap.muted ? '🔇' : '🔊'}</button>
      </div>
    `;
  }
}
