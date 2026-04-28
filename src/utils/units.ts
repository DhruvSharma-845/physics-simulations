// Unit conversions for display only. Internal state stays in SI base units.
import { ELECTRON_MASS, ELEMENTARY_CHARGE } from "../core/constants";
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

// Display mass in electron masses (mₑ) for the physics mode — pedagogically
// the right unit at this scale (electron = 1, proton ≈ 1836).
export function formatMass(mKg: number, mode: UnitMode): string {
  if (mode === "physics") return `${(mKg / ELECTRON_MASS).toFixed(2)} mₑ`;
  return `${sci(mKg)} kg`;
}

export function massFromDisplay(value: number, mode: UnitMode): number {
  return mode === "physics" ? value * ELECTRON_MASS : value;
}

export function massToDisplay(mKg: number, mode: UnitMode): number {
  return mode === "physics" ? mKg / ELECTRON_MASS : mKg;
}

export function unitsLabel(
  mode: UnitMode,
  kind: "charge" | "length" | "force" | "mass",
): string {
  if (mode === "physics") {
    return { charge: "e", length: "nm", force: "pN", mass: "mₑ" }[kind];
  }
  return { charge: "C", length: "m", force: "N", mass: "kg" }[kind];
}
