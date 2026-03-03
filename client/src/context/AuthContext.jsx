import { createContext, useContext, useState, useEffect } from "react";
import API from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Hydrate from localStorage
  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const saveAuth = (tokenVal, userVal) => {
    localStorage.setItem("token", tokenVal);
    localStorage.setItem("user", JSON.stringify(userVal));
    setToken(tokenVal);
    setUser(userVal);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  };

  // ─── Auth API calls ───────────────────────
  const loginUser = async (email, password) => {
    const { data } = await API.post("/auth/login", { email, password });
    saveAuth(data.token, data.user);
    return data;
  };

  const signupUser = async (name, email, password) => {
    const { data } = await API.post("/auth/signup", { name, email, password });
    saveAuth(data.token, data.user);
    return data;
  };

  const shopSignupStep1 = async (name, email, password) => {
    const { data } = await API.post("/auth/shop/signup", { name, email, password });
    saveAuth(data.token, data.user);
    return data;
  };

  const shopRegister = async (formData) => {
    const { data } = await API.post("/auth/shop/register", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  };

  const googleLogin = async (googleId, name, email) => {
    const { data } = await API.post("/auth/google", { googleId, name, email });
    saveAuth(data.token, data.user);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        loginUser,
        signupUser,
        shopSignupStep1,
        shopRegister,
        googleLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
