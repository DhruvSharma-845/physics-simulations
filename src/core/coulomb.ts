import { COULOMB_CONSTANT } from "./constants";
import { type Vec3, vec3, sub, scale, lengthSq, allFinite } from "./vec3";

/**
 * Coulomb's law (scalar form): F = k·q₁·q₂/r².
 * Sign convention: F > 0 ⇒ repulsive, F < 0 ⇒ attractive.
 * Units: q in C, r in m, returns N.
 */
export function coulombForce(q1: number, q2: number, r: number): number {
  if (!Number.isFinite(r) || r <= 0) {
    throw new RangeError(
      `coulombForce: distance r must be a finite positive number, got ${r}`,
    );
  }
  if (!Number.isFinite(q1) || !Number.isFinite(q2)) {
    throw new RangeError(
      `coulombForce: charges must be finite, got q1=${q1}, q2=${q2}`,
    );
  }
  return (COULOMB_CONSTANT * q1 * q2) / (r * r);
}

/**
 * Coulomb's law (vector form): force on particle 1 due to particle 2.
 *   F₁₂ = k·q₁·q₂·(p₁ − p₂) / |p₁ − p₂|³
 * Same-sign charges push particle 1 away from particle 2 (vector points from p₂ toward p₁);
 * opposite signs pull it toward p₂. For the force on particle 2, negate (Newton's 3rd law).
 * Units: q in C, p in m, returns N (vector).
 */
export function coulombForceVector(
  q1: number,
  p1: Vec3,
  q2: number,
  p2: Vec3,
): Vec3 {
  if (!Number.isFinite(q1) || !Number.isFinite(q2)) {
    throw new RangeError(
      `coulombForceVector: charges must be finite, got q1=${q1}, q2=${q2}`,
    );
  }
  if (!allFinite(p1) || !allFinite(p2)) {
    throw new RangeError(
      `coulombForceVector: positions must have finite components`,
    );
  }
  const r = sub(p1, p2);
  const r2 = lengthSq(r);
  if (r2 === 0) {
    throw new RangeError(
      `coulombForceVector: particles are coincident (|p₁ − p₂| = 0)`,
    );
  }
  // factor = k·q₁·q₂ / |r|³  →  multiply by r to get the force vector.
  const factor = (COULOMB_CONSTANT * q1 * q2) / (r2 * Math.sqrt(r2));
  return scale(r, factor);
}

/**
 * Net Coulomb force on a target point charge from a list of source charges.
 *   F_target = Σⱼ k·q·qⱼ·(p − pⱼ) / |p − pⱼ|³
 * Empty source list ⇒ zero vector. Throws if the target coincides with any source.
 */
export function netCoulombForce(
  q: number,
  p: Vec3,
  others: ReadonlyArray<{ q: number; p: Vec3 }>,
): Vec3 {
  let fx = 0;
  let fy = 0;
  let fz = 0;
  for (const o of others) {
    const F = coulombForceVector(q, p, o.q, o.p);
    fx += F.x;
    fy += F.y;
    fz += F.z;
  }
  return vec3(fx, fy, fz);
}
