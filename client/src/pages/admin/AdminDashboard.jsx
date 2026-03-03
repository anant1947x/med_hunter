import { useState, useEffect } from "react";
import API from "../../api/axios";
import toast from "react-hot-toast";
import { BarChart3, Users, Store, Package } from "lucide-react";
import { Link } from "react-router-dom";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await API.get("/admin/stats");
        setStats(data);
      } catch (err) {
        toast.error("Failed to load stats");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="page-loader">Loading dashboard…</div>;

  return (
    <div>
      <div className="page-header">
        <h1><BarChart3 size={24} /> Admin Dashboard</h1>
        <p className="text-muted">Overview of your MedHunter platform</p>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <Users size={28} />
          <div>
            <span className="stat-number">{stats?.totalUsers ?? 0}</span>
            <span className="stat-label">Total Users</span>
          </div>
        </div>
        <div className="stat-card">
          <Store size={28} />
          <div>
            <span className="stat-number">{stats?.totalShops ?? 0}</span>
            <span className="stat-label">Total Shops</span>
          </div>
        </div>
        <div className="stat-card stat-card-warning">
          <Store size={28} />
          <div>
            <span className="stat-number">{stats?.pendingShops ?? 0}</span>
            <span className="stat-label">Pending Approval</span>
          </div>
        </div>
        <div className="stat-card stat-card-success">
          <Store size={28} />
          <div>
            <span className="stat-number">{stats?.approvedShops ?? 0}</span>
            <span className="stat-label">Approved Shops</span>
          </div>
        </div>
        <div className="stat-card stat-card-danger">
          <Store size={28} />
          <div>
            <span className="stat-number">{stats?.rejectedShops ?? 0}</span>
            <span className="stat-label">Rejected / Paused</span>
          </div>
        </div>
        <div className="stat-card">
          <Package size={28} />
          <div>
            <span className="stat-number">{stats?.totalMedicines ?? 0}</span>
            <span className="stat-label">Inventory Items</span>
          </div>
        </div>
      </div>

      <div className="quick-links">
        <Link to="/admin/shops" className="btn btn-primary"><Store size={16} /> Manage Shops</Link>
        <Link to="/admin/users" className="btn btn-ghost"><Users size={16} /> View Users</Link>
      </div>
    </div>
  );
}
