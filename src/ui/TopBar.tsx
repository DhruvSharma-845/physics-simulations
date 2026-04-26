import { useStore } from "../state/store";

// Two draggable charge tiles. Pointerdown on a tile starts a "spawn" drag —
// the actual addCharge happens on pointerup over the canvas (handled in
// Scene's Backdrop). A window-level pointerup acts as a safety-net cancel.
export function TopBar() {
  const setDrag = useStore((s) => s.setDrag);

  const startSpawn = (sign: 1 | -1) => (e: React.PointerEvent) => {
    e.preventDefault();
    setDrag({ kind: "spawn", sign, clientX: e.clientX, clientY: e.clientY });
  };

  return (
    <header className="top-bar">
      <div className="title">Coulomb's law sandbox</div>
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
    </header>
  );
}
