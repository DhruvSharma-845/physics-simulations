import { useStore } from "../state/store";

// Two draggable charge tiles. Pointerdown on a tile starts a "spawn" drag —
// the actual addCharge happens on pointerup over the canvas (handled in
// Scene's Backdrop). A window-level pointerup acts as a safety-net cancel.
//
// Plus a Play/Pause button so the user can compose a scene paused, then run.
export function TopBar() {
  const setDrag = useStore((s) => s.setDrag);
  const simRunning = useStore((s) => s.simRunning);
  const togglePlay = useStore((s) => s.togglePlay);
  const resetMotion = useStore((s) => s.resetMotion);
  const hasCharges = useStore((s) => s.charges.length > 0);

  const startSpawn = (sign: 1 | -1) => (e: React.PointerEvent) => {
    e.preventDefault();
    // Touch pointers are *implicitly* captured by the pointerdown target
    // (per the Pointer Events spec). Without releasing, all subsequent
    // pointermove/up events stay on the tile and the canvas never sees the
    // drop — i.e. the drag silently fails on phones. Release immediately so
    // events follow the finger onto the canvas.
    e.currentTarget.releasePointerCapture(e.pointerId);
    setDrag({ kind: "spawn", sign, clientX: e.clientX, clientY: e.clientY });
  };

  return (
    <header className="top-bar">
      <div className="title">Coulomb's law sandbox</div>
      <div className="top-bar-actions">
        <div className="sim-controls">
          <button
            className={simRunning ? "sim-btn running" : "sim-btn"}
            onClick={togglePlay}
            disabled={!hasCharges}
            aria-label={simRunning ? "Pause simulation" : "Play simulation"}
          >
            {simRunning ? "❚❚ Pause" : "▶ Play"}
          </button>
          <button
            className="sim-btn ghost"
            onClick={resetMotion}
            disabled={!hasCharges}
            aria-label="Reset velocities"
            title="Pause and zero all velocities"
          >
            ⟲ Reset
          </button>
        </div>
        <div className="tiles">
          <button
            className="tile tile-pos"
            onPointerDown={startSpawn(1)}
            aria-label="Drag to add a positive charge"
          >
            <span className="tile-symbol">+</span>
            <span className="tile-label">positive</span>
          </button>
          <button
            className="tile tile-neg"
            onPointerDown={startSpawn(-1)}
            aria-label="Drag to add a negative charge"
          >
            <span className="tile-symbol">−</span>
            <span className="tile-label">negative</span>
          </button>
        </div>
      </div>
    </header>
  );
}
