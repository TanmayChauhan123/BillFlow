import { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  CreditCard,
  FileText,
  Bell,
  LogOut,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const navigation = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard },
  { label: "Subscriptions", path: "/subscriptions", icon: CreditCard },
  { label: "Invoices", path: "/invoices", icon: FileText },
  { label: "Alerts", path: "/alerts", icon: Bell },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [alertCount, setAlertCount] = useState(0);

  async function fetchAlertCount() {
    try {
      const response = await api.get("/alerts");
      setAlertCount(response.data.count || 0);
    } catch {
      setAlertCount(0);
    }
  }

  useEffect(() => {
    fetchAlertCount();
  }, [location.pathname]);

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // Continue to login even if the logout request fails.
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          <Wallet size={22} />
        </div>
        <span>BillFlow</span>
      </div>

      <div className="sidebar-section-label">WORKSPACE</div>

      <nav className="sidebar-nav">
        {navigation.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Icon size={18} />
            <span>{label}</span>

            {path === "/alerts" && alertCount > 0 && (
              <span className="sidebar-alert-badge">
                {alertCount > 99 ? "99+" : alertCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-user">
          <div className="user-avatar">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="user-info">
            <strong>{user?.name}</strong>
            <span>
              {user?.role === "BILLING_ADMIN"
                ? "Billing Admin"
                : "Account Manager"}
            </span>
          </div>
        </div>

        <button className="sidebar-logout" onClick={handleLogout}>
          <LogOut size={17} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
