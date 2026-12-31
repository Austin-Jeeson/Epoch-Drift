const STORAGE_MUTED_KEY = 'epoch_drift_muted_v1';

/**
 * Procedural Web Audio API sound synthesizer — zero external audio files.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted: boolean;

  constructor() {
    this.muted = SoundEngine.readMuted();
  }

  private static readMuted(): boolean {
    try {
      return window.localStorage.getItem(STORAGE_MUTED_KEY) === '1';
    } catch {
      return false;
    }
  }

  private static writeMuted(flag: boolean): void {
    try {
      window.localStorage.setItem(STORAGE_MUTED_KEY, flag ? '1' : '0');
    } catch {
      // Storage unavailable
    }
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.buildNoiseBuffer();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.7);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    SoundEngine.writeMuted(this.muted);
    if (!this.muted) {
      this.unlock();
      this.playUiTick();
    }
    return this.muted;
  }

  private ready(): boolean {
    return !this.muted && this.ctx !== null && this.ctx.state === 'running';
  }

  public playUiTick(): void {
    if (!this.ready() || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(650, t + 0.055);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playJump(isDouble = false): void {
    if (!this.ready() || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDouble ? 360 : 230, t);
    osc.frequency.exponentialRampToValueAtTime(isDouble ? 710 : 495, t + 0.14);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(isDouble ? 0.09 : 0.11, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);

    if (isDouble) {
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(740, t);
      shimmer.frequency.exponentialRampToValueAtTime(1080, t + 0.16);
      sGain.gain.setValueAtTime(0.048, t);
      sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      shimmer.connect(sGain);
      sGain.connect(this.ctx.destination);
      shimmer.start(t);
      shimmer.stop(t + 0.18);
    }
  }

  public playDuck(): void {
    if (!this.ready() || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.13);
    filter.Q.value = 1.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.15);
  }

  public playLand(intensity = 0.5): void {
    if (!this.ready() || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1, intensity));
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.055 * clamped, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.12);
  }

  public playOrb(streak = 0): void {
    if (!this.ready() || !this.ctx) return;
    const t = this.ctx.currentTime;
    const scale = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const baseFreq = scale[Math.min(streak, scale.length - 1)];

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const harmGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, t);
    harmGain.gain.value = 0.22;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.1, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);

    osc.connect(gain);
    osc2.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.32);
    osc2.stop(t + 0.32);
  }

  public playEpoch(): void {
    if (!this.ready() || !this.ctx) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + i * 0.08;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.06, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.44);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  }

  public playCrash(): void {
    if (!this.ready() || !this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.34);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1320, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.3);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.16, t);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.34);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
