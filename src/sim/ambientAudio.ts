/**
 * Procedural Web Audio API ambient soundscape for Barrio Zaracay & Río Pove.
 * Zero external audio files (zero 404 risk): synthesizes realistic flowing river water,
 * dynamic rainfall intensity, occasional distant thunder during heavy storms,
 * and subtle tropical daytime breeze/birds when sunny.
 */

export interface AmbientConditions {
  rain24hMm: number;
  riverRiseM: number;
}

export class ZaracayAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private riverFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private breezeGain: GainNode | null = null;
  private thunderTimer: number | null = null;
  private birdTimer: number | null = null;
  private enabled = false;
  private lastConditions: AmbientConditions = { rain24hMm: 35, riverRiseM: 2.0 };
  private noiseSources: AudioBufferSourceNode[] = [];

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.ctx) return true;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);

      // Generate 3-second seamless pink/brown noise buffer for natural river & rain layers
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 3;
      const pinkBuf = ctx.createBuffer(2, length, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = pinkBuf.getChannelData(ch);
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
          b6 = white * 0.115926;
        }
      }

      // Layer 1: Río Pove rushing water (warm low-mid filtered flow)
      const riverSrc = ctx.createBufferSource();
      riverSrc.buffer = pinkBuf;
      riverSrc.loop = true;
      const riverFilter = ctx.createBiquadFilter();
      riverFilter.type = 'bandpass';
      riverFilter.frequency.value = 380;
      riverFilter.Q.value = 0.75;
      const riverGain = ctx.createGain();
      riverGain.gain.value = 0.22;
      riverSrc.connect(riverFilter);
      riverFilter.connect(riverGain);
      riverGain.connect(master);
      riverSrc.start();

      // Layer 2: Tropical rainfall hiss & droplet texture
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = pinkBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2100;
      rainFilter.Q.value = 0.55;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0001;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();

      // Layer 3: Gentle Santo Domingo valley breeze
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = pinkBuf;
      breezeSrc.loop = true;
      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 520;
      const breezeGain = ctx.createGain();
      breezeGain.gain.value = 0.05;
      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(master);
      breezeSrc.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.riverGain = riverGain;
      this.riverFilter = riverFilter;
      this.rainGain = rainGain;
      this.rainFilter = rainFilter;
      this.breezeGain = breezeGain;
      this.noiseSources = [riverSrc, rainSrc, breezeSrc];

      this.scheduleAmbientAccents();
      return true;
    } catch {
      return false;
    }
  }

  private scheduleAmbientAccents(): void {
    if (typeof window === 'undefined') return;

    // Subtle distant thunder rumble during heavy storms (rain24hMm >= 55)
    this.thunderTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      if (this.lastConditions.rain24hMm < 55) return;
      if (Math.random() > 0.45) return;
      this.triggerDistantThunder();
    }, 6500);

    // Subtle sunny tropical bird chirps when dry (rain24hMm <= 16)
    this.birdTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      if (this.lastConditions.rain24hMm > 16) return;
      if (Math.random() > 0.55) return;
      this.triggerSoftBirdChirp();
    }, 3600);
  }

  private triggerDistantThunder(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(72, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 2.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 115;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.7);
  }

  private triggerSoftBirdChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = 2200 + Math.random() * 900;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.18);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public setEnabled(nextEnabled: boolean): boolean {
    this.enabled = nextEnabled;
    if (nextEnabled) {
      if (!this.ensureContext()) {
        this.enabled = false;
        return false;
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0001, now, 0.25);
    }

    if (this.enabled) {
      this.update(this.lastConditions);
    }
    return this.enabled;
  }

  public update(conditions: AmbientConditions): void {
    this.lastConditions = conditions;
    if (!this.ctx || !this.riverGain || !this.riverFilter || !this.rainGain || !this.rainFilter || !this.breezeGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const floodNorm = Math.max(0, Math.min(1, (conditions.riverRiseM - 0.4) / 4.2));
    const rainNorm =
      conditions.rain24hMm <= 10 ? 0 : Math.min(1, (conditions.rain24hMm - 10) / 72);

    // Stronger, brighter river roar as Río Pove rises
    this.riverGain.gain.setTargetAtTime(0.14 + floodNorm * 0.28, now, 0.35);
    this.riverFilter.frequency.setTargetAtTime(310 + floodNorm * 340, now, 0.35);

    // Crisp rain patter + downpour roar
    this.rainGain.gain.setTargetAtTime(rainNorm > 0 ? 0.04 + rainNorm * 0.34 : 0.0001, now, 0.35);
    this.rainFilter.frequency.setTargetAtTime(1700 + rainNorm * 1200, now, 0.35);

    // Soft sunny valley breeze when dry
    this.breezeGain.gain.setTargetAtTime(0.065 * (1 - rainNorm * 0.6), now, 0.35);
  }

  public dispose(): void {
    if (this.thunderTimer !== null) clearInterval(this.thunderTimer);
    if (this.birdTimer !== null) clearInterval(this.birdTimer);
    for (const src of this.noiseSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.noiseSources = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
