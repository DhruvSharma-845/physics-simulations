# Physics Simulations

An interactive simulator for **electrostatics and electrodynamics**, built as a hands-on companion to learning the underlying physics. The simulator is pedagogical first: clarity, visualization, and connection to formulas matter more than maximal performance or production polish.

## Roadmap

The simulator grows alongside the physics being learned. Each phase should be solid before moving to the next.

1. **Charged particle interactions** via Coulomb's law — point charges, force fields, motion under mutual forces.
2. **Gauss's law** — flux through closed surfaces, fields from continuous charge distributions.
3. **Electric potential** — scalar field visualization, equipotential surfaces, potential-from-charge.
4. **Current, resistance, capacitance** — circuit-level simulation; resistors, capacitors, simple networks.

## Scope

- **2D and 3D** scenes (a single renderer handles both via camera choice).
- **Interactive sandbox** (drag charges, tweak parameters live) **and scripted scenarios** (named configurations: dipole, quadrupole, parallel-plate capacitor, etc.).
- **Web app**, deployed as a static site, runs on laptops and phones (PWA-installable).
- Up to a few hundred charges in phase 1 — well within a CPU budget.

## Tech stack (summary)

TypeScript · Vite · React · React Three Fiber (Three.js) · Zustand · Vitest · Vercel/Cloudflare Pages · PWA.

Leva is **deferred** — phase 1.0 uses a custom HTML right panel because the editor is specific to the selected charge (not a flat list of tweakables). Revisit when we have enough global tweakables (sim constants, force-arrow scale, etc.) to warrant it.

See **[ARCHITECTURE.md](./ARCHITECTURE.md)** for the full rationale, including rejected alternatives.

## Architectural rules (load-bearing — do not violate without discussion)

These are extracted from `ARCHITECTURE.md` and must hold for every change.

1. **Module layout & dependency direction.**
   ```
   core/        Pure TypeScript. The physics. No React, Three.js, DOM, globals.
                Coulomb's law, Vec3, Velocity-Verlet integrator (with softening).
   render/      R3F components that read core state and draw it.
                Includes <PhysicsTick> — the per-frame integrator pump.
   scenarios/   TS files defining named configurations (dipole, capacitor, …).
                Pure data + initial-condition functions calling core/ APIs.
   ui/          Control panels, scenario picker, charge tiles, formula readout,
                Play/Pause + speed slider.
   state/       Zustand store + types (Charge with q/m/v/fixed, DragState, UnitMode).
   utils/       Display formatting (sci notation, units conversion incl. mass).
   ```
   `ui`, `render`, and `state` may depend on `core` and `scenarios`. **`core` and `scenarios` must not depend on `ui`, `render`, or `state`.** This is the rule that keeps the physics testable and portable.

2. **One renderer for 2D and 3D.** R3F with a perspective camera for 3D, orthographic for 2D. Don't introduce a second 2D library (PixiJS, Konva, p5) without first showing R3F is the bottleneck.

3. **No physics engine.** No Matter.js, Rapier, ammo.js, etc. Writing Coulomb's law, Gauss's law, and the integrators ourselves is the pedagogical point.

