# Ang Zi Yang (Zachary) — 3D Storyline Portfolio

> **Live Deployment**: [https://zacharyang0309.github.io/omni-zacharyportfolio/](https://zacharyang0309.github.io/omni-zacharyportfolio/)  
> **Global Grand Champion** — Hilti IT Competition 2024 (Liechtenstein & Switzerland)  
> **Finalist** — Great AI Hackathon 2025

---

## Overview
A high-performance scrollytelling personal portfolio built with **React 19**, **Three.js WebGL**, and **Tailwind CSS**. Designed to bridge spatial 3D presence with ultra-responsive executive readability.

### Key Features
- **High-Fidelity 3D Avatar**: Rigged Pixar-anime likeness companion (`zachary_companion.glb`, `v4.3`, `1.55 MB` with `EXT_meshopt_compression`, `41,367` tris, `19` bones, `7` slotted NLA clips, `4` rest-zero facial morphs) featuring dynamic cursor gaze tracking, contrapposto idle breathing, and integrated titanium spectacles.
- **Interactive Scrollytelling Choreography**: Smooth waypoint-interpolated camera transitions across 6 thematic acts.
- **Modular Architecture Deep Dives**: Slide-over inspection sheet and modal drawers for 5 flagship enterprise & AI case studies (*Hireti*, *ChronoAI*, *Soft Space Payment Platform*, *Petronas PIES*, *Omni-Workstation*).
- **Verified National Press Vault**: Full citations with transcripts and canonical links from *The Star* ("To the Land of the Alps, we go!") and *APU Media News*.
- **Comprehensive Credentials**: Complete suite of all 7 Google Cloud GCPBoleh Skill Badges, Microsoft Azure AZ-900, Huawei Cloud HCCDA, and Google Project Management.
- **Enterprise-Grade Performance**: Sub-1.5s initial paint, clamped DPR, code-split vendor chunks (`three`, `react`, `lucide`), and full `prefers-reduced-motion` WCAG 2.2 AA accessibility support.

---

## Tech Stack
- **UI Framework**: React 19 + TypeScript
- **3D Graphics Engine**: Three.js (r186) + GLTFLoader
- **Styling**: Tailwind CSS v4 + Lucide Icons
- **Build & Bundler**: Vite v8 + Rolldown engine
- **Code Quality & Testing**: Oxlint (`npm run lint`) + Vitest across 20 active test suites (`npm test`, including Chromium CDP visual regression)
- **Deployment**: GitHub Pages via manual `workflow_dispatch` GitHub Actions workflow (`.github/workflows/deploy.yml`)

---

## Development

```bash
# Install dependencies
npm install

# Start local dev server (port 5173)
npm run dev

# Run static analysis
npm run lint

# Run unit, integration & CDP visual test suites
npm test

# Build for production
npm run build

# Preview production build
npm run preview
```

## Avatar refinement status

See [AVATAR_LATEST.md](AVATAR_LATEST.md) for the latest verified review model, changes, Blender checks and remaining work. The review candidate and the public model may differ.
