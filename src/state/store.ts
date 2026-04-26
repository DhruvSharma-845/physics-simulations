import { create } from "zustand";
import type { Vec3 } from "../core/vec3";
import type { Charge, ChargeId, DragState, UnitMode } from "./types";

let _idCounter = 0;
const nextId = (): ChargeId => `c${++_idCounter}`;

type Store = {
  // scene
  charges: Charge[];
  selectedId: ChargeId | null;

  // display
  units: UnitMode;
  showForceArrows: boolean;

  // transient interaction
  drag: DragState;

  // actions
  addCharge: (q: number, position: Vec3) => ChargeId;
  updateCharge: (id: ChargeId, updates: Partial<Omit<Charge, "id">>) => void;
  deleteCharge: (id: ChargeId) => void;
  selectCharge: (id: ChargeId | null) => void;

  setUnits: (u: UnitMode) => void;
  setShowForceArrows: (v: boolean) => void;

  setDrag: (d: DragState) => void;
};

export const useStore = create<Store>((set) => ({
  charges: [],
  selectedId: null,
  units: "physics",
  showForceArrows: true,
  drag: { kind: "none" },

  addCharge: (q, position) => {
    const id = nextId();
    set((s) => ({
      charges: [...s.charges, { id, q, position, fixed: false }],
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

  setDrag: (d) => set({ drag: d }),
}));
