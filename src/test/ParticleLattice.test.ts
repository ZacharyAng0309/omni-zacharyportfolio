import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ParticleLattice } from '../graphics/core/ParticleLattice';

describe('ParticleLattice canonical progression, palette modulation & foreground AmbientActMotes', () => {
  it('preserves 1200 KineticWaveField & 30000 PersistentParticleLattice outer perimeter while modulating colors per act', () => {
    const scene = new THREE.Scene();
    const lattice = new ParticleLattice({ scene });

    const waveField = lattice.getKineticWaveField();
    const persistent = lattice.getPersistentLattice();
    const ambientMotes = lattice.getAmbientMotes();

    expect(waveField.count).toBe(1200);
    expect(waveField.name).toBe('KineticWaveField');
    expect(persistent.count).toBe(30000);
    expect(persistent.name).toBe('PersistentParticleLattice');
    expect(ambientMotes.name).toBe('AmbientActMotes');
    expect(ambientMotes.count).toBe(200);

    const waveMat = waveField.material as THREE.MeshBasicMaterial;
    const persistentMat = persistent.material as THREE.MeshBasicMaterial;

    // Stationary across Act 1 dwell (sp = 0.0 -> sp = 0.075): wave opacity stays 0.24 and lattice stays Act 1 tint
    lattice.update(0.016, 0.0, false, new THREE.Vector3(0, 0.4, 8.5), 0);
    expect(waveMat.opacity).toBeCloseTo(0.24, 4);
    const act1ColorHex = persistentMat.color.getHex();
    expect(ambientMotes.visible).toBe(false);

    lattice.update(0.016, 0.075, false, new THREE.Vector3(0, 0.4, 8.5), 0);
    expect(waveMat.opacity).toBeCloseTo(0.24, 4);
    expect(persistentMat.color.getHex()).toBe(act1ColorHex);

    // Mid-transition and Act 3 dwell: wave fades, lattice color shifts, AmbientActMotes appear
    lattice.update(0.016, 0.4, false, new THREE.Vector3(-1.35, 0.08, -30.4), 0.8);
    expect(waveMat.opacity).toBeLessThan(0.24);
    expect(persistentMat.color.getHex()).not.toBe(act1ColorHex);
    expect(persistentMat.opacity).toBeGreaterThan(0.24);
    expect(ambientMotes.visible).toBe(true);

    // Outer perimeter radius invariant (effR >= 5.75)
    const mat4 = new THREE.Matrix4();
    const posVec = new THREE.Vector3();
    let minEffR = Infinity;
    for (let i = 0; i < persistent.count; i += 50) {
      persistent.getMatrixAt(i, mat4);
      posVec.setFromMatrixPosition(mat4);
      const effR = Math.hypot(posVec.x, (posVec.y - 0.6) / 0.45);
      if (effR < minEffR) minEffR = effR;
    }
    expect(minEffR).toBeGreaterThanOrEqual(5.75);

    // resetToRest & dispose clean up cleanly
    lattice.resetToRest();
    expect(persistentMat.color.getHex()).toBe(0xe5d3b3);
    expect(persistentMat.opacity).toBeCloseTo(0.24, 4);
    expect(ambientMotes.visible).toBe(false);

    lattice.dispose();
    expect(scene.getObjectByName('AmbientActMotes')).toBeUndefined();
    expect(scene.getObjectByName('PersistentParticleLattice')).toBeUndefined();
  });
});
