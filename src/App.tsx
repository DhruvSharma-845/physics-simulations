import { useEffect } from "react";
import { Scene } from "./render/Scene";
import { TopBar } from "./ui/TopBar";
import { RightPanel } from "./ui/RightPanel";
import { BottomReadout } from "./ui/BottomReadout";
import { SpawnGhost } from "./ui/SpawnGhost";
import { useStore } from "./state/store";
import "./App.css";

export function App() {
  // Safety net: if the user releases the pointer outside the canvas during
  // a spawn drag, end the drag (no charge is added). The Backdrop's onPointerUp
  // handles the on-canvas case.
  useEffect(() => {
    const onUp = () => {
      const { drag, setDrag } = useStore.getState();
      if (drag.kind !== "none") setDrag({ kind: "none" });
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return (
    <div className="app">
      <TopBar />
      <main className="main">
        <div className="canvas-wrap">
          <Scene />
        </div>
        <RightPanel />
      </main>
      <BottomReadout />
      <SpawnGhost />
    </div>
  );
}
