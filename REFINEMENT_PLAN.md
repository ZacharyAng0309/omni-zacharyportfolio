# ZacharyPortfolio — Consolidated Refinement & Fix Plan

**Audit Date:** 2026-11-29  
**Audited Commits:** `omni-workstation@de0518f` (`main`, 0/0 vs `origin/main`) · `ZacharyPortfolio@2d2e8ac` (`main`, 0/0 vs `origin/main`)  
**Audit Scope:** Read-only Phase 1 verification of HUD UI/UX & responsiveness, 3D WebGL acts & procedural audio, Companion Avatar v4.3 (`zachary_companion.glb`), live Chromium CDP multi-viewport telemetry, subpath hosting (`/omni-zacharyportfolio/`), and five known regression checks **(a)–(e)**.  
**Governance & Non-Modification Compliance:** Zero edits were made to `projects/ZacharyPortfolio/src/`, `projects/ZacharyPortfolio/public/`, or `.github/workflows/deploy.yml` (`on: workflow_dispatch:` only). Neither `npm run sync:all`, `git commit`, `git push`, nor any deployment/publish action was executed during Phase 1/2.

---

## 1. Executive Summary

All six baseline verification suites (`npm run build`, `npm run lint`, `npm test` including 11 Chromium CDP golden baselines at `0.00%` pixel diff, Blender 5.2.2 `verify_zachary_companion.py` across 499 frames, `audit-webgl-governance.mjs`, and root VaultLinter `100/100`) **pass**, and static/live subpath inspection confirms **4 of 5 known regressions pass cleanly** (`(a)` `PropertyMixer` inverse-quaternion head-gaze, `(b)` `./` subpath asset resolution via `assetUrl()`/`resolveAssetUrl()`, `(c)` Git LFS `.glb` tracking, and `(e)` Act 1 plinth copy `'3.75 FIRST-CLASS BSC • 3.89 DIP'`).

**Known Regression `(d)` (`~862px` narrow-desktop & `375px` mobile responsive layout)** **PARTIALLY PASSES / CONDITIONALLY FAILS**: while the `862px` sheet-open hide rule (`max-lg:opacity-0`), `375px` horizontal overflow (`scrollWidth === 375`), and Act 01/06 closed pill single-line height (`21px`) hold, live CDP measurements and static analysis exposed **3 concrete layout overlaps** (`54.9px × 50px` `WhisperStageHUD` ↔ `SpatialStageControlDock` collision at `862x900` closed, `4.9px` `diegetic-hotspot-optical-core` ↔ `WhisperStageHUD` collision at `1024x900` open, and `640px–1024px` hotspot clipping behind open `SlideOverInspectionSheet`), a **mobile Act 06 smooth-scroll desync** (`mobile_375_sheet_open.png`), and **mobile Act 02/06 pill-expansion risk** unguarded by `VisualCapture.test.ts`.

Across all three Phase 1 audits (HUD Explorer, 3D/Audio/Avatar Explorer, and Verification/Live CDP Worker), **25 deduplicated refinement and fix items (`REF-01` through `REF-25`)** were consolidated and prioritized into **4 P0**, **6 P1**, **9 P2**, and **6 P3** action items organized into 4 non-conflicting execution waves.

---

## 2. Verification & Regression Matrix

### 2.1 Executed Verification Suites (Structured Test Scope Summary)

| # | Suite & Command | Working Dir | Exit | Counts & Timing | Subsystems, Components & Invariants Verified |
|---|---|---|---|---|---|
| 1 | `npm run build` (`tsc -b && vite build`) | `projects/ZacharyPortfolio` | `0` | `2039` modules in `2.59s` | Strict TypeScript compilation (`tsc -b`) + Vite production bundle (`dist/assets/three-koF4dC65.js` 808.33 kB, relative `./` asset paths). Zero TS or bundler errors. |
| 2 | `npm run lint` (`oxlint`) | `projects/ZacharyPortfolio` | `0` | `0` warnings, `0` errors (`79` files, `116` rules, `81ms`) | Static lint and type/style hygiene across all modules in `src/`. |
| 3 | `npm test` (`vitest run && node scripts/test-summary.mjs`, `BypassSandbox: true` for CDP port `9510`) | `projects/ZacharyPortfolio` | `0` | **26/26 files, 214/214 tests** in `145.78s` (`VisualCapture`: `53.74s`) | **Unit & JSDOM React/HUD**: `ActionCenterSection`, `AISolutionsSection`, `App`, `CareerTimelineSection`, `CinemaTimelineHUD`, `CredentialVaultSection`, `HeroSection`, `M3HudComponents`, `ModalInspectionDrawer`, `NavbarHUD`, `SummitSection`, `ExternalLinksIntegrity`, `assetUrl`, `stationProgress`.<br>**WebGL/Scene/Audio/Rig**: `ActScenes` (6), `ArmCalibration`, `CameraRig` (4), `CinemaSetsBuilder` (1), `CinemaSkyShader` (1), `ParticleLattice` (1), `RapidInteractionsStress`, `SceneController` (97), `ShippedGlbContract` (3), `SoundEngine` (3), `StylizedCharacterRig`.<br>**Chromium CDP Visual Regression**: **0.00% diff (`0 / 1,024,000 px`)** across all **11 golden baselines** (`real_screen_act1_exploded`, `real_screen_act1_hero`, `real_screen_act1_intro_welcome`, `real_screen_act1_to_2_transition`, `real_screen_act1_usher`, `real_screen_act2_academy`, `real_screen_act3_crucible`, `real_screen_act3_surge`, `real_screen_act4_summit`, `real_screen_act5_frontier`, `real_screen_act6_portal`). |
| 4 | `D:\Blender\blender.exe --background --python-exit-code 1 --python scripts/verify_zachary_companion.py` | `projects/ZacharyPortfolio` | `0` | Blender `5.2.2 LTS`; `499` frames / `7` clips (`~3m15s`) | **Companion GLB & Rig Invariants**: `2` meshes, `19` bones, `7` slotted NLA clips, `41,367` tris, `1,626,432` bytes (`1.55 MB` <= `3.0 MB`), `Z=[-0.0047, 1.6276]`, `4` rest-zero morphs, `4` WebPs (`<=100 KB`), `EXT_meshopt_compression`. **Posture & Clearance**: `torso_hw=0.1816m`, `clr_f1=(L=0.0221m, R=0.0224m)`, `clr_f19=(L=0.0232m, R=0.0167m)`, `knee_flex=(L=9.78°, R=2.91°)`, `Head=(ex=-1.49°, ey=0.20°)`, `Spine1_ex=-1.20°`, **`0` forearm/elbow-to-torso BVHTree overlaps across 499 frames**, `Idle_Breathing z<=0.86 min_clr=(L=0.0216m@f52.0, R=0.0160m@f34.5)`. |
| 5 | `node scripts/audit-webgl-governance.mjs --project ZacharyPortfolio` | `d:\omni-workstation` | `0` | `0` violations | Enforces 14 WebGL engine invariants, resource/VRAM disposal, shader hygiene, and governance compliance across `projects/ZacharyPortfolio`. |
| 6 | `npm test` (`tsx --test tests/workstation.test.ts`) | `d:\omni-workstation` | `0` | **22/22 tests** in `7365.70ms` | Workstation orchestration, Living Wiki / **VaultLinter (`100/100` health score, `0` broken links, `0` frontmatter violations)**, and tooling checks. |

*(Note: Side-effect output artifacts from Suites 3, 4, and 6 updated 9 tracked PNGs in `projects/ZacharyPortfolio/screenshots/` and `vault/01_Wiki/Vault_Health_Report.md`; `src/`, `public/`, and `.github/` remained untouched. Sandboxed `npm test` fails only on `VisualCapture.test.ts` CDP port `9510` binding, and system Python `3.10.7` lacks `bpy`, requiring Blender `5.2.2`.)*

### 2.2 Live `vite preview` & Subpath (`/omni-zacharyportfolio/`) Multi-Viewport Summary

- **Runtime Health (All Viewports + `/omni-zacharyportfolio/` Subpath):** `consoleErrors: []`, `consoleWarnings: []`, `pageExceptions: []`, `allHttpErrors: []`, `nonExternalFailures: []`, `allNetworkFailuresCount: 0`. All `14` subpath asset requests (`index.html`, JS/CSS bundles, `zachary_editorial_portrait.webp` `naturalWidth: 600`, `favicon.svg`, `zachary_companion.glb`, and `act1_studio.glb`–`act6_horizon.glb`) returned HTTP `200`.

| Viewport | State Tested | Layout & Bounding-Box Verdict | Key Empirical Findings |
|---|---|---|---|
| `1440x900` (Desktop) | Idle + Acts 1–6 interactive flows | **Pass (Layout)** / **2 Functional Bugs** | Zero bounding-box overlaps on idle (`desktop_1440_act1_idle.png`); plinth `'3.75 FIRST-CLASS BSC • 3.89 DIP'` crisp. Exposes dual-`Escape` modal+sheet close (`REF-01`) and Act 1/5 dock explode desync (`REF-03`). |
| `862x900` (Narrow Desktop) | Sheet Closed & Sheet Open | **Fail (Closed)** / **Partial (Open)** | **Closed (`narrow_862_closed.png`):** `whisper` `{left:40, right:552, top:609.1, bottom:868}` overlaps `dock` `{left:497.1, right:816, top:818, bottom:876}` by **`54.9px × 50px`** (`REF-05`).<br>**Open (`narrow_862_sheet_open.png`):** `whisper` hidden/inert; `sheet` (`left:392..832, top:132..808`) clears `nav`/`timeline`/`dock`, `scrollWidth: 856`, `navOverflowX: 0`, **but** header truncates (`ACT 01 • TITANIUM...`) and `440px` (`51%`) sheet partially occludes Companion right hand (`REF-17`). |
| `1024x900` (LG Boundary) | Sheet Open | **Fail** | `whisper` (`right:488`) clears `sheet` (`left:554`) and `dock` (`left:659.1`), **but** `diegetic-hotspot-optical-core` `{left:140.9, right:184.9, top:536, bottom:580}` overlaps `whisper` `{top:575.1, left:40, right:488}` by **`4.9px` vertically** (`REF-09`). |
| `375x812` (Mobile) | Act 1 & Act 6 Closed + Sheet Open | **Pass (Closed Act 1/6)** / **Fail (Sheet Open)** | **Closed (`mobile_375_act1.png`, `mobile_375_act6.png`):** `scrollWidth: 375`, `navOverflowX: 0`; `whisper` (`bottom:736`) clears `dock` (`top:748`) by `12px`; Act 1/6 pills `height: 21px` (single line); expanded Act 1 hotspot tooltip truncates at `max-w-[min(42vw,180px)]` (`REF-23`).<br>**Open (`mobile_375_sheet_open.png`):** `sheet` (`top:110..738`) clears `timeline`/`dock`, **but** smooth-scroll lag leaves body on Act 04/05 under `ACT 06 • TH...` header (`REF-06`), header truncates (`REF-17`), and Act 6 lens pills measure `30px` (`REF-17`). |

### 2.3 Known Regressions (a)–(e) Verification Verdict

