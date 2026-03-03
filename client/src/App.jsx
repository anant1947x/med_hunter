import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import { GuestRoute, ProtectedRoute, RoleRoute } from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import ShopSignup from "./pages/auth/ShopSignup";
import UserDashboard from "./pages/user/UserDashboard";
import ShopDashboard from "./pages/shop/ShopDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminShops from "./pages/admin/AdminShops";
import AdminUsers from "./pages/admin/AdminUsers";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public */}
        <Route path="/" element={<Home />} />

        {/* Guest only (redirect if logged in) */}
        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
        <Route path="/shop-signup" element={<ShopSignup />} />

        {/* USER routes */}
        <Route
          path="/dashboard"
          element={<RoleRoute roles={["USER"]}><UserDashboard /></RoleRoute>}
        />

        {/* SHOP owner routes */}
        <Route
          path="/shop"
          element={<RoleRoute roles={["SHOP"]}><ShopDashboard /></RoleRoute>}
        />

        {/* ADMIN routes */}
        <Route
          path="/admin"
          element={<RoleRoute roles={["ADMIN"]}><AdminDashboard /></RoleRoute>}
        />
        <Route
          path="/admin/shops"
          element={<RoleRoute roles={["ADMIN"]}><AdminShops /></RoleRoute>}
        />
        <Route
          path="/admin/users"
          element={<RoleRoute roles={["ADMIN"]}><AdminUsers /></RoleRoute>}
        />

        {/* Fallback */}
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}
