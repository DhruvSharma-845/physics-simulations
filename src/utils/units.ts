// Unit conversions for display only. Internal state stays in SI base units.
import { ELEMENTARY_CHARGE } from "../core/constants";
import type { UnitMode } from "../state/types";
import { sci } from "./format";

export function formatCharge(qC: number, mode: UnitMode): string {
  if (mode === "physics") {
    const e = qC / ELEMENTARY_CHARGE;
    const sign = e >= 0 ? "+" : "";
    return `${sign}${e.toFixed(2)} e`;
  }
  return `${sci(qC)} C`;
}

export function formatLength(rM: number, mode: UnitMode): string {
  if (mode === "physics") return `${(rM * 1e9).toFixed(2)} nm`;
  return `${sci(rM)} m`;
}

// Forces between elementary charges at nm scale are ~10⁻¹⁰ N — pN reads cleaner.
export function formatForce(fN: number, mode: UnitMode): string {
  if (mode === "physics") return `${(fN * 1e12).toFixed(3)} pN`;
  return `${sci(fN)} N`;
}

// Convert a value typed in display units back to SI base units.
export function chargeFromDisplay(value: number, mode: UnitMode): number {
  return mode === "physics" ? value * ELEMENTARY_CHARGE : value;
}

// Inverse — get the numeric value to show in an editable input.
export function chargeToDisplay(qC: number, mode: UnitMode): number {
  return mode === "physics" ? qC / ELEMENTARY_CHARGE : qC;
}

export function unitsLabel(mode: UnitMode, kind: "charge" | "length" | "force"): string {
  if (mode === "physics") {
    return { charge: "e", length: "nm", force: "pN" }[kind];
  }
  return { charge: "C", length: "m", force: "N" }[kind];
}
