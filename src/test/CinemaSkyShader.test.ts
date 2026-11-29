import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CINEMA_SKY_PALETTES, createCinemaSkyDome } from '../graphics/shaders/CinemaSkyShader';

describe('CinemaSkyShader canonical station progress synchronization', () => {
  it('locks Act 1 sky colors across dwell [0, 0.08] and interpolates across corridor [0.08, 0.16]', () => {
    const sky = createCinemaSkyDome();
    const camPos = new THREE.Vector3(0, 0.4, 8.5);
    const horizon = sky.material.uniforms['uHorizonColor']!.value as THREE.Color;
    const act1HorizonHex = CINEMA_SKY_PALETTES[0]!.horizon;
    const act2HorizonHex = CINEMA_SKY_PALETTES[1]!.horizon;

    // Stationary dwell end (0.079) remains exact Act 1 horizon color
    sky.update(0.079, camPos, 2.5, false);
    expect(horizon.getHex()).toBe(act1HorizonHex);
    expect(sky.mesh.position.distanceTo(camPos)).toBe(0);

    // Mid-corridor (0.12) blends between Act 1 and Act 2
    sky.update(0.12, camPos, 2.5, false);
    expect(horizon.getHex()).not.toBe(act1HorizonHex);
    expect(horizon.getHex()).not.toBe(act2HorizonHex);

    // Act 2 arrival (0.16..0.279) reaches exact Act 2 horizon color
    sky.update(0.2, camPos, 2.5, false);
    expect(horizon.getHex()).toBe(act2HorizonHex);

    // Reduced motion freezes uTime at 0
    sky.update(0.6, camPos, 12.3, true);
    expect(sky.material.uniforms['uTime']!.value).toBe(0);
    expect(horizon.getHex()).toBe(CINEMA_SKY_PALETTES[3]!.horizon);

    // Act 6 finale plateau (sp >= 0.96) locks cleanly to Act 6 palette
    sky.update(1.0, camPos, 5.0, false);
    expect(horizon.getHex()).toBe(CINEMA_SKY_PALETTES[5]!.horizon);

    sky.dispose();
  });
});