| Regression | Verdict | Concrete Source & Runtime Evidence |
|---|---|---|
| **(a) `PropertyMixer` Head-Gaze Math** | **PASS** | `src/graphics/SceneController.ts:2962-2993` (`clearCompanionHeadGaze()` / `applyCompanionHeadGaze()`), `3107`, `3139-3143`, `3199-3220`. Pre-mixer inverse-quaternion unapply (`multiply(companionNeckGazeInvQuat).normalize()` / `companionHeadGazeInvQuat`) before `mixer.update()`, post-mixer multiply of bounded `YXZ` gaze, zero `+=` drift, 3rd-action clamp. Verified by `SceneController.test.ts:3411-3444`. |
| **(b) Subpath-Safe Runtime Asset URLs (`base: './'`)** | **PASS** | `vite.config.ts:9` (`base: './'`), `src/utils/assetUrl.ts:6-11`, `src/graphics/core/gltfLoader.ts:10-37`. All runtime images (`HeroSection.tsx:488`, `SlideOverInspectionSheet.tsx:395`, `DepthPortraitMesh.ts:95`, `SceneController.ts:836`) and GLBs (`SceneController.ts:858,861`, `Act1..Act6`) resolve via `assetUrl()`/`resolveAssetUrl()`; `SoundEngine.ts` is 100% procedural Web Audio. `dist/assets/*.js` has `0` root-absolute `/models/` or `/images/` strings, and live `/omni-zacharyportfolio/` preview returned HTTP `200` on all `14` assets. |
| **(c) Git LFS `.glb` Tracking** | **PASS** | `.gitattributes:1` (`*.glb filter=lfs diff=lfs merge=lfs -text`); `git lfs ls-files` tracks all 7 shipped `public/models/**/*.glb` files as hydrated binaries (`zachary_companion.glb` `1,626,432 B`; `act1_studio.glb` `310,092 B`; `act2_academy.glb` `485,676 B`; `act3_crucible.glb` `413,096 B`; `act4_summit.glb` `347,800 B`; `act5_frontier.glb` `333,020 B`; `act6_horizon.glb` `445,680 B`). |
| **(d) Narrow-Desktop (`~862px`) & Mobile (`375px`) Layout** | **PARTIAL PASS / CONDITIONAL FAIL** | Passes Act 01 `862px` sheet-open hide (`max-lg:opacity-0`), `375px` `scrollWidth === 375`, and Act 01/06 closed pill height (`21px`). **Fails** on: (1) `862x900` closed `WhisperStageHUD` ↔ `SpatialStageControlDock` **`54.9px × 50px` overlap** (`REF-05`), (2) `1024x900` open `diegetic-hotspot-optical-core` ↔ `WhisperStageHUD` **`4.9px` overlap** (`REF-09`), (3) `640px–1024px` landscape open-sheet hotspot clipping `46.2%–54%` (`REF-08`), (4) `375x812` Act 06 smooth-scroll desync (`REF-06`), and (5) `375x812` Act 02/06 multi-row pill collision risk & `862px`/`375px` header truncation (`REF-10`, `REF-17`). |
| **(e) Act 1 Plinth Copy** | **PASS** | `src/graphics/acts/Act1StrategicCore.ts:601` verbatim: `dCtx.fillText('3.75 FIRST-CLASS BSC • 3.89 DIP', 20, 80);`, visibly crisp in `desktop_1440_act1_idle.png`. Consistent across UI/data mirrors (`SlideOverInspectionSheet.tsx:431-432`, `credentials.ts:109,124`, `timeline.ts:100,105,140,145`). |

---

## 3. Prioritized Refinement & Fix Plan (Deduplicated, P0 → P3)

### P0 — Critical Functional & Accessibility Blockers

#### REF-01 — Dual-`Escape` Key Propagation Closes Both `CaseStudyModal`/`PressModal` AND `SlideOverInspectionSheet`
- **Status:** `[DONE]` (Wave 1)
- **Domain:** `HUD` | **Priority & Severity:** `P0 — Critical (Functional + WCAG 2.2 A11y)`
- **Affected Files / Viewports:** `src/components/SlideOverInspectionSheet.tsx:165-176`, `src/components/ModalInspectionDrawer.tsx:61-106` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed (Static + Live CDP `desktop_1440_sheet_open.png` / `sheetAfterEscape`):* `SlideOverInspectionSheet` binds a `window` `keydown` listener (`L174`) that only skips `Escape` when `[role="dialog"][aria-label="Mobile Navigation"]` exists (`L170`). `ModalInspectionDrawer` binds its `window` `keydown` listener later when `CaseStudyModal` or `PressModal` opens (`L105`) without calling `e.stopPropagation()` or `e.stopImmediatePropagation()`. Pressing `Escape` while a modal is open over the sheet closes **both** the modal and the underlying inspection sheet simultaneously.
  - *Expected:* Pressing `Escape` closes only the top-most open `[role="dialog"]` (`CaseStudyModal`, `PressModal`, or `Mobile Navigation`); a second `Escape` closes `SlideOverInspectionSheet`. Guard via generic top-layer check or capture/stop-immediate-propagation on the active modal.
- **Objective Verification Criterion:** Vitest integration test opening `CaseStudyModal` and `PressModal` from `SlideOverInspectionSheet`, dispatching `Escape` once (modal closes, sheet `onClose` call count === `0`), and dispatching `Escape` a second time (`onClose` call count === `1`).
- **Verification Evidence:** Capture-phase top-most `[role="dialog"]` `Escape` guard + `stopImmediatePropagation()` in `src/components/ModalInspectionDrawer.tsx` & `src/components/NavbarHUD.tsx`, and generic `[role="dialog"]` check in `src/components/SlideOverInspectionSheet.tsx`; verified in `src/test/ModalInspectionDrawer.test.tsx`, `src/test/NavbarHUD.test.tsx`, and `src/test/App.test.tsx` (`1st Escape` closes modal only, `2nd Escape` closes sheet).

#### REF-02 — `SlideOverInspectionSheet` Missing Focus-on-Open & Focus-Restoration (Focus Stranded on `<body>` at `<1024px`)
- **Status:** `[DONE]` (Wave 1)
- **Domain:** `HUD` | **Priority & Severity:** `P0 — Critical (WCAG 2.2 Focus Management)`
- **Affected Files / Viewports:** `src/components/SlideOverInspectionSheet.tsx:48-176, 337-345`, `src/components/WhisperStageHUD.tsx:76-82` · **All viewports (critical `<1024px`: `862px`, `375px`)**
- **Observed vs. Expected Behavior:**
  - *Observed:* Opening `SlideOverInspectionSheet` never moves focus into the sheet, and closing it never restores focus to its trigger. Below `1024px`, `WhisperStageHUD` immediately sets `inert` (`WhisperStageHUD.tsx:82`), stranding `document.activeElement` on `document.body` and trapping keyboard users outside the newly opened sheet.
  - *Expected:* Store `previousFocusRef.current = document.activeElement` when `isOpen` transitions `false -> true` and focus the sheet close button (`closeBtnRef`) or sheet heading (`tabIndex={-1}`); on `true -> false`, restore focus to `previousFocusRef.current` if connected and non-`inert`.
- **Objective Verification Criterion:** Vitest test at both `1280px` and `375px` asserting `document.activeElement` enters `[data-testid="slide-over-inspection-sheet"]` on open and returns to the invoking trigger button on `Escape`/Close click.
- **Verification Evidence:** Render-time `previousFocusRef`/`previousFocusTestIdRef` capture before `<1024px` `inert` commit, `closeBtnRef` focus-on-open, and `wasOpenRef`-gated focus restoration in `src/components/SlideOverInspectionSheet.tsx`; verified in `src/test/M3HudComponents.test.tsx` and `src/test/App.test.tsx` at `1280x800` and `375x812`.

#### REF-03 — `SpatialStageControlDock` Act 1/5 Explode State Desync & Dual-Dispatch Double Audio
- **Status:** `[DONE]` (Wave 1)
- **Domain:** `HUD`, `3D/Audio` | **Priority & Severity:** `P0 — Critical (Interactivity State Machine & Audio Bug)`
- **Affected Files / Viewports:** `src/components/SpatialStageControlDock.tsx:65, 80-143`, `src/graphics/SceneController.ts:1067, 1192-1195, 1212-1215, 1451-1452, 1563-1661, 1766-1768` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed (Static + Live CDP `1440x900`):*
    1. **Explode UI Desync:** `SpatialStageControlDock` tracks local `explodedBySection[activeSection]` updated only via `window` `'portfolio:explode_strata'` events (`L97`). Calling `SceneController.selectSubTarget(0, 'strategy-table')` (`L1194`) or `act5.selectCore(..., true)` (`L1213`) explodes the Act 1/Act 5 core without notifying the Dock. Live CDP confirmed clicking `whisper-subtarget-strategy-table` sets `afterWhisperExploded: true` while Dock remains `"Explode Core"` (`aria-pressed="false"`); clicking Dock then collapses the 3D core (`afterResetExploded: false`) while flipping the label to `"Collapse Core"` (inverted state).
    2. **Dual-Dispatch Double Audio:** `SpatialStageControlDock.handleTriggerGesture` (`L120-128`) calls `controller.triggerSceneAction(...)` **and** dispatches `window` `'portfolio:scene_action'`, which `SceneController.sceneActionHandler` (`L1067`) executes a second time synchronously. Three actions have `100ms` debounces (`L1578, 1591, 1609`), but `badge_surge` (`Act 3`) and `cosmic_pulse` (`Act 6`) double-fire audio synthesis (`playHapticClick`/`playHarmonicHum`).
  - *Expected:* Eliminate dual-dispatch (invoke `controller.triggerSceneAction` directly when `controller` is available, falling back to `CustomEvent` only when decoupled, or enforce a uniform action debounce) and synchronize Dock explode state from `SceneController` (`isEngineExplodedState()` / `isFrontierStrataExplodedState()` via a state-change callback or emitted custom event).
- **Objective Verification Criterion:**
  1. Vitest + CDP test: clicking `whisper-subtarget-strategy-table` (Act 1) and `frontier-reactor` / `selectCore` (Act 5) updates `trigger-3d-gesture-btn` to `'Collapse Core'` / `'Collapse Strata'` and `aria-pressed="true"`; clicking Dock collapses 3D strata and resets `aria-pressed="false"`.
  2. Vitest test clicking `trigger-3d-gesture-btn` on `vault` (Act 3 `badge_surge`) and `contact` (Act 6 `cosmic_pulse`) asserts `SoundEngine` triggers exactly `1` cue per click.
- **Verification Evidence:** Added `onExplodeStateChange` callbacks + `'portfolio:explode_state_change'` sync across `src/graphics/acts/Act1StrategicCore.ts`, `src/graphics/acts/Act5Frontier.ts`, `src/graphics/SceneController.ts`, and `src/components/SpatialStageControlDock.tsx`, removed Dock dual-dispatch when `controller` is present, and added `100ms`/`0.1s` debounces on `badge_surge`/`cosmic_pulse`; verified in `src/test/SceneController.test.ts`, `src/test/M3HudComponents.test.tsx`, `src/test/SoundEngine.test.ts`, and CDP `src/test/VisualCapture.test.ts`.

#### REF-04 — Act 03 `"All Credentials"` Filter Button Fails on First Click from Other Sub-Targets
- **Status:** `[DONE]` (Wave 1)
- **Domain:** `HUD` | **Priority & Severity:** `P0 — Critical (Interactivity Bug)`
- **Affected Files / Viewports:** `src/components/SlideOverInspectionSheet.tsx:95-103, 547-560` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:* Clicking `"All Credentials"` calls `setCredentialFilter('all')` and `onSelectSubTarget(2, 'cloud-ai')`. Whenever `prevSubTargetId !== 'cloud-ai'` (e.g., `'product-ba'`, `'global-wins'`, or `null`), the render-time prop sync block (`L95-103`) sees `activeSubTargetId === 'cloud-ai'` change and overwrites `credentialFilter` back to `'cloud-ai'` on the immediate re-render.
  - *Expected:* Clicking `"All Credentials"` immediately renders all credentials on the first click without `activeSubTargetId` sync clobbering the `'all'` selection (e.g., decouple `'all'` override via ref/flag or pass `null` / explicit filter mode).
- **Objective Verification Criterion:** Vitest test selecting `'Product & BA'` filter and clicking `'All Credentials'` once asserts all `CREDENTIALS.length` entries render immediately on the first click.
- **Verification Evidence:** Widened `onSelectSubTarget`/`handleSelectSubTarget` to `string | null` in `src/components/SlideOverInspectionSheet.tsx` & `src/App.tsx`, lazy-initialized `credentialFilter`, and passed `null` on `"All Credentials"` click; verified in `src/test/M3HudComponents.test.tsx`, `src/test/App.test.tsx` (single click renders all `9` credentials), and `src/test/RapidInteractionsStress.test.tsx`.

---

### P1 — High-Impact Responsive & Interactivity Bugs

