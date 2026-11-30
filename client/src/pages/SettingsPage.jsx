import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "../api";
import LocationPicker from "../components/LocationPicker";

// the form is its own component, so it starts with the saved settings already loaded
function SettingsForm({ settings, onSaved }) {
  const d = settings.depot;
  const current = d?.lat != null && d?.lng != null ? { lat: d.lat, lng: d.lng } : null;

  const [location, setLocation] = useState(current);
  const [days, setDays] = useState(String(settings.alertLeadDays ?? 5));
  const [phone, setPhone] = useState(settings.phone ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const n = Number(days);
    setSaved(false);
    if (!location) return setError("Click the map to choose the depot");
    if (!Number.isInteger(n) || n < 0) return setError("Alert window must be 0 or more days");

    setBusy(true);
    setError("");
    try {
      await api.put("/settings", { depot: location, alertLeadDays: n, phone: phone.trim() });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save settings");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card form-card">
      <div className="card-head">
        <div className="card-title">Depot and alerts</div>
      </div>

      <div className="field">
        <label>Depot location (search or click the map)</label>
        <LocationPicker
          value={location}
          onChange={setLocation}
          center={current ? [current.lat, current.lng] : [26.9124, 75.7873]}
        />
        <div className="hint">Every delivery route starts and ends here.</div>
      </div>

      <div className="field">
        <label htmlFor="phone">Contact number (shown in customer emails)</label>
        <input
          id="phone"
          type="tel"
          placeholder="+91 98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="days">Alert window (days)</label>
        <input id="days" type="number" min="0" value={days} onChange={(e) => setDays(e.target.value)} />
        <div className="hint">You get an alert once a cylinder is this many days from running out.</div>
      </div>

      {error && <div className="form-error">{error}</div>}
      {saved && <div className="form-ok">Settings saved.</div>}

      <button className="btn btn-dark" disabled={busy} onClick={save}>
        {busy ? "Saving..." : "Save settings"}
      </button>
    </section>
  );
}

export default function SettingsPage() {
  const { settings, refresh } = useOutletContext();

  return (
    <div className="page-pad">
      {!settings ? <p className="placeholder">Loading...</p> : <SettingsForm settings={settings} onSaved={refresh} />}
    </div>
  );
}