import { Link } from "react-router-dom";
import { Pill, Search, Store, ShieldCheck } from "lucide-react";

export default function Home() {
  return (
    <div className="home-page">
      <section className="hero">
        <Pill size={48} className="hero-icon" />
        <h1>MedHunter</h1>
        <p>Find medicines near you, instantly.</p>
        <div className="hero-actions">
          <Link to="/signup" className="btn btn-primary btn-lg">Get Started</Link>
          <Link to="/login" className="btn btn-ghost btn-lg">Login</Link>
        </div>
      </section>

      <section className="features">
        <div className="feature">
          <Search size={32} />
          <h3>Search Medicines</h3>
          <p>Search across all approved pharmacy shops and check real-time stock availability.</p>
        </div>
        <div className="feature">
          <Store size={32} />
          <h3>For Shop Owners</h3>
          <p>Register your pharmacy, list medicines, and manage inventory effortlessly.</p>
        </div>
        <div className="feature">
          <ShieldCheck size={32} />
          <h3>Admin Verified</h3>
          <p>Every shop is verified by our admin team before going live on the platform.</p>
        </div>
      </section>
    </div>
  );
}
