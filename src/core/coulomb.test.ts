import { describe, it, expect } from "vitest";
import { coulombForce, coulombForceVector, netCoulombForce } from "./coulomb";
import { BOHR_RADIUS, ELEMENTARY_CHARGE } from "./constants";
import { type Vec3, vec3, sub, length, scale } from "./vec3";

const e = ELEMENTARY_CHARGE;

// Relative-tolerance comparison — needed because microscopic forces are ~1e-10 N
// and absolute toBeCloseTo precision doesn't work meaningfully at that scale.
const expectRelClose = (actual: number, expected: number, rel = 1e-9) => {
  expect(Math.abs((actual - expected) / expected)).toBeLessThan(rel);
};

// Compare vectors by total error magnitude relative to the expected magnitude.
// Avoids per-component zero-handling and matches how we'd judge "physically close."
const expectVecClose = (actual: Vec3, expected: Vec3, rel = 1e-9) => {
  const expMag = length(expected);
  const diffMag = length(sub(actual, expected));
  if (expMag === 0) {
    expect(diffMag).toBeLessThan(rel);
  } else {
    expect(diffMag / expMag).toBeLessThan(rel);
  }
};

describe("coulombForce — physical correctness (textbook reference values)", () => {
  it("two electrons at 1 nm repel with ≈ 2.307×10⁻¹⁰ N", () => {
    const F = coulombForce(-e, -e, 1e-9);
    expect(F).toBeGreaterThan(0); // repulsive
    expect(Math.abs(F - 2.307e-10) / 2.307e-10).toBeLessThan(0.01);
  });

  it("electron and proton at the Bohr radius attract with ≈ 8.24×10⁻⁸ N", () => {
    const F = coulombForce(-e, +e, BOHR_RADIUS);
    expect(F).toBeLessThan(0); // attractive
    expect(Math.abs(F - -8.24e-8) / 8.24e-8).toBeLessThan(0.01);
  });
});

describe("coulombForce — sign convention", () => {
  it("same-sign charges yield a positive (repulsive) force", () => {
    expect(coulombForce(+e, +e, 1e-9)).toBeGreaterThan(0);
    expect(coulombForce(-e, -e, 1e-9)).toBeGreaterThan(0);
    expect(coulombForce(2 * e, 3 * e, 1e-9)).toBeGreaterThan(0);
  });

  it("opposite-sign charges yield a negative (attractive) force", () => {
    expect(coulombForce(+e, -e, 1e-9)).toBeLessThan(0);
    expect(coulombForce(-e, +e, 1e-9)).toBeLessThan(0);
  });

  it("a zero charge yields zero force", () => {
    expect(coulombForce(0, e, 1e-9)).toBe(0);
    expect(coulombForce(e, 0, 1e-9)).toBe(0);
    expect(coulombForce(0, 0, 1e-9)).toBe(0);
  });
});

describe("coulombForce — scaling laws", () => {
  it("inverse-square: doubling r quarters the force", () => {
    expectRelClose(coulombForce(e, e, 1e-9) / coulombForce(e, e, 2e-9), 4);
  });

  it("inverse-square: tripling r divides the force by 9", () => {
    expectRelClose(coulombForce(e, e, 1e-9) / coulombForce(e, e, 3e-9), 9);
  });

  it("linear in q₁: doubling q₁ doubles the force", () => {
    expectRelClose(
      coulombForce(2 * e, e, 1e-9) / coulombForce(e, e, 1e-9),
      2,
    );
  });

  it("bilinear in charges: F(2q₁, 3q₂, r) = 6·F(q₁, q₂, r)", () => {
    expectRelClose(
      coulombForce(2 * e, 3 * e, 1e-9) / coulombForce(e, e, 1e-9),
      6,
    );
  });

  it("symmetric in its charge arguments (F(q₁,q₂)=F(q₂,q₁))", () => {
    expect(coulombForce(e, 2 * e, 1e-9)).toBe(coulombForce(2 * e, e, 1e-9));
  });
});

