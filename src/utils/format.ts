// Number formatting helpers — scientific notation with Unicode superscripts,
// signed-charge labels, etc.

const SUPER: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
  "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "-": "⁻", "+": "⁺",
};

const SUB: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
  "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
};

export const sup = (s: string | number): string =>
  String(s).split("").map((c) => SUPER[c] ?? c).join("");

export const sub = (s: string | number): string =>
  String(s).split("").map((c) => SUB[c] ?? c).join("");

// Scientific notation with 2-digit mantissa, Unicode superscript exponent.
export function sci(x: number, digits = 2): string {
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return "0";
  const sign = x < 0 ? "−" : "";
  const ax = Math.abs(x);
  const exp = Math.floor(Math.log10(ax));
  const mantissa = ax / Math.pow(10, exp);
  if (exp >= -2 && exp <= 3) {
    // Avoid "1.00×10⁰" — render as plain decimal in a small range.
    return `${sign}${(ax).toPrecision(digits + 1)}`;
  }
  return `${sign}${mantissa.toFixed(digits)}×10${sup(exp)}`;
}

// Convert a stable charge id like "c12" into a pretty label "Q₁₂".
export function chargeLabel(id: string): string {
  const num = id.replace(/^c/, "");
  return "Q" + sub(num);
}
