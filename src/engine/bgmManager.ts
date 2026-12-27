/**
 * Contextual Background Music (BGM) Manager for RUNEFORGE: Akademi Kode.
 *
 * Music credit: Free Fantasy Music Pack by TomMusic
 * (https://tommusic.itch.io/)
 *
 * Crossfades smoothly between seamless loop MP3s based on screen, zone,
 * and coding arena combat state. Safe no-op in headless Node/Vitest.
 */

export type BgmTrackId =
  | 'journey'
  | 'exploration'
  | 'magic-forest'
  | 'battle'
  | 'safe-space';

export interface BgmTrackMeta {
  id: BgmTrackId;
  title: string;
  src: string;
  baseGain: number;
}

export const BGM_TRACKS: Record<BgmTrackId, BgmTrackMeta> = {
  journey: {
    id: 'journey',
    title: 'Journey',
    src: '/assets/music/journey.mp3',
    baseGain: 1.0,
  },
  exploration: {
    id: 'exploration',
    title: 'Exploration',
    src: '/assets/music/exploration.mp3',
    baseGain: 1.0,
  },
  'magic-forest': {
    id: 'magic-forest',
    title: 'A Magic Forest',
    src: '/assets/music/magic-forest.mp3',
    baseGain: 1.0,
  },
  battle: {
    id: 'battle',
    title: 'Battle Track',
    src: '/assets/music/battle.mp3',
    baseGain: 0.88,
  },
  'safe-space': {
    id: 'safe-space',
    title: 'A Safe Space',
    src: '/assets/music/safe-space.mp3',
    baseGain: 1.0,
  },
};

export interface BgmContext {
  screen: 'title' | 'creator' | 'prologue' | 'world';
  prologueSceneId?: string | null;
  epilogueOpen?: boolean;
  activeModal: null | 'quests' | 'achievements' | 'shop' | 'settings' | 'arena';
  grimoireOpen?: boolean;
  arenaQuestHasEnemies?: boolean;
  arenaQuestIsSandbox?: boolean;
  zoneName?: string;
}

/** Pure resolver mapping the player's live screen/zone/modal state to the fitting BGM track. */
export function resolveBgmTrack(ctx: BgmContext): BgmTrackId {
  if (ctx.epilogueOpen) return 'journey';
  if (ctx.screen === 'title' || ctx.screen === 'creator') return 'journey';
  if (ctx.screen === 'prologue') {
    return ctx.prologueSceneId === 'glitch_outbreak' ? 'magic-forest' : 'journey';
  }

  // World gameplay
  if (ctx.activeModal === 'arena') {
    return ctx.arenaQuestHasEnemies && !ctx.arenaQuestIsSandbox
      ? 'battle'
      : 'exploration';
  }
  if (ctx.activeModal === 'shop' || ctx.grimoireOpen) {
    return 'safe-space';
  }
  if (ctx.zoneName === 'Hutan Rune & Reruntuhan') return 'magic-forest';
  if (
    ctx.zoneName === 'Toko Curios Pip' ||
    ctx.zoneName === 'Halaman Akademi Rune'
  ) {
    return 'safe-space';
  }
  return 'exploration';
}

const LS_BGM_ENABLED = 'runeforge_bgm_enabled';
const LS_BGM_VOLUME = 'runeforge_bgm_volume';
const LS_MASTER_MUTED = 'runeforge_muted';

class BgmManager {
  private currentTrackId: BgmTrackId | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private audioCache: Partial<Record<BgmTrackId, HTMLAudioElement>> = {};
  private activeFade = 1;
  private fadingOut: { audio: HTMLAudioElement; trackId: BgmTrackId; fade: number }[] = [];
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;
  private duckFactor = 1;

  private masterMuted = false;
  private bgmEnabled = true;
  private volume = 0.38;
  private unlocked = false;
  private unlockBound = false;

