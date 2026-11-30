import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as THREE from 'three';

const glbSceneMap = new Map<string, THREE.Group>();
const deferredGlbCallbacks: Array<{ url: string; onLoad: (gltf: { scene: THREE.Group }) => void }> = [];
let deferGlbLoads = false;

vi.mock('../graphics/core/gltfLoader', async () => {
  const actual = await vi.importActual<typeof import('../graphics/core/gltfLoader')>(
    '../graphics/core/gltfLoader'
  );
  return {
    ...actual,
    createGltfLoader: vi.fn(async () => ({
      load: (url: string, onLoad: (gltf: { scene: THREE.Group }) => void) => {
        if (deferGlbLoads) {
          deferredGlbCallbacks.push({ url, onLoad });
          return;
        }
        for (const [key, scene] of glbSceneMap.entries()) {
          if (url.includes(key)) {
            onLoad({ scene });
            return;
          }
        }
      },
    })),
  };
});

import { Act1StrategicCore } from '../graphics/acts/Act1StrategicCore';
import { Act2Academy } from '../graphics/acts/Act2Academy';
import { Act3Crucible } from '../graphics/acts/Act3Crucible';
import { Act4Summit } from '../graphics/acts/Act4Summit';
import { Act5Frontier } from '../graphics/acts/Act5Frontier';
import { Act6HorizonGateway } from '../graphics/acts/Act6HorizonGateway';

function buildMockAct2Glb(): THREE.Group {
  const root = new THREE.Group();
  for (let i = 1; i <= 4; i++) {
    const mat = new THREE.MeshStandardMaterial({ name: `M_Prop_Book_Vol${i}`, color: 0x222222 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.2), mat);
    mesh.name = `Prop_Book_Vol${i}`;
    root.add(mesh);
  }
  return root;
}

function buildMockAct4Glb(): {
  root: THREE.Group;
  sharedGoldMat: THREE.MeshStandardMaterial;
  islandMesh: THREE.Mesh;
} {
  const root = new THREE.Group();
  const sharedGoldMat = new THREE.MeshStandardMaterial({
    name: 'M_24K_Hilti_Gold',
    color: 0xffd700,
    emissive: 0x000000,
    emissiveIntensity: 0.1,
  });
  const sharedCrimsonMat = new THREE.MeshStandardMaterial({
    name: 'M_Hilti_Crimson',
    color: 0xdc2626,
    emissive: 0x000000,
    emissiveIntensity: 0.1,
  });

  const schaan = new THREE.Group();
  schaan.name = 'Prop_Beacon_Schaan';
  schaan.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), sharedCrimsonMat));

  const trophy = new THREE.Group();
  trophy.name = 'Prop_Trophy_Hilti24k';
  trophy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.4), sharedGoldMat));

  const press = new THREE.Group();
  press.name = 'Prop_Star_PressFrame';
  press.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), sharedGoldMat));

  const islandMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.2), sharedGoldMat);
  islandMesh.name = 'SM_Island_Act4';

  root.add(schaan, trophy, press, islandMesh);
  return { root, sharedGoldMat, islandMesh };
}

function buildMockAct5Glb(): {
  root: THREE.Group;
  sharedOrangeMat: THREE.MeshStandardMaterial;
  islandMesh: THREE.Mesh;
} {
  const root = new THREE.Group();
  const sharedOrangeMat = new THREE.MeshStandardMaterial({
    name: 'M_International_Orange',
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.25,
  });

  const t1 = new THREE.Group();
  t1.name = 'Prop_Core_Hireti_T1';
  t1.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), sharedOrangeMat));

  const t2 = new THREE.Group();
  t2.name = 'Prop_Core_Hireti_T2';
  t2.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), sharedOrangeMat));

  const t3 = new THREE.Group();
  t3.name = 'Prop_Core_Hireti_T3';
  t3.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), sharedOrangeMat));

  const islandMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.2), sharedOrangeMat);
  islandMesh.name = 'SM_Island_Act5';

  root.add(t1, t2, t3, islandMesh);
  return { root, sharedOrangeMat, islandMesh };
}

function buildMockAct6Glb(): {
  root: THREE.Group;
  sharedBronzeMat: THREE.MeshStandardMaterial;
  islandMesh: THREE.Mesh;
} {
  const root = new THREE.Group();
  const sharedBronzeMat = new THREE.MeshStandardMaterial({
    name: 'M_Champagne_Pearl_Bronze',
    color: 0xc8a97e,
    emissive: 0x000000,
    emissiveIntensity: 0.25,
  });

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.05), sharedBronzeMat);
  innerRing.name = 'SM_Portal_InnerRing';

  const dispatch = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5), sharedBronzeMat);
  dispatch.name = 'Prop_Beacon_Dispatch';

  const islandMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.2), sharedBronzeMat);
  islandMesh.name = 'SM_Island_Act6';

  root.add(innerRing, dispatch, islandMesh);
  return { root, sharedBronzeMat, islandMesh };
}

