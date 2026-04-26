import { useEffect, useState } from "react";
import { useStore } from "../state/store";

// Visual feedback while a charge tile is being dragged from the top bar.
// Renders an absolutely-positioned circle that follows the pointer.
export function SpawnGhost() {
  const drag = useStore((s) => s.drag);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (drag.kind !== "spawn") {
      setPos(null);
      return;
    }
    setPos({ x: drag.clientX, y: drag.clientY });
    const onMove = (e: PointerEvent) =>
      setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [drag.kind]);

  if (drag.kind !== "spawn" || !pos) return null;

  const isPos = drag.sign === 1;
  return (
    <div
      className={`spawn-ghost ${isPos ? "pos" : "neg"}`}
      style={{ left: pos.x, top: pos.y }}
      aria-hidden
    >
      {isPos ? "+" : "−"}
    </div>
  );
}