4. **No backend in phases 1–3.** Static site only. Re-evaluate when phase 4 requires it (it probably won't).

5. **Future-portable to native.** Keep `core/` framework-free so a Tauri shell can wrap it without rewrites.

## Design decisions

Concrete conventions chosen during development. New code follows these; agents may add to this list.

### Units & constants
- **All physics APIs use SI base units** (m, kg, s, C, N). No internal scaling. Convert only at UI boundaries (e.g., display nm in a label) — never in the math.
- Use named constants from `src/core/constants.ts` (`ELEMENTARY_CHARGE`, `BOHR_RADIUS`, etc.) at call sites. `-ELEMENTARY_CHARGE` reads better than `-1.602e-19` and won't drift if precision is updated.

### Coulomb's law (`src/core/coulomb.ts`)
- Scalar form `coulombForce(q1, q2, r)` returns force along the line connecting the charges. **Sign:** `F > 0` ⇒ repulsive, `F < 0` ⇒ attractive.
- Vector form `coulombForceVector(q1, p1, q2, p2)` returns the **force on particle 1 due to particle 2** as a `Vec3` in newtons. For the force on particle 2, negate the result (Newton's 3rd law). Don't overload the scalar with optional position arguments — keep the two functions separate.
- Coulomb functions are **exact** — no softening parameter. If an integrator needs to avoid `r → 0` blow-ups, softening is the integrator's concern, not the law's.

### Motion / integrator (`src/core/integrator.ts`)
- **Velocity-Verlet** (symplectic) — chosen over Euler/RK4 because Coulomb dynamics need bounded long-term energy drift, not high single-step accuracy.
- **Plummer softening** with `ε = DEFAULT_SOFTENING_M = 5e-11 m`: replace `1/r²` with `1/(r²+ε²)` so close approaches don't blow up. Lives in the integrator, NOT in `core/coulomb.ts` — keep the law exact.
- `velocityVerletStep(particles, dt, softening)` is a pure function returning a new array; inputs are not mutated.
- `advance(particles, simDt, opts)` is the public entry point — it subdivides `simDt` into Verlet substeps no larger than `opts.maxStepDt` (default `5e-18 s`), capped at `opts.maxSubsteps` (default `1024`). Always use `advance`, not raw `velocityVerletStep`, from `state/`.
- Integrator throws `RangeError` on `dt ≤ 0`, negative softening, or non-finite particle fields. Same convention as `coulomb.ts`.

### Time-scale (wall-clock ↔ sim-clock)
- Real-time integration is meaningless at this scale — two electrons 1 nm apart accelerate at `~10²⁰ m/s²` and would leave the viewport in `~10⁻¹⁵ s`. The simulation must be slowed by many orders of magnitude to be visible.
- `state.timeScale` is the "simulated seconds per wall-clock second" factor. Default `1e-15` (1 wall-second renders 1 fs of physics). Slider range `1e-17 → 1e-13`, sliding in **log10 space** because the useful range spans orders of magnitude.
- `timeScale` is purely a render-loop concept. `core/integrator.ts` works in real SI seconds and never sees it. The conversion `simDt = wallDt * timeScale` happens exactly once, in `store.tick()`.
- `tick(wallDt)` caps `wallDt` at `1/30 s` so a backgrounded tab doesn't fast-forward the system by minutes when refocused.

### Simulation lifecycle
- `state.simRunning` defaults to **false** — new scenes start paused so the user can compose, then hit Play.
- `togglePlay()` flips it; `resetMotion()` pauses + zeros all velocities (useful when a configuration explodes).
- The Play button lives in the **top bar** (global control), not the per-charge editor.
- The render-loop pump is `<PhysicsTick>` in `src/render/Scene.tsx` — a no-render component that calls `useFrame((_, dt) => store.tick(dt))`. `tick` short-circuits when paused so this is effectively free.

### Mass and per-charge motion state
- `Charge` carries `mass: number` (kg) and `velocity: Vec3` (m/s) alongside `q` and `position`.
- New charges default to **electron mass** (`ELECTRON_MASS = 9.10938...e-31 kg`) and zero velocity.
- Mass is editable in the right panel as a separate input. In `physics` units mode the input is in electron masses (mₑ); in `si` mode it's in kg. Conversions live in `src/utils/units.ts` (`massFromDisplay`, `massToDisplay`, `formatMass`).
- The existing `Charge.fixed` flag now matters: fixed charges keep `velocity = 0` and the integrator skips their position update. Surface as a "Fixed (anchored)" checkbox in the right panel.

### Pointer drags vs the integrator
- When the user drags a charge while the simulation is running, `Backdrop.onPointerMove` writes `{ position, velocity: zero }` — otherwise the integrator fights the pointer and the drag feels slippery. Velocity resumes building from rest on release.

### Boundary behaviour
- Particles that leave the camera viewport are **not** clamped or reflected. They're still integrated; they just become invisible. This matches the physics literally and is consistent with the pedagogical "show what really happens" stance.

### Axis labels (`src/render/Grid.tsx :: AxisLabels`)
- Numeric tick labels at every major gridline (every 2 nm) plus `x (nm)` / `y (nm)` axis-tip indicators.
- Implemented as drei `<Html>` overlays, not in-canvas `<Text>` — because HTML labels stay at a fixed pixel size regardless of camera zoom or device PPI. World coordinates drive their position; CSS drives their size. Retina sharpness comes for free via the browser's `devicePixelRatio`.
- Tick label text respects the `units` toggle (nanometers in `physics` mode, scientific meters in `si` mode).

### Vectors (`src/core/vec3.ts`)
- `Vec3` is a plain readonly `{x, y, z}` object — framework-free so `core/` stays portable. The shape matches `THREE.Vector3` so `render/` can construct one directly without an adapter.
- Helpers (`sub`, `scale`, `lengthSq`, …) are pure functions, not class methods. Immutable by default. If a hot loop ever needs mutation, add a separate in-place API rather than mutating the existing one.
- 2D scenes use `Vec3` with `z = 0`. Don't introduce a separate `Vec2`.

### App layout & UX (phase 1.0)
- **Top bar** (`src/ui/TopBar.tsx`) — title + two draggable charge tiles (`+` / `−`). Pointerdown on a tile starts a "spawn" drag; the actual `addCharge` happens on pointerup over the canvas (handled in `Scene`'s `Backdrop`).
- **Canvas** (`src/render/Scene.tsx`) — R3F orthographic 2D. Camera bounds adapt to canvas aspect ratio: the smaller dimension always spans `2 × VIEWPORT_HALF_M` (10 nm half-extent), the larger spans more. Origin at center, **y-axis up** (physics convention).
- **Right panel** (`src/ui/RightPanel.tsx`) — selected-charge editor (numeric input for `q`, position readout, delete), display toggles (force arrows, units), full charge list. Custom HTML; **Leva is deferred** until we have enough global tweakables to warrant it.
- **Bottom readout** (`src/ui/BottomReadout.tsx`) — live formula for the selected charge's net force: symbolic form, pairwise contributions, total. Updates every render. The pedagogical centerpiece — keep it readable.
- **Spawn ghost** (`src/ui/SpawnGhost.tsx`) — HTML overlay that follows the pointer during a spawn drag, outside the R3F scene.

### Interaction model — drag-and-drop
- All drag interactions use **PointerEvents**, not HTML5 drag-and-drop (which is awkward on touch). Set `touch-action: none` on draggable elements and the canvas.
- `state.drag` is a discriminated union: `{kind:"none"}` | `{kind:"spawn", sign, clientX, clientY}` | `{kind:"move", id}`. State transitions:
  - Tile pointerdown → `spawn`. Backdrop pointerup → `addCharge` + `none`.
  - Charge mesh pointerdown → `move`. Backdrop pointerup → `none`.
  - **Window-level pointerup/pointercancel** (in `App.tsx`) is the safety net — it ends any drag if the pointer is released outside the canvas.
- The `Backdrop` is an invisible, raycast-receiving plane at `z = -0.1` behind everything else; charge meshes at `z = 0` get hit first, then the backdrop catches anything in empty space.
- ChargeMesh's `onPointerDown` calls `e.stopPropagation()` so the backdrop's deselect-on-click doesn't fire when clicking a charge. Other events (move, up) propagate normally — the backdrop handles them.
- **Touch implicit pointer capture.** When a drag starts on an HTML element *outside* the canvas (the tiles in `TopBar`), the touch pointer is implicitly captured by that element — subsequent move/up events never reach the canvas, so the drop silently fails on phones. Tile `onPointerDown` handlers must call `e.currentTarget.releasePointerCapture(e.pointerId)` immediately. Drags that start *inside* the canvas (charge moves) are unaffected because the canvas itself is the capture target.

### Visualization
- Charge sphere: red (`#e15453`) for `q ≥ 0`, blue (`#5390e1`) for `q < 0`. Radius scales as `cbrt(|q|/e)` so 8× larger q only doubles visual radius. Selection: yellow ring around the sphere.
- **Force arrows: adaptive scaling.** Each frame, find `max |F|` over all charges and set `scale = ARROW_TARGET_LENGTH / max |F|`. The longest arrow is always visible at a fixed pixel size; smaller forces shrink proportionally. This keeps arrows useful regardless of absolute force magnitudes.

### Display units
- **Internal state is always SI base units** (C, m, N). The unit toggle affects display only.
- Two modes: `"physics"` (e for charge, nm for length, pN for force) and `"si"` (C, m, N). Conversion functions in `src/utils/units.ts`. Default = `"physics"` (the user is learning at the microscopic scale).

### Input validation
- Physics functions throw `RangeError` for invalid inputs at the boundary: zero/negative distances, non-finite charges or distances. Don't silently propagate NaN — it produces "weird visuals" instead of a clear failure.

### Testing (`*.test.ts` next to source)
- Use **relative tolerance** for microscopic-scale comparisons (forces ~1e-10 N). `toBeCloseTo`'s absolute precision is meaningless at that scale.
- For vectors, compare **diff-magnitude / expected-magnitude** (helper `expectVecClose`), not component-by-component. Avoids per-component zero-handling.
- For "this component is zero" assertions, use `expect(Math.abs(F.y)).toBe(0)` — `toBe(0)` distinguishes `+0` from `-0` (uses `Object.is`), which surfaces as a phantom failure when math produces `-0`.
- Prefer **ratio tests** for physical laws (inverse-square, linearity, symmetry). They survive constant-redefinitions and isolate "is the formula right" from "is the constant right."
- Cover **positive** (valid physics) **and negative** (invalid input) scenarios for every public function.

### Code style for this project
- Pedagogical comments — naming the law (`Coulomb's law`, `Gauss's law`), the sign convention, the units — are encouraged here even though the global Claude Code guidance is "default to no comments." This is a learning project; the formulas *are* the value.
- Keep them **tight**: one or two lines, no multi-paragraph docstrings.
- Still skip comments that just restate what the code does.

## Pedagogical conventions

- **Tie code to the physics.** Name "Coulomb's law" when implementing the inverse-square force; reference Gauss's law when computing flux.
- **Call out approximations.** Note where the simulation diverges from the exact physics — numerical integration error, point-charge assumption, neglected radiation reaction, etc.
- **Verify physics in isolation.** A bug in the math will surface as a "weird visual" otherwise. Keep `core/` testable without any rendering.

## Non-goals

- A general rigid-body / collision physics engine.
- A backend, database, or multi-user features in phase 1–3.
- A native desktop app (may revisit via Tauri later).

## Updating this file

**This file is the contract between contributors (human or AI) and the project.** When you make a non-trivial architectural or design decision during development, update the relevant section above so future work inherits it automatically. Specifically:

- New convention adopted (units, error-handling style, naming, test pattern) → add to **Design decisions**.
- New module created or dependency rule changed → update **Architectural rules** and `ARCHITECTURE.md`.
- Decision reversed → edit the existing entry; don't leave stale guidance behind.
- Phase completed or scope shifted → update **Roadmap** / **Scope**.

Keep entries terse — one or two lines plus a code path. The full rationale belongs in `ARCHITECTURE.md` or a commit message; this file is the load-bearing summary.
