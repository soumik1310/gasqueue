import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "../api";
import AddHouseholdModal from "../components/AddHouseholdModal";
import HouseholdDetail from "../components/HouseholdDetail";
import Icon from "../components/Icons";
import Risk from "../components/Risk";
import { formatDate } from "../utils";

const PAGE_SIZE = 8;
const STATUSES = ["Overdue", "Urgent", "Due Soon", "Safe", "No data"];

export default function Households() {
  const { depot, version, refresh } = useOutletContext();
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  // load the list on first render, and again whenever "version" changes
  useEffect(() => {
    let cancelled = false;
    api
      .get("/households")
      .then((res) => {
        if (!cancelled) {
          setHouseholds(res.data);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load households");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const areas = [...new Set(households.map((h) => h.area).filter(Boolean))].sort();

  const text = search.trim().toLowerCase();
  const shown = households.filter((h) => {
    if (status !== "all" && h.prediction.status !== status) return false;
    if (area !== "all" && h.area !== area) return false;
    if (!text) return true;
    return (
      h.name.toLowerCase().includes(text) ||
      (h.area || "").toLowerCase().includes(text) ||
      (h.email || "").toLowerCase().includes(text)
    );
  });

  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, totalPages); // stays valid if the list shrinks
  const start = (current - 1) * PAGE_SIZE;
  const visible = shown.slice(start, start + PAGE_SIZE);
  const selected = shown.find((h) => h._id === selectedId) ?? visible[0] ?? null;

  // runs one server action for a household, then reloads the data
  const act = async (h, request, failMessage) => {
    setBusyId(h._id);
    try {
      await request();
      refresh();
    } catch (err) {
      alert(err.response?.data?.message || failMessage);
    } finally {
      setBusyId(null);
    }
  };

  // step 1: order confirmed, cylinder goes out today (no refill logged yet)
  const planRefill = (h) =>
    act(h, () => api.post(`/households/${h._id}/plan-refill`), "Could not plan the refill");

  // delivery fell through: back in the queue
  const cancelPlan = (h) =>
    act(h, () => api.delete(`/households/${h._id}/plan-refill`), "Could not cancel the delivery");

  // step 2: the cylinder was delivered, so the refill is now recorded
  const logRefill = (h) =>
    act(h, () => api.post(`/households/${h._id}/refills`, {}), "Could not log the refill");

  const remove = async (h) => {
    if (!window.confirm(`Delete ${h.name}?`)) return;
    setBusyId(h._id);
    try {
      await api.delete(`/households/${h._id}`);
      refresh();
    } catch (err) {
      alert(err.response?.data?.message || "Could not delete");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page-pad">
      <div className="filter-bar">
        <label className="search-box">
          <Icon name="search" size={18} />
          <input
            placeholder="Search by name, area or email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <select
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button className="btn btn-dark" onClick={() => setShowAdd(true)}>
          + Add household
        </button>
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head">
            <div className="card-title">Household list</div>
            <div className="pager-mini">
              <span>
                {shown.length === 0
                  ? "Showing 0"
                  : `Showing ${start + 1}–${start + visible.length} of ${shown.length}`}
              </span>
              <button
                className="icon-sq"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
                aria-label="Previous page"
              >
                <Icon name="left" size={16} />
              </button>
              <button
                className="icon-sq"
                disabled={current === totalPages}
                onClick={() => setPage(current + 1)}
                aria-label="Next page"
              >
                <Icon name="right" size={16} />
              </button>
            </div>
          </div>

          {loading && <p className="placeholder">Loading...</p>}
          {error && <p className="error">{error}</p>}
          {!loading && !error && shown.length === 0 && (
            <p className="placeholder">No households here.</p>
          )}

          {visible.length > 0 && (
            <table className="table table-click">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Runs out</th>
                  <th>Last refill</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((h) => (
                  <tr
                    key={h._id}
                    className={selected && selected._id === h._id ? "sel" : ""}
                    onClick={() => setSelectedId(h._id)}
                  >
                    <td className="strong">
                      {h.name}
                      {h.plannedToday && (
                        <span
                          style={{
                            marginLeft: 8,
                            padding: "1px 6px",
                            borderRadius: 6,
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        >
                          Out today
                        </span>
                      )}
                    </td>
                    <td>{h.area || "-"}</td>
                    <td>
                      <Risk status={h.prediction.status} />
                    </td>
                    <td>{h.prediction.runoutDate ? formatDate(h.prediction.runoutDate) : "-"}</td>
                    <td>{h.prediction.lastRefill ? formatDate(h.prediction.lastRefill) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <HouseholdDetail
          h={selected}
          busy={selected ? busyId === selected._id : false}
          onPlan={planRefill}
          onCancelPlan={cancelPlan}
          onLogRefill={logRefill}
          onDelete={remove}
        />
      </div>

      {showAdd && (
        <AddHouseholdModal
          center={depot ? [depot.lat, depot.lng] : [26.9124, 75.7873]}
          onClose={() => setShowAdd(false)}
          onSaved={() => {
            setShowAdd(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}