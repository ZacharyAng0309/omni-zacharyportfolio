import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CHAPTER_BACKDROP_ANCHORS, CinemaSetsBuilder } from '../graphics/sets/CinemaSetsBuilder';
import { getCanonicalStationProgress } from '../graphics/core/stationProgress';

const TRANSITION_ENDPOINTS: ReadonlyArray<{
  actIndex: number;
  dwellEnd: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
}> = [
  { actIndex: 0, dwellEnd: 0.08, ax: 1.35, ay: 0, az: 5.1, bx: 0.85, by: 0, bz: -17.6 },
  { actIndex: 1, dwellEnd: 0.28, ax: 0.85, ay: 0, az: -17.6, bx: 0.76, by: 0, bz: -35.6 },
  { actIndex: 2, dwellEnd: 0.48, ax: 0.76, ay: 0, az: -35.6, bx: 1.25, by: 0.15, bz: -55.8 },
  { actIndex: 3, dwellEnd: 0.68, ax: 1.25, ay: 0.15, az: -55.8, bx: 0.92, by: 0, bz: -74.6 },
  { actIndex: 4, dwellEnd: 0.88, ax: 0.92, ay: 0, az: -74.6, bx: 0.85, by: 0, bz: -94.2 },
];

function meshTrianglesIntersectBox(
  geo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4,
  box: THREE.Box3
): boolean {
  const posAttr = geo.getAttribute('position');
  if (!posAttr || posAttr.count < 3) return false;
  const idx = geo.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(posAttr.count / 3);
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const tri = new THREE.Triangle();
  const triBox = new THREE.Box3();

  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    vA.fromBufferAttribute(posAttr, i0).applyMatrix4(worldMatrix);
    vB.fromBufferAttribute(posAttr, i1).applyMatrix4(worldMatrix);
    vC.fromBufferAttribute(posAttr, i2).applyMatrix4(worldMatrix);
    triBox.makeEmpty().expandByPoint(vA).expandByPoint(vB).expandByPoint(vC);
    if (!box.intersectsBox(triBox)) continue;
    tri.set(vA, vB, vC);
    if (box.intersectsTriangle(tri)) return true;
  }
  return false;
}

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

  it('opens architectural departure gates monotonically across all 5 transitions and keeps them open for the trailing camera', () => {
    const builder = new CinemaSetsBuilder();
    const { root } = builder.buildChapterBackdrops();

    for (const tr of TRANSITION_ENDPOINTS) {
      // Closed while stationary at the Act dwell anchor
      const dwellSp = tr.actIndex * 0.2;
      expect(builder.computeDepartureGateOpen(tr.actIndex, dwellSp, false)).toBe(0);
      expect(builder.computeDepartureGateOpen(tr.actIndex, dwellSp, true)).toBe(0);

      // Fully open by mid-corridor (w = 0.5) and remains open at corridor tail (w ≈ 0.99) and next act dwell
      const midSp = tr.dwellEnd + 0.04;
      const tailSp = tr.dwellEnd + 0.079;
      const nextActSp = Math.min(1, (tr.actIndex + 1) * 0.2);
      expect(builder.computeDepartureGateOpen(tr.actIndex, midSp, false)).toBe(1);
      expect(builder.computeDepartureGateOpen(tr.actIndex, tailSp, false)).toBe(1);
      expect(builder.computeDepartureGateOpen(tr.actIndex, nextActSp, false)).toBe(1);
      expect(builder.computeDepartureGateOpen(tr.actIndex, midSp, true)).toBe(1);
    }

    // Verify Act 3 keynote screen hoists & hides, Act 4 sunrise fades & hides, Act 5 reactor core hoists & manifold retracts
    const keynoteScreen = root.getObjectByName('ArenaKeynoteBackdropFrame') as THREE.Mesh;
    const sunriseGroup = root.getObjectByName('Act4SunriseHorizonGroup') as THREE.Group;
    const reactorHoist = root.getObjectByName('Act5ReactorCoreHoist') as THREE.Group;
    const reactorManifold = root.getObjectByName('ReactorBaseManifold') as THREE.Mesh;

    builder.update(0.5, false, 0.4);
    expect(keynoteScreen.visible).toBe(true);
    builder.update(0.5, false, 0.52);
    expect(keynoteScreen.visible).toBe(false);
    expect(keynoteScreen.position.y).toBeGreaterThan(3.5);

    builder.update(0.5, false, 0.6);
    expect(sunriseGroup.visible).toBe(true);
    builder.update(0.5, false, 0.74);
    expect(sunriseGroup.visible).toBe(false);

    builder.update(0.5, false, 0.8);
    expect(reactorHoist.position.y).toBeCloseTo(0, 3);
    expect(reactorManifold.position.y).toBeCloseTo(-1.45 + 0.325, 3);
    builder.update(0.5, false, 0.92);
    expect(reactorHoist.position.y).toBeCloseTo(4.8, 2);
    expect(reactorManifold.position.y).toBeCloseTo(-1.45 + 0.325 - 0.85, 2);

    builder.dispose();
  });

  it('guarantees zero solid backdrop triangle intersections with the companion walking envelope across all 5 transitions', () => {
    const builder = new CinemaSetsBuilder();
    const { root, chapterGroups } = builder.buildChapterBackdrops();

    const instanceMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();
    const localBox = new THREE.Box3();
    const worldBox = new THREE.Box3();
    const torsoBox = new THREE.Box3();
    const collisions: string[] = [];

    for (const tr of TRANSITION_ENDPOINTS) {
      const grp = chapterGroups[tr.actIndex]!;
      const floorY = CHAPTER_BACKDROP_ANCHORS[tr.actIndex]!.floorY;
      grp.visible = true;

      for (let step = 1; step <= 19; step++) {
        const u = step / 20;
        const sp = tr.dwellEnd + 0.08 * u;
        const { w } = getCanonicalStationProgress(sp);
        builder.update(0.5, false, sp);
        root.updateMatrixWorld(true);

        const cx = THREE.MathUtils.lerp(tr.ax, tr.bx, w);
        const cy = THREE.MathUtils.lerp(tr.ay, tr.by, w);
        const cz = THREE.MathUtils.lerp(tr.az, tr.bz, w);
        const baseY = -1.45 + cy;
        torsoBox.min.set(cx - 0.42, baseY + 0.14, cz - 0.28);
        torsoBox.max.set(cx + 0.42, baseY + 1.68, cz + 0.28);

        grp.traverse((obj) => {
          if (!obj.visible) return;
          // Respect parent visibility inside the group
          let cur: THREE.Object3D | null = obj;
          while (cur && cur !== grp) {
            if (!cur.visible) return;
            cur = cur.parent;
          }

          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          // Skip purely atmospheric depthWrite=false light shafts/veils/clouds
          if (mat && mat.depthWrite === false) return;

          if (!mesh.geometry.boundingBox) {
            mesh.geometry.computeBoundingBox();
          }
          const geoBox = mesh.geometry.boundingBox;
          if (!geoBox) return;

          if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
            const inst = mesh as THREE.InstancedMesh;
            for (let idx = 0; idx < inst.count; idx++) {
              inst.getMatrixAt(idx, instanceMat);
              worldMat.multiplyMatrices(inst.matrixWorld, instanceMat);
              worldBox.copy(geoBox).applyMatrix4(worldMat);
              if (worldBox.max.y <= floorY + 0.12) continue;
              if (!torsoBox.intersectsBox(worldBox)) continue;
              if (meshTrianglesIntersectBox(inst.geometry, worldMat, torsoBox)) {
                collisions.push(
                  `Act${tr.actIndex + 1}->${tr.actIndex + 2} u=${u.toFixed(2)} ${inst.name}[${idx}] at (${cx.toFixed(2)}, ${cz.toFixed(2)})`
                );
                if (collisions.length >= 6) return;
              }
            }
          } else {
            localBox.copy(geoBox);
            worldBox.copy(localBox).applyMatrix4(mesh.matrixWorld);
            if (worldBox.max.y <= floorY + 0.12) return;
            if (!torsoBox.intersectsBox(worldBox)) return;
            if (meshTrianglesIntersectBox(mesh.geometry, mesh.matrixWorld, torsoBox)) {
              collisions.push(
                `Act${tr.actIndex + 1}->${tr.actIndex + 2} u=${u.toFixed(2)} ${mesh.name || 'unnamed'} at (${cx.toFixed(2)}, ${cz.toFixed(2)})`
              );
            }
          }
        });
        if (collisions.length >= 6) break;
      }
      if (collisions.length >= 6) break;
    }

    expect(
      collisions,
      `Solid backdrop geometry collided with companion path: ${collisions.join('; ')}`
    ).toEqual([]);

    builder.dispose();
  });

  it('restores Act 4 sunrise rings under isReducedMotion backward scroll, offsets Act 1 monoliths cleanly, fades Act 3 cones / Act 5 busbars, and clears Act 4 ridges for Skybridge arches', () => {
    const builder = new CinemaSetsBuilder();
    const { root, chapterGroups } = builder.buildChapterBackdrops();

    // 1. Act 4 -> 5 -> 4 under isReducedMotion = true must restore ring opacity
    const innerHalo = root.getObjectByName('AlpineSunriseInnerHaloRing') as THREE.Mesh;
    const corona = root.getObjectByName('AlpineSunriseCoronaRing') as THREE.Mesh;
    const innerMat = innerHalo.material as THREE.MeshBasicMaterial;
    const coronaMat = corona.material as THREE.MeshBasicMaterial;
    builder.update(0.5, true, 0.8); // past Act 4 -> opacity zeroes
    expect(innerMat.opacity).toBe(0);
    expect(coronaMat.opacity).toBe(0);
    builder.update(0.5, true, 0.6); // return to Act 4
    expect(innerMat.opacity).toBeGreaterThan(0.3);
    expect(coronaMat.opacity).toBeGreaterThan(0.3);

    // 2. Act 1 parting monolith blades offset radially (> 7.7m from apse center) at open1 = 1
    builder.update(0.5, false, 0.14);
    const apseMonoliths = root.getObjectByName('AtelierApseMonoliths') as THREE.InstancedMesh;
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    apseMonoliths.getMatrixAt(5, m4);
    pos.setFromMatrixPosition(m4);
    expect(Math.hypot(pos.x - 0.42, pos.z - -0.1)).toBeGreaterThan(7.7);

    // 3. Act 3 spotlight cones hide at open3 = 1; Act 5 busbars hide & deep ribs expand at open5 = 1
    builder.update(0.5, false, 0.54);
    const cones = root.getObjectByName('ArenaSpotlightCones') as THREE.InstancedMesh;
    expect(cones.visible).toBe(false);

    builder.update(0.5, false, 0.94);
    const busbars = root.getObjectByName('ReactorFloorBusbars') as THREE.Group;
    const deepRib = root.getObjectByName('ReactorBulkheadRib_3') as THREE.Mesh;
    expect(busbars.visible).toBe(false);
    expect(deepRib.scale.x).toBeGreaterThan(1.4);

    // 4. Act 4 FarAlpineRidge meshes clear the full Skybridge arch envelope ([-2.6, +3.4] around bridge centerline)
    const act4Group = chapterGroups[3]!;
    root.updateMatrixWorld(true);
    const archEnvelope = new THREE.Box3(
      new THREE.Vector3(1.08 - 2.6, -1.4, -71.0),
      new THREE.Vector3(1.08 + 2.6, 2.2, -55.8)
    );
    for (const ridgeName of [
      'FarAlpineRidge_Near_L',
      'FarAlpineRidge_Near_R',
      'FarAlpineRidge_Distant_L',
      'FarAlpineRidge_Distant_R',
    ]) {
      const ridge = act4Group.getObjectByName(ridgeName) as THREE.Mesh;
      expect(meshTrianglesIntersectBox(ridge.geometry, ridge.matrixWorld, archEnvelope)).toBe(false);
    }

    builder.dispose();
  });
});
