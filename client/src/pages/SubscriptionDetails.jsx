import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileText, Plus, Users, CalendarDays } from "lucide-react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
}

export default function SubscriptionDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/subscriptions/${id}`);
        setSubscription(response.data.data);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load subscription details.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSubscription();
  }, [id]);

  if (loading) {
    return (
      <AppLayout title="Subscription Details">
        <section className="dashboard-card">
          Loading subscription details...
        </section>
      </AppLayout>
    );
  }

  if (error || !subscription) {
    return (
      <AppLayout title="Subscription Details">
        <section className="dashboard-card">
          <button
            className="secondary-button"
            onClick={() => navigate("/subscriptions")}
          >
            <ArrowLeft size={16} />
            Back to Subscriptions
          </button>

          <p>{error || "Subscription not found."}</p>
        </section>
      </AppLayout>
    );
  }

  const invoices = subscription.invoices || [];
  const collaborators = subscription.collaborators || [];

  return (
    <AppLayout title="Subscription Details">
      <div className="dashboard-welcome">
        <div>
          <p>Workspace / Subscription Details</p>
          <h2>{subscription.customerName}</h2>
          <span>{subscription.billingEmail}</span>
        </div>

        <button
          className="secondary-button"
          onClick={() => navigate("/subscriptions")}
        >
          <ArrowLeft size={16} />
          Back to Subscriptions
        </button>
      </div>

      {/* Subscription Information */}
      <section className="dashboard-card">
        <div className="card-heading">
          <h3>Subscription Information</h3>

          <span
            className={`invoice-status ${
              subscription.archivedAt ? "void" : "paid"
            }`}
          >
            {subscription.archivedAt ? "ARCHIVED" : "ACTIVE"}
          </span>
        </div>

        <div className="invoice-details-grid">
          <div>
            <span>Customer Name</span>
            <strong>{subscription.customerName}</strong>
          </div>

          <div>
            <span>Billing Email</span>
            <strong>{subscription.billingEmail}</strong>
          </div>

          <div>
            <span>Plan</span>
            <strong>{subscription.planName}</strong>
          </div>

          <div>
            <span>Billing Cycle</span>
            <strong>{subscription.billingCycle}</strong>
          </div>

          <div>
            <span>Subscription Price</span>
            <strong>{formatCurrency(subscription.price)}</strong>
          </div>

          <div>
            <span>Start Date</span>
            <strong>{formatDate(subscription.startDate)}</strong>
          </div>

          <div>
            <span>Owner</span>
            <strong>{subscription.owner?.name || "—"}</strong>
            <small>{subscription.owner?.email || ""}</small>
          </div>

          <div>
            <span>Total Invoices</span>
            <strong>{subscription._count?.invoices ?? invoices.length}</strong>
          </div>
        </div>
      </section>

      {/* Collaborators */}
      <section className="dashboard-card">
        <div className="card-heading">
          <h3>
            <Users size={18} /> Collaborators
          </h3>
          <span>{collaborators.length} members</span>
        </div>

        {collaborators.length === 0 ? (
          <p>No collaborators assigned to this subscription.</p>
        ) : (
          <div className="subscription-collaborators">
            {collaborators.map((item) => (
              <div key={item.userId}>
                <strong>{item.user?.name || "Account Manager"}</strong>
                <span>{item.user?.email}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Associated Invoices */}
      <section className="dashboard-card">
        <div className="card-heading">
          <h3>
            <FileText size={18} /> Subscription Invoices
          </h3>

          {!subscription.archivedAt && (
            <button
              className="primary-button"
              onClick={() =>
                navigate("/invoices", {
                  state: { subscriptionId: subscription.id },
                })
              }
            >
              <Plus size={16} />
              Create Invoice
            </button>
          )}
        </div>

        {invoices.length === 0 ? (
          <p>No invoices have been created for this subscription yet.</p>
        ) : (
          <div className="table-wrapper">
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Period</th>
                  <th>Amount</th>
                  <th>Due Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>
                      <button
                        className="invoice-link"
                        onClick={() => navigate(`/invoices/${invoice.id}`)}
                      >
                        {invoice.invoiceNumber || invoice.id}
                      </button>
                    </td>

                    <td>
                      {formatDate(invoice.periodStart)}
                      {" – "}
                      {formatDate(invoice.periodEnd)}
                    </td>

                    <td>{formatCurrency(invoice.amount)}</td>

                    <td>{formatDate(invoice.dueDate)}</td>

                    <td>
                      <span
                        className={`invoice-status ${String(
                          invoice.status || "",
                        ).toLowerCase()}`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppLayout>
  );
}
