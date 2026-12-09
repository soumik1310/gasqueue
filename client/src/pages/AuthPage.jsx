import { useState } from "react";
import { useAuth } from "../AuthContext";
import "./auth.css";

// demo account (same one the seed script creates)
const DEMO = { email: "demo@gasqueue.app", password: "demo1234" };

// small inline icons so this file needs nothing else
const Svg = ({ children }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const MailIcon = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </Svg>
);
const LockIcon = () => (
  <Svg>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Svg>
);
const UserIcon = () => (
  <Svg>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c1-4 4-6 8-6s7 2 8 6" />
  </Svg>
);
const EyeIcon = ({ off }) => (
  <Svg>
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="m4 4 16 16" />}
  </Svg>
);
const ArrowIcon = () => (
  <Svg>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
const ChartIcon = () => (
  <Svg>
    <path d="M5 20V12M12 20V5M19 20v-9" />
  </Svg>
);
const PinIcon = () => (
  <Svg>
    <path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </Svg>
);
const BellIcon = () => (
  <Svg>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
    <path d="M10 21h4" />
  </Svg>
);

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login"); // "login" or "register"
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isLogin = mode === "login";

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const switchMode = () => {
    setMode(isLogin ? "register" : "login");
    setError("");
  };

  // fills the form with the demo account and switches to login
  const useDemo = () => {
    setMode("login");
    setError("");
    setForm({ name: "", ...DEMO });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      // on success the app sends you to the dashboard
    } catch (err) {
      setError(err.response?.data?.message || "Cannot reach the server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      {/* ---------- left: brand panel ---------- */}
      <aside className="auth-hero">
        <svg className="auth-contour auth-contour-top" viewBox="0 0 300 200" fill="none" aria-hidden="true">
          <path d="M300 10C250 20 230 70 180 80S90 60 60 0" />
          <path d="M300 40C255 50 240 100 190 110S110 90 85 20" />
          <path d="M300 70C260 80 250 130 200 140S130 120 110 40" />
        </svg>
        <svg className="auth-contour auth-contour-bottom" viewBox="0 0 300 200" fill="none" aria-hidden="true">
          <path d="M0 40C40 50 70 110 120 120S210 150 240 200" />
          <path d="M0 80C35 90 60 140 105 150S185 175 205 200" />
          <path d="M0 120C30 130 50 165 90 175S150 195 165 200" />
        </svg>

        <div className="auth-mark" aria-hidden="true">GQ</div>

        <div className="auth-logo">
          Gas<span>Queue</span>
        </div>

        <div className="auth-pitch">
          <h1>
            Smarter LPG
            <br />
            Distribution.
            <br />
            <span>Together.</span>
          </h1>
          <p>Plan routes, track deliveries and manage households with ease.</p>
        </div>

        <ul className="auth-features">
          <li>
            <ChartIcon />
            <span>
              Predict
              <br />
              Runouts
            </span>
          </li>
          <li>
            <PinIcon />
            <span>
              Optimize
              <br />
              Routes
            </span>
          </li>
          <li>
            <BellIcon />
            <span>
              Get Smart
              <br />
              Alerts
            </span>
          </li>
        </ul>
      </aside>

      {/* ---------- right: form ---------- */}
      <main className="auth-side">
        <div className="auth-card">
          <h2>{isLogin ? "Welcome Back" : "Create Account"}</h2>
          <p className="auth-sub">
            {isLogin ? "Sign in to continue to GasQueue" : "Set up your distributor account"}
          </p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={submit}>
            {!isLogin && (
              <div className="auth-field">
                <UserIcon />
                <input
                  name="name"
                  placeholder="Full Name"
                  aria-label="Full name"
                  value={form.name}
                  onChange={update}
                  required
                />
              </div>
            )}

            <div className="auth-field">
              <MailIcon />
              <input
                name="email"
                type="email"
                placeholder="Email Address"
                aria-label="Email address"
                autoComplete="email"
                value={form.email}
                onChange={update}
                required
              />
            </div>

            <div className="auth-field">
              <LockIcon />
              <input
                name="password"
                type={showPw ? "text" : "password"}
                placeholder="Password"
                aria-label="Password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                minLength={6}
                value={form.password}
                onChange={update}
                required
              />
              <button
                type="button"
                className="auth-eye"
                onClick={() => setShowPw(!showPw)}
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                <EyeIcon off={!showPw} />
              </button>
            </div>

            <button className="auth-btn" disabled={busy}>
              {busy ? "Please wait..." : isLogin ? "Log In" : "Create Account"}
              {!busy && <ArrowIcon />}
            </button>
          </form>

          <div className="auth-or">
            <span>OR</span>
          </div>

          <div className="auth-switch">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <button type="button" onClick={switchMode}>
              {isLogin ? "Sign Up" : "Log In"}
            </button>
          </div>
        </div>

        <div className="auth-demo">
          <span>
            Demo account: <b>{DEMO.email}</b> / <b>{DEMO.password}</b>
          </span>
          <button type="button" onClick={useDemo}>
            Use demo login
          </button>
        </div>
      </main>
    </div>
  );
}