describe("coulombForce — invalid inputs", () => {
  it("throws when distance is zero (singularity)", () => {
    expect(() => coulombForce(e, e, 0)).toThrow(RangeError);
  });

  it("throws when distance is negative", () => {
    expect(() => coulombForce(e, e, -1e-9)).toThrow(RangeError);
  });

  it("throws when distance is NaN", () => {
    expect(() => coulombForce(e, e, NaN)).toThrow(RangeError);
  });

  it("throws when distance is infinite", () => {
    expect(() => coulombForce(e, e, Infinity)).toThrow(RangeError);
  });

  it("throws when a charge is NaN", () => {
    expect(() => coulombForce(NaN, e, 1e-9)).toThrow(RangeError);
    expect(() => coulombForce(e, NaN, 1e-9)).toThrow(RangeError);
  });

  it("throws when a charge is infinite", () => {
    expect(() => coulombForce(Infinity, e, 1e-9)).toThrow(RangeError);
    expect(() => coulombForce(e, -Infinity, 1e-9)).toThrow(RangeError);
  });
});

describe("coulombForceVector — direction along the line of separation", () => {
  it("two same-sign charges on the x-axis: force on the right charge points +x (away from the left)", () => {
    const p1 = vec3(1e-9, 0, 0);
    const p2 = vec3(0, 0, 0);
    const F = coulombForceVector(-e, p1, -e, p2);
    expect(F.x).toBeGreaterThan(0);
    expect(Math.abs(F.y)).toBe(0);
    expect(Math.abs(F.z)).toBe(0);
  });

  it("opposite-sign charges on the x-axis: force on the right charge points −x (toward the left)", () => {
    const p1 = vec3(1e-9, 0, 0);
    const p2 = vec3(0, 0, 0);
    const F = coulombForceVector(+e, p1, -e, p2);
    expect(F.x).toBeLessThan(0);
    expect(Math.abs(F.y)).toBe(0);
    expect(Math.abs(F.z)).toBe(0);
  });

  it("matches scalar magnitude for an x-axis configuration (textbook 2.307×10⁻¹⁰ N)", () => {
    const F = coulombForceVector(-e, vec3(1e-9, 0, 0), -e, vec3(0, 0, 0));
    expect(length(F)).toBeGreaterThan(0);
    expect(Math.abs(length(F) - 2.307e-10) / 2.307e-10).toBeLessThan(0.01);
  });

  it("magnitude equals the scalar form for arbitrary 3D placement", () => {
    // p1 − p2 = (3, 4, 0), |r| = 5 m. Use macroscopic charges/distance — the law is scale-free.
    const F = coulombForceVector(1, vec3(3, 4, 0), 1, vec3(0, 0, 0));
    expectRelClose(length(F), coulombForce(1, 1, 5));
  });

  it("force vector is parallel to the separation vector (same sign ⇒ same direction)", () => {
    // For same-sign charges, F should equal scale(p1 − p2, |F| / |p1 − p2|).
    const p1 = vec3(2, 1, -3);
    const p2 = vec3(0, 0, 0);
    const F = coulombForceVector(2, p1, 3, p2);
    const r = sub(p1, p2);
    const expected = scale(r, length(F) / length(r));
    expectVecClose(F, expected);
  });

  it("for 2D configurations (z=0), the force has no z-component", () => {
    const F = coulombForceVector(e, vec3(2e-9, 3e-9, 0), -e, vec3(-1e-9, 1e-9, 0));
    expect(Math.abs(F.z)).toBe(0);
  });
});

describe("coulombForceVector — Newton's 3rd law", () => {
  it("F₂₁ = −F₁₂ (force on particle 2 is opposite to force on particle 1)", () => {
    const p1 = vec3(1e-9, 2e-9, -1e-9);
    const p2 = vec3(-2e-9, 0, 3e-9);
    const F12 = coulombForceVector(2 * e, p1, -3 * e, p2);
    const F21 = coulombForceVector(-3 * e, p2, 2 * e, p1);
    expectVecClose(F21, scale(F12, -1));
  });
});

