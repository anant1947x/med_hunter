import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/* Redirect to login if not authenticated */
export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loader">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

/* Redirect to correct dashboard if already logged in */
export function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loader">Loading…</div>;
  if (user) return <Navigate to={dashboardPath(user.role)} replace />;
  return children;
}

/* Allow only specific roles */
export function RoleRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loader">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role))
    return <Navigate to={dashboardPath(user.role)} replace />;
  return children;
}

export function dashboardPath(role) {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "SHOP":
      return "/shop";
    default:
      return "/dashboard";
  }
}
