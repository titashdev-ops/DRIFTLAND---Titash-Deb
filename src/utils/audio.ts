/**
 * Pure WebAudio synthesizer for Driftlands ambient pad and chimes.
 * Zero external audio files; stays completely silent unless toggled on by the visitor.
 */
class DriftlandsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserBins: Uint8Array<ArrayBuffer> | null = null;
  private padGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      const ctx = new AudioCtor();
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.82;
      master.connect(analyser);
      analyser.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      this.analyser = analyser;
      this.analyserBins = new Uint8Array(analyser.frequencyBinCount);
      return ctx;
    } catch {
      return null;
    }
  }

  public getAmplitude(): number {
    if (!this.enabled || !this.analyser || !this.analyserBins || !this.ctx) {
      return 0;
    }
    if (this.ctx.state === 'suspended') {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.analyserBins);
    let sum = 0;
    for (let i = 0; i < this.analyserBins.length; i += 1) {
      sum += this.analyserBins[i];
    }
    const mean = sum / (this.analyserBins.length * 255);
    // Compensate low ambient pad gain (0.12) into a responsive 0..1 visual modulation envelope
    return Math.min(1, mean * 5.2);
  }

  private startPad(ctx: AudioContext, master: GainNode) {
    if (this.padOscs.length > 0) return;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 520;
    padFilter.Q.value = 0.8;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.0001;
    padFilter.connect(padGain);
    padGain.connect(master);

    // Gentle breathing LFO modulating filter warmth
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();
    this.lfoOsc = lfo;

    // Soft Fmaj7 ambient chord across low/mid registers
    const freqs = [174.61, 220.0, 261.63, 329.63];
    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freqs[i];
      osc.detune.value = (i - 1.5) * 4;
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = i === 0 ? 0.24 : 0.14;
      osc.connect(voiceGain);
      voiceGain.connect(padFilter);
      osc.start();
      oscs.push(osc);
    }

    this.padOscs = oscs;
    this.padGain = padGain;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (!next) {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      return false;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Ignore autoplay restrictions
      });
    }
    this.startPad(ctx, this.masterGain);
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.12, now, 0.45);
    if (this.padGain) {
      this.padGain.gain.cancelScheduledValues(now);
      this.padGain.gain.setTargetAtTime(0.28, now, 0.65);
    }
    return true;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private playNote(
    freq: number,
    delaySec: number,
    durationSec: number,
    peakGain: number,
    type: OscillatorType = 'sine'
  ) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  public playWispChime(order: number) {
    const base = [523.25, 587.33, 659.25, 783.99, 880.0][(order - 1) % 5] ?? 587.33;
    this.playNote(base, 0, 0.65, 0.42, 'sine');
    this.playNote(base * 1.25, 0.09, 0.72, 0.28, 'sine');
    this.playNote(base * 1.5, 0.19, 0.9, 0.22, 'triangle');
  }

  public playVaultUnlock() {
    const chord = [440, 554.37, 659.25, 830.61, 987.77];
    chord.forEach((freq, idx) => {
      this.playNote(freq, idx * 0.085, 1.35, 0.28, 'sine');
    });
  }

  public playLucidToggle(entering: boolean) {
    const notes = entering ? [329.63, 493.88, 659.25] : [659.25, 493.88, 392.0];
    notes.forEach((freq, idx) => {
      this.playNote(freq, idx * 0.075, 0.8, 0.24, 'triangle');
    });
  }

  public playComboCatch(streak: number, isBonus = false) {
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
    const idx = Math.max(0, Math.min(scale.length - 1, Math.floor(streak) - 1));
    const freq = scale[idx] ?? 392.0;
    this.playNote(freq, 0, 0.22, 0.34, 'triangle');
    if (isBonus) {
      this.playNote(freq * 1.5, 0.05, 0.32, 0.24, 'sine');
    } else if (streak >= 3) {
      this.playNote(freq * 1.25, 0.035, 0.2, 0.16, 'sine');
    }
  }

  public playGameMiss() {
    this.playNote(185.0, 0, 0.14, 0.26, 'sawtooth');
    this.playNote(146.83, 0.04, 0.18, 0.18, 'triangle');
  }

  public dispose() {
    try {
      this.padOscs.forEach((o) => o.stop());
      this.padOscs = [];
      this.lfoOsc?.stop();
      this.lfoOsc = null;
      this.ctx?.close();
      this.ctx = null;
      this.masterGain = null;
      this.padGain = null;
    } catch {
      // Ignore audio teardown failures
    }
  }
}

export const driftAudio = new DriftlandsAudioEngine();
