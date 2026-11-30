import { useState } from "react";
import Risk from "./Risk";
import { dueText } from "../due";
import { formatDate } from "../utils";

const NEEDS = ["Overdue", "Urgent", "Due Soon"];
const MAX_STOPS = 30;
const AUTO_SIZES = [5, 8, 10, 15, 20];

// The window where the distributor chooses which houses to deliver to today
export default function StopPicker({ households, initial, busy, error, onClose, onPlan }) {
  const byUrgency = [...households].sort(
    (a, b) => (a.prediction.daysLeft ?? 9999) - (b.prediction.daysLeft ?? 9999)
  );

  // start from the saved choice, or suggest the 8 most urgent
  const [selected, setSelected] = useState(() => {
    if (initial.length > 0) return initial;
    return byUrgency.filter((h) => NEEDS.includes(h.prediction.status)).slice(0, 8).map((h) => h._id);
  });
  const [autoSize, setAutoSize] = useState(8);
  const [includeSafe, setIncludeSafe] = useState(false);
  const [search, setSearch] = useState("");

  const text = search.trim().toLowerCase();
  const rows = byUrgency.filter((h) => {
    if (!includeSafe && !NEEDS.includes(h.prediction.status) && !selected.includes(h._id)) return false;
    if (!text) return true;
    return h.name.toLowerCase().includes(text) || (h.area || "").toLowerCase().includes(text);
  });

  const toggle = (id) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const autoPick = () =>
    setSelected(
      byUrgency.filter((h) => NEEDS.includes(h.prediction.status)).slice(0, autoSize).map((h) => h._id)
    );

  const tooMany = selected.length > MAX_STOPS;

  return (
    <div className="stops-overlay" onClick={onClose}>
      <div className="stops-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Choose today&apos;s deliveries</h2>
        <p className="stops-hint">
          Pick the houses you want to visit. The most urgent are suggested, and you decide how many.
        </p>

        <div className="stops-tools">
          <select value={autoSize} onChange={(e) => setAutoSize(Number(e.target.value))}>
            {AUTO_SIZES.map((n) => (
              <option key={n} value={n}>
                Top {n}
              </option>
            ))}
          </select>
          <button className="btn" onClick={autoPick}>
            Pick most urgent
          </button>
          <button className="btn" onClick={() => setSelected([])}>
            Clear
          </button>
          <label className="stops-check">
            <input type="checkbox" checked={includeSafe} onChange={(e) => setIncludeSafe(e.target.checked)} />
            Show safe houses
          </label>
        </div>

        <input
          className="stops-search"
          placeholder="Search by name or area"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="stops-list">
          {rows.length === 0 && <p className="placeholder">No houses to show.</p>}
          {rows.map((h) => (
            <label className="pick-row" key={h._id}>
              <input type="checkbox" checked={selected.includes(h._id)} onChange={() => toggle(h._id)} />
              <div className="pick-main">
                <div className="strong">{h.name}</div>
                <div className="muted">
                  {h.area || "No area"} ·{" "}
                  {h.prediction.runoutDate ? formatDate(h.prediction.runoutDate) : "No date"}
                </div>
              </div>
              <span className="muted">{dueText(h.prediction.daysLeft)}</span>
              <Risk status={h.prediction.status} pill />
            </label>
          ))}
        </div>

        {tooMany && <div className="stops-error">Pick at most {MAX_STOPS} houses.</div>}
        {error && <div className="stops-error">{error}</div>}

        <div className="stops-actions">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-dark"
            disabled={busy || selected.length === 0 || tooMany}
            onClick={() => onPlan(selected)}
          >
            {busy ? "Planning..." : `Plan route (${selected.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}