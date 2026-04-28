import { describe, it, expect } from "vitest";
import {
  advance,
  velocityVerletStep,
  type Particle,
} from "./integrator";
import { COULOMB_CONSTANT, ELECTRON_MASS, ELEMENTARY_CHARGE } from "./constants";
import { length, sub, vec3, type Vec3 } from "./vec3";

const e = ELEMENTARY_CHARGE;
const me = ELECTRON_MASS;

const expectVecClose = (actual: Vec3, expected: Vec3, rel = 1e-9) => {
  const expMag = length(expected);
  const diffMag = length(sub(actual, expected));
  if (expMag === 0) {
    expect(diffMag).toBeLessThan(rel);
  } else {
    expect(diffMag / expMag).toBeLessThan(rel);
  }
};

const electron = (p: Vec3, v: Vec3 = vec3(0, 0, 0)): Particle => ({
  q: -e,
  mass: me,
  position: p,
  velocity: v,
  fixed: false,
});

const fixedSource = (q: number, p: Vec3): Particle => ({
  q,
  mass: 1, // irrelevant when fixed
  position: p,
  velocity: vec3(0, 0, 0),
  fixed: true,
});

// Mechanical energy of an N-body system: ΣKE + Σpairs U(r).
// Uses softened potential to match what the integrator actually conserves —
// otherwise the comparison is unfair near close approaches.
const energy = (particles: Particle[], eps = 5e-11): number => {
  let ke = 0;
  for (const p of particles) {
    const v2 = p.velocity.x ** 2 + p.velocity.y ** 2 + p.velocity.z ** 2;
    ke += 0.5 * p.mass * v2;
  }
  let pe = 0;
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const a = particles[i]!;
      const b = particles[j]!;
      const dx = a.position.x - b.position.x;
      const dy = a.position.y - b.position.y;
      const dz = a.position.z - b.position.z;
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz + eps * eps);
      pe += (COULOMB_CONSTANT * a.q * b.q) / r;
    }
  }
  return ke + pe;
};

const totalMomentum = (particles: Particle[]): Vec3 => {
  let px = 0,
    py = 0,
    pz = 0;
  for (const p of particles) {
    px += p.mass * p.velocity.x;
    py += p.mass * p.velocity.y;
    pz += p.mass * p.velocity.z;
  }
  return vec3(px, py, pz);
};

describe("velocityVerletStep — trivial cases", () => {
  it("a lone particle with zero velocity does not move", () => {
    const p = electron(vec3(0, 0, 0));
    const [out] = velocityVerletStep([p], 1e-17);
    expect(out!.position).toEqual(vec3(0, 0, 0));
    expect(out!.velocity).toEqual(vec3(0, 0, 0));
  });

  it("a lone particle with constant velocity drifts linearly (no force ⇒ Newton's 1st law)", () => {
    const v = vec3(1000, 0, 0); // 1 km/s, arbitrary
    const dt = 1e-15;
    const p = electron(vec3(0, 0, 0), v);
    const [out] = velocityVerletStep([p], dt);
    expectVecClose(out!.position, vec3(v.x * dt, 0, 0));
    expectVecClose(out!.velocity, v);
  });

  it("returns a new array — inputs are not mutated", () => {
    const p = electron(vec3(1e-9, 0, 0));
    const before = { ...p, position: { ...p.position } };
    velocityVerletStep([p, electron(vec3(-1e-9, 0, 0))], 1e-17);
    expect(p.position).toEqual(before.position);
    expect(p.velocity).toEqual(before.velocity);
  });
});

