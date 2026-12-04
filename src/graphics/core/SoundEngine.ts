/**
 * SoundEngine
 * Procedural Web Audio API synthesizer for tactile and spatial acoustic feedback:
 * - Warm multi-partial filtered harmonic pad (48Hz sub + 96Hz + 144Hz via lowpass filter)
 * - Act-aware acoustic atmosphere profiles across Acts 1-6
 * - Tactile 2.4kHz clicks & delicate hover micro-ticks
 * - Directional act transition frequency swells
 * - Summit harmonic chimes (528Hz, 792Hz, 1056Hz)
 * Strictly muted by default to respect autoplay policies and WCAG accessibility.
 */
interface ActAcousticProfile {
  readonly subHz: number;
  readonly padLowHz: number;
  readonly padHighHz: number;
  readonly cutoffHz: number;
  readonly q: number;
}

const ACT_ACOUSTIC_PROFILES = [
  { subHz: 48.0, padLowHz: 96.0, padHighHz: 144.0, cutoffHz: 220, q: 0.7 },   // Act 1: Atelier
  { subHz: 55.0, padLowHz: 110.0, padHighHz: 165.0, cutoffHz: 260, q: 0.8 },  // Act 2: Academy
  { subHz: 65.4, padLowHz: 130.8, padHighHz: 196.2, cutoffHz: 340, q: 0.9 },  // Act 3: Crucible
  { subHz: 73.4, padLowHz: 146.8, padHighHz: 220.0, cutoffHz: 420, q: 0.7 },  // Act 4: Summit
  { subHz: 61.7, padLowHz: 123.5, padHighHz: 185.2, cutoffHz: 300, q: 1.0 },  // Act 5: Frontier
  { subHz: 49.0, padLowHz: 98.0, padHighHz: 147.0, cutoffHz: 380, q: 0.65 },  // Act 6: Horizon
] as const satisfies readonly ActAcousticProfile[];

export class SoundEngine {
  private audioContext: AudioContext | null = null;
  private isAudioMuted: boolean = true;
  private subBassOsc: OscillatorNode | null = null;
  private subBassGain: GainNode | null = null;
  private padOscLow: OscillatorNode | null = null;
  private padLowGain: GainNode | null = null;
  private padOscHigh: OscillatorNode | null = null;
  private padHighGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private isPadRunning: boolean = false;
  private currentActIndex: number = 0;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private energyBuffer: Uint8Array<ArrayBuffer> | null = null;
  private activeSynthUntilMs: number = 0;
  private activeSynthDurationMs: number = 0;
  private activeSynthPeak: number = 0;
  private unlockListenerAttached: boolean = false;
  private unlockHandler: (() => void) | null = null;
  private chimeTimers: Set<ReturnType<typeof setTimeout>> = new Set();
  private padStopTimer: ReturnType<typeof setTimeout> | null = null;
  private lastHoverTickAtMs: number = -Infinity;
  private contextStateChangeHandler: (() => void) | null = null;
  private stateChangeContext: AudioContext | null = null;

  constructor() {
    // Attach one-time window unlock listeners to unlock AudioContext on first mobile/browser gesture
    this.attachUnlockListeners();
  }

  private isContextPaused(ctx: AudioContext | null = this.audioContext): boolean {
    if (!ctx) return false;
    const state = ctx.state as string;
    return state === 'suspended' || state === 'interrupted';
  }

  private attachUnlockListeners(): void {
    if (typeof window === 'undefined' || this.unlockListenerAttached) return;
    this.unlockListenerAttached = true;

    this.unlockHandler = () => {
      if (!this.audioContext) {
        // AudioContext not yet initialized; preserve listener for when audio is activated
        return;
      }
      if (this.isContextPaused(this.audioContext)) {
        this.audioContext.resume().then(() => {
          this.removeUnlockListeners();
        }).catch(() => {});
      } else {
        this.removeUnlockListeners();
      }
    };

    window.addEventListener('pointerdown', this.unlockHandler, { passive: true });
    window.addEventListener('touchstart', this.unlockHandler, { passive: true });
    window.addEventListener('keydown', this.unlockHandler, { passive: true });
  }

