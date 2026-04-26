import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../core/vec3";

type Props = {
  origin: Vec3;
  force: Vec3;
  scale: number; // meters per newton (multiplier for arrow length)
  color?: string;
};

// THREE.ArrowHelper draws a line + cone in one object — fine for our scale.
export function ForceArrow({ origin, force, scale, color = "#ffd166" }: Props) {
  const arrow = useMemo(() => {
    const dir = new THREE.Vector3(force.x, force.y, force.z);
    const length = dir.length() * scale;
    if (length < 1e-15 || !Number.isFinite(length)) return null;
    dir.normalize();
    const o = new THREE.Vector3(origin.x, origin.y, origin.z);
    const headLength = length * 0.3;
    const headWidth = headLength * 0.6;
    return new THREE.ArrowHelper(dir, o, length, color, headLength, headWidth);
  }, [origin.x, origin.y, origin.z, force.x, force.y, force.z, scale, color]);

  if (!arrow) return null;
  return <primitive object={arrow} />;
}
