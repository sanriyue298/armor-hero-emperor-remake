import type { GameMode, P2KeyScheme, PlayerInputState } from '../types/game';

interface DirEvent {
  dir: 'up' | 'down' | 'left' | 'right';
  time: number;
}

interface PlayerBuffer {
  history: DirEvent[];
  lastLeftTap: number;
  lastRightTap: number;
  pendingDash: -1 | 0 | 1;
}

function emptyBuffer(): PlayerBuffer {
  return { history: [], lastLeftTap: -10, lastRightTap: -10, pendingDash: 0 };
}

/** Authentic 236.swf KOF-vs-DNF Dual-Button Input Manager:
 *  1P: WASD move (double-tap A/D dash) + J Punch(5-hit) + K Kick(5-hit) + Space Jump + L Dodge/Guard + U/I/O Specials + H Awaken
 *  2P: Arrows move + Numpad 1 Punch / 2 Kick / 3 Dodge / 0 Jump / 4/5/6 Specials / Enter Awaken (plus laptop compact fallback)
 */
export class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private buffers: Record<1 | 2, PlayerBuffer> = { 1: emptyBuffer(), 2: emptyBuffer() };
  private p2Scheme: P2KeyScheme = 'numpad';
  private nowSec = 0;
  private boundDown: (e: KeyboardEvent) => void;
  private boundUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor(p2Scheme: P2KeyScheme = 'numpad') {
    this.p2Scheme = p2Scheme;
    this.boundDown = (e) => this.onKeyDown(e);
    this.boundUp = (e) => this.onKeyUp(e);
    this.boundBlur = () => this.clearAll();
  }

  attach(target: Window = window): void {
    target.addEventListener('keydown', this.boundDown);
    target.addEventListener('keyup', this.boundUp);
    target.addEventListener('blur', this.boundBlur);
  }

  detach(target: Window = window): void {
    target.removeEventListener('keydown', this.boundDown);
    target.removeEventListener('keyup', this.boundUp);
    target.removeEventListener('blur', this.boundBlur);
  }

  setP2Scheme(scheme: P2KeyScheme): void {
    this.p2Scheme = scheme;
  }

  getP2Scheme(): P2KeyScheme {
    return this.p2Scheme;
  }

  clearAll(): void {
    this.held.clear();
    this.justPressed.clear();
    this.buffers = { 1: emptyBuffer(), 2: emptyBuffer() };
  }

  pressCode(code: string, timeSec = this.nowSec): void {
    this.nowSec = timeSec;
    if (!this.held.has(code)) {
      this.justPressed.add(code);
      this.recordDirectionTap(code, timeSec);
    }
    this.held.add(code);
  }

  releaseCode(code: string): void {
    this.held.delete(code);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code.startsWith('Arrow') ||
      code === 'Space' ||
      code.startsWith('Numpad') ||
      code === 'Slash'
    ) {
      e.preventDefault();
    }
    const t = performance.now() / 1000;
    this.nowSec = t;
    if (!this.held.has(code)) {
      this.justPressed.add(code);
      this.recordDirectionTap(code, t);
    }
    this.held.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.held.delete(e.code);
  }

  private recordDirectionTap(code: string, t: number): void {
    const p1Map: Record<string, 'up' | 'down' | 'left' | 'right'> = {
      KeyW: 'up',
      KeyS: 'down',
      KeyA: 'left',
      KeyD: 'right',
    };
    const p2Map: Record<string, 'up' | 'down' | 'left' | 'right'> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    };

    if (p1Map[code]) this.pushDir(1, p1Map[code], t);
    if (p2Map[code]) this.pushDir(2, p2Map[code], t);
  }

  private pushDir(slot: 1 | 2, dir: 'up' | 'down' | 'left' | 'right', t: number): void {
    const b = this.buffers[slot];
    b.history.push({ dir, time: t });
    if (b.history.length > 10) b.history.shift();
    if (dir === 'left') {
      if (t - b.lastLeftTap <= 0.27) b.pendingDash = -1;
      b.lastLeftTap = t;
    } else if (dir === 'right') {
      if (t - b.lastRightTap <= 0.27) b.pendingDash = 1;
      b.lastRightTap = t;
    }
  }

  private anyHeld(codes: string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  private anyPressed(codes: string[]): boolean {
    return codes.some((c) => this.justPressed.has(c));
  }

  private hasRecentSpin(slot: 1 | 2, now: number): boolean {
    const recent = this.buffers[slot].history.filter((ev) => now - ev.time <= 0.36);
    let sawDown = false;
    for (const ev of recent) {
      if (ev.dir === 'down') sawDown = true;
      else if (sawDown && (ev.dir === 'left' || ev.dir === 'right')) return true;
    }
    return false;
  }

  samplePlayer(slot: 1 | 2, mode: GameMode, nowSec?: number): PlayerInputState {
    const t = nowSec ?? (typeof performance !== 'undefined' ? performance.now() / 1000 : this.nowSec);
    const single = mode === 'campaign';

    if (slot === 1) {
      const up = this.anyHeld(single ? ['KeyW', 'ArrowUp'] : ['KeyW']);
      const down = this.anyHeld(single ? ['KeyS', 'ArrowDown'] : ['KeyS']);
      const left = this.anyHeld(single ? ['KeyA', 'ArrowLeft'] : ['KeyA']);
      const right = this.anyHeld(single ? ['KeyD', 'ArrowRight'] : ['KeyD']);
      const attackPressed = this.anyPressed(['KeyJ']);
      const kickPressed = this.anyPressed(['KeyK']);
      const jumpPressed = this.anyPressed(['Space']);
      const dodgeHeld = this.anyHeld(['KeyL']);
      const dodgePressed = this.anyPressed(['KeyL']);
      const skillUPressed = this.anyPressed(['KeyU']);
      const skillIPressed = this.anyPressed(['KeyI']);
      const skillOPressed = this.anyPressed(['KeyO']);
      const awakenPressed = this.anyPressed(['KeyH']);

      const dashDir = this.buffers[1].pendingDash || (single ? this.buffers[2].pendingDash : 0);
      this.buffers[1].pendingDash = 0;
      if (single) this.buffers[2].pendingDash = 0;

      const spin = attackPressed && ((down && (left || right)) || this.hasRecentSpin(1, t));
      const cmdDownAttack = attackPressed && down && !spin;
      const cmdDownKick = kickPressed && (down || up);

      return {
        up,
        down,
        left,
        right,
        attackPressed,
        kickPressed,
        jumpPressed,
        dodgeHeld,
        dodgePressed,
        skillUPressed,
        skillIPressed,
        skillOPressed,
        awakenPressed,
        dashDir,
        cmdDownAttack,
        cmdSpinAttack: spin,
        cmdDownKick,
      };
    }

    const up = this.anyHeld(['ArrowUp']);
    const down = this.anyHeld(['ArrowDown']);
    const left = this.anyHeld(['ArrowLeft']);
    const right = this.anyHeld(['ArrowRight']);

    const p2Punch = this.p2Scheme === 'numpad' ? ['Numpad1', 'Comma'] : ['Comma', 'Numpad1'];
    const p2Kick = this.p2Scheme === 'numpad' ? ['Numpad2', 'Period'] : ['Period', 'Numpad2'];
    const p2Dodge = this.p2Scheme === 'numpad' ? ['Numpad3', 'Slash'] : ['Slash', 'Numpad3'];
    const p2Jump = this.p2Scheme === 'numpad' ? ['Numpad0', 'ShiftRight'] : ['ShiftRight', 'Numpad0'];
    const p2U = this.p2Scheme === 'numpad' ? ['Numpad4', 'Semicolon'] : ['Semicolon', 'Numpad4'];
    const p2I = this.p2Scheme === 'numpad' ? ['Numpad5', 'Quote'] : ['Quote', 'Numpad5'];
    const p2O = this.p2Scheme === 'numpad' ? ['Numpad6', 'BracketLeft'] : ['BracketLeft', 'Numpad6'];
    const p2H = this.p2Scheme === 'numpad' ? ['NumpadEnter', 'Enter', 'BracketRight'] : ['BracketRight', 'NumpadEnter', 'Enter'];

    const attackPressed = this.anyPressed(p2Punch);
    const kickPressed = this.anyPressed(p2Kick);
    const jumpPressed = this.anyPressed(p2Jump);
    const dodgeHeld = this.anyHeld(p2Dodge);
    const dodgePressed = this.anyPressed(p2Dodge);
    const skillUPressed = this.anyPressed(p2U);
    const skillIPressed = this.anyPressed(p2I);
    const skillOPressed = this.anyPressed(p2O);
    const awakenPressed = this.anyPressed(p2H);

    const dashDir = this.buffers[2].pendingDash;
    this.buffers[2].pendingDash = 0;

    const spin = attackPressed && ((down && (left || right)) || this.hasRecentSpin(2, t));
    const cmdDownAttack = attackPressed && down && !spin;
    const cmdDownKick = kickPressed && (down || up);

    return {
      up,
      down,
      left,
      right,
      attackPressed,
      kickPressed,
      jumpPressed,
      dodgeHeld,
      dodgePressed,
      skillUPressed,
      skillIPressed,
      skillOPressed,
      awakenPressed,
      dashDir,
      cmdDownAttack,
      cmdSpinAttack: spin,
      cmdDownKick,
    };
  }

  endFrame(): void {
    this.justPressed.clear();
  }
}
