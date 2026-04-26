import { useStore } from "../state/store";
import { chargeFromDisplay, chargeToDisplay, unitsLabel } from "../utils/units";
import { chargeLabel } from "../utils/format";
import type { UnitMode } from "../state/types";

export function RightPanel() {
  const charges = useStore((s) => s.charges);
  const selectedId = useStore((s) => s.selectedId);
  const units = useStore((s) => s.units);
  const showForceArrows = useStore((s) => s.showForceArrows);
  const updateCharge = useStore((s) => s.updateCharge);
  const deleteCharge = useStore((s) => s.deleteCharge);
  const setUnits = useStore((s) => s.setUnits);
  const setShowForceArrows = useStore((s) => s.setShowForceArrows);

  const selected = charges.find((c) => c.id === selectedId) ?? null;

  return (
    <aside className="right-panel">
      <section className="panel-section">
        <h3>Selected charge</h3>
        {!selected && (
          <p className="hint">
            Click a charge on the canvas to edit its properties.
          </p>
        )}
        {selected && (
          <div className="form">
            <div className="form-row">
              <label>Label</label>
              <span className="value">{chargeLabel(selected.id)}</span>
            </div>
            <div className="form-row">
              <label htmlFor="q-input">
                Charge ({unitsLabel(units, "charge")})
              </label>
              <input
                id="q-input"
                type="number"
                step={units === "physics" ? "0.1" : "1e-19"}
                value={chargeToDisplay(selected.q, units)}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v)) {
                    updateCharge(selected.id, {
                      q: chargeFromDisplay(v, units),
                    });
                  }
                }}
              />
            </div>
            <div className="form-row">
              <label>Position ({unitsLabel(units, "length")})</label>
              <span className="value">
                ({formatPos(selected.position.x, units)},{" "}
                {formatPos(selected.position.y, units)})
              </span>
            </div>
            <button
              className="danger"
              onClick={() => deleteCharge(selected.id)}
            >
              Delete
            </button>
          </div>
        )}
      </section>

      <section className="panel-section">
        <h3>Display</h3>
        <div className="form">
          <div className="form-row form-row-toggle">
            <label htmlFor="arrows-toggle">Force arrows</label>
            <input
              id="arrows-toggle"
              type="checkbox"
              checked={showForceArrows}
              onChange={(e) => setShowForceArrows(e.target.checked)}
            />
          </div>
          <div className="form-row form-row-toggle">
            <label htmlFor="units-toggle">Units</label>
            <div className="segmented">
              <button
                className={units === "physics" ? "seg active" : "seg"}
                onClick={() => setUnits("physics")}
              >
                e / nm
              </button>
              <button
                className={units === "si" ? "seg active" : "seg"}
                onClick={() => setUnits("si")}
              >
                SI
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="panel-section">
        <h3>All charges ({charges.length})</h3>
        {charges.length === 0 && (
          <p className="hint">Drag a charge from the top bar onto the canvas.</p>
        )}
        <ul className="charge-list">
          {charges.map((c) => (
            <li
              key={c.id}
              className={c.id === selectedId ? "active" : ""}
              onClick={() =>
                useStore.getState().selectCharge(c.id)
              }
            >
              <span
                className="dot"
                style={{
                  background: c.q >= 0 ? "#e15453" : "#5390e1",
                }}
              />
              {chargeLabel(c.id)} ·{" "}
              {(c.q / 1.602176634e-19).toFixed(2)} e
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

function formatPos(rM: number, mode: UnitMode): string {
  if (mode === "physics") return (rM * 1e9).toFixed(2);
  return rM.toExponential(2);
}
