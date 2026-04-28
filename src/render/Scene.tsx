import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useStore } from "../state/store";
import { netCoulombForce } from "../core/coulomb";
import { length as vecLength, vec3 } from "../core/vec3";
import { ELEMENTARY_CHARGE } from "../core/constants";
import { ChargeMesh } from "./ChargeMesh";
import { ForceArrow } from "./ForceArrow";
import { Grid, Axes, AxisLabels } from "./Grid";
import { VIEWPORT_HALF_M, ARROW_TARGET_LENGTH } from "./constants";

// Pumps the integrator every frame. Lives inside <Canvas> so it can use
// useFrame; itself renders nothing. The store.tick action no-ops when paused
// so this stays effectively free when the simulation isn't running.
function PhysicsTick() {
  useFrame((_, wallDt) => {
    useStore.getState().tick(wallDt);
  });
  return null;
}

// Keeps the orthographic camera bounds in sync with the canvas size.
// The smaller dimension always spans 2 × VIEWPORT_HALF_M; the larger spans more.
function CameraController() {
  const { camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    const half = VIEWPORT_HALF_M;
    const aspect = size.width / Math.max(size.height, 1);
    if (aspect >= 1) {
      camera.top = half;
      camera.bottom = -half;
      camera.left = -half * aspect;
      camera.right = half * aspect;
    } else {
      camera.left = -half;
      camera.right = half;
      camera.top = half / aspect;
      camera.bottom = -half / aspect;
    }
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

// Invisible plane behind everything; receives pointer events for empty-canvas
// clicks, charge drags, and tile-drop completion.
function Backdrop() {
  const drag = useStore((s) => s.drag);
  const selectCharge = useStore((s) => s.selectCharge);
  const addCharge = useStore((s) => s.addCharge);
  const updateCharge = useStore((s) => s.updateCharge);
  const setDrag = useStore((s) => s.setDrag);

  const onPointerDown = () => {
    if (drag.kind === "none") selectCharge(null);
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (drag.kind === "move") {
      // Zero velocity while the user repositions a charge — otherwise the
      // integrator would fight the pointer and the drag would feel slippery.
      updateCharge(drag.id, {
        position: vec3(e.point.x, e.point.y, 0),
        velocity: vec3(0, 0, 0),
      });
    }
  };

  const onPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (drag.kind === "spawn") {
      const q = drag.sign * ELEMENTARY_CHARGE;
      addCharge(q, vec3(e.point.x, e.point.y, 0));
      setDrag({ kind: "none" });
    } else if (drag.kind === "move") {
      setDrag({ kind: "none" });
    }
  };

  return (
    <mesh
      position={[0, 0, -0.1]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <planeGeometry args={[VIEWPORT_HALF_M * 8, VIEWPORT_HALF_M * 8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export function Scene() {
  const charges = useStore((s) => s.charges);
  const selectedId = useStore((s) => s.selectedId);
  const showForceArrows = useStore((s) => s.showForceArrows);
  const selectCharge = useStore((s) => s.selectCharge);
  const setDrag = useStore((s) => s.setDrag);

  // Net force on each charge.
  const forces = useMemo(
    () =>
      charges.map((c, i) => {
        const others = charges
          .filter((_, j) => j !== i)
          .map((o) => ({ q: o.q, p: o.position }));
        try {
          return netCoulombForce(c.q, c.position, others);
        } catch {
          return vec3(0, 0, 0);
        }
      }),
    [charges],
  );

  // Adaptive arrow scaling so the longest arrow is always ARROW_TARGET_LENGTH.
  const maxF = forces.reduce((m, f) => Math.max(m, vecLength(f)), 0);
  const arrowScale = maxF > 0 ? ARROW_TARGET_LENGTH / maxF : 0;

  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 1], near: 0.1, far: 10 }}
      style={{ background: "#0a0e14", touchAction: "none" }}
    >
      <CameraController />
      <PhysicsTick />
      <Backdrop />
      <Grid />
      <Axes />
      <AxisLabels />
      {charges.map((c) => (
        <ChargeMesh
          key={c.id}
          charge={c}
          isSelected={c.id === selectedId}
          onPointerDown={(e) => {
            e.stopPropagation();
            selectCharge(c.id);
            setDrag({ kind: "move", id: c.id });
          }}
        />
      ))}
      {showForceArrows &&
        charges.map((c, i) => (
          <ForceArrow
            key={c.id}
            origin={c.position}
            force={forces[i]!}
            scale={arrowScale}
          />
        ))}
    </Canvas>
  );
}
