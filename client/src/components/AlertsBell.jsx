import { useCallback, useEffect, useState } from "react";
import api from "../api";
import { formatDate } from "../utils";
import Icon from "./Icons";
import "./alerts.css";

export default function AlertsBell({ version }) {
  const [data, setData] = useState({ unread: 0, alerts: [] });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    api
      .get("/alerts")
      .then((res) => setData(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const runNow = async () => {
    setBusy(true);
    setNote("");
    try {
      const { created } = (await api.post("/alerts/run-now")).data;
      setNote(created ? `${created} new alert(s)` : "Nothing new");
      load();
    } catch {
      setNote("Could not run the check");
    } finally {
      setBusy(false);
    }
  };

  const markRead = async (a) => {
    if (a.read) return;
    try {
      await api.patch(`/alerts/${a._id}/read`);
      load();
    } catch {
      // ignore: the next load will fix the list
    }
  };

  return (
    <div className="bell-wrap">
      <button className="top-bell" onClick={() => setOpen(!open)} aria-label="Alerts">
        <Icon name="bell" size={22} />
        {data.unread > 0 && <span className="top-badge">{data.unread}</span>}
      </button>

      {open && (
        <>
          <div className="dropdown-backdrop" onClick={() => setOpen(false)} />
          <div className="dropdown">
            <div className="dropdown-head">
              <span>Alerts</span>
              <button className="btn" disabled={busy} onClick={runNow}>
                {busy ? "Checking..." : "Run check now"}
              </button>
            </div>
            {note && <div className="dropdown-empty">{note}</div>}
            {data.alerts.length === 0 && !note && (
              <div className="dropdown-empty">No alerts yet.</div>
            )}
            {data.alerts.map((a) => (
              <button
                key={a._id}
                className={a.read ? "alert-item" : "alert-item unread"}
                onClick={() => markRead(a)}
              >
                {a.message}
                <span className="alert-time">{formatDate(a.createdAt)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}