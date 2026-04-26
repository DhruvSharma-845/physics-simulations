# Architecture

This document captures the technical decisions for the physics simulator and the reasoning behind them. Read this before making structural changes.

## Goals that drove these choices

1. **Pedagogical first** — the user is learning E&M; the code should make the physics visible, testable, and easy to reason about.
2. **Web-first, multi-device** — runs on laptops and phones from a single URL, no install required.
3. **Both 2D and 3D** scenes from a single rendering pipeline.
4. **Both interactive and scripted** scenarios, sharing the same code path.
5. **Decoupled physics** — the math must be verifiable without the renderer. A bug in the physics should not look like a "weird visual."
6. **Future-proofed for native** — should be portable to a desktop shell (Tauri) later without rewriting the simulation.

## Tech stack

| Layer | Choice | Rationale |
|---|---|---|
| Language | **TypeScript** | Types pay off heavily for vector math and simulation state; user is fluent. |
| Build | **Vite** | Fastest dev loop, near-zero config, first-class TS. |
| UI framework | **React** | Best ecosystem fit with the rendering and state choices below. |
| 3D rendering | **Three.js via React Three Fiber (R3F)** | Three.js is the de facto WebGL library; R3F lets scenes be expressed as React components, so UI and scene live in the same paradigm. |
| 2D rendering | **R3F with an orthographic camera** | One renderer for 2D and 3D — less to learn, scene primitives are reusable. We will only drop to PixiJS if 2D performance becomes an issue (it won't at 100s of charges). |
| Scene helpers | **@react-three/drei** | Cameras, controls, gizmos, text labels — standard helpers, saves substantial work. |
| Sim state | **Zustand** | Tiny, no boilerplate, handles per-frame mutation cleanly. Redux/Recoil would be overkill. |
| Live params | **Leva** | Live sliders/knobs panel — perfect for tweaking constants and watching the system respond. |
| Plotting | **uPlot** or **Plotly** (TBD) | For potential-vs-distance, V-I curves, etc. Decide when phase 3 begins. |
| Testing | **Vitest** | Same engine as Vite, fast, zero-config TS support. |
| Hosting | **Vercel** or **Cloudflare Pages** | Static site, free tier, push-to-deploy, global CDN — fast on phones too. |
| Mobile | **PWA** (vite-plugin-pwa) | Installable on iOS/Android home screens; no app stores. |

## Module layout

The codebase is organized into three top-level modules with strict, one-directional dependencies:

```
core/        → Pure TypeScript. The physics.
             • Charge, Field, Vector, integrator, Coulomb's law, Gauss's law math.
             • No React, no Three.js, no DOM, no globals.
             • Unit-tested with Vitest.
             • Imports nothing from render/ or scenarios/.

render/      → R3F components that read core state and draw it.
             • Charge meshes, field-line visualizers, equipotential surfaces.
             • Imports core/ types and reads sim state.
             • Does not own physics logic.

scenarios/   → TS files defining named configurations.
             • dipole.ts, quadrupole.ts, parallel_plate_capacitor.ts, etc.
             • Pure data + initial condition functions calling core/ APIs.
             • Loaded by both interactive (load + edit) and scripted (load + run) modes.

ui/          → Control panels, scenario picker, Leva schemas.
             • Uses Zustand store for shared state with render/.
```

**Dependency direction:** `ui` and `render` may depend on `core` and `scenarios`. `core` and `scenarios` must not depend on `ui` or `render`. This rule is the key to keeping the physics testable and portable.

## Why the decoupling matters

- **Testable physics.** `expect(coulombForce(qA, qB, r)).toBeCloseTo(...)`. A failing test points at the math, not the renderer.
- **Same code path** for interactive and scripted scenarios — both just call into `core/` with different inputs.
- **Performance escape hatch.** If the sim ever gets heavy, `core/` can move into a Web Worker without touching the renderer.
- **Portable to native.** A Tauri wrapper reuses `core/` and `render/` unchanged.

## Deployment

- Build artifact is a static bundle (`vite build`).
- Pushed to Vercel (or Cloudflare Pages); one URL serves laptop and phone.
- PWA manifest + service worker for offline use and home-screen install.
- No backend in phase 1–3. Phase 4 (circuits) may still not need one — circuit solving is local.

## What we deliberately did not pick

| Rejected | Reason |
|---|---|
| Matter.js / Rapier (physics engines) | Built for rigid-body dynamics, not E&M. Writing Coulomb's law ourselves is the pedagogical point. |
| Unity / Unreal | Massive overkill; weeks of engine learning before touching physics. |
| Electron | Heavy (~200 MB), slow startup. Tauri is the answer if/when we need native. |
| Redux / Recoil | More ceremony than this app needs. Zustand is sufficient. |
| Pygame / Tkinter (Python native) | Sharing is awkward; visualization story is weaker than WebGL. Python may still be used in a Jupyter notebook for sanity-checking derivations. |
| Svelte / Vue | Fine choices, but R3F's React integration is the strongest in the ecosystem. |

## Open questions / decisions deferred

- **Plotting library** (uPlot vs Plotly vs Recharts) — decide at phase 3 when we actually plot something.
- **Touch interaction model** — pinch-to-zoom vs drag-charge can conflict on phones; will be designed up front in `render/` input handling but the exact gesture mapping is TBD.
- **Web Worker offload** — not needed at 100s of charges; revisit if phase 2/3 numerics get heavy.
- **Tauri shell** — only if a desktop distribution is ever wanted.