describe('Act1..Act6 interactive props, GLB material isolation & hover cues', () => {
  beforeEach(() => {
    glbSceneMap.clear();
  });

  it('Act1StrategicCore tags procedural tiers, aligns sculpture coaxially with companion clearance, and responds deterministically to setHoveredProp', async () => {
    const mockAct1Glb = new THREE.Group();
    for (const n of [
      'Prop_Blueprint_Tier1',
      'Prop_Blueprint_Tier2',
      'Prop_Blueprint_Tier3',
      'SM_Core_Nucleus',
      'SM_Core_Filament',
      'SM_Gyro_Gimbal_Outer',
      'SM_Gyro_Gimbal_Inner',
      'SM_Atelier_Pedestal',
      'SM_Island_Act1',
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial({ name: `M_${n}` }));
      m.name = n;
      m.position.set(-0.55, 0.5, -0.10);
      mockAct1Glb.add(m);
    }
    glbSceneMap.set('act1_studio.glb', mockAct1Glb);

    const avatarRig = new THREE.Group();
    const materialsList: THREE.Material[] = [];
    const act1 = new Act1StrategicCore({ avatarRig, materialsList });
    await act1.loadStudioGLB();

    const studioGroup = act1.getStudioGroup();
    const glbRoot = studioGroup.getObjectByName('Act1StudioGLB')!;
    const pedestal = glbRoot.getObjectByName('SM_Atelier_Pedestal')!;
    const sculpturePivot = glbRoot.getObjectByName('AtelierSculpturePivot')!;
    const guides = studioGroup.getObjectByName('BlueprintExplodeGuides')!;
    expect(glbRoot.position.x + pedestal.position.x).toBeCloseTo(-1.29, 3);
    expect(glbRoot.position.x + sculpturePivot.position.x).toBeCloseTo(-1.29, 3);
    expect(guides.position.x).toBeCloseTo(-1.29, 3);

    expect(act1.getEngineTier1().userData.subTargetId).toBe('strategy-table');
    expect(act1.getEngineTier2().userData.subTargetId).toBe('strategy-table');
    expect(act1.getEngineTier3().userData.subTargetId).toBe('optical-core');

    const dossier = act1.getExecutiveDossierMonolith()!;
    act1.setHoveredProp('executive-dossier');
    act1.setHoveredProp('executive-dossier'); // idempotent
    act1.update(0.016, true, 0.0);
    expect(dossier.scale.x).toBeCloseTo(1.04, 3);

    act1.setHoveredProp(null);
    act1.update(0.016, true, 0.0);
    expect(dossier.scale.x).toBeCloseTo(1.0, 3);

    act1.dispose();
  });

  it('Act2Academy cycles volumes, tints citation rings, and keeps rings rotating with GLB loaded', async () => {
    glbSceneMap.set('act2_academy.glb', buildMockAct2Glb());
    const scene = new THREE.Scene();
    const materialsList: THREE.Material[] = [];
    const act2 = new Act2Academy({ scene, materialsList });

    await act2.loadAcademyGLB();
    expect(act2.isModelLoaded()).toBe(true);
    expect(act2.getSelectedVolumeId()).toBe('vol-3');

    // Cycle vol-3 -> vol-4 -> vol-1 -> vol-2 -> vol-3
    expect(act2.cycleVolume()).toBe('vol-4');
    expect(act2.cycleVolume()).toBe('vol-1');
    expect(act2.cycleVolume()).toBe('vol-2');
    expect(act2.cycleVolume()).toBe('vol-3');

    const outerRing = act2.getAcademyGroup().getObjectByName('CitationAstrolabeOuter') as THREE.Mesh;
    const innerRing = act2.getAcademyGroup().getObjectByName('CitationAstrolabeInner') as THREE.Mesh;
    const ringMat = outerRing.material as THREE.MeshBasicMaterial;

    act2.selectVolume('vol-2');
    expect(ringMat.color.getHex()).toBe(0x10b981);

    const rotBefore = outerRing.rotation.z;
    act2.update(0.05, false);
    expect(outerRing.rotation.z).toBeGreaterThan(rotBefore);

    act2.update(0.05, true);
    expect(outerRing.rotation.z).toBeCloseTo(0.22, 4);
    expect(innerRing.rotation.z).toBeCloseTo(-0.22, 4);

    // Hovering vol-1 boosts only vol-1 without affecting vol-2
    act2.setHoveredProp('vol-1');
    act2.update(0.05, true);
    const vol1 = act2.getInteractiveVolumes().get('vol-1')!;
    const vol2 = act2.getInteractiveVolumes().get('vol-2')!;
    expect(vol1.position.z).toBeGreaterThan(vol1.userData.baseZ as number);
    expect(vol2.position.z).toBeCloseTo((vol2.userData.baseZ as number) + 0.18, 4);

    act2.dispose();
  });

  it('Act3Crucible isolates badge/tensor hover highlights cleanly', () => {
    const scene = new THREE.Scene();
    const materialsList: THREE.Material[] = [];
    const act3 = new Act3Crucible({ scene, materialsList });

    act3.selectCategory('product-ba');
    expect(act3.getSelectedCategoryId()).toBe('product-ba');

    const tensor = act3.getCrucibleGroup().getObjectByName('CrucibleTensorNucleus')!;
    act3.setHoveredProp('global-wins');
    act3.update(0.016, true);
    expect(tensor.scale.x).toBeCloseTo(1.08, 3);

    act3.setHoveredProp(null);
    act3.update(0.016, true);
    expect(tensor.scale.x).toBeCloseTo(1.0, 3);

    act3.dispose();
  });

  it('Act4Summit supports triggerSummitPulse, isSummitPulsing, and GLB-isolated waypoint highlights', async () => {
    const { root, sharedGoldMat, islandMesh } = buildMockAct4Glb();
    glbSceneMap.set('act4_summit.glb', root);
    const scene = new THREE.Scene();
    const materialsList: THREE.Material[] = [];
    const act4 = new Act4Summit({ scene, materialsList });

    await act4.loadSummitGLB();
    expect(act4.isSummitPulsing()).toBe(false);

    act4.triggerSummitPulse(1.5);
    expect(act4.isSummitPulsing()).toBe(true);
    expect(act4.getSummitBeaconLight().intensity).toBeGreaterThan(3.0);

    const crown = act4.getSummitGroup().getObjectByName('TrophyVictoryCrown')!;
    expect(crown.scale.x).toBeGreaterThan(1.1);

    // Advance past duration
    for (let i = 0; i < 20; i++) {
      act4.update(0.1, false);
    }
    expect(act4.isSummitPulsing()).toBe(false);

    // Select waypoint highlights Prop_Beacon_Schaan without mutating SM_Island_Act4's shared material
    act4.selectWaypoint('schaan-hq');
    expect(act4.getSelectedWaypointId()).toBe('schaan-hq');
    const schaanHolo = act4.getSummitGroup().getObjectByName('SchaanPitchHolo')!;
    expect(schaanHolo.scale.x).toBeCloseTo(1.08, 3);
    expect((islandMesh.material as THREE.MeshStandardMaterial).emissiveIntensity).toBeCloseTo(0.1, 4);
    expect(sharedGoldMat.emissiveIntensity).toBeCloseTo(0.1, 4);

    act4.setHoveredProp('star-press');
    act4.update(0.016, true);
    const starPaper = act4.getSummitGroup().getObjectByName('StarPressPaperMesh') as THREE.Mesh;
    expect((starPaper.material as THREE.MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(0.1);

    act4.setHoveredProp(null);

    // Guard non-positive / NaN pulse durations so beacon light intensity is never stranded at 5.5
    const initialIntensity = act4.getSummitBeaconLight().intensity;
    act4.triggerSummitPulse(0);
    expect(act4.isSummitPulsing()).toBe(false);
    act4.update(0.016, true);
    expect(act4.getSummitBeaconLight().intensity).toBe(initialIntensity);

    act4.triggerSummitPulse(Number.NaN);
    expect(act4.isSummitPulsing()).toBe(false);
    act4.update(0.016, false);
    expect(act4.getSummitBeaconLight().intensity).toBe(initialIntensity);

    act4.dispose();
  });

  it('Act5Frontier isolates per-tier GLB and monitor selection including selectCore(null) and hireti alias', async () => {
    const { root, sharedOrangeMat, islandMesh } = buildMockAct5Glb();
    glbSceneMap.set('act5_frontier.glb', root);
    const scene = new THREE.Scene();
    const materialsList: THREE.Material[] = [];
    const act5 = new Act5Frontier({ scene, materialsList });

    await act5.loadFrontierGLB();

    act5.selectCore('privacy-first-ai-work-tracker');
    const t1Mesh = root.getObjectByName('Prop_Core_Hireti_T1')!.children[0] as THREE.Mesh;
    const t2Mesh = root.getObjectByName('Prop_Core_Hireti_T2')!.children[0] as THREE.Mesh;
    const t3Mesh = root.getObjectByName('Prop_Core_Hireti_T3')!.children[0] as THREE.Mesh;

    const t1Mat = t1Mesh.material as THREE.MeshStandardMaterial;
    const t2Mat = t2Mesh.material as THREE.MeshStandardMaterial;
    const t3Mat = t3Mesh.material as THREE.MeshStandardMaterial;

    expect(t2Mat.emissive.getHex()).toBe(0x00f2fe);
    expect(t2Mat.emissiveIntensity).toBeCloseTo(1.25, 3);
    expect(t1Mat.emissiveIntensity).toBeCloseTo(0.25, 3);
    expect(t3Mat.emissiveIntensity).toBeCloseTo(0.25, 3);
    expect((islandMesh.material as THREE.MeshStandardMaterial)).toBe(sharedOrangeMat);
    expect(sharedOrangeMat.emissiveIntensity).toBeCloseTo(0.25, 3);

    // Clear selection cleanly
    act5.selectCore(null);
    expect(act5.getSelectedCoreSlug()).toBe('');
    expect(t2Mat.emissiveIntensity).toBeCloseTo(0.25, 3);

    // Hover via 'hireti' alias isolates FrontierHoloMonitor_0 and T1
    act5.setHoveredProp('hireti');
    act5.update(0.016, true);
    const mon0 = act5.getFrontierGroup().getObjectByName('FrontierHoloMonitor_0')!;
    const mon1 = act5.getFrontierGroup().getObjectByName('FrontierHoloMonitor_1')!;
    expect(mon0.scale.x).toBeCloseTo(1.07, 3);
    expect(mon1.scale.x).toBeCloseTo(1.0, 3);

    // Non-tier colorMap slugs preserve their accent color across subsequent update() frames
    act5.setHoveredProp(null);
    act5.selectCore('petronas-pies-energy-ai');
    expect(t1Mat.emissive.getHex()).toBe(0xfbbf24);
    act5.update(0.016, true, 0.8);
    expect(t1Mat.emissive.getHex()).toBe(0xfbbf24);
    expect(t2Mat.emissive.getHex()).toBe(0xfbbf24);
    act5.update(0.016, false, 0.8);
    expect(t1Mat.emissive.getHex()).toBe(0xfbbf24);

    act5.selectCore('omni-workstation');
    act5.update(0.016, false, 0.8);
    expect(t1Mat.emissive.getHex()).toBe(0x8b5cf6);

    act5.dispose();
  });

  it('Act6HorizonGateway isolates SM_Portal_InnerRing & Prop_Beacon_Dispatch from SM_Island_Act6', async () => {
    const { root, sharedBronzeMat, islandMesh } = buildMockAct6Glb();
    glbSceneMap.set('act6_horizon.glb', root);
    const scene = new THREE.Scene();
    const materialsList: THREE.Material[] = [];
    const act6 = new Act6HorizonGateway({ scene, materialsList });

    await act6.loadHorizonGLB();

    act6.selectLens('crypto-quant', '#f59e0b');
    expect(act6.getSelectedLensId()).toBe('crypto-quant');
    expect(act6.getBeaconLight().color.getHex()).toBe(0xf59e0b);

    const innerRing = root.getObjectByName('SM_Portal_InnerRing') as THREE.Mesh;
    expect((innerRing.material as THREE.MeshStandardMaterial).emissive.getHex()).toBe(0xf59e0b);
    // SM_Island_Act6 material stays completely untouched
    expect((islandMesh.material as THREE.MeshStandardMaterial).emissive.getHex()).toBe(0x000000);
    expect(sharedBronzeMat.emissive.getHex()).toBe(0x000000);

    // Hover direct-dispatch highlights reticle without tinting SM_Island_Act6
    act6.setHoveredProp('direct-dispatch');
    act6.update(0.016, true);
    const reticle = act6.getHorizonGroup().getObjectByName('HorizonDispatchReticle')!;
    expect(reticle.scale.x).toBeCloseTo(1.1, 3);

    // Non-reduced-motion hover & unhover cleanly resets Prop_Beacon_Dispatch emissive hex to 0x000000
    const dispatchBeacon = root.getObjectByName('Prop_Beacon_Dispatch') as THREE.Mesh;
    const dispatchMat = dispatchBeacon.material as THREE.MeshStandardMaterial;
    act6.setHoveredProp('direct-dispatch');
    act6.update(0.016, false);
    expect(dispatchMat.emissive.getHex()).toBe(0x00f2fe);

    act6.setHoveredProp(null);
    act6.update(0.016, false);
    expect(dispatchMat.emissive.getHex()).toBe(0x000000);

    act6.dispose();
  });

  it('disposes deferred async GLB scenes via disposeVRAM when Acts 1..6 are disposed before load resolves (REF-12)', async () => {
    deferGlbLoads = true;
    deferredGlbCallbacks.length = 0;

    const createSpiedGlbScene = () => {
      const group = new THREE.Group();
      const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
      const tex = new THREE.Texture();
      const mat = new THREE.MeshStandardMaterial({ map: tex });
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);
      return {
        group,
        geoSpy: vi.spyOn(geo, 'dispose'),
        matSpy: vi.spyOn(mat, 'dispose'),
        texSpy: vi.spyOn(tex, 'dispose'),
      };
    };

    try {
      const scene = new THREE.Scene();
      const avatarRig = new THREE.Group();
      const mats: THREE.Material[] = [];

      const act1 = new Act1StrategicCore({ avatarRig, materialsList: mats });
      const act2 = new Act2Academy({ scene, materialsList: mats });
      const act3 = new Act3Crucible({ scene, materialsList: mats });
      const act4 = new Act4Summit({ scene, materialsList: mats });
      const act5 = new Act5Frontier({ scene, materialsList: mats });
      const act6 = new Act6HorizonGateway({ scene, materialsList: mats });

      act2.ensureLoaded();
      act3.ensureLoaded();
      act4.ensureLoaded();
      act5.ensureLoaded();
      act6.ensureLoaded();

      // Allow createGltfLoader() microtasks to register loader.load callbacks
      await Promise.resolve();
      await Promise.resolve();
      expect(deferredGlbCallbacks.length).toBe(6);

      act1.dispose();
      act2.dispose();
      act3.dispose();
      act4.dispose();
      act5.dispose();
      act6.dispose();

      const spiedScenes = deferredGlbCallbacks.map((entry) => {
        const spied = createSpiedGlbScene();
        entry.onLoad({ scene: spied.group });
        return spied;
      });

      for (const spied of spiedScenes) {
        expect(spied.geoSpy).toHaveBeenCalledTimes(1);
        expect(spied.matSpy).toHaveBeenCalledTimes(1);
        expect(spied.texSpy).toHaveBeenCalledTimes(1);
      }
      expect(act1.getStudioGroup().getObjectByName('Act1StudioGLB')).toBeUndefined();
      expect(act2.getAcademyGroup().getObjectByName('Act2AcademyGLB')).toBeUndefined();
      expect(act3.getCrucibleGroup().getObjectByName('Act3CrucibleGLB')).toBeUndefined();
      expect(act4.getSummitGroup().getObjectByName('Act4SummitGLB')).toBeUndefined();
      expect(act5.getFrontierGroup().getObjectByName('Act5FrontierGLB')).toBeUndefined();
      expect(act6.getHorizonGroup().getObjectByName('Act6HorizonGLB')).toBeUndefined();
    } finally {
      deferGlbLoads = false;
      deferredGlbCallbacks.length = 0;
    }
  });

  it('expires Act3Crucible badge surge deterministically via delta without advancing Date.now() (REF-14)', () => {
    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      const scene = new THREE.Scene();
      const act3 = new Act3Crucible({ scene, materialsList: [] });
      act3.triggerBadgeSurge(3.0);
      expect(act3.getBadgeSurgeUntil()).toBe(3.0);
      expect(act3.isBadgeSurging()).toBe(true);

      act3.update(1.0, false);
      expect(act3.getBadgeSurgeUntil()).toBeCloseTo(2.0, 5);
      expect(act3.isBadgeSurging()).toBe(true);

      act3.update(1.0, false);
      expect(act3.getBadgeSurgeUntil()).toBeCloseTo(1.0, 5);
      expect(act3.isBadgeSurging()).toBe(true);

      act3.update(1.0, false);
      expect(act3.getBadgeSurgeUntil()).toBe(0);
      expect(act3.isBadgeSurging()).toBe(false);

      act3.dispose();
    } finally {
      dateNowSpy.mockRestore();
    }
  });
});
