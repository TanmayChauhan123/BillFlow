import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Bell,
  ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";

import AppLayout from "../components/AppLayout";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

export default function Alerts() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin = user?.role === "BILLING_ADMIN";

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dismissingId, setDismissingId] = useState(null);
  const [error, setError] = useState("");

  async function fetchAlerts() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/alerts");
      setAlerts(response.data.alerts || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load overdue alerts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAlerts();
  }, []);

  async function handleDismiss(alertId) {
    try {
      setDismissingId(alertId);

      await api.patch(`/alerts/${alertId}/dismiss`);

      setAlerts((previous) => previous.filter((alert) => alert.id !== alertId));

      toast.success("Alert dismissed.");
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Unable to dismiss this alert.",
      );
    } finally {
      setDismissingId(null);
    }
  }

  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatAmount(amount) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(amount));
  }

  return (
    <AppLayout title="Overdue Alerts">
      <section className="dashboard-welcome">
        <div>
          <p className="eyebrow">BILLING NOTIFICATIONS</p>
          <h2>Overdue Alerts</h2>
          <p>Monitor issued invoices that have passed their due dates.</p>
        </div>

        <button
          className="secondary-button"
          onClick={fetchAlerts}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </section>

      <section className="dashboard-card alerts-card">
        <div className="card-heading">
          <div>
            <h3>Outstanding Alerts</h3>
            <p>
              {alerts.length} overdue invoice
              {alerts.length !== 1 ? "s" : ""}
            </p>
          </div>

          <div className="alerts-heading-icon">
            <Bell size={20} />
          </div>
        </div>

        {loading ? (
          <div className="alerts-state">
            <RefreshCw size={22} className="spin-icon" />
            <p>Loading alerts...</p>
          </div>
        ) : error ? (
          <div className="alerts-state alerts-error">
            <AlertCircle size={24} />
            <p>{error}</p>
            <button className="secondary-button" onClick={fetchAlerts}>
              Try again
            </button>
          </div>
        ) : alerts.length === 0 ? (
          <div className="alerts-state alerts-empty">
            <CheckCircle2 size={34} />
            <h3>You're all caught up!</h3>
            <p>There are no active overdue invoice alerts.</p>
          </div>
        ) : (
          <div className="alerts-list">
            {alerts.map((alert) => (
              <article className="alert-item" key={alert.id}>
                <div className="alert-item-icon">
                  <AlertCircle size={21} />
                </div>

                <div className="alert-item-content">
                  <div className="alert-item-top">
                    <div>
                      <h4>{alert.invoiceNumber}</h4>
                      <p className="alert-customer">{alert.customerName}</p>
                    </div>

                    <span className="alert-overdue-label">
                      {alert.daysOverdue} day
                      {alert.daysOverdue !== 1 ? "s" : ""} overdue
                    </span>
                  </div>

                  <div className="alert-details-grid">
                    <div>
                      <span>Amount</span>
                      <strong>{formatAmount(alert.amount)}</strong>
                    </div>

                    <div>
                      <span>Due date</span>
                      <strong>{formatDate(alert.dueDate)}</strong>
                    </div>

                    <div>
                      <span>Billing email</span>
                      <strong>{alert.billingEmail}</strong>
                    </div>

                    <div>
                      <span>Plan</span>
                      <strong>{alert.planName}</strong>
                    </div>

                    {isAdmin && (
                      <div>
                        <span>Account owner</span>
                        <strong>{alert.owner?.name || "—"}</strong>
                      </div>
                    )}
                  </div>

                  <div className="alert-actions">
                    <button
                      className="secondary-button"
                      onClick={() => navigate(`/invoices/${alert.id}`)}
                    >
                      <ExternalLink size={15} />
                      View invoice
                    </button>

                    {isAdmin && (
                      <button
                        className="dismiss-alert-button"
                        onClick={() => handleDismiss(alert.id)}
                        disabled={dismissingId === alert.id}
                      >
                        <CheckCircle2 size={15} />
                        {dismissingId === alert.id
                          ? "Dismissing..."
                          : "Dismiss alert"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </AppLayout>
  );
}
