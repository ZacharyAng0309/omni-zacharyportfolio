import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CameraRig } from '../graphics/core/CameraRig';

describe('CameraRig responsive FOV, transit boost & reduced-motion determinism', () => {
  it('synchronizes camera.fov immediately inside resize() across portrait and desktop viewports', () => {
    const rig = new CameraRig({ width: 1280, height: 800, baseFov: 46 });
    expect(rig.getCurrentFov()).toBe(46);

    rig.resize(375, 812);
    const portraitFov = rig.getCurrentFov();
    expect(portraitFov).toBeGreaterThan(46);
    expect(portraitFov).toBeLessThanOrEqual(68);
    expect(portraitFov).toBeCloseTo(rig.getResponsiveBaseFov(), 4);

    rig.resize(1280, 800);
    expect(rig.getCurrentFov()).toBe(46);
  });

  it('updates focusTarget FOV on resize() for both portrait and landscape', () => {
    const rig = new CameraRig({ width: 1280, height: 800, baseFov: 46 });
    rig.setFocusTarget({
      actIndex: 1,
      subTargetId: 'vol-3',
      camPos: new THREE.Vector3(1.5, 0.2, -14.5),
      lookAt: new THREE.Vector3(1.2, 0.0, -18.0),
      fov: 38,
    });

    rig.resize(1280, 800);
    expect(rig.getCurrentFov()).toBe(38);

    rig.resize(375, 812);
    expect(rig.getCurrentFov()).toBeGreaterThan(38);
    expect(rig.getCurrentFov()).toBeLessThanOrEqual(62);

    rig.clearFocusTarget();
    rig.resize(1280, 800);
    expect(rig.getCurrentFov()).toBe(46);
  });

  it('keeps stationary desktop FOV strictly 46, boosts smoothly in transit, and suppresses under reduced motion', () => {
    const rig = new CameraRig({ width: 1024, height: 768, baseFov: 46 });
    rig.update(0.016, false);
    expect(rig.getCurrentFov()).toBe(46);

    rig.updateScroll(0.5);
    rig.update(0.016, false);
    expect(rig.getScrollVelocity()).toBeGreaterThan(0);
    expect(rig.getCurrentFov()).toBeGreaterThan(46);
    expect(rig.getCurrentFov()).toBeLessThanOrEqual(56);

    for (let i = 0; i < 25; i++) {
      rig.update(0.016, false);
    }
    expect(rig.getScrollVelocity()).toBe(0);
    expect(rig.getCurrentFov()).toBeCloseTo(46, 2);

    // Reduced motion locks FOV, bank roll, parallax, and steadicam float deterministically
    const reducedRig = new CameraRig({ width: 1024, height: 768, baseFov: 46 });
    reducedRig.updateParallax(0.8, -0.6);
    reducedRig.updateScroll(0.8);
    reducedRig.update(0.016, true);
    expect(reducedRig.getCurrentFov()).toBe(46);
    expect(reducedRig.getBankRoll()).toBe(0);
    const posA = reducedRig.getCamera().position.clone();
    reducedRig.update(0.016, true);
    expect(reducedRig.getCamera().position.distanceTo(posA)).toBe(0);
  });

  it('guards zero, negative, and non-finite dimensions in constructor and resize() to keep aspect and projectionMatrix finite', () => {
    const badCtorRig = new CameraRig({ width: 0, height: -50, baseFov: 46 });
    expect(Number.isFinite(badCtorRig.getCamera().aspect)).toBe(true);
    expect(badCtorRig.getCamera().aspect).toBeGreaterThan(0);
    expect(badCtorRig.getCamera().projectionMatrix.elements.every(Number.isFinite)).toBe(true);

    const rig = new CameraRig({ width: 1280, height: 800, baseFov: 46 });

    rig.resize(0, 0);
    rig.update(0.016, false);
    expect(Number.isFinite(rig.getCamera().aspect)).toBe(true);
    expect(rig.getCamera().aspect).toBeGreaterThan(0);
    expect(rig.getCamera().projectionMatrix.elements.every(Number.isFinite)).toBe(true);
    expect(rig.getCamera().projectionMatrixInverse.elements.every(Number.isFinite)).toBe(true);

    rig.resize(-100, 800);
    rig.update(0.016, false);
    expect(Number.isFinite(rig.getCamera().aspect)).toBe(true);
    expect(rig.getCamera().aspect).toBeGreaterThan(0);
    expect(rig.getCamera().projectionMatrix.elements.every(Number.isFinite)).toBe(true);

    rig.resize(Number.NaN, Number.NaN);
    rig.update(0.016, false);
    expect(Number.isFinite(rig.getCamera().aspect)).toBe(true);
    expect(rig.getCamera().aspect).toBeGreaterThan(0);
    expect(rig.getCamera().projectionMatrix.elements.every(Number.isFinite)).toBe(true);
  });

  it('centers portrait focusTarget lookAt.x toward anchorX on off-center sub-targets (REF-13)', () => {
    const rig = new CameraRig({ width: 375, height: 812, baseFov: 46 });
    rig.setFocusTarget({
      actIndex: 3,
      subTargetId: 'star-press',
      camPos: new THREE.Vector3(2.85, 0.28, -51.6),
      lookAt: new THREE.Vector3(2.98, 0.16, -55.8),
      anchorX: 2.35,
      fov: 38,
    });
    rig.update(0.016, true);
    expect(rig.getCurrentLookAt().x).toBeGreaterThan(2.30);
    expect(rig.getCurrentLookAt().x).toBeLessThan(2.55);
  });
});
