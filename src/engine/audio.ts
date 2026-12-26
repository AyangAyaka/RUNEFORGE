/**
 * Procedural Dark-Fantasy RPG Web Audio SFX Engine for RUNEFORGE: Akademi Kode.
 *
 * Routes all voices through a gentle compressor + master gain bus, adds cached
 * filtered noise bursts for footsteps/stone/whooshes/coins, and keeps every
 * method safe in headless Node/Vitest environments.
 */

export type StepSurface = 'grass' | 'dirt' | 'stone';

const LS_MASTER_MUTED = 'runeforge_muted';
const LS_SFX_ENABLED = 'runeforge_sfx_enabled';
const LS_SFX_VOLUME = 'runeforge_sfx_volume';
const BASE_MASTER_GAIN = 0.65;

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private sfxEnabled = true;
  private sfxVolume = 0.7;

  constructor() {
    try {
      this.muted = localStorage.getItem(LS_MASTER_MUTED) === '1';
      const rawEnabled = localStorage.getItem(LS_SFX_ENABLED);
      this.sfxEnabled = rawEnabled === null ? true : rawEnabled === '1';
      const rawVol = localStorage.getItem(LS_SFX_VOLUME);
      if (rawVol !== null && rawVol.trim() !== '') {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.sfxVolume = savedVol;
        }
      }
    } catch {
      this.muted = false;
      this.sfxEnabled = true;
      this.sfxVolume = 0.7;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem(LS_MASTER_MUTED, val ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    try {
      localStorage.setItem(LS_SFX_ENABLED, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setSfxVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.sfxVolume = clamped;
    try {
      localStorage.setItem(LS_SFX_VOLUME, String(clamped));
    } catch {
      // ignore
    }
    if (this.masterGain) {
      this.masterGain.gain.value = BASE_MASTER_GAIN * clamped;
    }
  }

  private getBus(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.sfxEnabled || this.sfxVolume <= 0) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const master = this.ctx.createGain();
      master.gain.value = BASE_MASTER_GAIN * this.sfxVolume;
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.005;
        comp.release.value = 0.12;
        master.connect(comp);
        comp.connect(this.ctx.destination);
      } else {
        master.connect(this.ctx.destination);
      }
      this.masterGain = master;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterGain ?? this.ctx.destination };
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number,
    cutoffHz?: number
  ) {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + duration
      );
    }

    // Smooth 4ms linear attack avoids pops/clicks
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.004, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    if (cutoffHz && typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoffHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    q: number,
    gainVal: number,
    delay = 0,
    endFreq?: number
  ) {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    if (typeof ctx.createBufferSource !== 'function') return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(Math.max(60, startFreq), now);
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(60, endFreq),
        now + duration
      );
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.005, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  /** Warm carved-stone UI tap */
  playClick() {
    this.noise(0.028, 'bandpass', 1400, 1.8, 0.05, 0, 720);
    this.tone(620, 0.055, 'triangle', 0.075, 0, 780, 2200);
  }

  /** Surface-aware footstep with subtle organic pitch randomization */
  playStep(surface: StepSurface = 'dirt') {
    const jitter = 0.9 + Math.random() * 0.2;
    if (surface === 'grass') {
      this.noise(0.065, 'bandpass', 1500 * jitter, 1.1, 0.045, 0, 900 * jitter);
      this.tone(130 * jitter, 0.045, 'sine', 0.03, 0, 95 * jitter);
    } else if (surface === 'stone') {
      this.noise(0.035, 'bandpass', 1200 * jitter, 2.2, 0.055, 0, 650 * jitter);
      this.tone(240 * jitter, 0.05, 'triangle', 0.05, 0, 145 * jitter, 950);
    } else {
      this.noise(0.055, 'lowpass', 950 * jitter, 0.9, 0.06, 0, 420 * jitter);
      this.tone(165 * jitter, 0.05, 'triangle', 0.045, 0, 105 * jitter, 700);
    }
  }

  /** Gentle robe/air pivot whoosh */
  playTurn() {
    this.noise(0.055, 'bandpass', 900, 1.6, 0.035, 0, 1650);
    this.tone(310, 0.045, 'sine', 0.04, 0, 390);
  }

  /** Shimmering crystalline rune chime */
  playCollect() {
    this.tone(659.25, 0.14, 'triangle', 0.085, 0, undefined, 2600);
    this.tone(880, 0.16, 'triangle', 0.085, 0.055, undefined, 3200);
    this.tone(1174.66, 0.22, 'sine', 0.08, 0.11);
    this.tone(1760, 0.24, 'sine', 0.045, 0.14);
  }

  /** Arcane cast whoosh + magic burst + wet slime splat */
  playAttack() {
    this.noise(0.11, 'bandpass', 2000, 1.2, 0.085, 0, 420);
    this.tone(340, 0.12, 'sawtooth', 0.065, 0, 95, 1100);
    this.tone(190, 0.12, 'triangle', 0.075, 0.035, 62, 620);
    this.noise(0.09, 'lowpass', 620, 2.5, 0.07, 0.04, 180);
  }

  /** Heavy stone lever click + resonant rune chime + soft gate rumble */
  playSwitch() {
    this.noise(0.045, 'bandpass', 980, 2.4, 0.075, 0, 480);
    this.tone(440, 0.16, 'triangle', 0.075, 0.02, 554, 1900);
    this.tone(659.25, 0.22, 'sine', 0.08, 0.08);
    this.noise(0.26, 'lowpass', 260, 1.0, 0.06, 0.06, 120);
  }

  /** Heavy dull stone bump / blocked thud */
  playBump() {
    this.noise(0.08, 'lowpass', 480, 1.1, 0.08, 0, 140);
    this.tone(135, 0.15, 'sawtooth', 0.075, 0, 52, 420);
  }

  /** RPG gold coin jingle (3 staggered metallic pings + soft pouch rustle) */
  playBuy() {
    this.noise(0.06, 'bandpass', 2800, 1.4, 0.035, 0, 1600);
    this.tone(1046.5, 0.11, 'sine', 0.065, 0);
    this.tone(1318.5, 0.13, 'sine', 0.07, 0.055);
    this.tone(1567.98, 0.2, 'triangle', 0.07, 0.11, undefined, 4200);
  }

  /** Triumphant fantasy harp/bell arpeggio fanfare (C5-E5-G5-B5-C6) */
  playVictory() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.28, 'triangle', 0.08, i * 0.085, undefined, 3200);
      this.tone(n * 2, 0.18, 'sine', 0.03, i * 0.085 + 0.015);
    });
  }

  /** Majestic ascending chord cascade (G4-B4-D5-G5-B5-D6-G6) */
  playLevelUp() {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((n, i) => {
      this.tone(n, 0.34, i % 2 === 0 ? 'triangle' : 'sine', 0.08, i * 0.072, undefined, 3600);
    });
    this.noise(0.28, 'highpass', 3200, 0.8, 0.025, 0.14, 5200);
  }

  /** Royal chime flourish (D5-F#5-A5-D6) */
  playAchievement() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, i) => {
      this.tone(n, 0.26, 'triangle', 0.078, i * 0.08, undefined, 3000);
      this.tone(n * 1.5, 0.16, 'sine', 0.025, i * 0.08 + 0.02);
    });
  }

  /** Soft parchment scroll unfurl / stone slide when opening a modal */
  playOpenPanel() {
    this.noise(0.11, 'bandpass', 720, 0.9, 0.045, 0, 1850);
    this.tone(240, 0.1, 'triangle', 0.045, 0, 390, 1200);
  }

  /** Softer downward close sound when dismissing a modal */
  playClosePanel() {
    this.noise(0.08, 'bandpass', 1450, 0.9, 0.038, 0, 560);
    this.tone(360, 0.08, 'triangle', 0.04, 0, 220, 1000);
  }

  /** Warm RPG dialogue chime subtly pitched per NPC */
  playDialogueBlip(speakerId?: string) {
    const base =
      speakerId === 'aldric'
        ? 290
        : speakerId === 'bram'
        ? 250
        : speakerId === 'pip'
        ? 440
        : speakerId === 'lira'
        ? 395
        : 340;
    const jitter = 0.95 + Math.random() * 0.1;
    this.tone(base * jitter, 0.075, 'triangle', 0.055, 0, base * jitter * 1.18, 1500);
  }

  /** Swirling mystical harmonic sweep on entering a portal */
  playPortalEnter() {
    this.noise(0.32, 'bandpass', 420, 2.2, 0.06, 0, 2200);
    this.tone(261.63, 0.34, 'sine', 0.07, 0, 783.99);
    this.tone(392.0, 0.3, 'triangle', 0.055, 0.05, 1046.5, 2800);
  }

  /** Sparkling rune ignition when pressing "Jalankan" */
  playCastStart() {
    this.noise(0.09, 'bandpass', 1200, 1.8, 0.05, 0, 2800);
    this.tone(440, 0.12, 'triangle', 0.065, 0, 660, 2400);
    this.tone(880, 0.16, 'sine', 0.055, 0.05, 1174.66);
  }

  /** Crisp cloth-snap + brass clasp click when equipping cosmetics */
  playEquip() {
    this.noise(0.065, 'bandpass', 1750, 1.5, 0.048, 0, 950);
    this.tone(520, 0.07, 'triangle', 0.06, 0.02, 740, 2200);
    this.tone(980, 0.09, 'sine', 0.045, 0.05);
  }

  /** Soft crystal bell ping when revealing a hint */
  playHint() {
    this.tone(783.99, 0.18, 'sine', 0.06, 0);
    this.tone(1174.66, 0.24, 'sine', 0.05, 0.06);
  }

  /** Gentle downward minor two-tone + soft thud for syntax/runtime errors */
  playError() {
    this.tone(311.13, 0.13, 'triangle', 0.065, 0, 261.63, 1200);
    this.tone(233.08, 0.18, 'triangle', 0.065, 0.09, 174.61, 900);
    this.noise(0.08, 'lowpass', 360, 1.0, 0.04, 0.09, 140);
  }

  /** Subtle crisp arcane map-tap ping on Overworld click-to-move */
  playMoveOrder() {
    this.tone(680, 0.065, 'sine', 0.04, 0, 920);
    this.noise(0.03, 'highpass', 2200, 0.9, 0.02, 0);
  }
}

export const audio = new RetroAudioEngine();
