import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "../api";

// one card per cylinder type: what is needed, what you have, and a box to update the stock
function StockCard({ title, size, need, have, short, field, onSaved }) {
  const [value, setValue] = useState(have === null ? "" : String(have));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  let pill = { tone: "muted", text: "Stock not set" };
  if (short > 0) pill = { tone: "bad", text: `Short by ${short}` };
  else if (have !== null) pill = { tone: "ok", text: "Covered" };

  const save = async () => {
    const n = Number(value);
    if (value === "" || !Number.isInteger(n) || n < 0) {
      return setError("Enter a whole number, 0 or more");
    }
    setBusy(true);
    setError("");
    try {
      await api.put("/settings", { [field]: n });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the stock");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stock-card">
      <div className="card-head">
        <div className="card-title">
          {title} <span className="muted">· {size}</span>
        </div>
        <span className={`pill ${pill.tone}`}>{pill.text}</span>
      </div>

      <div className="stock-need">
        <div className="stock-num">{need}</div>
        <div className="muted">needed in the next 7 days</div>
      </div>

      <label className="stock-label" htmlFor={field}>
        Cylinders in stock
      </label>
      <div className="stock-edit">
        <input
          id={field}
          type="number"
          min="0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button className="btn btn-dark" disabled={busy} onClick={save}>
          {busy ? "Saving..." : "Update"}
        </button>
      </div>
      {error && <div className="form-error">{error}</div>}
    </section>
  );
}

export default function Inventory() {
  const { version, refresh } = useOutletContext();
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get("/briefing/stock")
      .then((res) => {
        if (!cancelled) {
          setPlan(res.data);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load the stock plan");
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return (
    <div className="page-pad">
      {error && <p className="error">{error}</p>}
      {!error && !plan && <p className="placeholder">Loading...</p>}

      {plan && (
        <>
          <div className="stock-grid">
            <StockCard
              title="Domestic"
              size="14.2 kg"
              need={plan.need.domestic}
              have={plan.have.domestic}
              short={plan.short.domestic}
              field="stockDomestic"
              onSaved={refresh}
            />
            <StockCard
              title="Commercial"
              size="19 kg"
              need={plan.need.commercial}
              have={plan.have.commercial}
              short={plan.short.commercial}
              field="stockCommercial"
              onSaved={refresh}
            />
          </div>

          <section className="card busiest">
            <div className="card-title">Busiest day</div>
            <p>
              {plan.busiestDay
                ? `${plan.busiestDay.label}: ${plan.busiestDay.count} cylinder(s) needed`
                : "No cylinders are expected to be needed this week."}
            </p>
          </section>
        </>
      )}
    </div>
  );
}