import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  CreditCard,
  RefreshCw,
  AlertCircle,
  Plus,
  X,
  Pencil,
} from "lucide-react";
import AppLayout from "../components/AppLayout";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export default function Subscriptions() {
  const navigate = useNavigate();
  const [subscriptions, setSubscriptions] = useState([]);
  const [accountManagers, setAccountManagers] = useState([]);
  const [collaboratingSubscription, setCollaboratingSubscription] =
    useState(null);

  const [selectedCollaboratorIds, setSelectedCollaboratorIds] = useState([]);
  const [collaboratorLoading, setCollaboratorLoading] = useState(false);
  const [collaboratorSaving, setCollaboratorSaving] = useState(false);
  const [collaboratorError, setCollaboratorError] = useState("");
  const [archiveFilter, setArchiveFilter] = useState("false");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const { user } = useAuth();

  const [showForm, setShowForm] = useState(false);
  const [editingSubscription, setEditingSubscription] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [form, setForm] = useState({
    customerName: "",
    billingEmail: "",
    planName: "",
    billingCycle: "MONTHLY",
    price: "",
    startDate: new Date().toISOString().slice(0, 10),
    ownerId: "",
  });
  async function fetchSubscriptions() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        `/subscriptions?archived=${archiveFilter}`,
      );
      const data = response.data.data;

      const records = Array.isArray(data) ? data : data?.subscriptions || [];

      setSubscriptions(records);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load subscriptions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSubscriptions();
  }, [archiveFilter]);

  const filteredSubscriptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return subscriptions;

    return subscriptions.filter((subscription) =>
      [
        subscription.customerName,
        subscription.billingEmail,
        subscription.planName,
        subscription.plan,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query)),
    );
  }, [subscriptions, search]);

  function handleEditClick(subscription) {
    setEditingSubscription(subscription);

    setForm({
      customerName: subscription.customerName || "",
      billingEmail: subscription.billingEmail || "",
      planName: subscription.planName || "",
      billingCycle: subscription.billingCycle || "MONTHLY",
      price: String(subscription.price || ""),
      startDate: subscription.startDate
        ? subscription.startDate.slice(0, 10)
        : "",
      ownerId: subscription.ownerId || "",
    });

    setFormError("");
    setShowForm(true);
  }
  async function handleCreateSubscription(event) {
    event.preventDefault();
    setFormError("");

    if (user?.role === "BILLING_ADMIN" && !form.ownerId) {
      setFormError("Please select an Account Manager.");
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        customerName: form.customerName,
        billingEmail: form.billingEmail,
        planName: form.planName,
        billingCycle: form.billingCycle,
        price: form.price,
        startDate: form.startDate,
        ...(user?.role === "BILLING_ADMIN" ? { ownerId: form.ownerId } : {}),
      };

      if (editingSubscription) {
        await api.patch(`/subscriptions/${editingSubscription.id}`, payload);
      } else {
        await api.post("/subscriptions", payload);
      }

      setShowForm(false);
      setEditingSubscription(null);
      setForm({
        customerName: "",
        billingEmail: "",
        planName: "",
        billingCycle: "MONTHLY",
        price: "",
        startDate: new Date().toISOString().slice(0, 10),
        ownerId: "",
      });

      await fetchSubscriptions();
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Unable to create subscription.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function fetchAccountManagers() {
    try {
      const response = await api.get("/subscriptions/account-managers");
      setAccountManagers(response.data.data || []);
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Unable to load Account Managers.",
      );
    }
  }

  async function handleManageCollaborators(subscription) {
    setCollaboratingSubscription(subscription);
    setCollaboratorError("");
    setCollaboratorLoading(true);

    setSelectedCollaboratorIds(
      (subscription.collaborators || []).map(
        (collaborator) => collaborator.userId,
      ),
    );

    try {
      const response = await api.get("/subscriptions/account-managers");
      setAccountManagers(response.data.data || []);
    } catch (err) {
      setCollaboratorError(
        err.response?.data?.message || "Unable to load Account Managers.",
      );
    } finally {
      setCollaboratorLoading(false);
    }
  }

  async function handleSaveCollaborators() {
    if (!collaboratingSubscription) return;

    try {
      setCollaboratorSaving(true);
      setCollaboratorError("");

      await api.put(
        `/subscriptions/${collaboratingSubscription.id}/collaborators`,
        {
          userIds: selectedCollaboratorIds,
        },
      );

      setCollaboratingSubscription(null);
      await fetchSubscriptions();
    } catch (err) {
      setCollaboratorError(
        err.response?.data?.message || "Unable to update collaborators.",
      );
    } finally {
      setCollaboratorSaving(false);
    }
  }

  async function handleArchiveToggle(subscription) {
    const isArchived = Boolean(subscription.archivedAt);

    const confirmed = window.confirm(
      isArchived
        ? `Restore the subscription for ${subscription.customerName}?`
        : `Archive the subscription for ${subscription.customerName}?`,
    );

    if (!confirmed) return;

    try {
      setActionLoading(subscription.id);

      if (isArchived) {
        await api.patch(`/subscriptions/${subscription.id}/restore`);
      } else {
        await api.patch(`/subscriptions/${subscription.id}/archive`);
      }

      await fetchSubscriptions();
    } catch (err) {
      window.alert(
        err.response?.data?.message ||
          `Unable to ${isArchived ? "restore" : "archive"} subscription.`,
      );
    } finally {
      setActionLoading("");
    }
  }

  return (
    <AppLayout title="Subscriptions">
      <section className="dashboard-welcome">
        <div>
          <p className="eyebrow">SUBSCRIPTION MANAGEMENT</p>
          <h2>Your Subscriptions</h2>
          <p>Manage customers, plans and recurring billing.</p>
        </div>
      </section>

      <section className="dashboard-card recent-card">
        <div className="card-heading">
          <div>
            <h3>All Subscriptions</h3>
            <p>
              {subscriptions.length} subscription
              {subscriptions.length !== 1 ? "s" : ""} found
            </p>
          </div>

          <div className="subscription-actions">
            <button
              className="primary-button"
              onClick={async () => {
                setEditingSubscription(null);
                setFormError("");

                setForm({
                  customerName: "",
                  billingEmail: "",
                  planName: "",
                  billingCycle: "MONTHLY",
                  price: "",
                  startDate: new Date().toISOString().slice(0, 10),
                  ownerId: "",
                });

                if (user?.role === "BILLING_ADMIN") {
                  await fetchAccountManagers();
                }

                setShowForm(true);
              }}
            >
              <Plus size={17} />
              New Subscription
            </button>

            <button
              className="icon-button"
              onClick={fetchSubscriptions}
              aria-label="Refresh subscriptions"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        {showForm && (
          <form
            className="subscription-form"
            onSubmit={handleCreateSubscription}
          >
            <div className="card-heading">
              <div>
                <h3>
                  {editingSubscription
                    ? "Edit Subscription"
                    : "Create Subscription"}
                </h3>
                <p>Enter customer and billing details.</p>
              </div>

              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setShowForm(false);
                  setEditingSubscription(null);
                  setFormError("");
                }}
                aria-label="Close form"
              >
                <X size={18} />
              </button>
            </div>

            <div className="subscription-form-grid">
              <label>
                Customer Name
                <input
                  required
                  minLength={2}
                  value={form.customerName}
                  onChange={(e) =>
                    setForm({ ...form, customerName: e.target.value })
                  }
                />
              </label>

              <label>
                Billing Email
                <input
                  required
                  type="email"
                  value={form.billingEmail}
                  onChange={(e) =>
                    setForm({ ...form, billingEmail: e.target.value })
                  }
                />
              </label>

              <label>
                Plan Name
                <input
                  required
                  value={form.planName}
                  onChange={(e) =>
                    setForm({ ...form, planName: e.target.value })
                  }
                />
              </label>

              <label>
                Billing Cycle
                <select
                  value={form.billingCycle}
                  onChange={(e) =>
                    setForm({ ...form, billingCycle: e.target.value })
                  }
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="ANNUAL">Annual</option>
                </select>
              </label>

              <label>
                Price (INR)
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </label>

              <label>
                Start Date
                <input
                  required
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm({ ...form, startDate: e.target.value })
                  }
                />
              </label>

              {user?.role === "BILLING_ADMIN" && (
                <label>
                  Account Manager (Owner)
                  <select
                    required
                    value={form.ownerId}
                    onChange={(e) =>
                      setForm({ ...form, ownerId: e.target.value })
                    }
                  >
                    <option value="">Select an owner</option>

                    {accountManagers.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.name} ({owner.email})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {formError && <p className="error-message">{formError}</p>}

            <button
              type="submit"
              className="primary-button"
              disabled={submitting}
            >
              {submitting
                ? "Please wait..."
                : editingSubscription
                  ? "Save Changes"
                  : "Create Subscription"}
            </button>
          </form>
        )}

        {collaboratingSubscription && (
          <div className="subscription-form">
            <div className="card-heading">
              <div>
                <h3>Manage Collaborators</h3>
                <p>{collaboratingSubscription.customerName}</p>
              </div>

              <button
                type="button"
                className="icon-button"
                onClick={() => setCollaboratingSubscription(null)}
              >
                <X size={18} />
              </button>
            </div>

            {collaboratorLoading ? (
              <p>Loading Account Managers...</p>
            ) : (
              <>
                {accountManagers
                  .filter(
                    (manager) =>
                      manager.id !== collaboratingSubscription.ownerId,
                  )
                  .map((manager) => (
                    <label key={manager.id} className="collaborator-option">
                      <input
                        type="checkbox"
                        checked={selectedCollaboratorIds.includes(manager.id)}
                        onChange={(event) => {
                          setSelectedCollaboratorIds((current) =>
                            event.target.checked
                              ? [...current, manager.id]
                              : current.filter((id) => id !== manager.id),
                          );
                        }}
                      />

                      <span>
                        {manager.name} ({manager.email})
                      </span>
                    </label>
                  ))}

                {collaboratorError && (
                  <p className="error-message">{collaboratorError}</p>
                )}

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleSaveCollaborators}
                  disabled={collaboratorSaving}
                >
                  {collaboratorSaving ? "Saving..." : "Save Collaborators"}
                </button>
              </>
            )}
          </div>
        )}

        <div className="subscription-toolbar">
          <select
            className="subscription-filter"
            value={archiveFilter}
            onChange={(event) => setArchiveFilter(event.target.value)}
            aria-label="Filter subscriptions"
          >
            <option value="false">Active Subscriptions</option>
            <option value="true">Archived Subscriptions</option>
            <option value="all">All Subscriptions</option>
          </select>
          <div className="subscription-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search customer, email or plan..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="dashboard-loading">
            <p>Loading subscriptions...</p>
          </div>
        ) : error ? (
          <div className="dashboard-error">
            <AlertCircle size={22} />
            <p>{error}</p>
            <button onClick={fetchSubscriptions}>Retry</button>
          </div>
        ) : filteredSubscriptions.length === 0 ? (
          <div className="empty-state">
            <CreditCard size={30} />
            <p>
              {search
                ? "No matching subscriptions found."
                : "No subscriptions have been created yet."}
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Plan</th>
                  <th>Price</th>
                  <th>Billing Cycle</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredSubscriptions.map((subscription) => (
                  <tr key={subscription.id}>
                    <td>
                      <button
                        type="button"
                        className="subscription-link"
                        onClick={() =>
                          navigate(`/subscriptions/${subscription.id}`)
                        }
                      >
                        {subscription.customerName}
                      </button>
                      <br />
                      <small>{subscription.billingEmail}</small>
                    </td>

                    <td>{subscription.planName || subscription.plan}</td>

                    <td>{formatCurrency(subscription.price)}</td>

                    <td>{subscription.billingCycle}</td>

                    <td>
                      {subscription.owner?.name ||
                        subscription.ownerName ||
                        "—"}
                    </td>

                    <td>
                      <span
                        className={`invoice-status ${
                          subscription.archivedAt ? "void" : "paid"
                        }`}
                      >
                        {subscription.archivedAt ? "Archived" : "Active"}
                      </span>
                    </td>
                    <td>
                      <div className="subscription-actions">
                        <button
                          type="button"
                          className="subscription-action-button"
                          onClick={async () => {
                            if (user?.role === "BILLING_ADMIN") {
                              await fetchAccountManagers();
                            }
                            handleEditClick(subscription);
                          }}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        {user?.role === "BILLING_ADMIN" &&
                          !subscription.archivedAt && (
                            <button
                              type="button"
                              className="subscription-action-button"
                              onClick={() =>
                                handleManageCollaborators(subscription)
                              }
                            >
                              Manage Team
                            </button>
                          )}

                        {user?.role === "BILLING_ADMIN" && (
                          <button
                            type="button"
                            className="subscription-action-button"
                            disabled={actionLoading === subscription.id}
                            onClick={() => handleArchiveToggle(subscription)}
                          >
                            {actionLoading === subscription.id
                              ? "Please wait..."
                              : subscription.archivedAt
                                ? "Restore"
                                : "Archive"}
                          </button>
                        )}
                      </div>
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
