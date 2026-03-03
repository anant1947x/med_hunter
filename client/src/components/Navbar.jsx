import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { dashboardPath } from "./ProtectedRoute";
import { LogOut, Pill } from "lucide-react";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav className="navbar">
      <Link to={user ? dashboardPath(user.role) : "/"} className="navbar-brand">
        <Pill size={22} /> MedHunter
      </Link>

      <div className="navbar-links">
        {!user ? (
          <>
            <Link to="/login">Login</Link>
            <Link to="/signup" className="btn btn-sm btn-primary">Sign Up</Link>
          </>
        ) : (
          <>
            {user.role === "USER" && (
              <Link to="/dashboard">Dashboard</Link>
            )}
            {user.role === "SHOP" && (
              <>
                <Link to="/shop">Inventory</Link>
              </>
            )}
            {user.role === "ADMIN" && (
              <>
                <Link to="/admin">Dashboard</Link>
                <Link to="/admin/shops">Shops</Link>
                <Link to="/admin/users">Users</Link>
              </>
            )}
            <span className="navbar-role">{user.role}</span>
            <button onClick={handleLogout} className="btn btn-sm btn-ghost" title="Logout">
              <LogOut size={18} /> Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
