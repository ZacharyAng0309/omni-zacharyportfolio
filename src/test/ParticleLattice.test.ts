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

  it('animates Act 6 lattice slice [25000..29999] with warpStretchZ > 1 and culls KineticWaveField outside Act 1 (REF-11)', () => {
    const scene = new THREE.Scene();
    const lattice = new ParticleLattice({ scene });

    const waveField = lattice.getKineticWaveField();
    const persistent = lattice.getPersistentLattice();
    const waveMat = waveField.material as THREE.MeshBasicMaterial;
    const persistentMat = persistent.material as THREE.MeshBasicMaterial;

    // 1. At sp = 1.0 with scrollVelocity = 1.0 and normal motion, Act 6 color + Act 6 slice [25000..29999] warp along Z
    lattice.update(0.016, 1.0, false, new THREE.Vector3(-0.22, -0.1, -89.2), 1.0);
    expect(persistentMat.color.getHex()).not.toBe(0xe5d3b3);
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    let maxAct6ScaleZ = 0;
    for (let i = 25000; i < 25900; i++) {
      persistent.getMatrixAt(i, mat4);
      mat4.decompose(pos, quat, scale);
      if (scale.z > maxAct6ScaleZ) maxAct6ScaleZ = scale.z;
    }
    expect(maxAct6ScaleZ).toBeGreaterThan(1.05);

    // At rest (scrollVelocity = 0) at sp = 1.0, Act 6 color settles strictly to 0x5eead4
    for (let i = 0; i < 60; i++) {
      lattice.update(0.05, 1.0, false, new THREE.Vector3(-0.22, -0.1, -89.2), 0);
    }
    expect(persistentMat.color.getHex()).toBe(0x5eead4);

    // 2. KineticWaveField is culled (visible === false) at sp >= 0.25 under both normal and reduced motion
    lattice.update(0.016, 0.25, false, new THREE.Vector3(0, 0, -20), 0);
    expect(waveField.visible).toBe(false);
    expect(waveMat.opacity).toBe(0);

    lattice.resetToRest();
    expect(waveField.visible).toBe(true);
    expect(waveMat.opacity).toBeCloseTo(0.24, 4);

    lattice.update(0.016, 0.25, true, new THREE.Vector3(0, 0, -20), 0);
    expect(waveField.visible).toBe(false);
    expect(waveMat.opacity).toBe(0);

    // 3. Non-finite or negative delta must never poison warpSmoothed, waveField, or lattice matrices
    lattice.update(Number.NaN, 0.5, false, undefined, 0.5);
    lattice.update(Number.POSITIVE_INFINITY, 0.5, false, undefined, 0.5);
    lattice.update(-0.5, 0.5, false, undefined, 0.5);
    lattice.update(0.016, 0.5, false, undefined, 0.5);
    expect(Number.isFinite(lattice.getWarpFactor())).toBe(true);
    persistent.getMatrixAt(10000, mat4);
    expect(mat4.elements.every(Number.isFinite)).toBe(true);
    lattice.getAmbientMotes().getMatrixAt(0, mat4);
    expect(mat4.elements.every(Number.isFinite)).toBe(true);

    lattice.dispose();
  });
});
