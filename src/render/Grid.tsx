import { useMemo } from "react";
import { VIEWPORT_HALF_M } from "./constants";

// Grid lines every 1 nm in a ±10 nm region. Plus brighter axis lines at x=0, y=0.

export function Grid() {
  const positions = useMemo(() => {
    const verts: number[] = [];
    const half = VIEWPORT_HALF_M;
    const step = half / 10; // 1 nm
    for (let i = -10; i <= 10; i++) {
      if (i === 0) continue; // axes drawn separately
      const v = i * step;
      verts.push(v, -half, 0, v, half, 0);
      verts.push(-half, v, 0, half, v, 0);
    }
    return new Float32Array(verts);
  }, []);

  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#1f2937" transparent opacity={0.6} />
    </lineSegments>
  );
}

export function Axes() {
  const positions = useMemo(() => {
    const half = VIEWPORT_HALF_M * 1.2;
    return new Float32Array([
      -half, 0, 0, half, 0, 0,
      0, -half, 0, 0, half, 0,
    ]);
  }, []);

  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#3b4859" />
    </lineSegments>
  );
}
