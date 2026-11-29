import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CinemaSetsBuilder } from '../graphics/sets/CinemaSetsBuilder';

describe('CinemaSetsBuilder smooth inter-act portal opacity ramp & disposal', () => {
  it('fades portal glow, veil, and shard materials smoothly from 0 at corridor entry boundary w = 0.04', () => {
    const builder = new CinemaSetsBuilder();
    const { root } = builder.buildChapterBackdrops();

    const gate0 = root.getObjectByName('InterActPortalGate_0') as THREE.Group;
    expect(gate0).toBeDefined();

    // Dwell at sp = 0.0: portal hidden
    builder.update(0, false, 0.0);
    expect(gate0.visible).toBe(false);

    // Exact corridor entry boundary (sp = 0.08 + 0.08 * u where w = 0.041 -> u ≈ 0.118 -> sp ≈ 0.08944)
    // At u = 0.118, w = 3*u^2 - 2*u^3 ≈ 0.0385 (still < 0.04); at u = 0.122, w ≈ 0.04103 (> 0.04)
    builder.update(0.1, false, 0.08 + 0.08 * 0.122);
    expect(gate0.visible).toBe(true);

    const rail = gate0.getObjectByName('SkybridgeHandrail_0_R') as THREE.Mesh;
    const glowMat = rail.material as THREE.MeshBasicMaterial;
    // Near w = 0.04 entry boundary, smoothstep fade keeps opacity very close to 0 (no 0.328 pop-in!)
    expect(glowMat.opacity).toBeLessThan(0.05);

    // Mid-corridor peak (sp = 0.12, w = 0.5, bell = 1.0): full illumination
    builder.update(0.5, false, 0.12);
    expect(gate0.visible).toBe(true);
    expect(glowMat.opacity).toBeCloseTo(0.87, 2);

    // Exits cleanly at Act 2 dwell (sp = 0.20)
    builder.update(1.0, false, 0.2);
    expect(gate0.visible).toBe(false);

    builder.dispose();
  });
});
