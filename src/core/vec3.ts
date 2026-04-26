// Vec3: a plain readonly {x, y, z} object, framework-free.
// Shape matches Three.js Vector3 so render/ can construct one directly without
// adapters. 2D scenes use z = 0.

export type Vec3 = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
};

export const vec3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

export const ZERO: Vec3 = vec3(0, 0, 0);

export const sub = (a: Vec3, b: Vec3): Vec3 =>
  vec3(a.x - b.x, a.y - b.y, a.z - b.z);

export const scale = (v: Vec3, s: number): Vec3 =>
  vec3(v.x * s, v.y * s, v.z * s);

export const lengthSq = (v: Vec3): number =>
  v.x * v.x + v.y * v.y + v.z * v.z;

export const length = (v: Vec3): number => Math.sqrt(lengthSq(v));

export const allFinite = (v: Vec3): boolean =>
  Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