describe("velocityVerletStep — symmetry (sanity)", () => {
  it("two electrons on the x-axis stay symmetric about the origin", () => {
    let state: Particle[] = [
      electron(vec3(+1e-9, 0, 0)),
      electron(vec3(-1e-9, 0, 0)),
    ];
    for (let i = 0; i < 100; i++) {
      state = velocityVerletStep(state, 1e-17);
    }
    // x-positions must be opposite, y/z components must remain zero.
    expect(state[0]!.position.x + state[1]!.position.x).toBeLessThan(1e-25);
    expect(Math.abs(state[0]!.position.y)).toBeLessThan(1e-25);
    expect(Math.abs(state[1]!.position.y)).toBeLessThan(1e-25);
    expect(state[0]!.velocity.x + state[1]!.velocity.x).toBeLessThan(1e-15);
  });

  it("two electrons released from rest 1 nm apart accelerate apart (repulsion)", () => {
    let state: Particle[] = [
      electron(vec3(+0.5e-9, 0, 0)),
      electron(vec3(-0.5e-9, 0, 0)),
    ];
    for (let i = 0; i < 200; i++) {
      state = velocityVerletStep(state, 1e-17);
    }
    expect(state[0]!.velocity.x).toBeGreaterThan(0);
    expect(state[1]!.velocity.x).toBeLessThan(0);
    expect(Math.abs(state[0]!.position.x)).toBeGreaterThan(0.5e-9);
  });
});

describe("velocityVerletStep — conservation laws", () => {
  it("conserves total momentum to machine precision (closed system, no fixed charges)", () => {
    let state: Particle[] = [
      electron(vec3(+0.5e-9, 0, 0), vec3(0, 1e4, 0)),
      electron(vec3(-0.5e-9, 0, 0), vec3(0, -1e4, 0)),
    ];
    const p0 = totalMomentum(state);
    for (let i = 0; i < 500; i++) {
      state = velocityVerletStep(state, 1e-18);
    }
    const p1 = totalMomentum(state);
    // Plain addition errors → momentum should match to a few ULPs.
    expect(Math.abs(p1.x - p0.x)).toBeLessThan(1e-30);
    expect(Math.abs(p1.y - p0.y)).toBeLessThan(1e-30);
    expect(Math.abs(p1.z - p0.z)).toBeLessThan(1e-30);
  });

  it("conserves total mechanical energy to within < 1% over a long run (Verlet is symplectic)", () => {
    let state: Particle[] = [
      electron(vec3(+0.5e-9, 0, 0)),
      electron(vec3(-0.5e-9, 0, 0)),
    ];
    const E0 = energy(state);
    for (let i = 0; i < 1000; i++) {
      state = velocityVerletStep(state, 1e-18);
    }
    const E1 = energy(state);
    expect(Math.abs(E1 - E0) / Math.abs(E0)).toBeLessThan(1e-2);
  });
});

describe("velocityVerletStep — fixed particles", () => {
  it("fixed particles do not move or accumulate velocity", () => {
    const fixedQ = fixedSource(+e, vec3(0, 0, 0));
    let state: Particle[] = [fixedQ, electron(vec3(2e-9, 0, 0))];
    for (let i = 0; i < 200; i++) {
      state = velocityVerletStep(state, 1e-17);
    }
    expect(state[0]!.position).toEqual(vec3(0, 0, 0));
    expect(state[0]!.velocity).toEqual(vec3(0, 0, 0));
  });

  it("a test charge falls toward an opposite fixed charge (attraction)", () => {
    let state: Particle[] = [
      fixedSource(+e, vec3(0, 0, 0)),
      electron(vec3(2e-9, 0, 0)), // negative test charge — should accelerate toward origin
    ];
    for (let i = 0; i < 200; i++) {
      state = velocityVerletStep(state, 1e-17);
    }
    expect(state[1]!.position.x).toBeLessThan(2e-9);
    expect(state[1]!.velocity.x).toBeLessThan(0);
  });
});

