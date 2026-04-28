import { create } from "zustand";
import { ELECTRON_MASS } from "../core/constants";
import { advance, type Particle } from "../core/integrator";
import { vec3, type Vec3 } from "../core/vec3";
import type { Charge, ChargeId, DragState, UnitMode } from "./types";

let _idCounter = 0;
const nextId = (): ChargeId => `c${++_idCounter}`;

// Default time-scale: 1 wall second renders 1 femtosecond of simulated physics.
// The microscopic forces here would otherwise launch particles across the
// universe in one frame — see ARCHITECTURE.md for the dimensional analysis.
const DEFAULT_TIME_SCALE = 1e-15;

// Bounds for the time-scale slider, exposed by the UI as a log-scale range.
export const TIME_SCALE_MIN = 1e-17;
export const TIME_SCALE_MAX = 1e-13;

type Store = {
  // scene
  charges: Charge[];
  selectedId: ChargeId | null;

  // display
  units: UnitMode;
  showForceArrows: boolean;

  // simulation
  simRunning: boolean;
  timeScale: number; // simulated seconds per wall-clock second

  // transient interaction
  drag: DragState;

  // actions — scene
  addCharge: (q: number, position: Vec3) => ChargeId;
  updateCharge: (id: ChargeId, updates: Partial<Omit<Charge, "id">>) => void;
  deleteCharge: (id: ChargeId) => void;
  selectCharge: (id: ChargeId | null) => void;

  // actions — display
  setUnits: (u: UnitMode) => void;
  setShowForceArrows: (v: boolean) => void;

  // actions — simulation
  togglePlay: () => void;
  setSimRunning: (v: boolean) => void;
  setTimeScale: (s: number) => void;
  resetMotion: () => void; // zeroes all velocities, leaves positions/charges
  tick: (wallDt: number) => void; // called every animation frame

  // actions — drag
  setDrag: (d: DragState) => void;
};

// Convert a Charge (UI shape) to a Particle (integrator shape) and back.
const toParticle = (c: Charge): Particle => ({
  q: c.q,
  mass: c.mass,
  position: c.position,
  velocity: c.velocity,
  fixed: c.fixed,
});

export const useStore = create<Store>((set) => ({
  charges: [],
  selectedId: null,
  units: "physics",
  showForceArrows: true,
  simRunning: false,
  timeScale: DEFAULT_TIME_SCALE,
  drag: { kind: "none" },

  addCharge: (q, position) => {
    const id = nextId();
    set((s) => ({
      charges: [
        ...s.charges,
        {
          id,
          q,
          position,
          velocity: vec3(0, 0, 0),
          mass: ELECTRON_MASS,
          fixed: false,
        },
      ],
      selectedId: id,
    }));
    return id;
  },

  updateCharge: (id, updates) =>
    set((s) => ({
      charges: s.charges.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    })),

  deleteCharge: (id) =>
    set((s) => ({
      charges: s.charges.filter((c) => c.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
    })),

  selectCharge: (id) => set({ selectedId: id }),

  setUnits: (u) => set({ units: u }),
  setShowForceArrows: (v) => set({ showForceArrows: v }),

  togglePlay: () => set((s) => ({ simRunning: !s.simRunning })),
  setSimRunning: (v) => set({ simRunning: v }),
  setTimeScale: (timeScale) => set({ timeScale }),
  resetMotion: () =>
    set((s) => ({
      simRunning: false,
      charges: s.charges.map((c) => ({ ...c, velocity: vec3(0, 0, 0) })),
    })),

  // Integrate the system forward by wallDt × timeScale seconds. Skips work
  // when paused, when there are no charges, or when wallDt is degenerate
  // (tab was backgrounded — wallDt can be huge or zero).
  tick: (wallDt) => {
    const s = useStore.getState();
    if (!s.simRunning) return;
    if (s.charges.length === 0) return;
    if (!Number.isFinite(wallDt) || wallDt <= 0) return;
    // Cap wallDt to 1/30 s — if the tab was backgrounded for seconds, we
    // don't want to suddenly fast-forward the simulation by minutes.
    const wallDtCapped = Math.min(wallDt, 1 / 30);

    const simDt = wallDtCapped * s.timeScale;
    if (simDt <= 0) return;

    const particles = s.charges.map(toParticle);
    const next = advance(particles, simDt);
    set({
      charges: s.charges.map((c, i) => ({
        ...c,
        position: next[i]!.position,
        velocity: next[i]!.velocity,
      })),
    });
  },

  setDrag: (d) => set({ drag: d }),
}));
