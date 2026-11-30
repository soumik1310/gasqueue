import { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import api from "../api";
import BriefingCard from "../components/BriefingCard";
import MapView from "../components/MapView";
import Risk from "../components/Risk";
import { formatDate } from "../utils";

function StatCard({ label, value, sub, tone }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className={tone ? `stat-value ${tone}` : "stat-value"}>{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  );
}

export default function Overview() {
  const { depot, version } = useOutletContext();
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get("focus"); // set by "View on map" on the Households page
  const [briefing, setBriefing] = useState(null); // { data, version }
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingFailed, setBriefingFailed] = useState(false);
  const [summary, setSummary] = useState(null);
  const [households, setHouseholds] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([api.get("/households/summary"), api.get("/households")])
      .then(([sum, list]) => {
        if (cancelled) return;
        setSummary(sum.data);
        setHouseholds(list.data); // the list comes sorted, most urgent first
        setError("");
      })
      .catch(() => {
        if (!cancelled) setError("Could not load data. Is the server running?");
      });

    return () => {
      cancelled = true;
    };
  }, [version]);

  // the briefing is only written when asked for. After any change it goes back to the button.
  const getBriefing = () => {
    setBriefingLoading(true);
    setBriefingFailed(false);
    api
      .get("/briefing")
      .then((res) => setBriefing({ data: res.data, version }))
      .catch(() => setBriefingFailed(true))
      .finally(() => setBriefingLoading(false));
  };
  const shownBriefing = briefing && briefing.version === version ? briefing.data : null;

  return (
    <div className="page-pad">
      {error && <p className="error">{error}</p>}

      <BriefingCard
        data={shownBriefing}
        loading={briefingLoading}
        failed={briefingFailed}
        onGet={getBriefing}
      />

      <div className="stat-row">
        <StatCard
          label="Overdue"
          value={summary ? summary.overdue : "-"}
          tone={summary && summary.overdue > 0 ? "bad" : ""}
          sub="Past their run-out date"
        />
        <StatCard
          label="Due soon"
          value={summary ? summary.urgent + summary.dueSoon : "-"}
          sub="Next 7 days"
        />
        <StatCard label="Safe" value={summary ? summary.safe : "-"} sub="On track" />
        <StatCard label="Total households" value={summary ? summary.total : "-"} sub="Monitored" />
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <div className="card-title">Upcoming runout</div>
            <Link className="link" to="/households">
              View all
            </Link>
          </div>

          {summary && households.length === 0 ? (
            <p className="placeholder">No households yet. Add one from the Households page.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Household</th>
                  <th>Location</th>
                  <th>Runout date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {households.slice(0, 8).map((h) => (
                  <tr key={h._id}>
                    <td className="strong">{h.name}</td>
                    <td>{h.area || "-"}</td>
                    <td>{h.prediction.runoutDate ? formatDate(h.prediction.runoutDate) : "-"}</td>
                    <td>
                      <Risk status={h.prediction.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <div className="card-title">Households map</div>
            <Link className="link" to="/routes">
              Plan a route
            </Link>
          </div>
          <div className="mini-map">
            <MapView depot={depot} households={households} route={null} focusId={focusId} />
          </div>
        </section>
      </div>
    </div>
  );
}