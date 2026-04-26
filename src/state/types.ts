import type { Vec3 } from "../core/vec3";

export type ChargeId = string;

export type Charge = {
  id: ChargeId;
  q: number;        // coulombs
  position: Vec3;   // meters
  fixed: boolean;   // not draggable when true (reserved for future)
};

export type UnitMode = "si" | "physics";

export type DragState =
  | { kind: "none" }
  // Dragging a tile from the top bar to drop a new charge.
  | { kind: "spawn"; sign: 1 | -1; clientX: number; clientY: number }
  // Dragging an existing charge to reposition it.
  | { kind: "move"; id: ChargeId };
