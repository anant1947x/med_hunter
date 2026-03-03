import { useState, useEffect, useCallback } from "react";
import API from "../../api/axios";
import toast from "react-hot-toast";
import { Package, Plus, Trash2, RefreshCw } from "lucide-react";

export default function ShopDashboard() {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add medicine form
  const [medName, setMedName] = useState("");
  const [adding, setAdding] = useState(false);

  const fetchInventory = useCallback(async () => {
    try {
      const { data } = await API.get("/medicine/my-inventory");
      setInventory(data.inventory);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!medName.trim()) return;
    setAdding(true);
    try {
      await API.post("/medicine", { name: medName });
      toast.success("Medicine added!");
      setMedName("");
      fetchInventory();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add");
    } finally {
      setAdding(false);
    }
  };

  const toggleAvailability = async (id, currentStatus) => {
    try {
      await API.patch(`/medicine/${id}/stock`, { isAvailable: !currentStatus });
      toast.success(!currentStatus ? "Marked as available" : "Marked as empty");
      fetchInventory();
    } catch (err) {
      toast.error("Update failed");
    }
  };

  const markOutOfStock = async (id) => {
    try {
      await API.patch(`/medicine/${id}/out-of-stock`);
      toast.success("Marked out of stock");
      fetchInventory();
    } catch (err) {
      toast.error("Failed");
    }
  };

  const removeMedicine = async (id) => {
    if (!confirm("Remove this medicine from inventory?")) return;
    try {
      await API.delete(`/medicine/${id}`);
      toast.success("Removed");
      fetchInventory();
    } catch (err) {
      toast.error("Failed");
    }
  };

  if (loading) return <div className="page-loader">Loading inventory…</div>;

  return (
    <div>
      <div className="page-header">
        <h1><Package size={24} /> My Shop Inventory</h1>
        <p className="text-muted">{inventory.length} medicines listed</p>
      </div>

      {/* ─── Add Medicine Form ─── */}
      <div className="card" style={{ marginBottom: "2rem" }}>
        <div className="card-body">
          <h3><Plus size={18} /> Add Medicine</h3>
          <form onSubmit={handleAdd} className="form-inline">
            <input
              type="text"
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              placeholder="Medicine name"
              required
            />
            <button type="submit" className="btn btn-primary" disabled={adding}>
              {adding ? "Adding…" : "Add"}
            </button>
          </form>
        </div>
      </div>

      {/* ─── Inventory Table ─── */}
      {inventory.length === 0 ? (
        <div className="empty-state">
          <Package size={48} />
          <p>No medicines in your inventory yet. Add some above!</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr key={item._id}>
                  <td><strong>{item.medicine?.name}</strong></td>
                  <td>
                    <span className={`badge ${item.isAvailable ? "badge-green" : "badge-red"}`}>
                      {item.isAvailable ? "Available" : "Empty"}
                    </span>
                  </td>
                  <td className="actions">
                    <button
                      className={`btn btn-sm ${item.isAvailable ? "btn-warning" : "btn-success"}`}
                      onClick={() => toggleAvailability(item._id, item.isAvailable)}
                      title={item.isAvailable ? "Mark as empty" : "Mark as available"}
                    >
                      <RefreshCw size={14} /> {item.isAvailable ? "Mark Empty" : "Mark Available"}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => removeMedicine(item._id)}
                      title="Remove"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