  private removeUnlockListeners(): void {
    if (typeof window === 'undefined' || !this.unlockListenerAttached) return;
    if (this.unlockHandler) {
      window.removeEventListener('pointerdown', this.unlockHandler);
      window.removeEventListener('touchstart', this.unlockHandler);
      window.removeEventListener('keydown', this.unlockHandler);
      this.unlockHandler = null;
    }
    this.unlockListenerAttached = false;
  }

  private initAudioContext(): void {
    if (typeof window === 'undefined') return;
    if (!this.audioContext) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
      }
    }
    if (this.audioContext && !this.masterGain) {
      try {
        this.masterGain = this.audioContext.createGain();
        this.masterGain.gain.setValueAtTime(this.isAudioMuted ? 0 : 1, this.audioContext.currentTime);
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.8;
        this.energyBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);
      } catch {
        // Graceful fallback for non-standard test runners
      }
    }
    if (this.audioContext && this.stateChangeContext !== this.audioContext) {
      if (this.stateChangeContext && this.contextStateChangeHandler) {
        this.stateChangeContext.removeEventListener?.('statechange', this.contextStateChangeHandler);
      }
      this.contextStateChangeHandler = () => {
        if (this.isContextPaused(this.audioContext)) {
          this.attachUnlockListeners();
        }
      };
      this.audioContext.addEventListener?.('statechange', this.contextStateChangeHandler);
      this.stateChangeContext = this.audioContext;
    }
    if (this.audioContext && this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().then(() => {
        if (this.audioContext?.state === 'running') {
          this.removeUnlockListeners();
        }
      }).catch(() => {});
      this.attachUnlockListeners();
    }
  }

  public getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  public isAudioEnabled(): boolean {
    return !this.isAudioMuted;
  }

  private triggerSynthEnvelope(peak: number, durationSeconds: number): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const durationMs = Math.max(40, durationSeconds * 1000);
    const currentEnv =
      nowMs < this.activeSynthUntilMs && this.activeSynthDurationMs > 0
        ? this.activeSynthPeak *
          Math.max(0.18, Math.min(1.0, (this.activeSynthUntilMs - nowMs) / this.activeSynthDurationMs))
        : 0;
    const newUntilMs = Math.max(this.activeSynthUntilMs, nowMs + durationMs);
    this.activeSynthDurationMs = Math.max(40, newUntilMs - nowMs);
    this.activeSynthUntilMs = newUntilMs;
    this.activeSynthPeak = Math.max(currentEnv, Math.min(1.0, peak));
  }

  public getAudioEnergy(): number {
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state !== 'running') {
      return 0.0;
    }
    let fftEnergy = 0.0;
    if (this.analyser && this.energyBuffer) {
      try {
        this.analyser.getByteFrequencyData(this.energyBuffer);
        let sum = 0;
        let vocalSum = 0;
        const vocalBins = Math.min(4, this.energyBuffer.length);
        for (let i = 0; i < this.energyBuffer.length; i++) {
          const val = this.energyBuffer[i]!;
          sum += val;
          if (i < vocalBins) {
            vocalSum += val;
          }
        }
        const fullAvg = sum / (this.energyBuffer.length * 255.0);
        const vocalAvg = vocalBins > 0 ? vocalSum / (vocalBins * 255.0) : 0.0;
        fftEnergy = Math.max(fullAvg, vocalAvg * 0.65) * 3.5;
      } catch {
        fftEnergy = 0.0;
      }
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let transientEnergy = 0.0;
    if (nowMs < this.activeSynthUntilMs && this.activeSynthDurationMs > 0) {
      const remaining = (this.activeSynthUntilMs - nowMs) / this.activeSynthDurationMs;
      transientEnergy = this.activeSynthPeak * Math.max(0.18, Math.min(1.0, remaining));
    }
    const subBassFloor = this.isPadRunning && !this.isAudioMuted ? 0.24 : 0.0;
    const synthEnergy = Math.max(subBassFloor, transientEnergy);

    return Math.min(1.0, Math.max(fftEnergy, synthEnergy));
  }

  private smoothParam(param: AudioParam, target: number, now: number, tau: number): void {
    const maybeCancel = param as AudioParam & { cancelScheduledValues?: (t: number) => void };
    maybeCancel.cancelScheduledValues?.(now);
    if (typeof param.setTargetAtTime === 'function') {
      param.setTargetAtTime(target, now, tau);
    } else {
      param.setValueAtTime(target, now);
    }
  }

  private clearChimeTimers(): void {
    for (const id of this.chimeTimers) {
      clearTimeout(id);
    }
    this.chimeTimers.clear();
  }

  private clearPadStopTimer(): void {
    if (this.padStopTimer !== null) {
      clearTimeout(this.padStopTimer);
      this.padStopTimer = null;
    }
  }

  public toggleAudio(): boolean {
    this.initAudioContext();
    this.isAudioMuted = !this.isAudioMuted;

    if (!this.isAudioMuted) {
      this.startAmbientSubBass();
      this.playHapticClick(1200, 0.05);
    } else {
      this.clearChimeTimers();
      this.stopAmbientSubBass();
      this.activeSynthUntilMs = 0;
      this.activeSynthDurationMs = 0;
      this.activeSynthPeak = 0;
    }

    return !this.isAudioMuted;
  }

  public setActAtmosphere(actIndex: number): void {
    if (!Number.isFinite(actIndex)) return;
    const clampedIdx = Math.max(0, Math.min(ACT_ACOUSTIC_PROFILES.length - 1, Math.round(actIndex)));
    this.currentActIndex = clampedIdx;
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    const profile = ACT_ACOUSTIC_PROFILES[clampedIdx]!;
    const now = this.audioContext.currentTime;
    try {
      if (this.subBassOsc) {
        this.smoothParam(this.subBassOsc.frequency, profile.subHz, now, 0.25);
      }
      if (this.padOscLow) {
        this.smoothParam(this.padOscLow.frequency, profile.padLowHz, now, 0.25);
      }
      if (this.padOscHigh) {
        this.smoothParam(this.padOscHigh.frequency, profile.padHighHz, now, 0.25);
      }
      if (this.padFilter) {
        this.smoothParam(this.padFilter.frequency, profile.cutoffHz, now, 0.25);
        this.smoothParam(this.padFilter.Q, profile.q, now, 0.25);
      }
    } catch {
      // Graceful fallback
    }
  }

  private bindNodeCleanup(osc: OscillatorNode, ...nodes: AudioNode[]): void {
    osc.onended = () => {
      try {
        osc.disconnect();
      } catch {}
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch {}
      }
    };
  }

  public playHoverTick(): void {
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastHoverTickAtMs < 50) return;
    this.lastHoverTickAtMs = nowMs;
    if (this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().catch(() => {});
    }
    this.triggerSynthEnvelope(0.28, 0.08);
    try {
      const ctx = this.audioContext;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760, now);
      osc.frequency.exponentialRampToValueAtTime(2100, now + 0.025);

      gain.gain.setValueAtTime(0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

      osc.connect(gain);
      gain.connect(this.masterGain ?? ctx.destination);

      this.bindNodeCleanup(osc, gain);
      osc.start();
      osc.stop(now + 0.025);
    } catch {
      // Graceful fallback
    }
  }

  public playActTransition(fromIdx: number, toIdx: number): void {
    this.setActAtmosphere(toIdx);
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    if (this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().catch(() => {});
    }
    const duration = 0.42;
    this.triggerSynthEnvelope(0.58, duration);
    try {
      const ctx = this.audioContext;
      const now = ctx.currentTime;
      const ascending = toIdx >= fromIdx;
      const startFreq = ascending ? 160 : 320;
      const endFreq = ascending ? 340 : 150;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.042, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      let filter: BiquadFilterNode | null = null;
      if (typeof ctx.createBiquadFilter === 'function') {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(ascending ? 480 : 620, now);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(this.masterGain ?? ctx.destination);
      if (filter) {
        this.bindNodeCleanup(osc, filter, gain);
      } else {
        this.bindNodeCleanup(osc, gain);
      }
      osc.start();
      osc.stop(now + duration);
    } catch {
      // Graceful fallback
    }
  }

  public playTactileClick(duration: number = 0.03): void {
    this.playHapticClick(2400, duration);
  }

  public playHapticClick(frequency: number = 2400, duration: number = 0.04): void {
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    if (this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().catch(() => {});
    }
    this.triggerSynthEnvelope(0.45, Math.max(duration, 0.14));
    try {
      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

      gain.gain.setValueAtTime(0.06, this.audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.audioContext.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain ?? this.audioContext.destination);

      this.bindNodeCleanup(osc, gain);
      osc.start();
      osc.stop(this.audioContext.currentTime + duration);
    } catch {
      // Graceful fallback
    }
  }

  public playHarmonicHum(frequency: number = 220, duration: number = 0.35): void {
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    if (this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().catch(() => {});
    }
    this.triggerSynthEnvelope(0.68, duration);
    try {
      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
      osc.frequency.exponentialRampToValueAtTime(frequency * 0.5, this.audioContext.currentTime + duration);

      gain.gain.setValueAtTime(0.08, this.audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.audioContext.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain ?? this.audioContext.destination);

      this.bindNodeCleanup(osc, gain);
      osc.start();
      osc.stop(this.audioContext.currentTime + duration);
    } catch {
      // Graceful fallback
    }
  }

  public playTransitionSweep(startFreq: number = 140, endFreq: number = 480, duration: number = 0.45): void {
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    if (this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().catch(() => {});
    }
    this.triggerSynthEnvelope(0.62, duration);
    try {
      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, this.audioContext.currentTime);
      osc.frequency.exponentialRampToValueAtTime(endFreq, this.audioContext.currentTime + duration);

      gain.gain.setValueAtTime(0.04, this.audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.audioContext.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain ?? this.audioContext.destination);

      this.bindNodeCleanup(osc, gain);
      osc.start();
      osc.stop(this.audioContext.currentTime + duration);
    } catch {
      // Graceful fallback
    }
  }

  public playSummitChime(): void {
    if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
    if (this.isContextPaused(this.audioContext)) {
      this.audioContext.resume().catch(() => {});
    }
    this.triggerSynthEnvelope(0.72, 0.45);
    const chords = [528, 792, 1056];
    chords.forEach((freq, idx) => {
      const timerId = setTimeout(() => {
        this.chimeTimers.delete(timerId);
        if (this.isAudioMuted || !this.audioContext || this.audioContext.state === 'closed') return;
        this.playHapticClick(freq, 0.28);
      }, idx * 70);
      this.chimeTimers.add(timerId);
    });
  }

  private startAmbientSubBass(): void {
    this.clearPadStopTimer();
    if (!this.audioContext) return;
    try {
      const ctx = this.audioContext;
      const now = ctx.currentTime;
      const profile = ACT_ACOUSTIC_PROFILES[this.currentActIndex] ?? ACT_ACOUSTIC_PROFILES[0]!;

      if (!this.isPadRunning) {
        this.padGain = ctx.createGain();
        this.padGain.gain.setValueAtTime(0.0, now);

        let padDest: AudioNode = this.padGain;
        if (typeof ctx.createBiquadFilter === 'function') {
          this.padFilter = ctx.createBiquadFilter();
          this.padFilter.type = 'lowpass';
          this.padFilter.frequency.setValueAtTime(profile.cutoffHz, now);
          this.padFilter.Q.setValueAtTime(profile.q, now);
          this.padFilter.connect(this.padGain);
          padDest = this.padFilter;
        }
        this.padGain.connect(this.masterGain ?? ctx.destination);

        this.subBassOsc = ctx.createOscillator();
        this.subBassGain = ctx.createGain();
        this.subBassOsc.type = 'sine';
        this.subBassOsc.frequency.setValueAtTime(profile.subHz, now);
        this.subBassGain.gain.setValueAtTime(0.012, now);
        this.subBassOsc.connect(this.subBassGain);
        this.subBassGain.connect(padDest);

        this.padOscLow = ctx.createOscillator();
        this.padLowGain = ctx.createGain();
        this.padOscLow.type = 'triangle';
        this.padOscLow.frequency.setValueAtTime(profile.padLowHz, now);
        this.padLowGain.gain.setValueAtTime(0.014, now);
        this.padOscLow.connect(this.padLowGain);
        this.padLowGain.connect(padDest);

        this.padOscHigh = ctx.createOscillator();
        this.padHighGain = ctx.createGain();
        this.padOscHigh.type = 'sine';
        this.padOscHigh.frequency.setValueAtTime(profile.padHighHz, now);
        this.padHighGain.gain.setValueAtTime(0.008, now);
        this.padOscHigh.connect(this.padHighGain);
        this.padHighGain.connect(padDest);

        this.subBassOsc.start();
        this.padOscLow.start();
        this.padOscHigh.start();
        this.isPadRunning = true;
      }

      if (this.masterGain) {
        this.smoothParam(this.masterGain.gain, 1.0, now, 0.04);
      }
      if (this.padGain) {
        this.smoothParam(this.padGain.gain, 1.0, now, 0.12);
      }
      this.setActAtmosphere(this.currentActIndex);
    } catch {
      // Graceful fallback
    }
  }

  private stopAmbientSubBass(): void {
    this.clearPadStopTimer();
    if (!this.audioContext) return;
    const now = this.audioContext.currentTime;
    try {
      if (this.padGain) {
        this.smoothParam(this.padGain.gain, 0.0, now, 0.035);
      }
      if (this.masterGain) {
        this.smoothParam(this.masterGain.gain, 0.0, now, 0.04);
      }
    } catch {}
    if (this.isPadRunning) {
      this.padStopTimer = setTimeout(() => {
        this.padStopTimer = null;
        if (this.isAudioMuted) {
          this.teardownAmbientPad();
        }
      }, 180);
    }
  }

  private teardownAmbientPad(): void {
    for (const osc of [this.subBassOsc, this.padOscLow, this.padOscHigh]) {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {}
      }
    }
    this.subBassOsc = null;
    this.padOscLow = null;
    this.padOscHigh = null;
    this.isPadRunning = false;

    for (const node of [this.subBassGain, this.padLowGain, this.padHighGain, this.padFilter, this.padGain]) {
      if (node) {
        try {
          node.disconnect();
        } catch {}
      }
    }
    this.subBassGain = null;
    this.padLowGain = null;
    this.padHighGain = null;
    this.padFilter = null;
    this.padGain = null;
  }

  public dispose(): void {
    this.clearChimeTimers();
    this.clearPadStopTimer();
    this.lastHoverTickAtMs = -Infinity;
    this.removeUnlockListeners();
    this.teardownAmbientPad();
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {}
      this.masterGain = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {}
      this.analyser = null;
    }
    this.energyBuffer = null;
    this.activeSynthUntilMs = 0;
    this.activeSynthDurationMs = 0;
    this.activeSynthPeak = 0;
    if (this.stateChangeContext && this.contextStateChangeHandler) {
      this.stateChangeContext.removeEventListener?.('statechange', this.contextStateChangeHandler);
    }
    this.stateChangeContext = null;
    this.contextStateChangeHandler = null;
    if (this.audioContext) {
      try {
        this.audioContext.close();
      } catch {}
      this.audioContext = null;
    }
  }
}
