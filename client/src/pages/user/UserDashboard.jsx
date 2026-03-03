import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import API from "../../api/axios";
import toast from "react-hot-toast";
import { Search, MapPin, Package } from "lucide-react";

export default function UserDashboard() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const { data } = await API.get(`/medicine/search?name=${encodeURIComponent(query)}`);
      setResults(data.results);
      if (data.count === 0) toast("No medicines found", { icon: "🔍" });
    } catch (err) {
      toast.error(err.response?.data?.message || "Search failed");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Welcome, {user.name}!</h1>
        <p className="text-muted">Search for medicines across approved shops</p>
      </div>

      <form onSubmit={handleSearch} className="search-bar">
        <Search size={18} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search medicine name (e.g. Paracetamol)…"
        />
        <button type="submit" className="btn btn-primary" disabled={searching}>
          {searching ? "Searching…" : "Search"}
        </button>
      </form>

      {results.length > 0 && (
        <div className="card-grid">
          {results.map((item) => (
            <div className="card" key={item._id}>
              {item.shop?.shopPhoto && (
                <img src={item.shop.shopPhoto} alt={item.shop.shopName} className="card-img" />
              )}
              <div className="card-body">
                <h3><Package size={16} /> {item.medicine?.name}</h3>
                <p className="text-muted">{item.shop?.shopName}</p>
                <div className="card-meta">
                  <span className={`badge ${item.isAvailable ? "badge-green" : "badge-red"}`}>
                    {item.isAvailable ? `In Stock (${item.quantity})` : "Out of Stock"}
                  </span>
                </div>
                {item.shop?.location?.coordinates && (
                  <p className="card-location">
                    <MapPin size={14} />
                    {item.shop.location.coordinates[1].toFixed(4)}, {item.shop.location.coordinates[0].toFixed(4)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
