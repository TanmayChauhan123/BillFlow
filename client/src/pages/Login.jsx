import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { CreditCard, LockKeyhole } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { user, login, loading } = useAuth();

  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <div className="screen-center">Loading BillFlow...</div>;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to log in. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="brand">
          <div className="brand-icon">
            <CreditCard size={23} />
          </div>
          <span>BillFlow</span>
        </div>

        <p className="eyebrow">SUBSCRIPTION MANAGEMENT</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your billing operations.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            required
          />

          {error && <p className="error-message">{error}</p>}

          <button className="login-button" disabled={submitting}>
            <LockKeyhole size={17} />
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="login-footer">Secure access for your billing team</p>
      </section>
    </main>
  );
}
