// Velocity-Verlet integrator for charges interacting via Coulomb's law.
//
// We pick Verlet because it's symplectic — it conserves energy up to a small
// bounded oscillation rather than drifting like naive Euler, which matters for
// a teaching tool where particles should orbit rather than spiral in/out.
//
// Softening (Plummer): replace 1/r² → 1/(r² + ε²) so two charges that come
// arbitrarily close don't blow up the integrator. CLAUDE.md states softening
// is the integrator's concern, not Coulomb's law's — so it lives here, not in
// core/coulomb.ts.

import { COULOMB_CONSTANT } from "./constants";
import { type Vec3, vec3, allFinite } from "./vec3";

export type Particle = {
  q: number;
  mass: number;
  position: Vec3;
  velocity: Vec3;
  fixed: boolean;
};

// Default softening length: 0.05 nm. Smaller than the smallest physical
// interaction we care about visualizing (electron-electron at ~1 nm) but
// large enough to keep accelerations finite at near-collisions.
export const DEFAULT_SOFTENING_M = 5e-11;

// Sum the softened Coulomb force on particle i from every other particle.
// Returns force in newtons; never throws on coincident particles thanks to ε.
function netForceOn(
  i: number,
  particles: ReadonlyArray<Particle>,
  eps2: number,
): Vec3 {
  const pi = particles[i]!;
  let fx = 0;
  let fy = 0;
  let fz = 0;
  for (let j = 0; j < particles.length; j++) {
    if (j === i) continue;
    const pj = particles[j]!;
    const dx = pi.position.x - pj.position.x;
    const dy = pi.position.y - pj.position.y;
    const dz = pi.position.z - pj.position.z;
    const r2 = dx * dx + dy * dy + dz * dz + eps2;
    const inv = 1 / (r2 * Math.sqrt(r2));
    const k = COULOMB_CONSTANT * pi.q * pj.q * inv;
    fx += k * dx;
    fy += k * dy;
    fz += k * dz;
  }
  return vec3(fx, fy, fz);
}

function accelerations(
  particles: ReadonlyArray<Particle>,
  eps2: number,
): Vec3[] {
  const out: Vec3[] = new Array(particles.length);
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]!;
    if (p.fixed || p.mass <= 0) {
      out[i] = vec3(0, 0, 0);
      continue;
    }
    const F = netForceOn(i, particles, eps2);
    out[i] = vec3(F.x / p.mass, F.y / p.mass, F.z / p.mass);
  }
  return out;
}

/**
 * Advance the system by a single Verlet step of duration `dt` seconds.
 *   x(t+dt) = x + v·dt + ½·a·dt²
 *   v(t+dt) = v + ½·(a(t) + a(t+dt))·dt
 * Returns a NEW array of particles; inputs are not mutated (immutable to
 * match the rest of core/).
 */
export function velocityVerletStep(
  particles: ReadonlyArray<Particle>,
  dt: number,
  softening: number = DEFAULT_SOFTENING_M,
): Particle[] {
  if (!Number.isFinite(dt) || dt <= 0) {
    throw new RangeError(
      `velocityVerletStep: dt must be a finite positive number, got ${dt}`,
    );
  }
  if (!Number.isFinite(softening) || softening < 0) {
    throw new RangeError(
      `velocityVerletStep: softening must be finite and ≥ 0, got ${softening}`,
    );
  }
  for (const p of particles) {
    if (
      !Number.isFinite(p.q) ||
      !Number.isFinite(p.mass) ||
      !allFinite(p.position) ||
      !allFinite(p.velocity)
    ) {
      throw new RangeError("velocityVerletStep: particle has non-finite field");
    }
  }

  const eps2 = softening * softening;
  const a0 = accelerations(particles, eps2);

  // Drift + first half kick: x ← x + v·dt + ½·a·dt²
  const half = 0.5 * dt;
  const halfDt2 = half * dt;
  const moved: Particle[] = particles.map((p, i) => {
    if (p.fixed) return p;
    const a = a0[i]!;
    return {
      ...p,
      position: vec3(
        p.position.x + p.velocity.x * dt + a.x * halfDt2,
        p.position.y + p.velocity.y * dt + a.y * halfDt2,
        p.position.z + p.velocity.z * dt + a.z * halfDt2,
      ),
    };
  });

  // Recompute accelerations at the new positions.
  const a1 = accelerations(moved, eps2);

  // Second half kick: v ← v + ½·(a₀ + a₁)·dt
  return moved.map((p, i) => {
    if (p.fixed) return p;
    const av = a0[i]!;
    const aw = a1[i]!;
    return {
      ...p,
      velocity: vec3(
        p.velocity.x + (av.x + aw.x) * half,
        p.velocity.y + (av.y + aw.y) * half,
        p.velocity.z + (av.z + aw.z) * half,
      ),
    };
  });
}

/**
 * Advance the system by `simDt` seconds, automatically subdividing into
 * stable substeps no larger than `maxStepDt`. Returns the final state.
 *
 * The substep cap is what keeps the integrator stable when the user cranks
 * the time-scale slider: a single large dt would let two close charges hop
 * over each other, but ceil(simDt / maxStepDt) Verlet steps stay well-behaved.
 */
export function advance(
  particles: ReadonlyArray<Particle>,
  simDt: number,
  opts: {
    maxStepDt?: number;
    maxSubsteps?: number;
    softening?: number;
  } = {},
): Particle[] {
  if (simDt <= 0) return particles.map((p) => ({ ...p }));
  const maxStepDt = opts.maxStepDt ?? 5e-18;
  const maxSubsteps = opts.maxSubsteps ?? 1024;
  const softening = opts.softening ?? DEFAULT_SOFTENING_M;

  const wanted = Math.ceil(simDt / maxStepDt);
  const n = Math.max(1, Math.min(maxSubsteps, wanted));
  const stepDt = simDt / n;

  let state: ReadonlyArray<Particle> = particles;
  for (let i = 0; i < n; i++) {
    state = velocityVerletStep(state, stepDt, softening);
  }
  return state as Particle[];
}
