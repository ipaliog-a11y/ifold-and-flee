/** Soft procedural paper noise. No samples. */

export class Foley {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  muted = false;

  unlock(): void {
    const Ctx = window.AudioContext;
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.2;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.2;
  }

  fold(): void {
    this.noise(0.24, 4, 480, 0.85);
  }

  step(): void {
    this.noise(0.08, 11, 220, 0.4);
  }

  tap(): void {
    this.noise(0.045, 6, 860, 0.22);
  }

  win(): void {
    this.tone(523, 0.16, 0.08);
    this.tone(784, 0.2, 0.07, 0.07);
  }

  lose(): void {
    this.tone(128, 0.3, 0.1);
  }

  private noise(seconds: number, seed: number, freq: number, gain: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const buffer = this.cachedNoise(seconds, seed);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq * 2;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start();
  }

  private cachedNoise(seconds: number, seed: number): AudioBuffer {
    const key = `${seconds}:${seed}:${this.ctx?.sampleRate ?? 0}`;
    const existing = this.buffers.get(key);
    if (existing) return existing;
    const ctx = this.ctx;
    if (!ctx) throw new Error('Audio is not unlocked');
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let state = seed >>> 0;
    for (let i = 0; i < length; i += 1) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const env = Math.sin((i / length) * Math.PI);
      data[i] = ((state / 4294967296) * 2 - 1) * env;
    }
    this.buffers.set(key, buffer);
    return buffer;
  }

  private tone(freq: number, duration: number, gain: number, delay = 0): void {
    if (!this.ctx || !this.master || this.muted) return;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const start = this.ctx.currentTime + delay;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
}
