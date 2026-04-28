import { useEffect, useRef } from "react";
import { TIME_SCALE_MAX, TIME_SCALE_MIN, useStore } from "../state/store";
import { vec3 } from "../core/vec3";
import {
  chargeFromDisplay,
  chargeToDisplay,
  massFromDisplay,
  massToDisplay,
  unitsLabel,
} from "../utils/units";
import { chargeLabel } from "../utils/format";
import type { Charge, UnitMode } from "../state/types";

export function RightPanel() {
  const charges = useStore((s) => s.charges);
  const selectedId = useStore((s) => s.selectedId);
  const units = useStore((s) => s.units);
  const showForceArrows = useStore((s) => s.showForceArrows);
  const updateCharge = useStore((s) => s.updateCharge);
  const deleteCharge = useStore((s) => s.deleteCharge);
  const setUnits = useStore((s) => s.setUnits);
  const setShowForceArrows = useStore((s) => s.setShowForceArrows);

  const timeScale = useStore((s) => s.timeScale);
  const setTimeScale = useStore((s) => s.setTimeScale);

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
              <label htmlFor="m-input">
                Mass ({unitsLabel(units, "mass")})
              </label>
              <input
                id="m-input"
                type="number"
                step={units === "physics" ? "0.1" : "1e-31"}
                min="0"
                value={massToDisplay(selected.mass, units)}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v) && v > 0) {
                    updateCharge(selected.id, {
                      mass: massFromDisplay(v, units),
                    });
                  }
                }}
              />
            </div>
            <div className="form-row form-row-toggle">
              <label htmlFor="fixed-toggle">Fixed (anchored)</label>
              <input
                id="fixed-toggle"
                type="checkbox"
                checked={selected.fixed}
                onChange={(e) =>
                  updateCharge(selected.id, { fixed: e.target.checked })
                }
              />
            </div>
            <PositionEditor selected={selected} units={units} />

            <div className="form-row">
              <label>Velocity (m/s)</label>
              <span className="value">
                ({selected.velocity.x.toExponential(2)},{" "}
                {selected.velocity.y.toExponential(2)})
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
        <h3>Simulation</h3>
        <SimSpeedSlider value={timeScale} onChange={setTimeScale} />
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
              {c.fixed && <span className="muted"> · fixed</span>}
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

// Log-spaced slider for the simulated-seconds-per-wall-second factor. We slide
// in log10 space because this number spans several orders of magnitude
// (1e-17 → 1e-13 covers "barely moving" → "hard to follow").
function SimSpeedSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const minLog = Math.log10(TIME_SCALE_MIN);
  const maxLog = Math.log10(TIME_SCALE_MAX);
  const logV = Math.log10(value);
  return (
    <div className="form">
      <div className="form-row">
        <label htmlFor="speed-slider">
          Speed{" "}
          <span className="muted">
            (1 wall-s = {formatSimDuration(value)} of physics)
          </span>
        </label>
        <input
          id="speed-slider"
          type="range"
          min={minLog}
          max={maxLog}
          step={0.01}
          value={logV}
          onChange={(e) => onChange(Math.pow(10, parseFloat(e.target.value)))}
        />
      </div>
      <p className="hint">
        Real-time would launch electrons across the screen in a single frame.
        Slowing time is what lets motion be visible at this scale.
      </p>
    </div>
  );
}

// 1e-15 s → "1 fs", 1e-12 s → "1 ps". Keeps the slider label readable.
function formatSimDuration(s: number): string {
  if (s >= 1e-12) return `${(s / 1e-12).toPrecision(2)} ps`;
  if (s >= 1e-15) return `${(s / 1e-15).toPrecision(2)} fs`;
  if (s >= 1e-18) return `${(s / 1e-18).toPrecision(2)} as`;
  return `${s.toExponential(1)} s`;
}

// Editable x/y position. Uses the "uncontrolled with imperative sync" pattern:
// the input owns its own text while focused (so typing 'minus' / partial decimals
// works), but we push the latest external value into the DOM whenever the
// store changes and the input isn't focused. This is what lets the field stay
// in sync with canvas drags AND unit toggles AND charge reselection without
// stomping mid-typing.
//
// Repositioning also zeroes velocity, matching the drag behaviour: any
// explicit move is the user taking over from the integrator.
function PositionEditor({
  selected,
  units,
}: {
  selected: Charge;
  units: UnitMode;
}) {
  const updateCharge = useStore((s) => s.updateCharge);

  const toDisp = (rM: number) => (units === "physics" ? rM * 1e9 : rM);
  const fromDisp = (v: number) => (units === "physics" ? v * 1e-9 : v);

  const commit =
    (axis: "x" | "y") => (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = parseFloat(e.target.value);
      if (!Number.isFinite(v)) return;
      const m = fromDisp(v);
      const next =
        axis === "x"
          ? vec3(m, selected.position.y, selected.position.z)
          : vec3(selected.position.x, m, selected.position.z);
      updateCharge(selected.id, { position: next, velocity: vec3(0, 0, 0) });
    };

  // Step: 0.01 nm in physics mode — 10 pm, well below the residual-asymmetry
  // scale we diagnosed earlier; raw-meters scientific step in SI mode.
  const step = units === "physics" ? "0.01" : "1e-11";

  return (
    <div className="form-row">
      <label>Position ({unitsLabel(units, "length")})</label>
      <div className="position-inputs">
        <SyncedNumberInput
          aria-label="x position"
          step={step}
          value={toDisp(selected.position.x)}
          onChange={commit("x")}
        />
        <SyncedNumberInput
          aria-label="y position"
          step={step}
          value={toDisp(selected.position.y)}
          onChange={commit("y")}
        />
      </div>
    </div>
  );
}

// Number input that mirrors `value` from outside but doesn't fight typing.
// `defaultValue` seeds the initial DOM value; the effect imperatively updates
// the DOM whenever `value` changes from outside AND the input isn't focused.
// While focused, the user's keystrokes stay authoritative (so partial inputs
// like "-" or "1." don't get rewritten mid-edit).
function SyncedNumberInput({
  value,
  onChange,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "type"> & {
  value: number;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el) return; // user is typing — don't stomp
    const next = String(value);
    if (el.value !== next) el.value = next;
  }, [value]);

  return (
    <input
      ref={ref}
      type="number"
      defaultValue={String(value)}
      onChange={onChange}
      {...rest}
    />
  );
}
