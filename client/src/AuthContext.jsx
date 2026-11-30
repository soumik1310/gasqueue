import { createContext, useContext, useEffect, useState } from "react";
import api from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null); // { role: "owner", user }
  const [loading, setLoading] = useState(true); // true while we check if already logged in

  // On first load, ask the server "who am I?". It works if the cookie exists.
  useEffect(() => {
    api
      .get("/auth/session")
      .then((res) => setSession(res.data))
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.post("/auth/login", { email, password });
    setSession({ role: "owner", user: res.data.supplier });
  };

  const register = async (name, email, password) => {
    const res = await api.post("/auth/register", { name, email, password });
    setSession({ role: "owner", user: res.data.supplier });
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setSession(null);
  };

  const value = {
    role: session?.role ?? null,
    user: session?.user ?? null,
    supplier: session?.role === "owner" ? session.user : null, // kept for the owner pages
    loading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);