  constructor() {
    try {
      this.masterMuted = localStorage.getItem(LS_MASTER_MUTED) === '1';
      const savedEnabled = localStorage.getItem(LS_BGM_ENABLED);
      this.bgmEnabled = savedEnabled === null ? true : savedEnabled === '1';
      const rawVol = localStorage.getItem(LS_BGM_VOLUME);
      if (rawVol !== null && rawVol.trim() !== '') {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.volume = savedVol;
        }
      }
    } catch {
      // Headless / blocked storage defaults
    }
  }

  private hasBrowserAudio(): boolean {
    return typeof window !== 'undefined' && typeof Audio !== 'undefined';
  }

  private ensureUnlockListener(): void {
    if (this.unlockBound || this.unlocked || !this.hasBrowserAudio()) return;
    this.unlockBound = true;
    const onFirstGesture = () => {
      this.unlocked = true;
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      this.syncPlayback();
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true });
  }

  private targetGainFor(trackId: BgmTrackId): number {
    if (this.masterMuted || !this.bgmEnabled) return 0;
    return Math.max(
      0,
      Math.min(1, this.volume * BGM_TRACKS[trackId].baseGain * this.duckFactor)
    );
  }

  private ensureFadeLoop(): void {
    if (this.fadeTimer !== null || !this.hasBrowserAudio()) return;
    const step = 50 / 900; // ~900ms smooth crossfade
    this.fadeTimer = setInterval(() => {
      let busy = false;

      if (this.activeAudio && this.currentTrackId) {
        const shouldPlay = !this.masterMuted && this.bgmEnabled;
        const targetFade = shouldPlay ? 1 : 0;
        if (Math.abs(this.activeFade - targetFade) > step) {
          this.activeFade += this.activeFade < targetFade ? step : -step;
          busy = true;
        } else {
          this.activeFade = targetFade;
        }
        const gain = this.targetGainFor(this.currentTrackId) * this.activeFade;
        this.activeAudio.volume = Math.max(0, Math.min(1, gain));
        if (!shouldPlay && this.activeFade === 0 && !this.activeAudio.paused) {
          this.activeAudio.pause();
        }
      }

      for (let i = this.fadingOut.length - 1; i >= 0; i--) {
        const item = this.fadingOut[i];
        item.fade = Math.max(0, item.fade - step);
        const gain = this.targetGainFor(item.trackId) * item.fade;
        item.audio.volume = Math.max(0, Math.min(1, gain));
        if (item.fade <= 0) {
          item.audio.pause();
          this.fadingOut.splice(i, 1);
        } else {
          busy = true;
        }
      }

      if (!busy && this.fadeTimer !== null) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 50);
  }

  private syncPlayback(): void {
    if (!this.hasBrowserAudio() || !this.currentTrackId || !this.activeAudio) return;
    if (this.masterMuted || !this.bgmEnabled) {
      this.ensureFadeLoop();
      return;
    }
    if (!this.unlocked) {
      this.ensureUnlockListener();
      return;
    }
    if (this.activeAudio.paused) {
      const p = this.activeAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay policy will retry on next gesture
          this.unlocked = false;
          this.ensureUnlockListener();
        });
      }
    }
    this.ensureFadeLoop();
  }

  public playTrack(id: BgmTrackId): void {
    if (!this.hasBrowserAudio()) {
      this.currentTrackId = id;
      return;
    }
    this.ensureUnlockListener();

    if (id === this.currentTrackId && this.activeAudio) {
      this.syncPlayback();
      return;
    }

    // Move previous active track into fading-out queue
    if (this.activeAudio && this.currentTrackId) {
      this.fadingOut = this.fadingOut.filter((item) => item.trackId !== this.currentTrackId);
      this.fadingOut.push({
        audio: this.activeAudio,
        trackId: this.currentTrackId,
        fade: this.activeFade,
      });
    }

    // Remove target track from fadingOut if switching back before fade finished
    const existingFadeIdx = this.fadingOut.findIndex((item) => item.trackId === id);
    let initialFade = 0;
    if (existingFadeIdx !== -1) {
      initialFade = this.fadingOut[existingFadeIdx].fade;
      this.fadingOut.splice(existingFadeIdx, 1);
    }

    this.currentTrackId = id;
    let nextAudio = this.audioCache[id];
    if (!nextAudio) {
      nextAudio = new Audio(BGM_TRACKS[id].src);
      nextAudio.loop = true;
      nextAudio.preload = 'none';
      nextAudio.volume = 0;
      this.audioCache[id] = nextAudio;
    }
    this.activeAudio = nextAudio;
    this.activeFade = initialFade;

    if (!this.masterMuted && this.bgmEnabled && this.unlocked) {
      const p = nextAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          this.unlocked = false;
          this.ensureUnlockListener();
        });
      }
    }
    this.ensureFadeLoop();
  }

  public getCurrentTrack(): BgmTrackId | null {
    return this.currentTrackId;
  }

  public isMasterMuted(): boolean {
    return this.masterMuted;
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    this.syncPlayback();
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    try {
      localStorage.setItem(LS_BGM_ENABLED, enabled ? '1' : '0');
    } catch {
      // ignore
    }
    this.syncPlayback();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.volume = clamped;
    try {
      localStorage.setItem(LS_BGM_VOLUME, String(clamped));
    } catch {
      // ignore
    }
    if (this.activeAudio && this.currentTrackId) {
      this.activeAudio.volume = Math.max(
        0,
        Math.min(1, this.targetGainFor(this.currentTrackId) * this.activeFade)
      );
    }
  }

  /** Temporarily lowers BGM volume so Victory / Level-Up fanfares shine. */
  public duck(durationMs = 1800, factor = 0.35): void {
    this.duckFactor = Math.max(0.1, Math.min(1, factor));
    if (this.duckTimer !== null) clearTimeout(this.duckTimer);
    if (this.activeAudio && this.currentTrackId) {
      this.activeAudio.volume = Math.max(
        0,
        Math.min(1, this.targetGainFor(this.currentTrackId) * this.activeFade)
      );
    }
    if (!this.hasBrowserAudio()) return;
    this.duckTimer = setTimeout(() => {
      this.duckFactor = 1;
      this.duckTimer = null;
      this.ensureFadeLoop();
      if (this.activeAudio && this.currentTrackId) {
        this.activeAudio.volume = Math.max(
          0,
          Math.min(1, this.targetGainFor(this.currentTrackId) * this.activeFade)
        );
      }
    }, Math.max(100, durationMs));
  }
}

export const bgm = new BgmManager();