describe("velocityVerletStep — softening", () => {
  it("does not produce NaN even when two particles start very close", () => {
    let state: Particle[] = [
      electron(vec3(1e-12, 0, 0)),
      electron(vec3(-1e-12, 0, 0)),
    ];
    for (let i = 0; i < 50; i++) {
      state = velocityVerletStep(state, 1e-18);
    }
    for (const p of state) {
      expect(Number.isFinite(p.position.x)).toBe(true);
      expect(Number.isFinite(p.position.y)).toBe(true);
      expect(Number.isFinite(p.velocity.x)).toBe(true);
    }
  });

  it("for r ≫ softening, behaves like the unsoftened law (acceleration matches k·q²/(m·r²))", () => {
    // Use Coulomb's law a = k·q²/(m·r²) for a *fixed* source, large r/ε.
    const r = 5e-9;
    const dt = 1e-19; // very small step ⇒ first-step velocity ≈ a·dt
    const state: Particle[] = [
      fixedSource(+e, vec3(0, 0, 0)),
      electron(vec3(r, 0, 0)),
    ];
    const [, after] = velocityVerletStep(state, dt);
    // a = k·(-e)·(+e) / (m·r²) — negative ⇒ pulled toward origin.
    const aExpected = (COULOMB_CONSTANT * -e * +e) / (me * r * r);
    const vEstimate = aExpected * dt; // v(dt) ≈ a·dt for tiny dt
    // 1% tolerance because of softening (eps²/r² ≈ 1e-4) plus integrator order.
    expect(Math.abs(after!.velocity.x - vEstimate) / Math.abs(vEstimate)).toBeLessThan(0.01);
  });
});

describe("velocityVerletStep — invalid inputs", () => {
  it("throws when dt is zero", () => {
    expect(() => velocityVerletStep([electron(vec3(0, 0, 0))], 0)).toThrow(
      RangeError,
    );
  });

  it("throws when dt is negative", () => {
    expect(() => velocityVerletStep([electron(vec3(0, 0, 0))], -1e-18)).toThrow(
      RangeError,
    );
  });

  it("throws when dt is non-finite", () => {
    expect(() => velocityVerletStep([electron(vec3(0, 0, 0))], NaN)).toThrow(
      RangeError,
    );
    expect(() =>
      velocityVerletStep([electron(vec3(0, 0, 0))], Infinity),
    ).toThrow(RangeError);
  });

  it("throws when softening is negative", () => {
    expect(() =>
      velocityVerletStep([electron(vec3(0, 0, 0))], 1e-18, -1),
    ).toThrow(RangeError);
  });

  it("throws when a particle has a non-finite field", () => {
    const bad: Particle = {
      q: -e,
      mass: me,
      position: vec3(NaN, 0, 0),
      velocity: vec3(0, 0, 0),
      fixed: false,
    };
    expect(() => velocityVerletStep([bad], 1e-18)).toThrow(RangeError);
  });
});

describe("advance — substep loop", () => {
  it("returns a copy with no motion when the system is empty", () => {
    expect(advance([], 1e-15)).toEqual([]);
  });

  it("returns a copy with no motion when simDt ≤ 0", () => {
    const p = electron(vec3(1e-9, 0, 0));
    const out = advance([p], 0);
    expectVecClose(out[0]!.position, p.position);
  });

  it("matches a single velocityVerletStep when only one substep is needed", () => {
    const dt = 1e-19;
    const a = electron(vec3(+0.5e-9, 0, 0));
    const b = electron(vec3(-0.5e-9, 0, 0));
    const big = velocityVerletStep([a, b], dt);
    const small = advance([a, b], dt, { maxStepDt: dt });
    expectVecClose(small[0]!.position, big[0]!.position, 1e-12);
    expectVecClose(small[1]!.position, big[1]!.position, 1e-12);
  });

  it("subdivides simDt into multiple stable steps when simDt > maxStepDt", () => {
    // 1 fs of sim time, 5 as maxStepDt ⇒ 200 substeps.
    let state: Particle[] = [
      electron(vec3(+1e-9, 0, 0)),
      electron(vec3(-1e-9, 0, 0)),
    ];
    state = advance(state, 1e-15, { maxStepDt: 5e-18 });
    for (const p of state) {
      expect(Number.isFinite(p.position.x)).toBe(true);
      expect(Number.isFinite(p.velocity.x)).toBe(true);
    }
  });

  it("respects maxSubsteps cap (does not lock up on huge simDt)", () => {
    let state: Particle[] = [electron(vec3(0, 0, 0), vec3(1e3, 0, 0))];
    state = advance(state, 1e-3, { maxStepDt: 1e-30, maxSubsteps: 4 });
    // We only run 4 substeps even though wanted is astronomical; result is
    // well-defined and finite.
    expect(Number.isFinite(state[0]!.position.x)).toBe(true);
  });
});