#### REF-05 — Narrow-Desktop (`640px–862px`, `862x900`) Sheet-Closed `WhisperStageHUD` ↔ `SpatialStageControlDock` `54.9px × 50px` Overlap
- **Status:** `[DONE]` (Wave 2)
- **Domain:** `Responsive`, `HUD` | **Priority & Severity:** `P1 — High (Regression (d) Responsive Collision)`
- **Affected Files / Viewports:** `src/components/WhisperStageHUD.tsx:85`, `src/components/SpatialStageControlDock.tsx:149` · **`640px–862px` (`sm:` to `<lg:`, verified at `862x900`)**
- **Observed vs. Expected Behavior:**
  - *Observed (Live CDP `narrow_862_closed.png` + Static):* With `isSheetOpen = false`, `WhisperStageHUD` (`sm:left-10 sm:max-w-lg`, rect `{left: 40, right: 552, top: 609.1, bottom: 868, width: 512, height: 258.9}`) collides horizontally and vertically with `SpatialStageControlDock` (`sm:right-10`, rect `{left: 497.1, right: 816, top: 818, bottom: 876, width: 318.9, height: 58}`), producing a **`54.9px × 50px` overlap** (`whisper_dock: true`). At `640px` (`dock` `left ~300px`), overlap worsens to `~252px`.
  - *Expected:* Zero bounding-box overlap between `WhisperStageHUD` and `SpatialStageControlDock` across `640px–1023px` (e.g., stack `WhisperStageHUD` above Dock `sm:bottom-[88px] lg:bottom-8` below `lg:`, or clamp `sm:max-w-[calc(100vw-25rem)] lg:max-w-lg`).
- **Objective Verification Criterion:** CDP test in `VisualCapture.test.ts` at `640x800`, `768x1024`, and `862x900` (sheet closed) asserting `whisperRect.right <= dockRect.left || whisperRect.bottom <= dockRect.top`.
- **Verification Evidence:** Updated `src/components/WhisperStageHUD.tsx` to `sm:bottom-[92px] lg:bottom-8` (`>=10px` clearance above Dock across `640px–1023px`, `lg:` unchanged); verified in `src/test/M3HudComponents.test.tsx` and CDP `src/test/VisualCapture.test.ts` at `640x800`, `768x1024`, and `862x900`.

#### REF-06 — Mobile (`375x812`) `SlideOverInspectionSheet` Deep-Chapter Smooth-Scroll Lag & Body/Header Desync
- **Status:** `[DONE]` (Wave 2)
- **Domain:** `Responsive`, `HUD` | **Priority & Severity:** `P1 — High (Mobile Navigation Defect)`
- **Affected Files / Viewports:** `src/components/SlideOverInspectionSheet.tsx:114-143` · **`375x812` mobile (and tall scroll containers)**
- **Observed vs. Expected Behavior:**
  - *Observed (Live CDP `mobile_375_sheet_open.png` + Static):* Opening the sheet directly to a deep chapter (e.g., Act 06) calls `scrollIntoView`/`scrollTo` with `behavior: 'smooth'` (`L138`) alongside a `520ms` programmatic scroll guard. Across the tall mobile sheet scroll distance, smooth scrolling falls short before the guard expires, leaving the sheet header showing `ACT 06 • TH...` while the visible body displays **Act 04 / Act 05** content.
  - *Expected:* Use instant scrolling (`behavior: 'auto'` / `'instant'`) on initial sheet open (or when `isReducedMotion` is active / jump distance exceeds threshold), reserving `'smooth'` only for short interactive in-sheet tab hops with completion synced to scroll end.
- **Objective Verification Criterion:** Live CDP test at `375x812` opening `SlideOverInspectionSheet` directly on Act 06 verifies the Act 06 section element's `getBoundingClientRect().top` sits within `[sheetRect.top, sheetRect.top + 140]` immediately after open settle.
- **Verification Evidence:** Added `wasSheetOpenForScrollRef` + `behavior: 'instant'` on initial open, reduced motion, or long jumps in `src/components/SlideOverInspectionSheet.tsx` with `scrollend` + fallback timers; verified in `src/test/App.test.tsx` and CDP `src/test/VisualCapture.test.ts` at `375x812` Act 06 open (`top` within `[sheetRect.top, sheetRect.top + 140]`).

#### REF-07 — Act 1 Click-vs-Drag Conflict on `pointerdown`, Un-Gated `sp > 0.16` Drag, Missing `pointercancel`/`blur`, & Frame-Rate-Dependent Inertia
- **Status:** `[DONE]` (Wave 2; hardened Wave 3)
- **Domain:** `3D/Audio`, `HUD` | **Priority & Severity:** `P1 — High (3D Interactivity)`
- **Affected Files / Viewports:** `src/graphics/SceneController.ts:1050-1082, 1416-1422`, `src/graphics/acts/Act1StrategicCore.ts:984-1006, 1232-1244` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:*
    1. `SceneController.pointerDownHandler` (`L1055-1060`) invokes `act1.onPointerDown()` and immediately fires `handlePointerDownRaycast(e)` on `pointerdown`. Attempting to drag-rotate the 3-Strata core triggers a sub-target click and opens `SlideOverInspectionSheet` before drag movement occurs.
    2. `act1.onPointerDown()` captures drag even when `sp > 0.16` (outside Act 1).
    3. Missing `pointercancel` and `window.blur` cleanup leaves `isPointerDown` stuck `true` if focus/capture is lost mid-drag.
    4. Act 1 inertia (`*= 0.96` at `L1234-1235`) is frame-rate dependent (`60Hz` vs `120Hz`) and un-gated by `isReducedMotion`.
  - *Expected:* Record `pointerDownPos` on `pointerdown`; fire click raycast on `pointerup` only when pointer travel `<= 5px`; gate Act 1 drag to `sp <= 0.16 && !isSheetOpen`; clear `isPointerDown` on `pointercancel` and `window.blur`; replace `*= 0.96` with `Math.exp(-3.0 * clampedDelta)` and zero inertia under `isReducedMotion`.
- **Objective Verification Criterion:** Unit + CDP test simulating `pointerdown` → `pointermove (+40px)` → `pointerup` over Act 1 core verifies `enterpriseEngineGroup`/`sculpturePivot` rotates without calling `selectSubTarget` or opening `SlideOverInspectionSheet`, whereas `pointermove (<=3px)` triggers `selectSubTarget`; firing `window.blur` resets `isPointerDown` so hover raycasts resume.
- **Verification Evidence:** Moved click raycast to `pointerup` (`<=5px` travel), gated Act 1 drag to `sp <= 0.16 && !isSheetOpen`, added `pointercancel`/`window.blur` & `updateScroll(>0.16)` `resetPointerState()` in `src/graphics/SceneController.ts`, and switched inertia to `Math.exp(-3.0 * clampedDelta)` (zero under reduced motion) in `src/graphics/acts/Act1StrategicCore.ts`; verified in `src/test/SceneController.test.ts` and CDP `src/test/VisualCapture.test.ts`.

#### REF-08 — Narrow-Desktop (`640px–1024px`) Landscape Sheet-Open `DiegeticHotspotLayer` Overlap & Label Clipping Behind `SlideOverInspectionSheet`
- **Status:** `[DONE]` (Wave 2; hardened Wave 3)
- **Domain:** `Responsive`, `HUD` | **Priority & Severity:** `P1 — High (Regression (d) Responsive Overlap)`
- **Affected Files / Viewports:** `src/components/DiegeticHotspotLayer.tsx:141-160`, `src/components/SlideOverInspectionSheet.tsx:278` · **`640px–1024px` landscape (e.g., `862x700`, `1024x640`)**
- **Observed vs. Expected Behavior:**
  - *Observed:* At `862px` landscape (`aspect >= 1.0`, `isPortrait = false`), `SlideOverInspectionSheet` (`440px` + `24px` right margin) starts at `x = 398px` (`46.2%` of viewport width; `39.6%` at `768px`), whereas `DiegeticHotspotLayer.tsx:146` only hides pins with `hotspot.xPercent > 54`. Pins in `[46.2%..54%]` collide with the open sheet. At `1024px` (sheet starts at `560px` = `54.7%`), selected pins `<= 54%` still expand labels rightward (`openLeft` threshold `62%`, `L160`), clipping the label pill behind the sheet (`z-20` < `z-40`).
  - *Expected:* Compute sheet left-edge percentage dynamically from viewport width (`sm: 440+24`, `xl: 500+24`) when `isSheetOpen` is true, culling pins at `xPercent > sheetLeftPct - 3` and flipping `openLeft` whenever a right-opening label would cross `sheetLeftPct`.
- **Objective Verification Criterion:** Unit + CDP test at `862x700` and `1024x640` with sheet open verifying zero rendered hotspot pins or expanded label pills intersect `sheet.getBoundingClientRect()`.
- **Verification Evidence:** Extracted `getInspectionSheetBounds()` in `src/utils/inspectionSheetBounds.ts`, culled pins at `xPercent > sheetLeftPct - 3`, flipped `openLeft`, capped `--hotspot-label-max`, and recomputed after de-overlap shifts in `src/components/DiegeticHotspotLayer.tsx`; verified in `src/test/M3HudComponents.test.tsx` and CDP `src/test/VisualCapture.test.ts` at `862x700` and `1024x640` (`0` sheet intersections).

#### REF-09 — `1024x900` LG Boundary Sheet-Open `diegetic-hotspot-optical-core` ↔ `WhisperStageHUD` `4.9px` Vertical Overlap
- **Status:** `[DONE]` (Wave 2; hardened Wave 3)
- **Domain:** `Responsive`, `HUD` | **Priority & Severity:** `P1 — High (Regression (d) Live CDP Overlap)`
- **Affected Files / Viewports:** `src/components/DiegeticHotspotLayer.tsx:141-160`, `src/components/WhisperStageHUD.tsx:85` · **`1024x900` (`lg:` boundary, sheet open)**
- **Observed vs. Expected Behavior:**
  - *Observed (Live CDP `lg_1024_sheet_open.png`):* At `1024x900` with sheet open, `whisper` (`right: 488`) clears `sheet` (`left: 554`) and `dock` (`left: 659.1`), **but** `diegetic-hotspot-optical-core` `{left: 140.9, right: 184.9, top: 536, bottom: 580}` intersects `whisper` `{top: 575.1, left: 40, right: 488}` by **`4.9px` vertically** (`hotspots_whisper: ["diegetic-hotspot-optical-core"]`).
  - *Expected:* Incorporate the active `WhisperStageHUD` bounding box / bottom clearance threshold into `DiegeticHotspotLayer` vertical clamping (or constrain `WhisperStageHUD` top/padding at `1024px` sheet-open) so `hotspot.bottom <= whisper.top` with `>= 8px` margin.
- **Objective Verification Criterion:** CDP test at `1024x900` (all 6 acts, sheet open and closed) asserting `0` bounding-box intersections in `hotspots_whisper`.
- **Verification Evidence:** Added `ResizeObserver` + `rAF` `hudBounds` tracking (`whisper`/`dock`) in `src/components/DiegeticHotspotLayer.tsx` with `<= hudRect.top - 30` clamping inside the collision loop (`1280x800` closed baselines preserved); verified in `src/test/M3HudComponents.test.tsx` and CDP `src/test/VisualCapture.test.ts` at `1024x900` across all 6 acts (`0` `hotspots_whisper` intersections).

#### REF-10 — `375px` Mobile Multi-Row Pill Expansion Risk in `WhisperStageHUD` Acts 02/06 & Partial CDP Viewport Coverage
- **Status:** `[DONE]` (Wave 2)
- **Domain:** `Responsive`, `HUD` | **Priority & Severity:** `P1 — High (Regression (d) Mobile Coverage & Layout)`
- **Affected Files / Viewports:** `src/components/WhisperStageHUD.tsx:208-250`, `src/test/VisualCapture.test.ts:1020-1205, 1765-1803` · **`375x812` & `320x568` across Acts 01–06 + transit**
- **Observed vs. Expected Behavior:**
  - *Observed:* Live CDP confirmed Act 01 and Act 06 closed states on `375x812` render single-line pills (`height: 21px`, `whisper bottom: 736` vs `dock top: 748`). However, `VisualCapture.test.ts:1793` only asserts `hudHeight <= 210` on Act 01 `#hero`, never checking Acts 02–06 (`Act 02` has 4 long `Vol I..IV` labels; corridor transit adds `+38px` status row) or `862px` / `640px` / `320px`. Static analysis shows `flex-wrap` + `gap-y-3` on `Act 02` / transit / `320px` can push `WhisperStageHUD` to `~300–350px` (`top ~ 386–436px`), overlapping hotspots clamped at `y <= 54%` (`438.5px`).
  - *Expected:* Cap `<640px` pill container growth (e.g., horizontal snap strip `flex-nowrap overflow-x-auto` or concise mobile pill labels / capped height) so `hudRect.top > maxHotspotBottomPx` across **all 6 acts**, and expand `VisualCapture.test.ts` viewport matrix (`862x900`, `1024x900`, `640x800`, `375x812` all 6 acts).
