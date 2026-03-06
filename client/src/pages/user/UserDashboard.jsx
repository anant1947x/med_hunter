import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import API from "../../api/axios";
import toast from "react-hot-toast";
import {
  Search, MapPin, Package, Navigation, X, Plus, Route as RouteIcon, ShoppingBag, AlertTriangle,
} from "lucide-react";
import MapView from "../../components/MapView";

const COMBO_COLORS = ["#2563eb", "#16a34a", "#d97706", "#dc2626", "#7c3aed"];

export default function UserDashboard() {
  const { user } = useAuth();

  // ── Medicine tags ──
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");

  // ── User location ──
  const [userLoc, setUserLoc] = useState(null);
  const [detectingLoc, setDetectingLoc] = useState(false);

  // ── Results ──
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState(null); // full API response
  const [selectedCombo, setSelectedCombo] = useState(0);

  // Auto-detect location on mount
  useEffect(() => {
    detectLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported by your browser");
      return;
    }
    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setDetectingLoc(false);
        toast.success("Location detected!");
      },
      () => {
        setDetectingLoc(false);
        toast.error("Unable to detect location. Please allow location access.");
      }
    );
  };

  // ── Tag management ──
  const addTag = () => {
    const val = tagInput.trim().toLowerCase();
    if (!val) return;
    if (tags.includes(val)) {
      toast.error("Already added");
      return;
    }
    setTags([...tags, val]);
    setTagInput("");
  };

  const handleTagKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag();
    }
    if (e.key === "Backspace" && tagInput === "" && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  };

  const removeTag = (idx) => setTags(tags.filter((_, i) => i !== idx));

  // ── Smart Search ──
  const handleSearch = async (e) => {
    e.preventDefault();
    if (tags.length === 0) {
      toast.error("Add at least one medicine name");
      return;
    }
    if (!userLoc) {
      toast.error("Please allow location access first");
      return;
    }
    setSearching(true);
    setResult(null);
    setSelectedCombo(0);
    try {
      const { data } = await API.post("/medicine/smart-search", {
        medicines: tags,
        lat: userLoc.lat,
        lng: userLoc.lng,
        maxDistance: 10000,
      });
      setResult(data);
      if (data.count === 0) {
        toast("No results found. Try different medicine names or increase range.", { icon: "🔍" });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Search failed");
    } finally {
      setSearching(false);
    }
  };

  // ── Derive map data from selected combo ──
  const combo = result?.combos?.[selectedCombo];
  const mapMarkers = combo
    ? combo.shops.map((s, i) => ({
        lat: s.lat,
        lng: s.lng,
        label: s.shopName,
        color: COMBO_COLORS[i % COMBO_COLORS.length],
        details: `${s.distanceKm} km — ${s.coveredSearchTerms.join(", ")}`,
      }))
    : [];
  const mapRoutes = combo
    ? [
        {
          // Use real road geometry if available, otherwise fall back to straight-line waypoints
          points: combo.roadGeometry || combo.routePoints,
          color: COMBO_COLORS[selectedCombo % COMBO_COLORS.length],
          label: `Route ${selectedCombo + 1}`,
        },
      ]
    : [];

  return (
    <div>
      <div className="page-header">
        <h1>Welcome, {user.name}!</h1>
        <p className="text-muted">Search for medicines — find the best shops &amp; routes</p>
      </div>

      {/* ── Location bar ── */}
      <div className="location-bar">
        <MapPin size={16} />
        {userLoc ? (
          <span>
            📍 {userLoc.lat.toFixed(4)}, {userLoc.lng.toFixed(4)}
          </span>
        ) : (
          <span className="text-muted">Location not set</span>
        )}
        <button
          className="btn btn-sm btn-ghost"
          onClick={detectLocation}
          disabled={detectingLoc}
        >
          <Navigation size={14} /> {detectingLoc ? "Detecting…" : "Refresh"}
        </button>
      </div>

      {/* ── Search form with tags ── */}
      <form onSubmit={handleSearch} className="smart-search-form">
        <div className="tag-input-wrap">
          {tags.map((t, i) => (
            <span className="tag" key={i}>
              {t}
              <button type="button" onClick={() => removeTag(i)}>
                <X size={12} />
              </button>
            </span>
          ))}
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            placeholder={tags.length === 0 ? "Type medicine names & press Enter…" : "Add more…"}
          />
          <button type="button" className="btn btn-sm btn-ghost tag-add-btn" onClick={addTag}>
            <Plus size={14} />
          </button>
        </div>
        <button type="submit" className="btn btn-primary" disabled={searching || tags.length === 0}>
          <Search size={16} /> {searching ? "Searching…" : "Smart Search"}
        </button>
      </form>

      {/* ── Results ── */}
      {result && (
        <div className="smart-results">
          <div className="results-meta">
            <span>Searched: <strong>{(result.searched || []).join(", ") || "—"}</strong></span>
            <span>Total shops near you: <strong>{result.totalShopsInRange ?? 0}</strong></span>
            <span>Shops with your medicines: <strong>{result.shopsWithStock ?? 0}</strong></span>
          </div>

          {result.count === 0 ? (
            <div className="empty-state">
              <Package size={48} />
              <p>No shops found with these medicines in stock nearby.</p>
            </div>
          ) : (
            <div className="results-layout">
              {/* ── Map ── */}
              <div className="results-map">
                <MapView
                  userLocation={userLoc}
                  markers={mapMarkers}
                  routes={mapRoutes}
                  height="400px"
                />
              </div>

              {/* ── Combo cards ── */}
              <div className="combo-list">
                <h3><RouteIcon size={18} /> Route Options</h3>
                {result.combos.map((c, idx) => (
                  <div
                    className={`combo-card ${selectedCombo === idx ? "combo-active" : ""}`}
                    key={idx}
                    onClick={() => setSelectedCombo(idx)}
                  >
                    <div className="combo-header">
                      <span
                        className="combo-rank"
                        style={{ background: COMBO_COLORS[idx % COMBO_COLORS.length] }}
                      >
                        #{c.rank}
                      </span>
                      <span className="combo-type badge badge-gray">{c.type}</span>
                      <span className="combo-distance">
                        🛣️ {c.roadDistanceKm} km
                        {c.roadDurationMin != null && ` · ~${c.roadDurationMin} min`}
                      </span>
                    </div>

                    {/* Coverage bar */}
                    <div className="coverage-bar">
                      <div
                        className="coverage-fill"
                        style={{ width: `${c.coveragePercent}%` }}
                      />
                      <span>{c.coveragePercent}% coverage</span>
                    </div>

                    {c.sameDirection && c.shops.length > 1 && (
                      <div className="same-route-badge">
                        <Navigation size={12} /> Same direction — easy trip!
                      </div>
                    )}

                    {c.missingMedicines.length > 0 && (
                      <div className="missing-meds">
                        <AlertTriangle size={12} />
                        Missing: {c.missingMedicines.join(", ")}
                      </div>
                    )}

                    <div className="combo-shops">
                      {c.shops.map((s, si) => (
                        <div className="combo-shop-row" key={si}>
                          <ShoppingBag size={14} />
                          <div>
                            <strong>{s.shopName}</strong>
                            <span className="text-muted"> — {s.distanceKm} km</span>
                            <div className="combo-meds">
                              {s.coveredSearchTerms.map((m, mi) => (
                                <span className="mini-tag" key={mi}>{m}</span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
