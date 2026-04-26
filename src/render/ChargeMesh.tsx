import { useMemo } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import type { Charge } from "../state/types";
import { ELEMENTARY_CHARGE } from "../core/constants";
import { SPHERE_BASE_R } from "./constants";

type Props = {
  charge: Charge;
  isSelected: boolean;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
};

export function ChargeMesh({ charge, isSelected, onPointerDown }: Props) {
  // Cube-root scaling on |q|/e so 8× larger q only doubles visual radius.
  const radius = useMemo(() => {
    const factor = Math.cbrt(Math.max(Math.abs(charge.q) / ELEMENTARY_CHARGE, 0.05));
    return SPHERE_BASE_R * Math.max(0.6, Math.min(2.5, factor));
  }, [charge.q]);

  const color = charge.q >= 0 ? "#e15453" : "#5390e1";

  return (
    <group position={[charge.position.x, charge.position.y, charge.position.z]}>
      <mesh onPointerDown={onPointerDown}>
        <sphereGeometry args={[radius, 24, 24]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {isSelected && (
        <mesh>
          <ringGeometry args={[radius * 1.4, radius * 1.7, 48]} />
          <meshBasicMaterial color="#ffd166" side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