- **Objective Verification Criterion:** Extended `VisualCapture.test.ts` running at `375x812` across Acts 01–06 asserting `hudHeight <= 240`, `hudRect.top > maxHotspotBottomPx`, and `whisperRect.bottom < dockRect.top`.
- **Verification Evidence:** Converted `<640px` eyebrow & sub-target pill containers to `flex-nowrap sm:flex-wrap overflow-x-auto snap-x` in `src/components/WhisperStageHUD.tsx` and expanded the `src/test/VisualCapture.test.ts` matrix (`862x900`, `1024x900`, `640x800`, `768x1024`, `862x700`, `1024x640`, `375x812` all 6 acts + transit, `320x568` all 6 acts); verified `hudHeight <= 240`, `0` overlaps, and `0.00%` golden baseline diff.

---

### P2 — Medium-Severity Lifecycle, Audio, Framing & State Polish

#### REF-11 — `ParticleLattice` Act 6 Slice (`25000..29999`) Un-Animated, Un-Culled `KineticWaveField` (`1,200` Spheres), & Duplicate Color Math
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `3D/Audio` | **Priority & Severity:** `P2 — Medium (Visual Fidelity & GPU/CPU Budget)`
- **Affected Files / Viewports:** `src/graphics/core/ParticleLattice.ts:485, 495-514, 517-594` · **All viewports (Act 6 & Acts 2–6)**
- **Observed vs. Expected Behavior:**
  - *Observed:*
    1. `actIdx = Math.min(stIdx, 4)` (`L485`) caps `startIdx = actIdx * 5000 + ...` (`L590`) at index `24899`, leaving Act 6 lattice particles (`25000..29999`, `Z = -84..-102`) un-animated and un-warped during Act 6 dwell and transit.
    2. `kineticWaveField` `waveFade` floors at `0.05` (`L495`) and never sets `.visible = false`, forcing `1,200` sphere matrix updates every frame throughout Acts 2–6.
    3. `persistentLatticeMat` color/opacity math is duplicated across `L517-527` and `L566-575`.
  - *Expected:* Index all 6 station bands (`Math.min(stIdx, 5)` wrapping `persistentCount`), set `kineticWaveField.visible = waveFade > 0.01` (skipping matrix loop when invisible), and remove the duplicate material color pass.
- **Objective Verification Criterion:** `ParticleLattice.test.ts` verifies at `sp = 1.0` with `scrollVelocity > 0` that matrices in `[25000..29999]` update with `warpStretchZ > 1`, and at `sp >= 0.25` `kineticWaveField.visible === false`.
- **Verification Evidence:** Indexed all 6 station bands (`Math.min(stIdx, 5)`) in `src/graphics/core/ParticleLattice.ts` so `[25000..29999]` animates on Act 6, culled `kineticWaveField.visible = waveFade > 0.01`, deduplicated `persistentLatticeMat` color/opacity math, and guarded non-finite `delta`; verified in `src/test/ParticleLattice.test.ts`.

#### REF-12 — Async GLB Loads Lack `isDisposed` Guard Across All 6 Acts
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `3D/Audio` | **Priority & Severity:** `P2 — Medium (VRAM / Lifecycle Leak)`
- **Affected Files / Viewports:** `src/graphics/acts/Act1StrategicCore.ts:814`, `src/graphics/acts/Act2Academy.ts:333`, `src/graphics/acts/Act3Crucible.ts:437`, `src/graphics/acts/Act4Summit.ts:469`, `src/graphics/acts/Act5Frontier.ts:516`, `src/graphics/acts/Act6HorizonGateway.ts:312` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:* None of the 6 `Act*.load*GLB` `GLTFLoader.load` callbacks check an `isDisposed` flag. If `SceneController` / an Act unmounts or disposes before an async GLB fetch completes, the callback still mutates and attaches geometries/materials to disposed scene groups, leaking GPU/VRAM resources.
  - *Expected:* Track `private isDisposed = false` set `true` in `dispose()` on all 6 acts; when `this.isDisposed` is true inside the GLB load callback, immediately traverse & dispose `gltf.scene` (`disposeVRAM`) and return without attaching.
- **Objective Verification Criterion:** Unit test calling `act.dispose()` before a mocked `GLTFLoader` callback resolves for Acts 1–6 asserting `0` children added to the act's group and `0` leaked non-disposed materials/geometries.
- **Verification Evidence:** Added `isDisposed` + `disposeVRAM(gltf.scene)` guards across `Act1StrategicCore.ts`–`Act6HorizonGateway.ts` and `SceneController.ts` companion/avatar loaders; verified in `src/test/ActScenes.test.ts` and `src/test/SceneController.test.ts`.

#### REF-13 — Mobile `avatarRig.scale` (`0.75`) Missing in Constructor, Shrinking Act 1 `studioGroup`, & Portrait `focusLookAt.x` Desktop Right-Bias
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `3D/Audio`, `Responsive` | **Priority & Severity:** `P2 — Medium (Mobile Framing & Scale)`
- **Affected Files / Viewports:** `src/graphics/SceneController.ts:736, 764, 1835-1838`, `src/graphics/core/CameraRig.ts:255-278` · **Mobile / Portrait (`<768px`, `aspect < 1.0`)**
- **Observed vs. Expected Behavior:**
  - *Observed:*
    1. `SceneController.ts:1836` sets `avatarRig.scale` to `0.75` only inside `resize()`, causing a frame-0 scale pop on mobile initial mount. Worse, `avatarRig` parents Act 1 `studioGroup` (`L736, 764`), shrinking the Act 1 architectural studio along with the companion on `<768px`.
    2. `CameraRig.ts:276` only partially reverses desktop's Right-40% X-offset on portrait (`focusLookAt.x -= portraitFactor * 0.28`), leaving focused subjects shifted left on mobile even though no side sheet occupies the right 40%.
  - *Expected:* Decouple `studioGroup` from mobile `avatarRig` scaling (scale only the companion rig), initialize mobile scale in the constructor, and blend portrait `focusLookAt.x` cleanly toward act center when `aspect < 1.0`.
- **Objective Verification Criterion:** Unit test constructing `SceneController` at `375x812` verifies consistent companion scale on frame 0, Act 1 `studioGroup` world scale `1.0`, and centered portrait `focusLookAt.x`.
- **Verification Evidence:** Initialized mobile `avatarRig.scale` (`0.75`) in `SceneController` constructor, added `syncAct1StudioWorldAnchor()` keeping `StudioGroup` world scale `1.0` + Act 1 dais Y-compensation in `src/graphics/SceneController.ts`, and blended portrait `focusLookAt.x` via `anchorX` in `src/graphics/core/CameraRig.ts`; verified in `src/test/SceneController.test.ts`, `src/test/CameraRig.test.ts`, and CDP `src/test/VisualCapture.test.ts`.

