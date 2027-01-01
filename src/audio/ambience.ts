/**
 * Pure Web Audio API procedural spatial campus ambience (zero external audio files).
 * Only initializes AudioContext after explicit user interaction.
 */
export interface AmbienceSettings {
  enabled: boolean;
  masterVolume: number; // 0..1
  wind: number; // 0..1
  birds: number; // 0..1
  rain: number; // 0..1
  fountain: number; // 0..1
  train: number; // 0..1
}

export const DEFAULT_AMBIENCE: AmbienceSettings = {
  enabled: false,
  masterVolume: 0.45,
  wind: 0.55,
  birds: 0.5,
  rain: 0,
  fountain: 0.35,
  train: 0.35,
};

export function distanceAttenuation(distanceM: number, refDist = 25, maxDist = 280): number {
  if (!Number.isFinite(distanceM) || distanceM <= refDist) return 1;
  if (distanceM >= maxDist) return 0;
  return Math.max(0, 1 - (distanceM - refDist) / (maxDist - refDist));
}

export class CampusAmbience {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private fountainGain: GainNode | null = null;
  private trainGain: GainNode | null = null;
  private birdTimer: number | null = null;
  private settings: AmbienceSettings = { ...DEFAULT_AMBIENCE };

  private makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.8;
    }
    return buf;
  }

  private ensureContext(): boolean {
    if (this.ctx) return true;
    const AC = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const noiseBuf = this.makeNoiseBuffer(ctx);

    const makeBand = (freq: number, q: number): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      return gain;
    };

    this.ctx = ctx;
    this.masterGain = master;
    this.windGain = makeBand(280, 0.7);
    this.rainGain = makeBand(2200, 0.5);
    this.fountainGain = makeBand(1200, 1.4);
    this.trainGain = makeBand(95, 1.8);
    return true;
  }

  private scheduleBirds() {
    if (this.birdTimer !== null) return;
    this.birdTimer = globalThis.setInterval(() => {
      if (!this.ctx || !this.masterGain || !this.settings.enabled || this.settings.birds <= 0.02) return;
      if (Math.random() > 0.45) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = 2400 + Math.random() * 1600;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * (1.18 + Math.random() * 0.25), now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.18);
      const peak = 0.045 * this.settings.birds;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    }, 1800) as unknown as number;
  }

  update(next: Partial<AmbienceSettings>, distances?: { fountain?: number; train?: number }) {
    this.settings = { ...this.settings, ...next };
    if (!this.settings.enabled) {
      if (this.masterGain && this.ctx) this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      return;
    }
    if (!this.ensureContext() || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.masterVolume, now, 0.12);
    this.windGain?.gain.setTargetAtTime(this.settings.wind * 0.14, now, 0.2);
    this.rainGain?.gain.setTargetAtTime(this.settings.rain * 0.22, now, 0.25);
    const fAtt = distanceAttenuation(distances?.fountain ?? 60, 20, 180);
    const tAtt = distanceAttenuation(distances?.train ?? 180, 35, 380);
    this.fountainGain?.gain.setTargetAtTime(this.settings.fountain * 0.12 * fAtt, now, 0.2);
    this.trainGain?.gain.setTargetAtTime(this.settings.train * 0.28 * tAtt, now, 0.2);
    this.scheduleBirds();
  }

  dispose() {
    if (this.birdTimer !== null) {
      globalThis.clearInterval(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
