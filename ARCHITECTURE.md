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
             • Charge math (Coulomb's law), Vec3, Velocity-Verlet integrator
               with Plummer softening, Gauss's law (later), constants.
             • No React, no Three.js, no DOM, no globals.
             • Unit-tested with Vitest.
             • Imports nothing from render/, ui/, or scenarios/.

render/      → R3F components that read core state and draw it.
             • Charge meshes, force arrows, axis labels, field-line
               visualizers (later), equipotential surfaces (later).
             • Hosts <PhysicsTick> — the per-frame pump that calls
               state.tick(wallDt) inside R3F's useFrame.
             • Imports core/ types and reads sim state.
             • Does not own physics logic.

scenarios/   → TS files defining named configurations.
             • dipole.ts, quadrupole.ts, parallel_plate_capacitor.ts, etc.
             • Pure data + initial condition functions calling core/ APIs.
             • Loaded by both interactive (load + edit) and scripted (load + run) modes.

ui/          → Control panels, scenario picker, Leva schemas.
             • Selected-charge editor (q, m, position, velocity, fixed),
               Play/Pause + speed slider, display toggles, charge list.
             • Uses Zustand store for shared state with render/.
```

**Dependency direction:** `ui` and `render` may depend on `core` and `scenarios`. `core` and `scenarios` must not depend on `ui` or `render`. This rule is the key to keeping the physics testable and portable.

## Why the decoupling matters

- **Testable physics.** `expect(coulombForce(qA, qB, r)).toBeCloseTo(...)`. A failing test points at the math, not the renderer.
- **Same code path** for interactive and scripted scenarios — both just call into `core/` with different inputs.
- **Performance escape hatch.** If the sim ever gets heavy, `core/` can move into a Web Worker without touching the renderer.
- **Portable to native.** A Tauri wrapper reuses `core/` and `render/` unchanged.

## Motion: integrator and time-scale

The physics is microscopic, but the display is wall-clock. Reconciling those is a load-bearing decision; the rationale lives here so we don't relitigate it.

### Why we don't run "real time"

Two electrons 1 nm apart feel `F ≈ 2.3 × 10⁻¹⁰ N`. With `m_e ≈ 9.1 × 10⁻³¹ kg`, that's `a ≈ 2.5 × 10²⁰ m/s²`. From rest, in **one wall second** they would travel `~10²⁰ m`. There is no way to display real-time dynamics at this scale — the first frame renders an empty screen.

Conclusion: the simulator must run a slow-motion clock. The user controls how slow.

### Time-scale factor (`state.timeScale`)

`timeScale` is the conversion: simulated seconds per wall-clock second.
- Default `1e-15` — 1 wall-second = 1 femtosecond of physics. Two electrons released 1 nm apart visibly accelerate over a few seconds of viewing.
- Slider range `1e-17 → 1e-13`, presented in **log10** because the useful zoom spans orders of magnitude.
- This factor is purely a render-loop concept. `core/integrator.ts` never sees it; it works in real SI seconds. The conversion `simDt = wallDt × timeScale` happens exactly once, in `state/store.ts :: tick()`.

### Why Velocity-Verlet, not Euler / RK4

| Scheme | Behaviour for inverse-square fields |
|---|---|
| Forward Euler | Drifts catastrophically; orbits spiral out. |
| RK4 | High single-step accuracy, but secular energy drift over long runs. |
| **Velocity-Verlet** | **Symplectic** — energy oscillates within a bounded band, never drifts. Same order of accuracy as RK2 at half the work. |

For a teaching tool where we want to *watch* charges interact for tens of seconds, bounded long-term error matters more than peak per-step accuracy. Verlet is the right pick.

### Plummer softening (in the integrator, not the law)

Coulomb's law diverges at `r = 0`. A point-charge sim would NaN the moment two particles overlap. We replace `1/r²` with `1/(r² + ε²)` (Plummer softening) inside the integrator, with `ε = 5e-11 m` (≈0.05 nm — smaller than any interaction we care about visualizing).

`core/coulomb.ts` stays exact — the Coulomb functions are textbook truth, used by `BottomReadout` to display the formula. Softening lives only in `core/integrator.ts`. This split is a hard rule: a pedagogical comment in `coulomb.ts` flags it explicitly.

### Substep loop

`integrator.advance(particles, simDt, opts)` subdivides `simDt` into Verlet substeps no larger than `opts.maxStepDt` (default `5e-18 s`), capped at `opts.maxSubsteps` (default `1024`). The cap is a safety valve so an aggressive `timeScale` slider never locks the browser. State changes outside this range degrade gracefully — particles still move, just less accurately.

### Render-loop wiring

`<PhysicsTick>` (in `src/render/Scene.tsx`) calls `useFrame((_, dt) => store.tick(dt))`. `tick` short-circuits when `simRunning === false` so the pump is effectively free when paused, and caps `wallDt` at `1/30 s` so a backgrounded tab doesn't fast-forward physics by minutes when the user refocuses.

### Pause-by-default lifecycle

`simRunning` defaults to `false`. New scenes start paused so the user can compose a configuration before pressing Play. `resetMotion()` zeroes all velocities and pauses — the "I broke it" escape hatch.

### Why per-charge motion state lives on `Charge`

`Charge` carries `velocity: Vec3` and `mass: number` alongside `q` and `position`. Alternative: keep motion state in a parallel array indexed by id. We took the inline approach because:
1. The integrator's `Particle` type maps 1:1 onto `Charge` minus `id`.
2. New `addCharge` calls naturally initialize the full state at one site.
3. Selecting a charge for the right-panel editor reads everything from one record.

The cost is that pure "scene" callers (the readout formula, force-arrow visualization) carry around `velocity`/`mass` they don't use. Acceptable at phase 1's scale.

### Boundary behaviour

Particles that fly out of the camera viewport are **not** clamped or reflected — they remain in state, the integrator keeps computing forces, they just stop being visible. Faithful physics over pedagogical caging. (Decision can be revisited if it confuses learners; soft walls would go in `state/store.ts :: tick()` not in the integrator.)

## Pixel-fidelity: PPI and the world-units boundary

The physics layer never sees pixels. `core/` works in meters, kilograms, seconds, coulombs. The only place world units convert to screen pixels is the orthographic camera setup in `src/render/Scene.tsx :: CameraController` — and Three.js + the browser do that conversion automatically, respecting `devicePixelRatio` so retina screens get more pixels but the same world span.

For UI overlays where pixel-constancy matters (axis tick labels, future formula bubbles), we use drei's `<Html>` rather than in-canvas `<Text>`. `<Html>` projects a world coordinate to screen-space each frame; the label content is a regular DOM node sized in CSS pixels. So tick labels stay 10–11 px tall on a phone, a 4K monitor, and a retina laptop, all without the physics layer knowing PPI exists.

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