describe("coulombForceVector — scaling laws", () => {
  it("inverse-square: doubling separation quarters the magnitude", () => {
    const F1 = coulombForceVector(e, vec3(1e-9, 0, 0), e, vec3(0, 0, 0));
    const F2 = coulombForceVector(e, vec3(2e-9, 0, 0), e, vec3(0, 0, 0));
    expectRelClose(length(F1) / length(F2), 4);
  });

  it("linear in each charge: F(2q₁, 3q₂, …) = 6·F(q₁, q₂, …) component-wise", () => {
    const p1 = vec3(1e-9, 2e-9, 0);
    const p2 = vec3(0, 0, 0);
    const F = coulombForceVector(e, p1, e, p2);
    const F6 = coulombForceVector(2 * e, p1, 3 * e, p2);
    expectVecClose(F6, scale(F, 6));
  });
});

describe("coulombForceVector — invalid inputs", () => {
  it("throws when the two particles are coincident", () => {
    expect(() =>
      coulombForceVector(e, vec3(1e-9, 0, 0), e, vec3(1e-9, 0, 0)),
    ).toThrow(RangeError);
    expect(() => coulombForceVector(e, vec3(0, 0, 0), e, vec3(0, 0, 0))).toThrow(
      RangeError,
    );
  });

  it("throws when a position component is NaN", () => {
    expect(() =>
      coulombForceVector(e, vec3(NaN, 0, 0), e, vec3(0, 0, 0)),
    ).toThrow(RangeError);
    expect(() =>
      coulombForceVector(e, vec3(0, 0, 0), e, vec3(0, NaN, 0)),
    ).toThrow(RangeError);
  });

  it("throws when a position component is infinite", () => {
    expect(() =>
      coulombForceVector(e, vec3(Infinity, 0, 0), e, vec3(0, 0, 0)),
    ).toThrow(RangeError);
  });

  it("throws when a charge is NaN", () => {
    expect(() =>
      coulombForceVector(NaN, vec3(1, 0, 0), e, vec3(0, 0, 0)),
    ).toThrow(RangeError);
  });

  it("throws when a charge is infinite", () => {
    expect(() =>
      coulombForceVector(Infinity, vec3(1, 0, 0), e, vec3(0, 0, 0)),
    ).toThrow(RangeError);
  });
});

describe("netCoulombForce — sum of pairwise forces", () => {
  it("with no other charges, the net force is the zero vector", () => {
    const F = netCoulombForce(e, vec3(0, 0, 0), []);
    expect(F).toEqual(vec3(0, 0, 0));
  });

  it("with one other charge, equals the pairwise force", () => {
    const p = vec3(0, 0, 0);
    const o = { q: e, p: vec3(1e-9, 0, 0) };
    const Fnet = netCoulombForce(e, p, [o]);
    const Fpair = coulombForceVector(e, p, o.q, o.p);
    expectVecClose(Fnet, Fpair);
  });

  it("symmetric configuration cancels: charge at origin between two equal charges", () => {
    // +e at origin, +e at +1nm and +e at −1nm on the x-axis.
    // Forces from the two flanking charges are equal and opposite ⇒ net = 0.
    const F = netCoulombForce(e, vec3(0, 0, 0), [
      { q: e, p: vec3(+1e-9, 0, 0) },
      { q: e, p: vec3(-1e-9, 0, 0) },
    ]);
    expect(length(F)).toBeLessThan(1e-25); // numerical zero, not strictly 0
  });

  it("linearity: net force from {a,b} equals pairwise(a) + pairwise(b)", () => {
    const p = vec3(0, 0, 0);
    const a = { q: 2 * e, p: vec3(2e-9, 0, 0) };
    const b = { q: -3 * e, p: vec3(0, 3e-9, 0) };
    const Fnet = netCoulombForce(e, p, [a, b]);
    const Fa = coulombForceVector(e, p, a.q, a.p);
    const Fb = coulombForceVector(e, p, b.q, b.p);
    expectVecClose(Fnet, vec3(Fa.x + Fb.x, Fa.y + Fb.y, Fa.z + Fb.z));
  });

  it("throws when the target coincides with one of the sources", () => {
    expect(() =>
      netCoulombForce(e, vec3(0, 0, 0), [
        { q: e, p: vec3(1e-9, 0, 0) },
        { q: e, p: vec3(0, 0, 0) }, // coincident
      ]),
    ).toThrow(RangeError);
  });
});