#### REF-14 — Act 5 Strata Explosion Missing Companion `Gesture_Present` & Wall-Clock `Date.now()` Drift vs `delta`
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `3D/Audio`, `Avatar v4.3` | **Priority & Severity:** `P2 — Medium (State Sync & Deterministic Timing)`
- **Affected Files / Viewports:** `src/graphics/SceneController.ts:1212-1215, 3012-3019`, `src/graphics/acts/Act1StrategicCore.ts:1253, 1262`, `src/graphics/acts/Act2Academy.ts:616`, `src/graphics/acts/Act3Crucible.ts:556, 599, 657, 687, 702, 705`, `src/graphics/acts/Act5Frontier.ts:807`, `src/graphics/acts/Act6HorizonGateway.ts:532` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed (Static + Live CDP `act5ExplodeAfterDock: true`):*
    1. `resolveCompanionClipAndState()` (`SceneController.ts:3012-3019`) checks `this.act1.isEngineExplodedState()` for `'present'` (`Gesture_Present`), omitting `this.act5.isStrataExplodedState()`. Exploding Act 5 strata leaves the companion in `'idle'` / `'Idle_Breathing'`.
    2. Acts 1, 2, 3, 5, and 6 use wall-clock `Date.now()` in `update()` and `Act3Crucible.triggerBadgeSurge()` (`Date.now() + durationSec * 1000` in ms vs `SceneController`'s `virtualTime` in seconds), breaking deterministic frame stepping and unit consistency.
  - *Expected:* Include `this.act5.isStrataExplodedState()` in `isPresenting`, and replace all `Date.now()` usage in `Act1..6` `update()` / `triggerBadgeSurge()` with `delta`-accumulated elapsed timers / countdowns.
- **Objective Verification Criterion:** `SceneController.test.ts` asserts `deploy_reactor` / `act5.selectCore(..., true)` sets `companionActionState === 'present'`, and stepping `animateTick(1.0)` × 3 deterministically expires `Act3Crucible.badgeSurgeUntil` without advancing `Date.now()`.
- **Verification Evidence:** Added `this.act5.isStrataExplodedState()` to `isPresenting` (`Gesture_Present`) in `src/graphics/SceneController.ts` and replaced all `Date.now()` timers in `Act1`, `Act2`, `Act3`, `Act5`, `Act6` with `delta`-accumulated `animTime` & `badgeSurgeRemaining`; verified in `src/test/ActScenes.test.ts` and `src/test/SceneController.test.ts`.

#### REF-15 — In-App `Reduce 3D Motion` Toggle Ignored by HUD CSS Animations
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `HUD` | **Priority & Severity:** `P2 — Medium (WCAG 2.2 Motion Accessibility)`
- **Affected Files / Viewports:** `src/App.tsx:312-362`, `src/components/NavbarHUD.tsx:249, 345`, `src/components/WhisperStageHUD.tsx:113, 133, 165, 168, 173, 199`, `src/components/DiegeticHotspotLayer.tsx:202`, `src/index.css:304-319` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:* Toggling `Reduce 3D Motion` in `NavbarHUD` stops Three.js camera/particle motion and `MagneticCursor`, but `isReducedMotion` is not propagated to `WhisperStageHUD`, `DiegeticHotspotLayer`, `SlideOverInspectionSheet`, or `NavbarHUD` CSS animations (`animate-pulse`, `.hotspot-pulse-ring`, `.cinema-reveal*`) unless OS `prefers-reduced-motion` is enabled.
  - *Expected:* Toggle `data-reduced-motion="true"` on `document.documentElement`/`body` (and/or pass `isReducedMotion` prop) and mirror `@media (prefers-reduced-motion: reduce)` CSS suppression rules onto `[data-reduced-motion="true"]` in `src/index.css`.
- **Objective Verification Criterion:** Unit/CDP test toggling `Reduce 3D Motion` in `NavbarHUD` asserts `document.documentElement.dataset.reducedMotion === 'true'` and computed `animationDuration` on `.hotspot-pulse-ring` / `.animate-pulse` collapses to `0s`/`none`.
- **Verification Evidence:** Synced `document.documentElement.dataset.reducedMotion` in `src/App.tsx`, mirrored reduced-motion suppression rules onto `html[data-reduced-motion="true"]` in `src/index.css`, and propagated `isReducedMotion` across active HUD components (`NavbarHUD`, `WhisperStageHUD`, `DiegeticHotspotLayer`, `SlideOverInspectionSheet`); verified in `src/test/App.test.tsx`, `src/test/M3HudComponents.test.tsx`, `src/test/NavbarHUD.test.tsx`, and CDP `src/test/VisualCapture.test.ts`.

#### REF-16 — `CinemaTimelineHUD` Narrow Scrub Track Hitbox (`6px`) & Chapter Button Overlap at `320px`
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `HUD`, `Responsive` | **Priority & Severity:** `P2 — Medium (Pointer/Touch Ergonomics)`
- **Affected Files / Viewports:** `src/components/CinemaTimelineHUD.tsx:228, 245-270, 330` · **All viewports (acute at `320px`–`375px` touch)**
- **Observed vs. Expected Behavior:**
  - *Observed:* Pointer scrub listeners (`onPointerDown`/`Move`/`Up`) attach to `trackRef` (`h-1.5` = `6px` height) rather than the taller pill wrapper, making scrub acquisition difficult on touch/mouse. At `320px`, `w-6` (`24px`) chapter buttons on a `~116px` track (`~23.2px` step) overlap adjacent hitboxes by `0.8px`.
  - *Expected:* Move scrub pointer handlers to a `min-h-[28px]` hit wrapper centered over the `h-1.5` visual bar, and tighten chapter button width (`w-5 sm:w-11` below `360px`) so adjacent boxes never overlap.
- **Objective Verification Criterion:** `CinemaTimelineHUD.test.tsx` verifies pointer drag `8px` off track center updates `scrollProgress`, and at `320px` adjacent chapter button bounding boxes have `0px` overlap.
- **Verification Evidence:** Expanded `cinema-timeline-track` pointer scrub hit wrapper to `min-h-[28px]` over the `h-1.5` bar and tightened `<360px` chapter buttons (`w-5 min-[360px]:w-6`) in `src/components/CinemaTimelineHUD.tsx`; verified in `src/test/CinemaTimelineHUD.test.tsx` and CDP `src/test/VisualCapture.test.ts` (`0px` overlap at `320x568`).

#### REF-17 — `SlideOverInspectionSheet` Scroll-Spy Desync, Header Truncation (`862px`/`375px`), Companion Occlusion (`862px`), & `30px` Mobile Lens Pills
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `HUD`, `Responsive` | **Priority & Severity:** `P2 — Medium (Sheet UX & Touch Targets)`
- **Affected Files / Viewports:** `src/components/SlideOverInspectionSheet.tsx:145-162, 189-207, 278, 286-347` · **`862x900`, `375x812`, `320px`**
- **Observed vs. Expected Behavior:**
  - *Observed (Static + Live CDP `narrow_862_sheet_open.png`, `mobile_375_sheet_open.png`):*
    1. Manual scrolling inside the sheet updates `highlightedActIndex` (tab highlights), while header `activeAct.actBadge` and `activeSubTargets` stay pinned to the `activeActIndex` prop.
    2. On `375px`, `210px` of `01..06` tabs + close button leaves `~105px` for the title, truncating `ACT 06 • TH...` (and `ACT 01 • TITANIUM...` at `862px`).
    3. At `862x900`, the `440px` (`51%`) sheet partially occludes the Companion's right hand on the 3D stage.
    4. Act 6 lens pills inside the mobile sheet measure `height: 30px` (`< 36px` comfortable touch target).
  - *Expected:* Sync header badge/sub-target bar with `highlightedActIndex`, wrap `01..06` tabs onto a dedicated `<640px` sub-row so the title never truncates, increase mobile sheet lens pill touch height (`min-h-[36px]`), and consider `sm:w-[380px] md:w-[420px] lg:w-[440px] xl:w-[500px]` to preserve Companion framing at `862px`.
- **Objective Verification Criterion:** Unit + CDP test scrolling sheet to Chapter 03 verifies header badge and sub-target pills match Act 03; at `375x812` and `862x900`, `actBadge.scrollWidth <= actBadge.clientWidth` and Act 6 lens pills measure `height >= 36px`.
- **Verification Evidence:** Synced header badge & sub-targets with `highlightedActIndex = scrollSpyActIndex ?? activeActIndex`, added `scrollRequestNonce` for same-act tab return, wrapped `<1280px` tabs, enforced `min-h-[36px]` Act 6 lens pills, and tuned sheet widths (`sm:w-[380px] md:w-[420px] lg:w-[440px] xl:w-[500px]`) in lockstep with `src/utils/inspectionSheetBounds.ts` (`Number.isFinite` safe); verified in `src/test/M3HudComponents.test.tsx`, `src/test/App.test.tsx`, and CDP `src/test/VisualCapture.test.ts`.

#### REF-18 — `SoundEngine` Untracked Chime Timers, Unthrottled Hover Ticks, Idle Pad Oscillators, & Act Audio Transition Timing
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `3D/Audio` | **Priority & Severity:** `P2 — Medium (Audio Lifecycle & Timing)`
- **Affected Files / Viewports:** `src/graphics/core/SoundEngine.ts:234-260, 389-401, 467-478, 508-533`, `src/graphics/SceneController.ts:1797-1799`, `src/graphics/core/stationProgress.ts:1-76`, `src/hooks/useScrollProgress.ts:53` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:*
    1. `playSummitChime()` (`L396-399`) creates 3 untracked `setTimeout` callbacks that are never cleared in `dispose()` or on mute.
    2. `playHoverTick()` (`L234-260`) has no cooldown/throttle and does not disconnect nodes in `onended`.
    3. `stopAmbientSubBass()` (`L467-478`) zeros gain while leaving 3 oscillators running (`isPadRunning = true`).
    4. `SceneController` fires `playActTransition()` when `stationProgress.ts` advances `stIdx` at corridor end (`sp = 0.16, 0.36, ...`), trailing `useScrollProgress.ts:53` which switches HUD `activeSection` at corridor midpoint `w = 0.5` (`sp = 0.12, 0.32, ...`).
  - *Expected:* Track & clear chime timeouts on mute/`dispose()`, add a `50ms` cooldown + `onended` node disconnect in `playHoverTick()`, stop/cleanup pad oscillators after mute fade-out, and align act-transition audio cue with HUD midpoint `w >= 0.5`.
- **Objective Verification Criterion:** `SoundEngine.test.ts` asserts `playSummitChime()` followed immediately by `dispose()` cancels pending timeouts (`0` post-dispose oscillators), and rapid `playHoverTick()` calls within `50ms` create only `1` oscillator.
- **Verification Evidence:** Tracked/cleared `chimeTimers` on mute/`dispose()`, added `50ms` `playHoverTick()` cooldown + `onended` disconnect, stopped/disconnected idle pad oscillators via `padStopTimer` in `src/graphics/core/SoundEngine.ts`, and decoupled `syncAudioActTransition(stIdx, w)` at `w >= 0.5` in `src/graphics/SceneController.ts`; verified in `src/test/SoundEngine.test.ts` and `src/test/SceneController.test.ts`.

#### REF-19 — Companion v4.3 `Gesture_Usher` Infinite Sheet Loop, `Turn_Greet` Overrun, & `crossFadeTo` `warp` Mismatch
- **Status:** `[DONE]` (Wave 3)
- **Domain:** `Avatar v4.3` | **Priority & Severity:** `P2 — Medium (Character Animation Polish)`
- **Affected Files / Viewports:** `src/graphics/SceneController.ts:1621, 1782, 3019, 3051-3055, 3149-3156` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:*
    1. `isPassiveUsher` (`L3019`) loops `Gesture_Usher` (`2.5s`) indefinitely while `isSheetOpen` is true instead of playing a natural usher once on open/focus change.
    2. `act6ArrivalGreetUntil` (`2.4s`, `L1782`) and `handshakeWaveUntil` (`3.0s`, `L1621`) exceed the `2.0s` `Turn_Greet` clip duration, causing awkward partial loops.
    3. `crossFadeTo(..., 0.30, true)` (`L3149`) passes `warp = true` immediately before `L3153` overwrites `action.timeScale`.
  - *Expected:* Limit passive sheet ushering to an initial `2.5s` pulse on sheet open / sub-target switch (then settle into `Idle_Breathing` while keeping prop head-gaze), align `Turn_Greet` timers to `2.0s` (or `4.0s` for `2` full cycles), and pass `warp = false` in `crossFadeTo`.
- **Objective Verification Criterion:** `SceneController.test.ts` asserts `act6ArrivalGreetUntil` completes `1` clean `2.0s` `Turn_Greet` cycle, `isSheetOpen` settles from `Gesture_Usher` to `Idle_Breathing` after `2.5s`, and `crossFadeTo` is invoked with `warp = false`.
- **Verification Evidence:** Bounded sheet-open `Gesture_Usher` via `2.5s` `sheetUsherUntil` pulse (settling to `Idle_Breathing` while retaining head-gaze), aligned `handshakeWaveUntil` & `act6ArrivalGreetUntil` to `2.0s` `Turn_Greet`, and passed `warp = false` in `crossFadeTo` in `src/graphics/SceneController.ts`; verified in `src/test/SceneController.test.ts` and CDP `src/test/VisualCapture.test.ts`.

---

### P3 — Low-Severity Polish & Code Hygiene

#### REF-20 — `DepthPortraitMesh` Dead `dFdx/dFdy` `norm` Shader Line & Missing Texture Load `isDisposed` Guard
- **Status:** `[DONE]` (Wave 4)
- **Domain:** `3D/Audio` | **Priority & Severity:** `P3 — Low (Shader & Disposal Hygiene)`
- **Affected Files / Viewports:** `src/graphics/persona/DepthPortraitMesh.ts:61, 123-143` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:* Fragment shader (`L61`) computes unused `vec3 norm = normalize(cross(dFdx(vViewDir), dFdy(vViewDir)));`, and `ensureLoaded()` lacks an `isDisposed` guard if `dispose()` occurs before `TextureLoader` resolves.
  - *Expected:* Remove the dead `norm` computation and dispose late-loaded textures when `this.isDisposed` is true.
- **Objective Verification Criterion:** Shader compiles cleanly in `SceneController.test.ts`; unit test disposing `DepthPortraitMesh` before mocked `TextureLoader` callback resolves verifies `texture.dispose()` is called and `material.uniforms.uMap.value` stays `null`.
- **Verification Evidence:** Removed unused `dFdx/dFdy` `norm` line in `src/graphics/persona/DepthPortraitMesh.ts`, added `isDisposed` guards on `ensureLoaded()`/`update()`/`dispose()`, disposed late-loaded textures in `onLoad`, and cleared `uniforms['uTexture'].value = null`; verified in `src/test/SceneController.test.ts`.

#### REF-21 — `Engine.getBackend()` Misleading `'webgpu'` Return & `render()` Loop WebGL Fault Resilience
- **Status:** `[DONE]` (Wave 4)
- **Domain:** `3D/Audio` | **Priority & Severity:** `P3 — Low (API Accuracy & Render Resilience)`
- **Affected Files / Viewports:** `src/graphics/core/Engine.ts:112, 131-145`, `src/graphics/SceneController.ts` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:* `detectGraphicsBackend()` / `getBackend()` (`Engine.ts:131-137`) returns `'webgpu'` whenever `navigator.gpu` exists even though `Engine` always instantiates `THREE.WebGLRenderer` (`L112`). Additionally, `SceneController`'s animation/render loop lacks a defensive `try/catch` around WebGL frame execution to prevent unhandled context errors from crashing the loop silently.
  - *Expected:* Return `'webgl2'` from `getBackend()` (reserving `isWebGPUSupported()` for capability checks) and wrap frame render calls with bounded error recovery/logging.
- **Objective Verification Criterion:** Unit test with truthy `navigator.gpu` asserts `engine.getBackend() === 'webgl2'`, and `SceneController` loop survives a simulated single-frame render exception without permanently halting RAF.
- **Verification Evidence:** Updated `src/graphics/core/Engine.ts` so `getBackend()` returns `'webgl2'` while `isWebGPUSupported()` preserves `navigator.gpu` checks (`try/catch` guarded), and wrapped `animate()` / `engine.render()` in bounded `try/catch` (`renderErrorCount`, `getRenderErrorCount()`) in `src/graphics/SceneController.ts`; verified in `src/test/SceneController.test.ts`.

#### REF-22 — `SlideOverInspectionSheet` `3.5s` Dispatch Auto-Clear & `WhisperStageHUD` Desktop Ghost `lg:pointer-events-auto` Blocker
- **Status:** `[DONE]` (Wave 4)
- **Domain:** `HUD` | **Priority & Severity:** `P3 — Low (UX Polish)`
- **Affected Files / Viewports:** `src/components/SlideOverInspectionSheet.tsx:263-267`, `src/components/WhisperStageHUD.tsx:106` · **All / Desktop `>=1024px`**
- **Observed vs. Expected Behavior:**
  - *Observed:* (a) `submitTimeoutRef` (`L263-267`) clears the `Dispatch Prepared` confirmation banner and resets the form after `3500ms`. (b) On `>=1024px` when `isSheetOpen = true`, `WhisperStageHUD`'s inner wrapper (`lg:pointer-events-auto`, `L106`) intercepts pointer hover/drag in empty gaps between title and pills over the 3D canvas.
  - *Expected:* Keep `Dispatch Prepared` persistent until the user clicks a `"Compose Another"` reset action (or `>=10s`), and keep `WhisperStageHUD`'s container `pointer-events-none` with `pointer-events-auto` strictly on interactive buttons/links.
- **Objective Verification Criterion:** Unit test verifying `Dispatch Prepared` remains visible past `3500ms` until reset, and pointer events on empty whitespace inside `WhisperStageHUD` pass through to canvas (`pointer-events: none`).
- **Verification Evidence:** Removed `submitTimeoutRef` (`3500ms` auto-clear) in `src/components/SlideOverInspectionSheet.tsx` so `"Dispatch Prepared"` persists until `"Compose Another"`, and kept `src/components/WhisperStageHUD.tsx` containers `pointer-events-none` with `pointer-events-auto` strictly on interactive buttons; verified in `src/test/M3HudComponents.test.tsx`, `src/test/App.test.tsx`, and CDP `src/test/VisualCapture.test.ts` (`elementFromPoint`).

#### REF-23 — iOS Safe-Area Insets (`viewport-fit=cover`), `320px` Dock/Tooltip Clearance, & Mobile Hotspot Label/Tooltip Truncation
- **Status:** `[DONE]` (Wave 4)
- **Domain:** `Responsive`, `HUD` | **Priority & Severity:** `P3 — Low (Mobile Polish)`
- **Affected Files / Viewports:** `index.html:6`, `src/components/SpatialStageControlDock.tsx:149`, `src/components/CinemaTimelineHUD.tsx:234`, `src/components/SlideOverInspectionSheet.tsx:278`, `src/components/DiegeticHotspotLayer.tsx:218-236` · **`375x812`, `320x568`, iOS notch/home-bar devices**
- **Observed vs. Expected Behavior:**
  - *Observed (Static + Live CDP `mobile_375_act1.png`):* No `viewport-fit=cover` or `env(safe-area-inset-bottom)` rules exist (`SpatialStageControlDock` `bottom-3` overlaps the iOS home bar). On `<640px`, `cinema-hover-preview` (`top-[calc(100%+10px)]`) touches `SlideOverInspectionSheet` (`top-[110px]`). At `320px`, `SpatialStageControlDock` (`whitespace-nowrap`) approaches `300px` max-width overflow. On `375x812`, unselected mobile hotspot pins show only numbers (`01`/`02`/`03`) and expanded tooltips truncate (`Founder & Executive ...` at `max-w-[min(42vw,180px)]`) over the 3D centerpiece.
  - *Expected:* Add `viewport-fit=cover` and `bottom-[max(0.75rem,env(safe-area-inset-bottom))]` on Dock, ensure mobile sheet top clearance below timeline preview, allow tighter `320px` Dock padding/copy, and widen/clamp mobile hotspot tooltip placement away from the centerpiece.
- **Objective Verification Criterion:** Static check confirming `viewport-fit=cover` + `env(safe-area-inset-bottom)`, plus CDP assertions at `320x568` (`dock.scrollWidth <= dock.clientWidth`, zero `scrollWidth > 320`) and `375x812` (expanded hotspot tooltip `scrollWidth <= clientWidth` or full readable title).
- **Verification Evidence:** Added `viewport-fit=cover` in `index.html`, `env(safe-area-inset-bottom)` + `<360px` compaction in `SpatialStageControlDock.tsx` / `WhisperStageHUD.tsx` / `SlideOverInspectionSheet.tsx` (`top-[122px]` mobile clearance below `CinemaTimelineHUD` preview), and sanitized wrapping mobile tooltips in `DiegeticHotspotLayer.tsx`; verified in `src/test/M3HudComponents.test.tsx`, `src/test/App.test.tsx`, and CDP `src/test/VisualCapture.test.ts` (`320x568` all 6 acts, `375x812`).

#### REF-24 — Unconditional `window.__sceneController` Production Exposure, Body Scroll-Lock Race, & `MagneticCursor` Listener
- **Status:** `[DONE]` (Wave 4)
- **Domain:** `HUD`, `3D/Audio` | **Priority & Severity:** `P3 — Low (Encapsulation & Runtime Hygiene)`
- **Affected Files / Viewports:** `src/graphics/SceneController.ts:855`, `src/components/ModalInspectionDrawer.tsx:14-24`, `src/components/NavbarHUD.tsx:64, 143`, `src/components/MagneticCursor.tsx:17-21` · **All viewports**
- **Observed vs. Expected Behavior:**
  - *Observed:* (a) `SceneController.ts:855` assigns `window.__sceneController = this` unconditionally in production builds. (b) `NavbarHUD` mutates `document.body.style.overflow = ''` independently of `ModalInspectionDrawer`'s ref-counted `activeDrawersCount`, risking premature scroll unlock when overlapping overlays close. (c) `MagneticCursor` reads `(hover: hover) and (pointer: fine)` only on mount without listening for `matchMedia` changes (e.g., 2-in-1 tablet/detachable keyboard switches).
  - *Expected:* Gate `window.__sceneController` behind `import.meta.env.DEV || import.meta.env.MODE === 'test'` (or explicit test flag used by `VisualCapture.test.ts`), share a centralized scroll-lock helper between `NavbarHUD` and `ModalInspectionDrawer`, and subscribe to `matchMedia.addEventListener('change', ...)` in `MagneticCursor`.
- **Objective Verification Criterion:** Production bundle scan or unit test verifies `window.__sceneController` is unset when non-test/non-dev, opening mobile nav + modal then closing one preserves `overflow: hidden`, and `MagneticCursor` reacts to mocked `matchMedia` change events.
- **Verification Evidence:** Gated `window.__sceneController`/`window.THREE` via `isSceneDebugEnabled()` in `src/graphics/SceneController.ts` & `src/types/globals.d.ts` (keeping `__ENABLE_SCENE_DEBUG__` opt-in in `VisualCapture.test.ts`), created ref-counted `src/utils/bodyScrollLock.ts` for `NavbarHUD.tsx` & `ModalInspectionDrawer.tsx`, and added `matchMedia` `'change'` listeners in `src/components/MagneticCursor.tsx`; verified in `src/test/{SceneController,NavbarHUD,ModalInspectionDrawer,M3HudComponents,VisualCapture}.test.*`.

#### REF-25 — Orphaned Legacy Section Components, Unused Starter Assets, & Stale `README.md` Reference
- **Status:** `[DONE]` (Wave 4)
- **Domain:** `HUD` | **Priority & Severity:** `P3 — Low (Repository Hygiene)`
- **Affected Files / Viewports:** `src/components/HeroSection.tsx`, `CareerTimelineSection.tsx`, `CredentialVaultSection.tsx`, `SummitSection.tsx`, `AISolutionsSection.tsx`, `ActionCenterSection.tsx`, `MarqueeTicker.tsx`, `src/App.css`, `src/assets/{hero.png,react.svg,vite.svg}`, `README.md:13` · **N/A (Build/Repo)**
- **Observed vs. Expected Behavior:**
  - *Observed:* Seven post-ADR-009 legacy section components (`HeroSection.tsx` et al.), `src/App.css`, and Vite starter `src/assets/*` are unmounted in `App.tsx` (imported only by legacy unit tests), while `README.md:13` still documents the archived `Asian_M_3_Busi.glb` asset instead of `zachary_companion.glb` (`v4.3`).
  - *Expected:* Update `README.md` to reference `zachary_companion.glb` (`v4.3`), remove unused `src/App.css` and `src/assets/*`, and either archive/prune unmounted legacy section components (with their corresponding tests if retired) or mark them explicitly deprecated.
- **Objective Verification Criterion:** `README.md` contains zero references to `Asian_M_3_Busi.glb`, unused starter assets are removed, and `npm run build`, `npm run lint`, and `npm test` pass cleanly.
- **Verification Evidence:** Deleted the 7 unmounted legacy section components, 6 retired `.test.tsx` files, `src/App.css`, and `src/assets/{hero.png,react.svg,vite.svg}`, pruned `scripts/test-summary.mjs` (`20` suites), and updated `README.md` (`zachary_companion.glb` v4.3, `0` `Asian_M_3_Busi` references, `workflow_dispatch` deploy docs); verified via `src/test/ExternalLinksIntegrity.test.tsx`, `npm run build`, `npm run lint`, and `npm test` (`20/20` suites, `228/228` tests).

---

## 4. Recommended Execution Waves

To prevent merge conflicts and preserve clean test increments, execute the fixes in 4 scoped waves:

### Wave 1 — P0 Blockers & Core State/Focus Integrity
- **Scope:** `REF-01` (dual-`Escape`), `REF-02` (sheet focus-on-open/restore), `REF-03` (Dock explode state sync + remove dual-dispatch double audio), `REF-04` (Act 03 `"All Credentials"` filter fix).
- **Primary Files:** `SlideOverInspectionSheet.tsx`, `ModalInspectionDrawer.tsx`, `WhisperStageHUD.tsx`, `SpatialStageControlDock.tsx`, `SceneController.ts`.
- **Wave 1 Exit Check:** `npm run build && npm run lint` + targeted Vitest tests (`M3HudComponents.test.tsx`, `SceneController.test.ts`, `App.test.tsx`).

### Wave 2 — P1 Responsive Collisions, Mobile Scroll & Act 1 Drag-vs-Click
- **Scope:** `REF-05` (`862x900` whisper/dock overlap), `REF-06` (`375x812` Act 06 instant initial scroll), `REF-07` (Act 1 click-vs-drag threshold + `pointercancel`/`blur` + delta inertia), `REF-08` (`640px–1024px` sheet-open hotspot culling/`openLeft`), `REF-09` (`1024x900` `4.9px` hotspot/whisper clearance), `REF-10` (`375px` pill growth cap + expanded `VisualCapture.test.ts` matrix across `862x900`, `1024x900`, `640x800`, `375x812` all 6 acts, `320x568`).
- **Primary Files:** `WhisperStageHUD.tsx`, `SpatialStageControlDock.tsx`, `SlideOverInspectionSheet.tsx`, `DiegeticHotspotLayer.tsx`, `SceneController.ts`, `Act1StrategicCore.ts`, `VisualCapture.test.ts`.
- **Wave 2 Exit Check:** `npm test` (`BypassSandbox: true` for CDP) verifying `0` overlaps across the entire expanded viewport matrix and `0.00%` golden baseline regressions (or intentionally reviewed baseline updates if layout shifts).

### Wave 3 — P2 3D Lifecycle, Audio, Mobile Framing & Companion v4.3 Polish
- **Scope:** `REF-11` (`ParticleLattice` Act 6 slice & wave culling), `REF-12` (6-Act async GLB `isDisposed`), `REF-13` (mobile `avatarRig.scale` decoupling & portrait `focusLookAt.x`), `REF-14` (Act 5 `Gesture_Present` & `delta`-based timers), `REF-15` (in-app `data-reduced-motion` HUD sync), `REF-16` (`CinemaTimelineHUD` scrub hitbox & `320px` spacing), `REF-17` (sheet scroll-spy header sync, `<640px` tab wrapping, `36px` mobile lens pills, `862px` width tuning), `REF-18` (`SoundEngine` timers/throttle/pad/midpoint cue), `REF-19` (`Gesture_Usher` one-shot/idle settle, `Turn_Greet` `2.0s` alignment, `warp = false`).
- **Primary Files:** `ParticleLattice.ts`, `Act1..Act6`, `CameraRig.ts`, `SceneController.ts`, `SoundEngine.ts`, `stationProgress.ts`, `App.tsx`, `NavbarHUD.tsx`, `CinemaTimelineHUD.tsx`, `SlideOverInspectionSheet.tsx`, `index.css`.
- **Wave 3 Exit Check:** Full `npm run build`, `npm run lint`, `npm test` (`BypassSandbox: true`), and `node d:\omni-workstation\scripts\audit-webgl-governance.mjs --project ZacharyPortfolio`.

### Wave 4 — P3 Polish, Encapsulation & Repository Hygiene
- **Scope:** `REF-20` (`DepthPortraitMesh`), `REF-21` (`Engine.getBackend()` & `render()` resilience), `REF-22` (persistent dispatch banner & Whisper ghost pointer), `REF-23` (iOS safe-area, `320px` dock/tooltip polish), `REF-24` (`window.__sceneController` guard, shared scroll-lock, `MagneticCursor` listener), `REF-25` (`README.md` update & legacy component/asset cleanup).
- **Primary Files:** `DepthPortraitMesh.ts`, `Engine.ts`, `SceneController.ts`, `index.html`, `SpatialStageControlDock.tsx`, `DiegeticHotspotLayer.tsx`, `NavbarHUD.tsx`, `ModalInspectionDrawer.tsx`, `MagneticCursor.tsx`, `README.md`, legacy sections/assets.

### Final Post-Fix Release Gate (Run After Wave 4)
1. `Set-Location d:\omni-workstation\projects\ZacharyPortfolio`
   - `npm run build` (0 TS/Vite errors)
   - `npm run lint` (0 warnings/errors)
   - `npm test` (`BypassSandbox: true`, 100% pass incl. expanded CDP viewport assertions + subpath `/omni-zacharyportfolio/` check)
   - *(Only if `.glb` or rig scripts change)* `D:\Blender\blender.exe --background --python-exit-code 1 --python scripts/verify_zachary_companion.py`
2. `Set-Location d:\omni-workstation`
   - `node scripts/audit-webgl-governance.mjs --project ZacharyPortfolio` (`0` violations)
   - `npm test` (VaultLinter `100/100`)
   - `npm run sync:all` (sync commits to GitHub while keeping `.github/workflows/deploy.yml` `workflow_dispatch:` only; never auto-deploy).

---

## 5. Execution Status & Verification Evidence (REF-01–REF-25)

All 25 items (`REF-01`–`REF-25`) were executed across Waves 1–4 and independently verified by Forensic Auditor, Adversarial Challenger, and Primary Reviewer gates.

### 5.1 Itemized Completion Matrix (`REF-01`–`REF-25`)

| ID | Wave | Priority | Summary & Primary Files | Status | Verification Evidence |
|---|---|---|---|---|---|
| `REF-01` | Wave 1 | `P0` | Dual-`Escape` propagation guard (`ModalInspectionDrawer.tsx`, `NavbarHUD.tsx`, `SlideOverInspectionSheet.tsx`) | `[DONE]` | `ModalInspectionDrawer.test.tsx`, `NavbarHUD.test.tsx`, `App.test.tsx` (1st `Escape` closes modal only, 2nd closes sheet) |
| `REF-02` | Wave 1 | `P0` | Sheet focus-on-open & focus-restoration (`SlideOverInspectionSheet.tsx`) | `[DONE]` | `M3HudComponents.test.tsx`, `App.test.tsx` (`1280x800` & `375x812` `<1024px` `inert` / unmounted pin fallback) |
| `REF-03` | Wave 1 | `P0` | Dock Act 1/5 explode state sync & single-cue audio (`SpatialStageControlDock.tsx`, `SceneController.ts`, `Act1StrategicCore.ts`, `Act5Frontier.ts`) | `[DONE]` | `SceneController.test.ts`, `M3HudComponents.test.tsx`, `SoundEngine.test.ts`, CDP `VisualCapture.test.ts` |
| `REF-04` | Wave 1 | `P0` | Act 03 `"All Credentials"` first-click fix (`SlideOverInspectionSheet.tsx`, `App.tsx`) | `[DONE]` | `M3HudComponents.test.tsx`, `App.test.tsx` (single click renders all `9` entries), `RapidInteractionsStress.test.tsx` |
| `REF-05` | Wave 2 | `P1` | `640px–862px` sheet-closed Whisper/Dock clearance (`WhisperStageHUD.tsx`) | `[DONE]` | `M3HudComponents.test.tsx`, CDP `VisualCapture.test.ts` at `640x800`, `768x1024`, `862x900` (`0` overlap) |
| `REF-06` | Wave 2 | `P1` | `375x812` instant initial open scroll (`SlideOverInspectionSheet.tsx`) | `[DONE]` | `App.test.tsx`, CDP `VisualCapture.test.ts` (`375x812` Act 06 open within `[sheetRect.top, sheetRect.top + 140]`) |
| `REF-07` | Wave 2 (+W3) | `P1` | Act 1 click-vs-drag (`<=5px` `pointerup`), `sp <= 0.16 && !isSheetOpen`, `pointercancel`/`window.blur`, exp inertia (`SceneController.ts`, `Act1StrategicCore.ts`) | `[DONE]` | `SceneController.test.ts`, CDP `VisualCapture.test.ts` (`ref07PointerMetrics`) |
| `REF-08` | Wave 2 (+W3) | `P1` | `640px–1024px` sheet-open hotspot culling & `openLeft` (`DiegeticHotspotLayer.tsx`, `inspectionSheetBounds.ts`) | `[DONE]` | `M3HudComponents.test.tsx`, CDP `VisualCapture.test.ts` at `862x700` & `1024x640` (`0` sheet intersections) |
| `REF-09` | Wave 2 (+W3) | `P1` | `1024x900` hotspot ↔ `WhisperStageHUD` vertical clearance (`DiegeticHotspotLayer.tsx`) | `[DONE]` | `M3HudComponents.test.tsx`, CDP `VisualCapture.test.ts` at `1024x900` across all 6 acts (`0` `hotspots_whisper` overlaps) |
| `REF-10` | Wave 2 | `P1` | `<640px` pill scroll cap & expanded CDP matrix (`WhisperStageHUD.tsx`, `VisualCapture.test.ts`) | `[DONE]` | `M3HudComponents.test.tsx`, CDP `VisualCapture.test.ts` (`375x812` & `320x568` all 6 acts, `0.00%` golden diff) |
| `REF-11` | Wave 3 | `P2` | Act 6 `[25000..29999]` lattice animation, wave culling & math dedup (`ParticleLattice.ts`) | `[DONE]` | `ParticleLattice.test.ts` (`sp = 1.0` warp & `sp >= 0.25` `kineticWaveField.visible === false`) |
| `REF-12` | Wave 3 | `P2` | Async GLB `isDisposed` + `disposeVRAM` guards (`Act1..Act6`, `SceneController.ts`) | `[DONE]` | `ActScenes.test.ts`, `SceneController.test.ts` (`0` attached children/leaks post-dispose) |
| `REF-13` | Wave 3 | `P2` | Mobile `avatarRig.scale` init, `StudioGroup` anchor & portrait `anchorX` (`SceneController.ts`, `CameraRig.ts`) | `[DONE]` | `SceneController.test.ts`, `CameraRig.test.ts`, CDP `VisualCapture.test.ts` |
| `REF-14` | Wave 3 | `P2` | Act 5 `Gesture_Present` & `delta`-based timers across `Act1..3,5,6` (`SceneController.ts`, `Act1..3,5,6`) | `[DONE]` | `SceneController.test.ts`, `ActScenes.test.ts` (`0` `Date.now()` calls in `src/graphics/acts/`) |
| `REF-15` | Wave 3 | `P2` | `data-reduced-motion` DOM/CSS sync & HUD suppression (`App.tsx`, `index.css`, HUD components) | `[DONE]` | `App.test.tsx`, `M3HudComponents.test.tsx`, `NavbarHUD.test.tsx`, CDP `VisualCapture.test.ts` |
| `REF-16` | Wave 3 | `P2` | `CinemaTimelineHUD` `min-h-[28px]` scrub wrapper & `320px` button clearance (`CinemaTimelineHUD.tsx`) | `[DONE]` | `CinemaTimelineHUD.test.tsx`, CDP `VisualCapture.test.ts` (`0px` chapter overlap at `320x568`) |
| `REF-17` | Wave 3 | `P2` | Sheet scroll-spy sync, `scrollRequestNonce`, `<1280px` tab wrap, `36px` pills & lockstep widths (`SlideOverInspectionSheet.tsx`, `inspectionSheetBounds.ts`) | `[DONE]` | `M3HudComponents.test.tsx`, `App.test.tsx`, CDP `VisualCapture.test.ts` |
| `REF-18` | Wave 3 | `P2` | `SoundEngine` chime/pad/hover-tick cleanup & `w >= 0.5` transition cue (`SoundEngine.ts`, `SceneController.ts`) | `[DONE]` | `SoundEngine.test.ts`, `SceneController.test.ts` |
| `REF-19` | Wave 3 | `P2` | `Gesture_Usher` `2.5s` sheet pulse, `2.0s` `Turn_Greet`, `crossFadeTo(..., false)` (`SceneController.ts`) | `[DONE]` | `SceneController.test.ts`, CDP `VisualCapture.test.ts` |
| `REF-20` | Wave 4 | `P3` | Remove dead `dFdx/dFdy` `norm` & add `isDisposed` `uTexture` guard (`DepthPortraitMesh.ts`) | `[DONE]` | `SceneController.test.ts` |
| `REF-21` | Wave 4 | `P3` | `Engine.getBackend() === 'webgl2'`, throwing `navigator.gpu` guard & render-loop `try/catch` (`Engine.ts`, `SceneController.ts`) | `[DONE]` | `SceneController.test.ts` |
| `REF-22` | Wave 4 | `P3` | Persistent `"Dispatch Prepared"` banner & `WhisperStageHUD` `pointer-events-none` passthrough (`SlideOverInspectionSheet.tsx`, `WhisperStageHUD.tsx`) | `[DONE]` | `M3HudComponents.test.tsx`, `App.test.tsx`, CDP `VisualCapture.test.ts` (`elementFromPoint`) |
| `REF-23` | Wave 4 | `P3` | `viewport-fit=cover`, safe-area insets, `320px` Dock/sheet clearance & wrapping mobile hotspot tooltips (`index.html`, HUD components) | `[DONE]` | `M3HudComponents.test.tsx`, `App.test.tsx`, CDP `VisualCapture.test.ts` (`320x568` all 6 acts, `375x812`) |
| `REF-24` | Wave 4 | `P3` | `isSceneDebugEnabled()` production gating, ref-counted `bodyScrollLock.ts` & `MagneticCursor` `matchMedia` listener | `[DONE]` | `SceneController.test.ts`, `NavbarHUD.test.tsx`, `ModalInspectionDrawer.test.tsx`, `M3HudComponents.test.tsx`, CDP `VisualCapture.test.ts` |
| `REF-25` | Wave 4 | `P3` | Delete 7 legacy sections + 6 retired tests + `App.css` + `src/assets/*`; prune `test-summary.mjs`; update `README.md` | `[DONE]` | `ExternalLinksIntegrity.test.tsx`, `npm run build`, `npm run lint`, `npm test` (`20/20` suites, `228/228` tests) |

### 5.2 Wave 1–4 Independent Gate Verdicts

| Wave | Scope | Auditor | Challenger | Primary Reviewer & Counts |
|---|---|---|---|---|
| Wave 1 (Iter 2) | `REF-01`–`REF-04` | **CLEAN** (`sub_orch_wave1_auditor_2`) | **CONFIRM** (`sub_orch_wave1_challenger_2`, `4/4` isolated probes) | **APPROVE** (`sub_orch_wave1_reviewer_2`): `26/26` suites, `224/224` tests, `0.00%` CDP diff, `0` WebGL violations |
| Wave 2 (Iter 1) | `REF-05`–`REF-10` | **CLEAN** (`sub_orch_wave2_auditor_1`) | **CONFIRM** (`sub_orch_wave2_challenger_1`, `17/18` probes, `0` real-Act violations) | **APPROVE** (`sub_orch_wave2_reviewer_1`): `26/26` suites, `230/230` tests, `0.00%` CDP diff, `0` WebGL violations |
| Wave 3 (Iter 2) | `REF-11`–`REF-19` (+W2 hardening) | **CLEAN** (`sub_orch_wave3_r2_auditor_2`) | **CONFIRM** (`sub_orch_wave3_r2_challenger_3`, `9/9` probes) | **APPROVE** (`sub_orch_wave3_r2_reviewer_3`): `26/26` suites, `249/249` tests, `0.00%` CDP diff, `0` WebGL violations |
| Wave 4 (Iter 2) | `REF-20`–`REF-25` | **CLEAN** (`sub_orch_wave4_auditor_2`) | **CONFIRM** (`sub_orch_wave4_challenger_2`, `7/7` probes, `132/132` targeted tests) | **APPROVE** (`sub_orch_wave4_reviewer_2`): `20/20` suites, `228/228` tests, `0.00%` CDP diff, `0` WebGL violations |

### 5.3 Post-Wave 4 Structured Test Scope Summary & Workspace Gate Status

- **Project Test Suite (`npm test` post-Wave 4, verified by `sub_orch_wave4_reviewer_2` across `20/20` suites, `228/228` tests, `244.63s`):**
  - **HUD, Integration & Hygiene (`7` suites, `74/74` passed):** `M3HudComponents` (`19`), `App` (`16`), `NavbarHUD` (`11`), `ModalInspectionDrawer` (`11`), `CinemaTimelineHUD` (`10`), `ExternalLinksIntegrity` (`6`), `RapidInteractionsStress` (`1`).
  - **WebGL / 3D / Audio / Rig (`12` suites, `153/153` passed):** `SceneController` (`113`), `ActScenes` (`8`), `StylizedCharacterRig` (`8`), `CameraRig` (`5`), `SoundEngine` (`4`), `ShippedGlbContract` (`3`), `stationProgress` (`3`), `assetUrl` (`3`), `ParticleLattice` (`2`), `ArmCalibration` (`2`), `CinemaSetsBuilder` (`1`), `CinemaSkyShader` (`1`).
  - **Live Chromium CDP (`VisualCapture.test.ts`, `1/1` passed, `126.03s`):** `0` browser/shader errors, **`0.00%` (`0`–`7`/`1,024,000 px`) diff across all `11` golden baselines (`1280x800`)**, full responsive viewport matrix (`1440x900`, `1024x900`, `1024x640`, `862x900`, `862x700`, `768x1024`, `640x800`, `375x812`, `320x568`), and non-debug production check (`window.__sceneController` & `window.THREE` both `'undefined'`).
- **Milestone 5 Step 5a Static & Workspace Gates (Verified After Wave 4):**
  - `npm run build` (`projects/ZacharyPortfolio`): **exit `0`** (`2041` modules in `3.31s`, `0` TS/Vite errors).
  - `npm run lint` (`projects/ZacharyPortfolio`): **exit `0`** (`0` warnings, `0` errors across `68` files / `116` rules in `121ms`).
  - `node scripts/audit-webgl-governance.mjs --project ZacharyPortfolio` (`d:\omni-workstation`): **exit `0`** (`0` violations).
  - `npm test` (`d:\omni-workstation`): **exit `0`**, **`22/22` tests passed** in `9948.18ms` (**VaultLinter `100/100`**, `277` audited notes, `890` wikilinks, `0` errors, `0` warnings).
  - **R2 Guardrails Confirmed:** All `7` `public/models/**/*.glb` remain Git LFS tracked and unmodified; `.github/workflows/deploy.yml` remains `on: workflow_dispatch:` only; Act 1 plinth copy `'3.75 FIRST-CLASS BSC • 3.89 DIP'` and `PropertyMixer` head-gaze math remain intact.

### 5.4 Continuation Verification & Remediation Pass (2026-12-03/04 — Teamwork Victory Audit)

- **Scope:** Full independent re-verification of `REF-01`–`REF-25` and known regressions `(a)`–`(e)` across static code, unit/integration suites, and adversarial multi-viewport Chromium CDP probes (`320x568`–`1440x900`), with zero test modifications (`0` diffs in `src/test/**`).
- **Remediations Landed (`3` HUD Components):**
  - `src/components/DiegeticHotspotLayer.tsx` (`REF-09` / `REG-D`): Removed the `viewport.width < 1280` gate on HUD clamping so `hudBounds.whisper`/`dock` clamping runs at `>= 1280px` closed as well, clearing the `1280x800` `#summit` `schaan-hq` vs `WhisperStageHUD` overlap (`8.00px` clearance, `0` overlaps across 120 CDP cells).
  - `src/components/CinemaTimelineHUD.tsx` (`REF-16`): Added `> 4px` horizontal pointer-drag promotion from sibling chapter buttons (`pendingButtonDragRef`, `window` pointer listeners with unmount cleanup, deferred `setPointerCapture`, `suppressNextButtonClickRef`, `touch-none`), fixing `320x568` off-center timeline scrubbing while preserving tap/click chapter jumps and `0px` dot overlap.
  - `src/components/SlideOverInspectionSheet.tsx` (`REF-17`): Switched `<aside>` to `transition-[transform,opacity] duration-300` and chapter tabs to `transition-colors`, preserved `xl:order-2`/`xl:w-auto`, and compacted `xl:` tabs (`xl:min-w-[26px]`) and badge tracking (`xl:tracking-[0.11em]`) (`0/30` badge truncations, `0/16` resize collapses across `1024 <-> 1280 <-> 1440`).
- **Independent Verification Gates (`VICTORY CONFIRMED`):**
  - `npm run build` (`projects/ZacharyPortfolio`): **exit `0`** (`2041` modules in `2.45s`, `0` TS/bundler errors).
  - `npm run lint` (`projects/ZacharyPortfolio`): **exit `0`** (`0` warnings, `0` errors across `68` files / `116` rules in `80ms`).
  - `npm test` (`projects/ZacharyPortfolio`, Chromium CDP): **exit `0`** (**`20/20` suites, `228/228` tests** in `152.83s`; `11/11` golden baselines `<= 0.02%` pixel diff vs `1.50%` threshold).
  - `node scripts/audit-webgl-governance.mjs --project ZacharyPortfolio` (`d:\omni-workstation`): **exit `0`** (`0` violations).
  - `npm run audit:context` (`d:\omni-workstation`): **PASSED** (`AGENTS.md + GEMINI.md = 7909B`, `0` ghost skills).
  - `npm test` (`d:\omni-workstation`): **exit `0`** (**`23/23` tests**, `VaultLinter` `100/100`).

### 5.5 Wave 5A+5B Assessment, Structural Polish, WCAG 2.2 AA & Blind-Spot Closure (2026-12-04)

- **Baseline Assessment (`2b001dd` + `REFINEMENT_PLAN.md`):** Audited `REF-01`–`REF-25` across source and Chromium CDP renders (`22/25 PASS`, `3 PARTIAL`), targeting structural corridor clearances, Act 1 `03` console plinth clearance, WebGL/Audio resilience, HUD/mobile ergonomics, WCAG 2.2 AA compliance, full iOS safe-area insets, repo hygiene, and test blind-spot closure (without altering or rebuilding the Blender `.glb` rig).
- **3D Corridors, Plinth, Audio & Resilience (`9` source files):**
  - `src/graphics/sets/CinemaSetsBuilder.ts`: Fixed `updateAct4SunriseFade()` reduced-motion `0 * 1.0` opacity latch, offset Act 1 parting monolith blades (`apseRadius + 0.34 * open1`) to stop Z-fighting, added `updateLightShafts()` departure fades across `3→4`/`4→5`/`5→6` (`(1 - open3)`, `visAlpha4`, `(1 - open5)`) to clear the diagonal cyan slash, widened `FarAlpineRidge_Near_L/R` and `FarAlpineRidge_Distant_L/R` for Act `4→5` canyon clearance, added `floorBusbarGroup` retraction + `deepBulkheadRibs` radial iris expansion on `act5ReactorGate` for Act `5→6` clearance, hoisted shared portal geometries, and skipped hidden chapter group animation.
  - `src/graphics/acts/Act1StrategicCore.ts` & `Act5Frontier.ts`: Raised `ExecutiveDossierConsole` (`consolePivot` + `ExecutiveDossierBracket`) to eliminate Act 1 `03` plinth self-clipping and tracked `frontierHoloTextures` for disposal.
  - `src/graphics/persona/StylizedCharacterRig.ts`, `Engine.ts`, `SceneController.ts`, `SoundEngine.ts`, `ThreeCanvas.tsx`: Replaced `performance.now()` / frame-rate-dependent damping with delta-accumulated time and `Math.exp(-6 * delta)`; added WebGL context-loss/restore lifecycle + 30-error render circuit breaker; scoped `isPresenting` to owning acts; added multi-touch `activePointerId` isolation (with synthetic `PointerEvent.isPrimary` compatibility for non-touch pointers); added transient `SoundEngine` node cleanup (`bindNodeCleanup()`) and audio context `interrupted`/`suspended` recovery; and replaced invalid canvas container attributes (`aria-hidden="true"`).
- **HUD, WCAG 2.2 AA & iOS Safe-Area (`11` source files):**
  - `App.tsx`, `NavbarHUD.tsx`, `CinemaTimelineHUD.tsx`, `WhisperStageHUD.tsx`, `DiegeticHotspotLayer.tsx`, `SpatialStageControlDock.tsx`, `SlideOverInspectionSheet.tsx`, `ModalInspectionDrawer.tsx`, `MagneticCursor.tsx`, `usePrefersReducedMotion.ts`, `inspectionSheetBounds.ts`, `caseStudies.ts`, `index.css`: Added Skip Link (`#whisper-narrative`), `<h1 class="sr-only">`, internal mobile menu close button, uniform CTA row, desktop-resize focus recovery, `arriving at` corridor copy at `w >= 0.5`, single-row compact eyebrow, deeper `0.92` bottom scrim, `.scroll-fade-x` mobile pill fade masks, `ResizeObserver` timeline bottom clamping on hotspot pins, `ContactInquirySchema.safeParse()`, honest promise-based clipboard error handling, `aria-pressed` / `aria-expanded` states, AA contrast bumps (`#38bdf8`, `#a78bfa`), `env(safe-area-inset-*)` insets, `onMouseEnter` snap guard, and reduced-motion CSS keyframes suppression (plus removed dead CSS utility classes).
- **Repository Hygiene & Documentation:**
  - Removed unused legacy files (`public/icons.svg`, `src/store/useScrollStore.ts`, `src/data/portfolio-content.json`) and stale pre-Wave screenshots (`closeup_act1/4/6_*`), uninstalled unused packages (`clsx`, `tailwind-merge`, `zustand`), and updated `README.md`.
- **Test Blind-Spot Closure & Verification (`20/20` suites, `238/238` tests, `16/16` baselines):**
  - Added tests across `App.test.tsx` (`17`), `CinemaSetsBuilder.test.ts` (`4`), `SoundEngine.test.ts` (`4`), `M3HudComponents.test.tsx` (`21`), `NavbarHUD.test.tsx` (`12`), `CinemaTimelineHUD.test.tsx` (`11`), `SceneController.test.ts` (`114`), and `VisualCapture.test.ts` (`1`, covering dynamic `portalOpenOk`, `/omni-zacharyportfolio/` subpath `200` check, `ref10`/`ref17`, and `16` baselines including `2→3`..`5→6` corridors + `mobile_act3_crucible.png`).
  - Independent `research` Visual QA subagents returned **`VISUAL_QA_PASS`** across all `16` desktop/corridor captures and all `11` mobile/companion captures before refreshing golden baselines.
  - `npm run lint` (`projects/ZacharyPortfolio`): **exit `0`** (`0` warnings, `0` errors across `67` files / `116` rules in `88ms`).
  - `npm run build` (`projects/ZacharyPortfolio`): **exit `0`** (`2041` modules in `2.32s`).
  - `npm test` (`projects/ZacharyPortfolio`, Chromium CDP): **exit `0`** (**`20/20` suites, `238/238` tests** in `148.98s`; **`0.00%` (`0` px) diff across all `16/16` golden baselines**).
