import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SoundEngine } from '../graphics/core/SoundEngine';

interface RichMockParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
}

function createRichParam(initial: number): RichMockParam {
  return {
    value: initial,
    setValueAtTime: vi.fn((val: number) => {
      param.value = val;
    }),
    setTargetAtTime: vi.fn((val: number) => {
      param.value = val;
    }),
    cancelScheduledValues: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
}

let param: RichMockParam;

function createRichAudioContextClass() {
  const createdOscillators: Array<{
    type: string;
    frequency: RichMockParam;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  const createdFilters: Array<{
    type: string;
    frequency: RichMockParam;
    Q: RichMockParam;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  const createdGains: Array<{
    gain: RichMockParam;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];

  class RichAudioNode {
    connect() {
      return this;
    }
    disconnect = vi.fn();
  }

  class RichGainNode extends RichAudioNode {
    gain = (() => {
      param = createRichParam(1);
      return param;
    })();
  }

  class RichOscillatorNode extends RichAudioNode {
    type = 'sine';
    frequency = (() => {
      param = createRichParam(440);
      return param;
    })();
    start = vi.fn();
    stop = vi.fn();
  }

  class RichBiquadFilterNode extends RichAudioNode {
    type = 'lowpass';
    frequency = (() => {
      param = createRichParam(350);
      return param;
    })();
    Q = (() => {
      param = createRichParam(1);
      return param;
    })();
  }

  class RichAnalyserNode extends RichAudioNode {
    fftSize = 64;
    smoothingTimeConstant = 0.8;
    frequencyBinCount = 32;
    getByteFrequencyData(arr: Uint8Array) {
      arr.fill(0);
    }
  }

  class RichAudioContext {
    state: AudioContextState = 'running';
    currentTime = 1.0;
    destination = new RichAudioNode();
    createGain() {
      const node = new RichGainNode();
      createdGains.push(node);
      return node;
    }
    createOscillator() {
      const node = new RichOscillatorNode();
      createdOscillators.push(node);
      return node;
    }
    createBiquadFilter() {
      const node = new RichBiquadFilterNode();
      createdFilters.push(node);
      return node;
    }
    createAnalyser() {
      return new RichAnalyserNode();
    }
    resume = vi.fn().mockResolvedValue(undefined);
    suspend = vi.fn().mockResolvedValue(undefined);
    close = vi.fn().mockImplementation(async () => {
      this.state = 'closed';
    });
  }

  return { RichAudioContext, createdOscillators, createdFilters, createdGains };
}

describe('SoundEngine filtered harmonic pad, act atmosphere & JSDOM fallback', () => {
  const originalAudioCtx = window.AudioContext;
  const originalWebkitAudioCtx = (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    window.AudioContext = originalAudioCtx;
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext = originalWebkitAudioCtx;
  });

  it('builds a multi-partial filtered harmonic pad with smooth setTargetAtTime mute/unmute ramps', () => {
    const { RichAudioContext, createdOscillators, createdFilters, createdGains } =
      createRichAudioContextClass();
    (window as unknown as { AudioContext: unknown }).AudioContext = RichAudioContext;
    (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext = RichAudioContext;

    const sound = new SoundEngine();
    expect(sound.isAudioEnabled()).toBe(false);
    expect(sound.getAudioEnergy()).toBe(0);

    // Unmute initializes 3 pad oscillators (48Hz, 96Hz, 144Hz) + lowpass filter + 1 haptic click
    expect(sound.toggleAudio()).toBe(true);
    expect(createdFilters.length).toBe(1);
    expect(createdFilters[0]!.type).toBe('lowpass');
    expect(createdOscillators.length).toBe(4); // 3 pad voices + 1 click
    expect(sound.getAudioEnergy()).toBeGreaterThan(0.25);

    const padGain = createdGains[1]!;
    expect(padGain.gain.setTargetAtTime).toHaveBeenCalledWith(1.0, 1.0, 0.12);

    // Act atmosphere shifts frequencies & filter cutoff
    sound.setActAtmosphere(3);
    expect(createdOscillators[0]!.frequency.setTargetAtTime).toHaveBeenCalledWith(73.4, 1.0, 0.25);
    expect(createdOscillators[1]!.frequency.setTargetAtTime).toHaveBeenCalledWith(146.8, 1.0, 0.25);
    expect(createdOscillators[2]!.frequency.setTargetAtTime).toHaveBeenCalledWith(220.0, 1.0, 0.25);
    expect(createdFilters[0]!.frequency.setTargetAtTime).toHaveBeenCalledWith(420, 1.0, 0.25);

    // Hover tick and directional act transition respect active hum envelope
    sound.playHarmonicHum(220, 0.45);
    const humEnergy = sound.getAudioEnergy();
    expect(humEnergy).toBeGreaterThan(0.6);
    sound.playHoverTick();
    expect(sound.getAudioEnergy()).toBeGreaterThanOrEqual(humEnergy * 0.95);
    sound.playActTransition(3, 4);
    expect(createdFilters[0]!.frequency.setTargetAtTime).toHaveBeenCalledWith(300, 1.0, 0.25);

    // Mute ramps gain down smoothly and synchronously zeroes energy
    expect(sound.toggleAudio()).toBe(false);
    expect(sound.getAudioEnergy()).toBe(0);
    expect(padGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.0, 1.0, 0.035);

    // Dispose stops and disconnects all pad oscillators and filter nodes
    sound.dispose();
    expect(createdOscillators[0]!.stop).toHaveBeenCalled();
    expect(createdOscillators[1]!.stop).toHaveBeenCalled();
    expect(createdOscillators[2]!.stop).toHaveBeenCalled();
    expect(createdFilters[0]!.disconnect).toHaveBeenCalled();
  });

  it('operates cleanly against stripped JSDOM setup.ts mock without createBiquadFilter or setTargetAtTime', () => {
    const sound = new SoundEngine();
    expect(sound.toggleAudio()).toBe(true);
    const ctx = sound.getAudioContext();
    if (ctx) {
      (ctx as unknown as { state: AudioContextState }).state = 'running';
    }
    expect(() => {
      sound.setActAtmosphere(2);
      sound.playHoverTick();
      sound.playActTransition(2, 5);
      sound.getAudioEnergy();
      sound.toggleAudio();
      sound.dispose();
    }).not.toThrow();
  });

  it('ignores non-finite actIndex in setActAtmosphere(NaN / Infinity) without poisoning currentActIndex', () => {
    const { RichAudioContext, createdOscillators } = createRichAudioContextClass();
    (window as unknown as { AudioContext: unknown }).AudioContext = RichAudioContext;
    (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext = RichAudioContext;

    const sound = new SoundEngine();
    sound.setActAtmosphere(2); // Act 3: 65.4 Hz
    sound.setActAtmosphere(Number.NaN);
    sound.setActAtmosphere(Number.POSITIVE_INFINITY);
    sound.setActAtmosphere(Number.NEGATIVE_INFINITY);

    expect(sound.toggleAudio()).toBe(true);
    expect(createdOscillators[0]!.frequency.setValueAtTime).toHaveBeenCalledWith(65.4, 1.0);
    sound.dispose();
  });

  it('cancels summit chime timers on mute/dispose, throttles hover ticks to 50ms with onended disconnect, and stops idle pad oscillators after fade (REF-18)', () => {
    vi.useFakeTimers();
    try {
      const { RichAudioContext, createdOscillators, createdGains } = createRichAudioContextClass();
      (window as unknown as { AudioContext: unknown }).AudioContext = RichAudioContext;
      (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext = RichAudioContext;

      // 1. playSummitChime followed immediately by dispose() cancels all pending chime timeouts
      const s1 = new SoundEngine();
      s1.toggleAudio();
      const countBeforeDisposeChime = createdOscillators.length;
      s1.playSummitChime();
      s1.dispose();
      vi.advanceTimersByTime(300);
      expect(createdOscillators.length).toBe(countBeforeDisposeChime);

      // 2. playSummitChime followed by mute toggleAudio() after first chord cancels remaining chime timeouts
      const s2 = new SoundEngine();
      s2.toggleAudio();
      const countBeforeMuteChime = createdOscillators.length;
      s2.playSummitChime();
      vi.advanceTimersByTime(10);
      expect(createdOscillators.length).toBe(countBeforeMuteChime + 1);
      s2.toggleAudio(); // mute
      vi.advanceTimersByTime(300);
      expect(createdOscillators.length).toBe(countBeforeMuteChime + 1);

      // 3. Mute stops and disconnects the 3 ambient pad oscillators after 180ms fade; unmuting rebuilds 3 fresh pad voices
      const padStartIdx = countBeforeMuteChime - 4; // 3 pad + 1 unmute click
      expect(createdOscillators[padStartIdx]!.stop).toHaveBeenCalled();
      expect(createdOscillators[padStartIdx + 1]!.stop).toHaveBeenCalled();
      expect(createdOscillators[padStartIdx + 2]!.stop).toHaveBeenCalled();

      const countBeforeUnmute = createdOscillators.length;
      expect(s2.toggleAudio()).toBe(true);
      expect(createdOscillators.length).toBe(countBeforeUnmute + 4); // 3 fresh pad + 1 haptic click

      // 4. playHoverTick throttles calls within 50ms and disconnects osc + gain in onended
      let perfNow = 1000;
      const perfSpy = vi.spyOn(performance, 'now').mockImplementation(() => perfNow);
      try {
        const countBeforeHover = createdOscillators.length;
        const gainsBeforeHover = createdGains.length;
        s2.playHoverTick();
        perfNow += 20;
        s2.playHoverTick(); // suppressed (< 50ms)
        expect(createdOscillators.length).toBe(countBeforeHover + 1);

        const hoverOsc = createdOscillators[countBeforeHover]! as unknown as {
          onended?: (() => void) | null;
          disconnect: ReturnType<typeof vi.fn>;
        };
        const hoverGain = createdGains[gainsBeforeHover]!;
        expect(typeof hoverOsc.onended).toBe('function');
        hoverOsc.onended?.();
        expect(hoverOsc.disconnect).toHaveBeenCalled();
        expect(hoverGain.disconnect).toHaveBeenCalled();

        perfNow += 55;
        s2.playHoverTick(); // allowed (>= 50ms since first)
        expect(createdOscillators.length).toBe(countBeforeHover + 2);

        // 5. All other transient cues bind onended cleanup (playActTransition, playHapticClick, playHarmonicHum, playTransitionSweep)
        for (const fn of [
          () => s2.playActTransition(0, 2),
          () => s2.playHapticClick(660, 0.05),
          () => s2.playHarmonicHum(330, 0.2),
          () => s2.playTransitionSweep(),
        ]) {
          const idx = createdOscillators.length;
          fn();
          const osc = createdOscillators[idx]! as unknown as {
            onended?: (() => void) | null;
            disconnect: ReturnType<typeof vi.fn>;
          };
          expect(typeof osc.onended).toBe('function');
          osc.onended?.();
          expect(osc.disconnect).toHaveBeenCalled();
        }
      } finally {
        perfSpy.mockRestore();
      }

      // 6. iOS 'interrupted' state triggers resume and restores unlock listeners via statechange
      let stateChangeCb: (() => void) | null = null;
      const interruptedCtx = {
        state: 'interrupted' as unknown as AudioContextState,
        currentTime: 0,
        destination: {},
        createGain: () => ({ gain: createRichParam(1), connect: vi.fn(), disconnect: vi.fn() }),
        createAnalyser: () => ({ fftSize: 64, smoothingTimeConstant: 0.8, frequencyBinCount: 32, connect: vi.fn(), disconnect: vi.fn(), getByteFrequencyData: vi.fn() }),
        createOscillator: () => ({ type: 'sine', frequency: createRichParam(440), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() }),
        resume: vi.fn().mockImplementation(async () => {
          interruptedCtx.state = 'running';
        }),
        close: vi.fn(),
        addEventListener: vi.fn((ev: string, cb: () => void) => {
          if (ev === 'statechange') stateChangeCb = cb;
        }),
        removeEventListener: vi.fn(),
      };
      (window as unknown as { AudioContext: unknown }).AudioContext = class {
        constructor() {
          return interruptedCtx;
        }
      };
      const sInterrupted = new SoundEngine();
      sInterrupted.toggleAudio();
      expect(interruptedCtx.resume).toHaveBeenCalledTimes(1);
      interruptedCtx.state = 'interrupted' as unknown as AudioContextState;
      (stateChangeCb as (() => void) | null)?.();
      window.dispatchEvent(new Event('pointerdown'));
      expect(interruptedCtx.resume).toHaveBeenCalledTimes(2);
      sInterrupted.dispose();

      s2.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
