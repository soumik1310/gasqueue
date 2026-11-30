import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import AuthPage from "./pages/AuthPage";
import AboutPage from "./pages/AboutPage";
import Layout from "./components/Layout";
import Overview from "./pages/Overview";
import Households from "./pages/Households";
import RoutePage from "./pages/RoutePage";
import Inventory from "./pages/Inventory";
import SettingsPage from "./pages/SettingsPage";

// every page inside the sidebar needs a logged-in distributor
function Protected() {
  const { role, loading } = useAuth();
  if (loading) return <p style={{ padding: 24 }}>Loading...</p>;
  if (role !== "owner") return <Navigate to="/login" replace />;
  return <Layout />;
}

// if you're already logged in, /login sends you home
function LoginRoute() {
  const { role, loading } = useAuth();
  if (loading) return <p style={{ padding: 24 }}>Loading...</p>;
  return role ? <Navigate to="/" replace /> : <AuthPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route path="/about" element={<AboutPage />} />
      <Route element={<Protected />}>
        <Route path="/" element={<Overview />} />
        <Route path="/households" element={<Households />} />
        <Route path="/routes" element={<RoutePage />} />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}