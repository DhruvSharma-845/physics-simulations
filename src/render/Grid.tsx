import { useMemo } from "react";
import { Html } from "@react-three/drei";
import { useStore } from "../state/store";
import { unitsLabel } from "../utils/units";
import { VIEWPORT_HALF_M } from "./constants";

// World units are meters everywhere. Display ticks are spaced in nanometers
// (1 nm minor, 2 nm major) — the natural lengthscale for atomic-scale charges.
const MINOR_STEP_M = 1e-9;
const MAJOR_STEP_M = 2e-9;

export function Grid() {
  const positions = useMemo(() => {
    const verts: number[] = [];
    const half = VIEWPORT_HALF_M;
    for (let v = -half; v <= half + 1e-18; v += MINOR_STEP_M) {
      if (Math.abs(v) < 1e-18) continue; // axes drawn separately
      // Skip majors — they get a brighter line below.
      if (Math.abs(v % MAJOR_STEP_M) < 1e-18) continue;
      verts.push(v, -half, 0, v, half, 0);
      verts.push(-half, v, 0, half, v, 0);
    }
    return new Float32Array(verts);
  }, []);

  const majorPositions = useMemo(() => {
    const verts: number[] = [];
    const half = VIEWPORT_HALF_M;
    for (let v = -half; v <= half + 1e-18; v += MAJOR_STEP_M) {
      if (Math.abs(v) < 1e-18) continue;
      verts.push(v, -half, 0, v, half, 0);
      verts.push(-half, v, 0, half, v, 0);
    }
    return new Float32Array(verts);
  }, []);

  return (
    <>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#1f2937" transparent opacity={0.5} />
      </lineSegments>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[majorPositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#2a3949" transparent opacity={0.85} />
      </lineSegments>
    </>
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

// Tick numbers + axis name labels, rendered as HTML overlays so font size is
// fixed in CSS pixels — independent of the camera zoom and the device PPI.
// Drei's <Html> projects each label from world coords to screen coords every
// frame; the label itself is a normal DOM node so retina screens get crisp text.
export function AxisLabels() {
  const units = useStore((s) => s.units);

  // Tick value formatter: in physics mode we drop the unit ("nm" goes on the
  // axis-tip label) so tick labels stay short. In SI mode show the raw value
  // in meters with a one-char ×10⁻⁹ shorthand.
  const tickText = (vM: number): string => {
    if (units === "physics") {
      const n = vM / 1e-9;
      return Math.abs(n) < 1e-9 ? "0" : `${n}`;
    }
    if (Math.abs(vM) < 1e-18) return "0";
    return `${(vM / 1e-9).toFixed(0)}n`;
  };

  const ticks = useMemo(() => {
    const out: number[] = [];
    for (let v = -VIEWPORT_HALF_M; v <= VIEWPORT_HALF_M + 1e-18; v += MAJOR_STEP_M) {
      // Snap to grid to avoid float drift accumulating.
      out.push(Math.round(v / MAJOR_STEP_M) * MAJOR_STEP_M);
    }
    return out;
  }, []);

  const lengthUnit = unitsLabel(units, "length");

  return (
    <group>
      {ticks.map((v) => (
        <Html
          key={`x${v}`}
          position={[v, 0, 0]}
          style={{
            transform: "translate(-50%, 4px)",
            font: "10px ui-monospace, SFMono-Regular, Menlo, monospace",
            color: "#6b7785",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {tickText(v)}
        </Html>
      ))}
      {ticks.map((v) =>
        Math.abs(v) < 1e-18 ? null : (
          <Html
            key={`y${v}`}
            position={[0, v, 0]}
            style={{
              transform: "translate(calc(-100% - 6px), -50%)",
              font: "10px ui-monospace, SFMono-Regular, Menlo, monospace",
              color: "#6b7785",
              pointerEvents: "none",
              whiteSpace: "nowrap",
            }}
          >
            {tickText(v)}
          </Html>
        ),
      )}
      <Html
        position={[VIEWPORT_HALF_M * 1.2, 0, 0]}
        style={{
          transform: "translate(6px, -50%)",
          font: "11px ui-monospace, SFMono-Regular, Menlo, monospace",
          color: "#8b96a3",
          pointerEvents: "none",
          whiteSpace: "nowrap",
        }}
      >
        x ({lengthUnit})
      </Html>
      <Html
        position={[0, VIEWPORT_HALF_M * 1.2, 0]}
        style={{
          transform: "translate(-50%, calc(-100% - 6px))",
          font: "11px ui-monospace, SFMono-Regular, Menlo, monospace",
          color: "#8b96a3",
          pointerEvents: "none",
          whiteSpace: "nowrap",
        }}
      >
        y ({lengthUnit})
      </Html>
    </group>
  );
}
