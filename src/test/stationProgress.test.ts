import { describe, it, expect } from 'vitest';
import {
  getCanonicalStationProgress,
  getCorridorTransitState,
  isBackdropGroupVisible,
} from '../graphics/core/stationProgress';

describe('stationProgress canonical SSOT', () => {
  it('holds stationary plateaus during dwell intervals and clamps invalid inputs', () => {
    expect(getCanonicalStationProgress(0)).toEqual({ stIdx: 0, w: 0, camProgress: 0 });
    expect(getCanonicalStationProgress(0.079)).toEqual({ stIdx: 0, w: 0, camProgress: 0 });
    expect(getCanonicalStationProgress(0.2)).toEqual({ stIdx: 1, w: 0, camProgress: 0.2 });
    expect(getCanonicalStationProgress(0.4)).toEqual({ stIdx: 2, w: 0, camProgress: 0.4 });
    expect(getCanonicalStationProgress(0.6)).toEqual({ stIdx: 3, w: 0, camProgress: 0.6 });
    expect(getCanonicalStationProgress(0.8)).toEqual({ stIdx: 4, w: 0, camProgress: 0.8 });
    expect(getCanonicalStationProgress(0.96)).toEqual({ stIdx: 5, w: 0, camProgress: 1 });
    expect(getCanonicalStationProgress(1.0)).toEqual({ stIdx: 5, w: 0, camProgress: 1 });

    expect(getCanonicalStationProgress(-0.5)).toEqual({ stIdx: 0, w: 0, camProgress: 0 });
    expect(getCanonicalStationProgress(1.5)).toEqual({ stIdx: 5, w: 0, camProgress: 1 });
    expect(getCanonicalStationProgress(Number.NaN)).toEqual({ stIdx: 0, w: 0, camProgress: 0 });
    expect(getCanonicalStationProgress(Number.POSITIVE_INFINITY)).toEqual({
      stIdx: 0,
      w: 0,
      camProgress: 0,
    });
  });

  it('evaluates smoothstep transit corridors between dwells', () => {
    const midCorridor0 = getCanonicalStationProgress(0.12);
    expect(midCorridor0.stIdx).toBe(0);
    expect(midCorridor0.w).toBeCloseTo(0.5, 5);
    expect(midCorridor0.camProgress).toBeCloseTo(0.1, 5);

    const earlyCorridor = getCorridorTransitState(0.081);
    expect(earlyCorridor.isInCorridor).toBe(false);

    const activeCorridor = getCorridorTransitState(0.12);
    expect(activeCorridor.isInCorridor).toBe(true);
    expect(activeCorridor.corridorIndex).toBe(0);
    expect(activeCorridor.destActIndex).toBe(1);
    expect(activeCorridor.corridorBell).toBeCloseTo(1.0, 5);
  });

  it('aligns isBackdropGroupVisible upper bounds to 0.16 parity with Act1..5', () => {
    expect(isBackdropGroupVisible(0, 0.0)).toBe(true);
    expect(isBackdropGroupVisible(0, 0.16)).toBe(true);
    expect(isBackdropGroupVisible(0, 0.161)).toBe(false);

    expect(isBackdropGroupVisible(1, 0.08)).toBe(true);
    expect(isBackdropGroupVisible(1, 0.36)).toBe(true);
    expect(isBackdropGroupVisible(1, 0.361)).toBe(false);

    expect(isBackdropGroupVisible(2, 0.56)).toBe(true);
    expect(isBackdropGroupVisible(2, 0.561)).toBe(false);

    expect(isBackdropGroupVisible(3, 0.76)).toBe(true);
    expect(isBackdropGroupVisible(3, 0.761)).toBe(false);

    expect(isBackdropGroupVisible(4, 0.96)).toBe(true);
    expect(isBackdropGroupVisible(4, 0.961)).toBe(false);

    expect(isBackdropGroupVisible(5, 0.879)).toBe(false);
    expect(isBackdropGroupVisible(5, 0.88)).toBe(true);
    expect(isBackdropGroupVisible(5, 1.0)).toBe(true);
  });
});
