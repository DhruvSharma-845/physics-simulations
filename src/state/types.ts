import type { Vec3 } from "../core/vec3";

export type ChargeId = string;

export type Charge = {
  id: ChargeId;
  q: number;        // coulombs
  position: Vec3;   // meters
  velocity: Vec3;   // m/s — used by the integrator when the simulation runs
  mass: number;     // kg — defaults to electron mass for new charges
  fixed: boolean;   // not draggable, integrator skips it
};

export type UnitMode = "si" | "physics";

export type DragState =
  | { kind: "none" }
  // Dragging a tile from the top bar to drop a new charge.
  | { kind: "spawn"; sign: 1 | -1; clientX: number; clientY: number }
  // Dragging an existing charge to reposition it.
  | { kind: "move"; id: ChargeId };
