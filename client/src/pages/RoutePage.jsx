import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import api from "../api";
import Icon from "../components/Icons";
import MapView from "../components/MapView";
import Risk from "../components/Risk";
import { dueText } from "../due";
import { formatDate, statusClass } from "../utils";

const MAX_STOPS = 30; // the server's limit per route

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
  const [markingId, setMarkingId] = useState(null); // the stop being marked delivered

  // The route is exactly the houses marked "Mark refill today" (plus the ones already delivered today).
  // Loads on first render and again whenever "version" changes.
  useEffect(() => {
    let cancelled = false;

    api
      .get("/households")
      .then(async (res) => {
        if (cancelled) return;
        setHouseholds(res.data);

        const ids = res.data
          .filter((h) => h.plannedToday || h.deliveredToday)
          .slice(0, MAX_STOPS)
          .map((h) => h._id);

        if (ids.length === 0) {
          setRoute(null);
          setError("");
          return;
        }

        try {
          const plan = await api.post("/route/plan", { ids });
          if (cancelled) return;
          setRoute(plan.data);
          setError("");
        } catch (err) {
          if (cancelled) return;
          setRoute(null);
          setError(err.response?.data?.message || "Could not plan the route");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load households");
      });

    return () => {
      cancelled = true;
    };
  }, [version]);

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

  // delivered = marked for today AND the refill is recorded (decided by the server)
  const doneIds = households.filter((h) => h.deliveredToday).map((h) => h._id);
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
              Today&apos;s route is built from the houses you mark with &quot;Mark refill today&quot;.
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
            <div className="empty-route">
              No houses marked for today.{" "}
              <Link className="link" to="/households">
                Go to Households
              </Link>{" "}
              and use &quot;Mark refill today&quot;.
            </div>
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
    </div>
  );
}