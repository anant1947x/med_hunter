import { useState, useEffect } from "react";
import API from "../../api/axios";
import toast from "react-hot-toast";
import { Users } from "lucide-react";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const url = filter ? `/admin/users?role=${filter}` : "/admin/users";
        const { data } = await API.get(url);
        setUsers(data.users);
      } catch (err) {
        toast.error("Failed to load users");
      } finally {
        setLoading(false);
      }
    })();
  }, [filter]);

  if (loading) return <div className="page-loader">Loading users…</div>;

  return (
    <div>
      <div className="page-header">
        <h1><Users size={24} /> All Users</h1>
      </div>

      <div className="tab-bar">
        {["", "USER", "SHOP", "ADMIN"].map((f) => (
          <button
            key={f}
            className={`tab ${filter === f ? "active" : ""}`}
            onClick={() => setFilter(f)}
          >
            {f || "All"}
          </button>
        ))}
      </div>

      {users.length === 0 ? (
        <div className="empty-state">
          <Users size={48} />
          <p>No users found</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge badge-${roleColor(u.role)}`}>{u.role}</span>
                  </td>
                  <td className="text-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function roleColor(role) {
  switch (role) {
    case "ADMIN": return "red";
    case "SHOP": return "yellow";
    default: return "green";
  }
}
