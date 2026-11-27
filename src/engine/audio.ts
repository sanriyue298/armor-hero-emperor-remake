type BgmMode = 'none' | 'title' | 'heroic' | 'tense' | 'boss' | 'final' | 'emperor' | 'pk';

const ORIG_AUDIO: Record<string, string> = {
  bgm_fight: './orig/audio/bgm_fight.mp3',
  hit1: './orig/audio/hit1.mp3',
  hit_cut1: './orig/audio/hit_cut1.mp3',
  hit_cut2: './orig/audio/hit_cut2.mp3',
  hit_cut_h: './orig/audio/hit_cut_h.mp3',
  slash1: './orig/audio/slash1.mp3',
  slash2: './orig/audio/slash2.mp3',
  slash3: './orig/audio/slash3.mp3',
  fire1: './orig/audio/fire1.mp3',
  fire2: './orig/audio/fire2.mp3',
  fire_boom: './orig/audio/fire_boom.mp3',
  fire_hit: './orig/audio/fire_hit.mp3',
  jump: './orig/audio/jump.mp3',
  dash: './orig/audio/dash.mp3',
  land: './orig/audio/land.mp3',
  super1: './orig/audio/super1.mp3',
  super2: './orig/audio/super2.mp3',
  super3: './orig/audio/super3.mp3',
  boom_enemy: './orig/audio/boom_enemy.mp3',
  item: './orig/audio/item.mp3',
  down: './orig/audio/down.mp3',
  voice_start: './orig/audio/voice_start.mp3',
  voice_heavy: './orig/audio/voice_heavy.mp3',
  voice_ult: './orig/audio/voice_ult.mp3',
  voice_win: './orig/audio/voice_win.mp3',
  voice_dodge: './orig/audio/voice_dodge.mp3',
};

export class AudioEngine {
  private muted = false;
  private bgmMode: BgmMode = 'none';
  private bgmEl: HTMLAudioElement | null = null;
  private sfxCache = new Map<string, HTMLAudioElement>();
  private unlocked = false;

  constructor(muted = false) {
    this.muted = muted;
  }

  unlock(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    this.unlocked = true;
    if (!this.bgmEl) {
      this.bgmEl = new Audio(ORIG_AUDIO.bgm_fight);
      this.bgmEl.loop = true;
      this.bgmEl.volume = 0.36;
    }
    if (!this.muted && this.bgmMode !== 'none') {
      void this.bgmEl.play().catch(() => {});
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.bgmEl) {
      if (muted) {
        this.bgmEl.pause();
      } else if (this.bgmMode !== 'none' && this.unlocked) {
        void this.bgmEl.play().catch(() => {});
      }
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setBgm(mode: BgmMode): void {
    this.bgmMode = mode;
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (!this.bgmEl) {
      this.bgmEl = new Audio(ORIG_AUDIO.bgm_fight);
      this.bgmEl.loop = true;
    }
    if (mode === 'none' || this.muted) {
      this.bgmEl.pause();
      return;
    }
    this.bgmEl.volume = mode === 'title' ? 0.24 : 0.38;
    this.bgmEl.playbackRate = mode === 'emperor' || mode === 'final' || mode === 'pk' ? 1.08 : 1.0;
    if (this.unlocked) {
      void this.bgmEl.play().catch(() => {});
    }
  }

  private playOrig(key: string, volume = 0.55): void {
    if (this.muted || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const url = ORIG_AUDIO[key];
    if (!url) return;
    try {
      let base = this.sfxCache.get(key);
      if (!base) {
        base = new Audio(url);
        this.sfxCache.set(key, base);
      }
      const inst = base.cloneNode(true) as HTMLAudioElement;
      inst.volume = volume;
      void inst.play().catch(() => {});
    } catch {
      // ignore autoplay block in headless env
    }
  }

  playHit(heavy = false): void {
    this.playOrig(heavy ? 'hit_cut_h' : Math.random() < 0.5 ? 'hit1' : 'hit_cut1', heavy ? 0.65 : 0.48);
  }

  playSlash(): void {
    const keys = ['slash1', 'slash2', 'slash3'];
    this.playOrig(keys[Math.floor(Math.random() * keys.length)], 0.45);
  }

  playJump(): void {
    this.playOrig('jump', 0.42);
  }

  playParry(): void {
    this.playOrig('hit_cut2', 0.58);
  }

  playHenshin(): void {
    this.playOrig('super1', 0.58);
    this.playOrig('voice_start', 0.52);
  }

  playSkill(): void {
    this.playOrig('fire1', 0.55);
    this.playOrig('voice_heavy', 0.45);
  }

  playTimeStop(): void {
    this.playOrig('super2', 0.68);
  }

  playUltimate(): void {
    this.playOrig('super3', 0.7);
    this.playOrig('voice_ult', 0.58);
  }

  playSealStep(): void {
    this.playOrig('item', 0.55);
  }

  playSealComplete(): void {
    this.playOrig('fire_boom', 0.65);
    this.playOrig('voice_win', 0.55);
  }

  playKo(): void {
    this.playOrig('boom_enemy', 0.72);
  }

  playUiClick(): void {
    this.playOrig('item', 0.35);
  }
}
