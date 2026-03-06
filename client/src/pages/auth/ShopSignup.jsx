import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import toast from "react-hot-toast";
import { Store, Upload, MapPin } from "lucide-react";
import LocationPicker from "../../components/LocationPicker";

export default function ShopSignup() {
  const { user, shopSignupStep1, shopRegister, logout } = useAuth();
  const navigate = useNavigate();

  // If user already did step 1 (SHOP role) go directly to step 2
  const [step, setStep] = useState(user?.role === "SHOP" ? 2 : 1);
  const [loading, setLoading] = useState(false);

  // Step 1 form
  const [acc, setAcc] = useState({ name: "", email: "", password: "" });

  // Step 2 form
  const [shop, setShop] = useState({
    shopName: "",
    gstNumber: "",
    pharmacyLicenseNumber: "",
    longitude: "",
    latitude: "",
  });
  const [licenseFile, setLicenseFile] = useState(null);
  const [shopPhotoFile, setShopPhotoFile] = useState(null);

  // ─── Step 1: create SHOP account ──────────
  const handleStep1 = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await shopSignupStep1(acc.name, acc.email, acc.password);
      toast.success(data.message);
      setStep(2);
    } catch (err) {
      toast.error(err.response?.data?.message || "Account creation failed");
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 2: register shop details ────────
  const handleStep2 = async (e) => {
    e.preventDefault();
    if (!licenseFile || !shopPhotoFile) {
      toast.error("Please upload both license document and shop photo");
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("shopName", shop.shopName);
      fd.append("gstNumber", shop.gstNumber);
      fd.append("pharmacyLicenseNumber", shop.pharmacyLicenseNumber);
      fd.append("longitude", shop.longitude);
      fd.append("latitude", shop.latitude);
      fd.append("pharmacyLicenseDocument", licenseFile);
      fd.append("shopPhoto", shopPhotoFile);

      const data = await shopRegister(fd);
      toast.success(data.message);
      // Logout since they need admin approval before they can login
      logout();
      navigate("/login");
      toast("Your shop is pending admin approval. You'll be able to login once approved.", {
        icon: "⏳",
        duration: 6000,
      });
    } catch (err) {
      const msg = err.response?.data?.message || "Registration failed";
      const detail = err.response?.data?.error;
      toast.error(detail ? `${msg}\n${detail}` : msg, { duration: 5000 });
    } finally {
      setLoading(false);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setShop((s) => ({
          ...s,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        toast.success("Location detected!");
      },
      () => toast.error("Unable to get location")
    );
  };

  return (
    <div className="auth-page">
      <div className="auth-card auth-card-wide">
        <h2><Store size={24} /> Shop Owner Registration</h2>

        {/* ── Step indicator ── */}
        <div className="steps">
          <div className={`step ${step >= 1 ? "active" : ""}`}>1. Create Account</div>
          <div className={`step ${step >= 2 ? "active" : ""}`}>2. Shop Details</div>
        </div>

        {/* ═══ STEP 1 ═══ */}
        {step === 1 && (
          <form onSubmit={handleStep1}>
            <div className="form-group">
              <label>Owner Name</label>
              <input
                type="text"
                value={acc.name}
                onChange={(e) => setAcc({ ...acc, name: e.target.value })}
                placeholder="Your full name"
                required
              />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={acc.email}
                onChange={(e) => setAcc({ ...acc, email: e.target.value })}
                placeholder="shop@example.com"
                required
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                value={acc.password}
                onChange={(e) => setAcc({ ...acc, password: e.target.value })}
                placeholder="Min 6 characters"
                minLength={6}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? "Creating…" : "Next → Shop Details"}
            </button>
            <div className="auth-footer">
              <p>Already registered? <Link to="/login">Login</Link></p>
            </div>
          </form>
        )}

        {/* ═══ STEP 2 ═══ */}
        {step === 2 && (
          <form onSubmit={handleStep2}>
            <div className="form-group">
              <label>Shop Name</label>
              <input
                type="text"
                value={shop.shopName}
                onChange={(e) => setShop({ ...shop, shopName: e.target.value })}
                placeholder="Apollo Pharmacy"
                required
              />
            </div>
            <div className="form-group">
              <label>GST Number</label>
              <input
                type="text"
                value={shop.gstNumber}
                onChange={(e) => setShop({ ...shop, gstNumber: e.target.value.toUpperCase() })}
                placeholder="22AAAAA0000A1Z5"
                maxLength={15}
                required
              />
            </div>
            <div className="form-group">
              <label>Pharmacy License Number</label>
              <input
                type="text"
                value={shop.pharmacyLicenseNumber}
                onChange={(e) => setShop({ ...shop, pharmacyLicenseNumber: e.target.value })}
                placeholder="DL-XX-XXXXXXX"
                required
              />
            </div>

            <div className="form-group">
              <label><MapPin size={14} /> Shop Location (click map or detect)</label>
              <LocationPicker
                value={{ lat: parseFloat(shop.latitude) || 0, lng: parseFloat(shop.longitude) || 0 }}
                onChange={({ lat, lng }) =>
                  setShop((s) => ({ ...s, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }))
                }
                height="260px"
              />
              <div className="form-row" style={{ marginTop: ".5rem" }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <small className="text-muted">Lng: {shop.longitude || "—"}</small>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <small className="text-muted">Lat: {shop.latitude || "—"}</small>
                </div>
                <button type="button" className="btn btn-sm btn-ghost" onClick={detectLocation}>
                  <MapPin size={16} /> Detect
                </button>
              </div>
            </div>

            <div className="form-group">
              <label><Upload size={14} /> Pharmacy License Document</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setLicenseFile(e.target.files[0])}
                required
              />
            </div>
            <div className="form-group">
              <label><Upload size={14} /> Shop Photo</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setShopPhotoFile(e.target.files[0])}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? "Uploading & Registering…" : "Submit for Admin Approval"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
