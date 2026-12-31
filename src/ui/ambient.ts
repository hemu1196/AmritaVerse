/**
 * Procedural ambient sound (WebAudio, no audio files): soft fountain noise
 * (filtered pink-ish noise) + occasional bird chirps (sine glissandi).
 * Muted by default; start() must be called from a user gesture.
 */
export class AmbientSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private birdTimer: number | null = null;
  private level = 0.5;
  playing = false;

  setVolume(vol: number) {
    this.level = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.08);
    }
  }

  getVolume(): number { return this.level; }

  start() {
    if (this.playing) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    this.master.gain.linearRampToValueAtTime(this.level, ctx.currentTime + 1.2);

    // Fountain: looped noise buffer through a lowpass, gentle LFO on gain.
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // pinkish
      data[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const fountainGain = ctx.createGain();
    fountainGain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(fountainGain.gain);
    noise.connect(filter).connect(fountainGain).connect(this.master);
    noise.start();
    lfo.start();

    // Birds: short chirps at seeded-feeling random intervals.
    const chirp = () => {
      if (!this.playing || !this.ctx || !this.master) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const base = 2400 + Math.random() * 1400;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.2);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
      this.birdTimer = window.setTimeout(chirp, 1800 + Math.random() * 5200);
    };
    this.playing = true;
    this.birdTimer = window.setTimeout(chirp, 700);
  }

  stop() {
    this.playing = false;
    if (this.birdTimer !== null) window.clearTimeout(this.birdTimer);
    this.birdTimer = null;
    if (this.ctx && this.master) {
      const ctx = this.ctx;
      this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
      window.setTimeout(() => void ctx.close().catch(() => undefined), 500);
    }
    this.ctx = null;
    this.master = null;
  }
}
