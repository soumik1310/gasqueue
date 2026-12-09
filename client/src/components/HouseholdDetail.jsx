import { Link } from "react-router-dom";
import Icon from "./Icons";
import Risk from "./Risk";
import { formatDate, cycleLabel, gapsLabel } from "../utils";

// The panel beside the household list: everything about one household
export default function HouseholdDetail({ h, busy, onPlan, onCancelPlan, onLogRefill, onDelete }) {
  if (!h) {
    return (
      <aside className="card detail">
        <p className="placeholder">Select a household to see its details.</p>
      </aside>
    );
  }

  const p = h.prediction;
  const history = [...h.refills]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  return (
    <aside className="card detail">
      <div className="card-head">
        <div className="card-title">Household details</div>
      </div>

      <div className="detail-top">
        <h2>{h.name}</h2>
        <Risk status={p.status} dot />
      </div>
      <div className="detail-loc">
        <Icon name="pin" size={16} /> {h.area || "No area"}
      </div>

      {h.plannedToday && (
        <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: "#1d4ed8" }}>
          Out for delivery today
        </div>
      )}
      {h.deliveredToday && (
        <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: "#16a34a" }}>
          ✓ Delivered today
        </div>
      )}

      <dl className="detail-rows">
        <div>
          <dt>Runs out</dt>
          <dd>{p.runoutDate ? formatDate(p.runoutDate) : "-"}</dd>
        </div>
        <div>
          <dt>Last refill</dt>
          <dd>{p.lastRefill ? formatDate(p.lastRefill) : "-"}</dd>
        </div>
        <div>
          <dt>Cycle</dt>
          <dd>{cycleLabel(p)}</dd>
        </div>
        <div>
          <dt>Gaps</dt>
          <dd>{gapsLabel(h.refills)}</dd>
        </div>
        <div>
          <dt>Cylinder</dt>
          <dd>
            {h.people} people · {h.cylinderType === "commercial_19kg" ? "Commercial" : "Domestic"}
          </dd>
        </div>
        {h.email && (
          <div>
            <dt>Email</dt>
            <dd>{h.email}</dd>
          </div>
        )}
      </dl>

      <div className="detail-sub">Delivery history</div>
      {history.length === 0 ? (
        <p className="placeholder">No refills logged yet.</p>
      ) : (
        <ul className="timeline">
          {history.map((r) => (
            <li key={r.date}>{formatDate(r.date)} – Refilled</li>
          ))}
        </ul>
      )}

      <div className="detail-actions">
        {h.plannedToday ? (
          <button
            className="btn btn-dark"
            disabled={busy}
            title="Records the refill once the cylinder has actually been delivered"
            onClick={() => onLogRefill(h)}
          >
            Mark as refilled
          </button>
        ) : (
          <button
            className="btn btn-dark"
            disabled={busy || h.deliveredToday}
            title="Confirms the order and puts this house on today's route"
            onClick={() => onPlan(h)}
          >
            {h.deliveredToday ? "Refilled today" : "Mark refill today"}
          </button>
        )}
        <Link className="btn" to={`/?focus=${h._id}`}>
          View on map
        </Link>
      </div>

      {h.plannedToday && (
        <p className="placeholder" style={{ marginTop: 8 }}>
          Not delivered?{" "}
          <button className="link-btn" disabled={busy} onClick={() => onCancelPlan(h)}>
            Cancel delivery
          </button>
        </p>
      )}

      <button className="link-danger" disabled={busy} onClick={() => onDelete(h)}>
        Delete household
      </button>
    </aside>
  );
}