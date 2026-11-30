import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import api from "../api";
import Icon from "../components/Icons";
import MapView from "../components/MapView";
import Risk from "../components/Risk";
import StopPicker from "../components/StopPicker";
import { dueText } from "../due";
import { formatDate, statusClass } from "../utils";

const STORE = "gq-route-ids";

// the houses picked for today, kept in the browser so the route is still there after a refresh
const readIds = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? [];
  } catch {
    return [];
  }
};

// same day format the server uses when it checks for a duplicate refill
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

function Stat({ label, value }) {
  return (
    <div className="rstat">
      <div className="rstat-label">{label}</div>
      <div className="rstat-value">{value}</div>
    </div>
  );
}

export default function RoutePage() {
  const { depot, version, refresh } = useOutletContext();
  const [households, setHouseholds] = useState([]);
  const [route, setRoute] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [markingId, setMarkingId] = useState(null); // the stop being marked delivered
  const [showPicker, setShowPicker] = useState(false);

  // load the houses, and plan the saved choice again, on first render and whenever "version" changes
  useEffect(() => {
    let cancelled = false;

    api
      .get("/households")
      .then((res) => {
        if (!cancelled) setHouseholds(res.data);
      })
      .catch(() => {});

    const ids = readIds();
    if (ids.length > 0) {
      api
        .post("/route/plan", { ids })
        .then((res) => {
          if (cancelled) return;
          setRoute(res.data);
          setError("");
        })
        .catch((err) => {
          if (cancelled) return;
          setRoute(null);
          setError(err.response?.data?.message || "Could not plan the route");
        });
    }

    return () => {
      cancelled = true;
    };
  }, [version]);

  const plan = async (ids) => {
    setBusy(true);
    setError("");
    try {
      const res = await api.post("/route/plan", { ids });
      localStorage.setItem(STORE, JSON.stringify(ids));
      setRoute(res.data);
      setShowPicker(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not plan the route");
    } finally {
      setBusy(false);
    }
  };

  const clearRoute = () => {
    localStorage.removeItem(STORE);
    setRoute(null);
    setError("");
  };

  // the driver reached this house and the cylinder was refilled
  const markDelivered = async (stop) => {
    setMarkingId(stop.id);
    try {
      await api.post(`/households/${stop.id}/refills`, {});
      refresh(); // reloads the houses and re-plans, so the stop turns Safe
    } catch (err) {
      setError(err.response?.data?.message || "Could not mark the delivery");
    } finally {
      setMarkingId(null);
    }
  };

  const needing = households.filter((h) => ["Overdue", "Urgent", "Due Soon"].includes(h.prediction.status));

  // a stop is delivered when its household's last refill is today
  const today = dayKey(new Date());
  const doneIds = households
    .filter((h) => h.prediction.lastRefill && dayKey(h.prediction.lastRefill) === today)
    .map((h) => h._id);
  const doneCount = route ? route.stops.filter((s) => doneIds.includes(s.id)).length : 0;

  return (
    <div className="route-shell">
      <section className="route-mapcard">
        <MapView
          depot={depot}
          households={[]}
          route={route}
          doneIds={doneIds}
          onMarkDelivered={markDelivered}
          busy={markingId !== null}
        />
        <div className="map-legend">
          <span>
            <i className="lg-depot" />
            Depot
          </span>
          <span>
            <i className="lg-stop" />
            Stops
          </span>
          <span>
            <i className="lg-route" />
            Route
          </span>
        </div>
        {route && route.stops.length > 0 && (
          <div className="map-stats">
            <div>
              <span>Distance</span>
              {route.roadDistanceKm} km
            </div>
            <div>
              <span>Drive time</span>
              {route.roadDurationMin} min
            </div>
          </div>
        )}
      </section>

      <div className="route-side">
        <section className="card">
          <div className="card-head">
            <div className="card-title">Route overview</div>
            <div className="route-actions">
              {route && (
                <button className="link-btn" onClick={clearRoute}>
                  Clear
                </button>
              )}
              <button className="btn btn-dark" onClick={() => setShowPicker(true)}>
                {route ? "Edit stops" : "Pick stops"}
              </button>
            </div>
          </div>

          {route ? (
            <>
              <div className="rstats">
                <Stat label="Stops" value={route.stops.length} />
                <Stat label="Distance" value={`${route.roadDistanceKm} km`} />
                <Stat label="Drive time" value={`${route.roadDurationMin} min`} />
                <Stat label="Saved" value={`${route.savedKm} km`} />
              </div>
              <p className="route-progress">
                {doneCount} of {route.stops.length} delivered today
              </p>
            </>
          ) : (
            <p className="muted">
              {needing.length} house(s) need a refill. Pick the ones you want to deliver to today and the
              best drive is planned for them.
            </p>
          )}
        </section>

        <section className="card route-list-card">
          <div className="card-head">
            <div className="card-title">Houses in this route</div>
          </div>

          {error && (
            <p className="error">
              {error}{" "}
              {error.includes("depot") && (
                <Link className="link" to="/settings">
                  Open settings
                </Link>
              )}
            </p>
          )}

          {!route && !error && (
            <div className="empty-route">No route planned yet. Use &quot;Pick stops&quot; to start.</div>
          )}

          {route && (
            <ol className="stop-scroll">
              {route.stops.map((s) => {
                const done = doneIds.includes(s.id);
                return (
                  <li className={done ? "stop-card done" : "stop-card"} key={s.id}>
                    <span className={`seq ${statusClass(s.status)}`}>{s.sequence}</span>
                    <div className="stop-body">
                      <div className="stop-top">
                        <div>
                          <div className="stop-name">{s.name}</div>
                          <div className="stop-area">{s.area || "No area"}</div>
                        </div>
                        <Risk status={s.status} pill />
                      </div>
                      <div className="stop-chips">
                        <span className="chip-s">
                          <Icon name="box" size={13} />
                          {s.cylinderType === "commercial_19kg" ? "Commercial 19 kg" : "Domestic 14.2 kg"}
                        </span>
                        <span className="chip-s">
                          <Icon name="users" size={13} />
                          {s.people} people
                        </span>
                        <span className="chip-s">
                          <Icon name="calendar" size={13} />
                          {dueText(s.daysLeft)}
                          {s.runoutDate ? ` · ${formatDate(s.runoutDate)}` : ""}
                        </span>
                      </div>
                      <div className="stop-actions">
                        {done ? (
                          <span className="stop-done">✓ Delivered today</span>
                        ) : (
                          <button
                            className="btn btn-dark btn-sm"
                            disabled={markingId !== null}
                            onClick={() => markDelivered(s)}
                          >
                            {markingId === s.id ? "Saving..." : "Mark delivered"}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {showPicker && (
        <StopPicker
          households={households}
          initial={readIds()}
          busy={busy}
          error={error}
          onClose={() => setShowPicker(false)}
          onPlan={plan}
        />
      )}
    </div>
  );
}