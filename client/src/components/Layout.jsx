import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import api from "../api";
import { useAuth } from "../AuthContext";
import AlertsBell from "./AlertsBell";
import Icon from "./Icons";
import "../pages/dashboard.css";
import "../pages/pages.css";
import "./route.css";
import "./layout.css";

const LINKS = [
  { to: "/", label: "Overview", icon: "home", end: true },
  { to: "/households", label: "Households", icon: "users" },
  { to: "/routes", label: "Routes", icon: "pin" },
  { to: "/inventory", label: "Inventory", icon: "box" },
  { to: "/settings", label: "Settings", icon: "gear" },
];

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

// "Tue, 24 Nov 2026 · 14:32"
const stamp = (d) =>
  `${d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })} · ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}`;

// The frame around every page: the sidebar and the top bar.
// It also holds the settings and a "version" number that goes up whenever data changes,
// so the pages know when to load again.
export default function Layout() {
  const { supplier, logout } = useAuth();
  const { pathname } = useLocation();
  const [settings, setSettings] = useState(null);
  const [version, setVersion] = useState(0);
  const [online, setOnline] = useState(true);
  const [now, setNow] = useState(() => new Date());

  const loadSettings = useCallback(() => {
    api
      .get("/settings")
      .then((res) => setSettings(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // the "system online" light and the clock, checked every 30 seconds
  useEffect(() => {
    const check = () =>
      api
        .get("/health")
        .then(() => setOnline(true))
        .catch(() => setOnline(false));
    check();
    const id = setInterval(() => {
      setNow(new Date());
      check();
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const refresh = () => {
    loadSettings();
    setVersion((v) => v + 1);
  };

  const d = settings?.depot;
  const depot = d?.lat != null && d?.lng != null ? { lat: d.lat, lng: d.lng } : null;
  const title = LINKS.find((l) => l.to === pathname)?.label ?? "";

  return (
    <div className="shell">
      <aside className="side-nav">
        <div className="side-brand">
          <span className="brand-full">
            Gas<span className="brand-sub">Queue</span>
          </span>
          <span className="brand-short">GQ</span>
        </div>

        <nav className="side-links">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="side-link">
              <Icon name={l.icon} size={18} />
              <span>{l.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="side-foot">
          <div>
            <span className={online ? "status-dot" : "status-dot off"} />
            {online ? "System online" : "Server not reachable"}
          </div>
          <div className="txt">{stamp(now)}</div>
          <div className="txt">
            <Link to="/about">About the data</Link>
          </div>
          <button className="side-logout" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <div className="content">
        <header className="top">
          <div className="top-title">{title}</div>
          <AlertsBell version={version} />
          <div className="user-chip">
            <span className="avatar">{initials(supplier.name)}</span>
            <span className="user-name">{supplier.name}</span>
          </div>
        </header>

        <main className="page">
          <Outlet context={{ settings, depot, version, refresh }} />
        </main>
      </div>
    </div>
  );
}