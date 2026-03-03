import { useState, useEffect, useCallback } from "react";
import API from "../../api/axios";
import toast from "react-hot-toast";
import { Store, CheckCircle, XCircle, PauseCircle, Eye } from "lucide-react";

export default function AdminShops() {
  const [shops, setShops] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [viewInventory, setViewInventory] = useState(null); // { shopId, shopName, items }

  const fetchShops = useCallback(async () => {
    try {
      const url = filter ? `/admin/shops?status=${filter}` : "/admin/shops";
      const { data } = await API.get(url);
      setShops(data.shops);
    } catch (err) {
      toast.error("Failed to load shops");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    fetchShops();
  }, [fetchShops]);

  const handleAction = async (id, action) => {
    try {
      await API.patch(`/shop/${id}/${action}`);
      toast.success(`Shop ${action}d successfully`);
      fetchShops();
    } catch (err) {
      toast.error(err.response?.data?.message || "Action failed");
    }
  };

  const loadInventory = async (shopId, shopName) => {
    try {
      const { data } = await API.get(`/admin/shops/${shopId}/inventory`);
      setViewInventory({ shopId, shopName, items: data.inventory });
    } catch (err) {
      toast.error("Failed to load inventory");
    }
  };

  if (loading) return <div className="page-loader">Loading shops…</div>;

  return (
    <div>
      <div className="page-header">
        <h1><Store size={24} /> Manage Shops</h1>
      </div>

      {/* Filter tabs */}
      <div className="tab-bar">
        {["", "PENDING", "APPROVED", "REJECTED"].map((f) => (
          <button
            key={f}
            className={`tab ${filter === f ? "active" : ""}`}
            onClick={() => setFilter(f)}
          >
            {f || "All"}
          </button>
        ))}
      </div>

      {shops.length === 0 ? (
        <div className="empty-state">
          <Store size={48} />
          <p>No shops found</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Shop</th>
                <th>Owner</th>
                <th>GST</th>
                <th>Status</th>
                <th>Documents</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr key={s._id}>
                  <td>
                    <strong>{s.shopName}</strong>
                    {s.shopPhoto && (
                      <img src={s.shopPhoto} alt="" className="table-thumb" />
                    )}
                  </td>
                  <td>
                    {s.owner?.name}<br />
                    <small className="text-muted">{s.owner?.email}</small>
                  </td>
                  <td><code>{s.gstNumber}</code></td>
                  <td>
                    <span className={`badge badge-${statusColor(s.status)}`}>
                      {s.status}
                    </span>
                  </td>
                  <td>
                    <a href={s.pharmacyLicenseDocument} target="_blank" rel="noreferrer" className="link">
                      License
                    </a>
                  </td>
                  <td className="actions">
                    {s.status === "PENDING" && (
                      <>
                        <button className="btn btn-sm btn-success" onClick={() => handleAction(s._id, "approve")}>
                          <CheckCircle size={14} /> Approve
                        </button>
                        <button className="btn btn-sm btn-danger" onClick={() => handleAction(s._id, "reject")}>
                          <XCircle size={14} /> Reject
                        </button>
                      </>
                    )}
                    {s.status === "APPROVED" && (
                      <button className="btn btn-sm btn-warning" onClick={() => handleAction(s._id, "pause")}>
                        <PauseCircle size={14} /> Pause
                      </button>
                    )}
                    {s.status === "REJECTED" && (
                      <button className="btn btn-sm btn-success" onClick={() => handleAction(s._id, "approve")}>
                        <CheckCircle size={14} /> Re-approve
                      </button>
                    )}
                    <button className="btn btn-sm btn-ghost" onClick={() => loadInventory(s._id, s.shopName)}>
                      <Eye size={14} /> Inventory
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inventory modal */}
      {viewInventory && (
        <div className="modal-overlay" onClick={() => setViewInventory(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{viewInventory.shopName} — Inventory</h3>
            {viewInventory.items.length === 0 ? (
              <p className="text-muted">No medicines listed</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Medicine</th>
                    <th>Qty</th>
                    <th>Available</th>
                  </tr>
                </thead>
                <tbody>
                  {viewInventory.items.map((i) => (
                    <tr key={i._id}>
                      <td>{i.medicine?.name}</td>
                      <td>{i.quantity}</td>
                      <td>
                        <span className={`badge ${i.isAvailable ? "badge-green" : "badge-red"}`}>
                          {i.isAvailable ? "Yes" : "No"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <button className="btn btn-ghost" onClick={() => setViewInventory(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

function statusColor(status) {
  switch (status) {
    case "APPROVED": return "green";
    case "PENDING": return "yellow";
    case "REJECTED": return "red";
    default: return "gray";
  }
}
