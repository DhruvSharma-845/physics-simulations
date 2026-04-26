import { useStore } from "../state/store";
import { coulombForceVector } from "../core/coulomb";
import { COULOMB_CONSTANT } from "../core/constants";
import { length as vecLength } from "../core/vec3";
import { formatForce } from "../utils/units";
import { chargeLabel, sci } from "../utils/format";

// Live formula display for the selected charge — the "show me the math" panel.
export function BottomReadout() {
  const charges = useStore((s) => s.charges);
  const selectedId = useStore((s) => s.selectedId);
  const units = useStore((s) => s.units);

  if (selectedId === null) {
    return (
      <div className="readout">
        <p className="hint">
          Select a charge to see the formula and net force on it.
        </p>
      </div>
    );
  }
  const target = charges.find((c) => c.id === selectedId);
  if (!target) return null;

  const others = charges.filter((c) => c.id !== target.id);

  if (others.length === 0) {
    return (
      <div className="readout">
        <div className="formula-symbolic">
          F<sub>{chargeLabel(target.id).slice(1)}</sub> = 0 N
        </div>
        <div className="hint">
          Add another charge to see the Coulomb force on{" "}
          {chargeLabel(target.id)}.
        </div>
      </div>
    );
  }

  // Compute pairwise contributions and the net force.
  const contributions = others.map((o) => ({
    other: o,
    F: coulombForceVector(target.q, target.position, o.q, o.position),
  }));
  const Fnet = contributions.reduce(
    (acc, { F }) => ({ x: acc.x + F.x, y: acc.y + F.y, z: acc.z + F.z }),
    { x: 0, y: 0, z: 0 },
  );
  const FnetMag = vecLength(Fnet);
  const tgtLabel = chargeLabel(target.id);

  return (
    <div className="readout">
      <div className="formula-symbolic">
        Net force on {tgtLabel} &nbsp; F<sub>{tgtLabel.slice(1)}</sub> = k · Σ
        <sub>j</sub> q<sub>{tgtLabel.slice(1)}</sub>·q<sub>j</sub> · (r
        <sub>{tgtLabel.slice(1)}</sub> − r<sub>j</sub>) / |r
        <sub>{tgtLabel.slice(1)}</sub> − r<sub>j</sub>|³
      </div>

      <div className="formula-substituted">
        <span className="muted">k =</span> {sci(COULOMB_CONSTANT)} N·m²/C²
      </div>

      <ul className="contribution-list">
        {contributions.map(({ other, F }) => {
          const mag = vecLength(F);
          const sign = target.q * other.q;
          const kind =
            sign > 0 ? "repulsive" : sign < 0 ? "attractive" : "—";
          return (
            <li key={other.id}>
              <span className="from">From {chargeLabel(other.id)}:</span>{" "}
              <span className="value">
                F = ({sci(F.x)}, {sci(F.y)}, {sci(F.z)}) N
              </span>{" "}
              <span className="muted">
                |F| = {formatForce(mag, units)} ({kind})
              </span>
            </li>
          );
        })}
      </ul>

      <div className="net-line">
        <strong>Net:</strong> F = ({sci(Fnet.x)}, {sci(Fnet.y)}, {sci(Fnet.z)})
        N &nbsp;&nbsp;
        <strong>|F|</strong> = {formatForce(FnetMag, units)}
      </div>
    </div>
  );
}
