import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import "./about.css";

export default function AboutPage() {
  const [defaults, setDefaults] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/defaults")
      .then((res) => setDefaults(res.data))
      .catch(() => setError("Could not load the data"));
  }, []);

  return (
    <div className="about">
      <Link to="/">← Back to dashboard</Link>
      <h1>About the data</h1>
      <p>
        GasQueue predicts when each household will run out of gas. It uses plain statistics,
        not machine learning, and always picks the best information it has:
      </p>
      <ol>
        <li>
          <b>The household's own history:</b> the average gap between its last refills (needs at
          least 3 refills).
        </li>
        <li>
          <b>The supplier's estimate:</b> an expected cycle you set for that household.
        </li>
        <li>
          <b>A default for the cylinder type:</b> the values below.
        </li>
      </ol>

      <h2>Default cycle by cylinder type</h2>
      <p>
        These are indicative values from public news and consumer sources, not oil-company data.
        Real usage varies with family size and cooking habits.
      </p>

      {error && <p className="error">{error}</p>}

      {defaults.map((d) => (
        <div className="about-card" key={d.type}>
          <h3>
            {d.label}
            {d.isEstimate && <span className="est">Estimate</span>}
          </h3>
          <div className="about-days">{d.days} days</div>
          <p>
            Typical range: {d.range[0]} to {d.range[1]} days. {d.note}
          </p>
          <p>
            Sources:{" "}
            {d.sources.map((s, i) => (
              <span key={s.url}>
                {i > 0 && ", "}
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
              </span>
            ))}
          </p>
        </div>
      ))}
    </div>
  );
}