import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEST_DIR = path.resolve(SCRIPT_DIR, '../src/test');

const SUITE_DESCRIPTIONS = {
  'SceneController.test.ts':
    '6-Act Cinema Diorama, per-act lighting/fog/shadows, hover/tome/summit/soundscape wiring, 7-clip Companion state machine, hotspot clamping & zero VRAM leaks',
  'ShippedGlbContract.test.ts':
    'Binary GLB JSON contract verification for zachary_companion.glb (7 NLA clips, 4 morphs, budgets) & act1_studio..act6_horizon',
  'StylizedCharacterRig.test.ts':
    'Hierarchical bone rig, signature tech hoodie, titanium AR spectacles, parted curtain bangs, postures & clean disposal',
  'ArmCalibration.test.ts':
    'Mathematical radial wave physics, frequency/amplitude harmonics & monotonic 3D trajectory progression',
  'ActScenes.test.ts':
    'Act 1–6 setHoveredProp idempotency, GLB material isolation, Act2 cycleVolume, Act4 triggerSummitPulse & Act5 selectCore',
  'CameraRig.test.ts':
    'Immediate resize() FOV compensation, portrait/focus framing, transit boost FOV & reduced-motion determinism',
  'CinemaSetsBuilder.test.ts':
    'Inter-act portal smoothstep opacity fade, skybridge geometry & deterministic disposal',
  'CinemaSkyShader.test.ts':
    'Canonical station progress sky palette blending & reduced-motion shader time clamping',
  'ParticleLattice.test.ts':
    '1,200 KineticWaveField, 30,000 PersistentParticleLattice outer perimeter + act colors & 200 AmbientActMotes',
  'SoundEngine.test.ts':
    '3-voice lowpass ambient pad, smooth mute/unmute ramps, setActAtmosphere, playHoverTick & playActTransition',
  'stationProgress.test.ts':
    'Canonical station progress dwell plateaus, corridor smoothstep & isBackdropGroupVisible parity',
  'assetUrl.test.ts':
    'Canonical Vite asset URL resolution across dev and subpath builds',
  'RapidInteractionsStress.test.tsx':
    '50+ rapid-interaction clicks across motion toggle, mobile nav, DiegeticHotspotLayer, SlideOverInspectionSheet & modals',
  'NavbarHUD.test.tsx':
    'Floating island HUD dock, 6-act nav items, aria-current/aria-pressed, mobile focus trap & Escape dismissal',
  'CinemaTimelineHUD.test.tsx':
    'Interactive 6-act cinema timeline scrubber, 24fps SMPTE timecode, live FOV telemetry, chapter preview & keyboard scrubbing',
  'M3HudComponents.test.tsx':
    'WhisperStageHUD companion state cue, DiegeticHotspotLayer hit-slop/flip, SpatialStageControlDock & SlideOverInspectionSheet validation',
  'ModalInspectionDrawer.test.tsx':
    'WCAG 2.2 AA focus trapping & recovery, ESC/backdrop dismissal, CaseStudyModal & PressModal',
  'ExternalLinksIntegrity.test.tsx':
    'HTTPS enforcement, canonical The Star / ACM SIGCHI / APU URLs & credential link integrity',
  'App.test.tsx':
    'Full-viewport 3D spatial continuum, WhisperStageHUD, CinemaTimelineHUD FOV, DiegeticHotspotLayer & SlideOverInspectionSheet integration',
  'VisualCapture.test.ts':
    'Real-browser CDP visual capture across all 6 diorama acts, companion actions, mobile/desktop layouts & golden baselines',
};

const discoveredSuites = fs.existsSync(TEST_DIR)
  ? fs
      .readdirSync(TEST_DIR)
      .filter((name) => /\.test\.[tj]sx?$/.test(name))
      .sort((a, b) => a.localeCompare(b))
  : Object.keys(SUITE_DESCRIPTIONS);

const padWidth = Math.max(28, ...discoveredSuites.map((s) => s.length));
const lines = discoveredSuites.map((name) => {
  const desc = SUITE_DESCRIPTIONS[name] ?? 'Vitest unit/integration suite';
  return `• ${name.padEnd(padWidth)}: ${desc}`;
});

console.log(
  [
    '',
    '================================================================================',
    `📋 ZACHARYPORTFOLIO TEST SCOPES SUMMARY (${discoveredSuites.length} Test Suites Configured)`,
    '================================================================================',
    ...lines,
    '================================================================================',
    '',
  ].join('\n')
);
