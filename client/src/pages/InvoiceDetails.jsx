import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw, AlertCircle } from "lucide-react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN");
};

const statusClass = (status) =>
  `invoice-status ${String(status || "").toLowerCase()}`;

export default function InvoiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "BILLING_ADMIN";

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [voidReason, setVoidReason] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  async function fetchInvoice() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/invoices/${id}`);

      setInvoice(response.data.data);
      setEditAmount(String(response.data.data.amount));
      setEditDueDate(
        new Date(response.data.data.dueDate).toISOString().slice(0, 10),
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load invoice details.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();

    if (!noteText.trim()) return;

    try {
      setSavingNote(true);

      await api.post(`/invoices/${id}/notes`, {
        content: noteText.trim(),
      });

      setNoteText("");
      await fetchInvoice();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add note.");
    } finally {
      setSavingNote(false);
    }
  }
  async function performAction(endpoint, payload = {}) {
    try {
      setActionLoading(true);
      setActionError("");
      setActionSuccess("");

      await api.patch(`/invoices/${id}/${endpoint}`, payload);

      setActionSuccess("Invoice updated successfully.");
      await fetchInvoice();
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Unable to perform this action.",
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCreateCreditNote(e) {
    e.preventDefault();

    if (!creditAmount || Number(creditAmount) <= 0 || !creditReason.trim()) {
      setActionError("Enter a valid credit amount and reason.");
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");
      setActionSuccess("");

      await api.post(`/invoices/${id}/credit-notes`, {
        amount: Number(creditAmount),
        reason: creditReason.trim(),
      });

      setCreditAmount("");
      setCreditReason("");
      setActionSuccess("Credit note created successfully.");

      await fetchInvoice();
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Unable to create credit note.",
      );
    } finally {
      setActionLoading(false);
    }
  }
  async function handleSaveInvoice(e) {
    e.preventDefault();

    const payload = {
      dueDate: editDueDate,
    };

    if (invoice.status === "DRAFT") {
      payload.amount = Number(editAmount);
    }

    try {
      setSavingEdit(true);
      setError("");

      await api.patch(`/invoices/${id}`, payload);

      await fetchInvoice();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update invoice.");
    } finally {
      setSavingEdit(false);
    }
  }

  useEffect(() => {
    fetchInvoice();
  }, [id]);

  if (loading) {
    return (
      <AppLayout title="Invoice Details">
        <section className="dashboard-card">
          <p>Loading invoice details...</p>
        </section>
      </AppLayout>
    );
  }

  if (error || !invoice) {
    return (
      <AppLayout title="Invoice Details">
        <section className="dashboard-card">
          <AlertCircle size={20} />
          <p>{error || "Invoice not found."}</p>
          <button className="secondary-button" onClick={fetchInvoice}>
            <RefreshCw size={15} /> Retry
          </button>
        </section>
      </AppLayout>
    );
  }

  const subscription = invoice.subscription || {};

  return (
    <AppLayout title="Invoice Details">
      <div className="dashboard-welcome">
        <div>
          <button
            className="secondary-button"
            onClick={() => navigate("/invoices")}
          >
            <ArrowLeft size={16} /> Back to Invoices
          </button>

          <h2>{invoice.invoiceNumber}</h2>
          <span className={statusClass(invoice.status)}>{invoice.status}</span>
        </div>
      </div>

      <section className="dashboard-card">
        <div className="card-heading">
          <h3>Invoice Information</h3>
        </div>

        <div className="invoice-details-grid">
          <div>
            <span>Invoice Number</span>
            <strong>{invoice.invoiceNumber}</strong>
          </div>

          <div>
            <span>Amount</span>
            <strong>{formatCurrency(invoice.amount)}</strong>
          </div>

          <div>
            <span>Billing Period</span>
            <strong>
              {formatDate(invoice.periodStart)} –{" "}
              {formatDate(invoice.periodEnd)}
            </strong>
          </div>

          <div>
            <span>Due Date</span>
            <strong>{formatDate(invoice.dueDate)}</strong>
          </div>

          <div>
            <span>Created At</span>
            <strong>{formatDateTime(invoice.createdAt)}</strong>
          </div>
        </div>
      </section>

      {["DRAFT", "ISSUED"].includes(invoice.status) && (
        <section className="dashboard-card">
          <div className="card-heading">
            <h3>Edit Invoice</h3>
          </div>

          <form className="invoice-action-form" onSubmit={handleSaveInvoice}>
            {invoice.status === "DRAFT" && (
              <div>
                <label>Invoice Amount (₹)</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label>Due Date</label>
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="primary-button"
              disabled={
                savingEdit ||
                !editDueDate ||
                (invoice.status === "DRAFT" &&
                  (!editAmount || Number(editAmount) <= 0))
              }
            >
              {savingEdit ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="dashboard-card">
          <div className="card-heading">
            <h3>Invoice Actions</h3>
          </div>

          {actionError && <p className="action-error">{actionError}</p>}

          {actionSuccess && <p className="action-success">{actionSuccess}</p>}

          {invoice.status === "DRAFT" && (
            <div className="invoice-action-buttons">
              <button
                className="primary-button"
                disabled={actionLoading}
                onClick={() => performAction("issue")}
              >
                Issue Invoice
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!voidReason.trim()) return;

                  performAction("void", { reason: voidReason.trim() }).then(
                    () => setVoidReason(""),
                  );
                }}
                className="invoice-action-form"
              >
                <input
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Reason for voiding"
                  required
                />

                <button
                  className="danger-button"
                  type="submit"
                  disabled={actionLoading || !voidReason.trim()}
                >
                  Void Invoice
                </button>
              </form>
            </div>
          )}

          {invoice.status === "ISSUED" && (
            <div className="invoice-action-buttons">
              <button
                className="primary-button"
                disabled={actionLoading}
                onClick={() => performAction("pay")}
              >
                Mark as Paid
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!voidReason.trim()) return;

                  performAction("void", { reason: voidReason.trim() }).then(
                    () => setVoidReason(""),
                  );
                }}
                className="invoice-action-form"
              >
                <input
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Reason for voiding"
                  required
                />

                <button
                  className="danger-button"
                  type="submit"
                  disabled={actionLoading || !voidReason.trim()}
                >
                  Void Invoice
                </button>
              </form>
            </div>
          )}

          {invoice.status === "PAID" && (
            <form
              onSubmit={handleCreateCreditNote}
              className="invoice-action-form"
            >
              <h4>Create Credit Note</h4>

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                placeholder="Credit amount"
                required
              />

              <input
                value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)}
                placeholder="Reason for credit note"
                required
              />

              <button
                type="submit"
                className="primary-button"
                disabled={actionLoading}
              >
                Create Credit Note
              </button>
            </form>
          )}

          {invoice.status === "VOID" && (
            <p>
              This invoice has been voided. No further actions are available.
            </p>
          )}

          {actionLoading && <p>Processing action...</p>}
        </section>
      )}

      <section className="dashboard-card">
        <div className="card-heading">
          <h3>Subscription & Customer</h3>
        </div>

        <div className="invoice-details-grid">
          <div>
            <span>Customer</span>
            <strong>{subscription.customerName || "—"}</strong>
          </div>

          <div>
            <span>Billing Email</span>
            <strong>{subscription.billingEmail || "—"}</strong>
          </div>

          <div>
            <span>Plan</span>
            <strong>{subscription.plan || "—"}</strong>
          </div>

          <div>
            <span>Billing Cycle</span>
            <strong>{subscription.billingCycle || "—"}</strong>
          </div>
        </div>
      </section>

      <section className="dashboard-card">
        <div className="card-heading">
          <h3>Invoice History</h3>
        </div>

        {invoice.history?.length ? (
          invoice.history.map((event) => (
            <div className="invoice-history-item" key={event.id}>
              <strong>{event.eventType}</strong>
              <p>{event.description || "Invoice activity recorded."}</p>
              <small>
                {event.actor?.name || "System"} ·{" "}
                {formatDateTime(event.createdAt)}
              </small>
            </div>
          ))
        ) : (
          <p>No history available.</p>
        )}
      </section>

      <section className="dashboard-card">
        <div className="card-heading">
          <h3>Invoice Notes</h3>
        </div>

        <form onSubmit={handleAddNote} className="invoice-note-form">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write an invoice note..."
            rows={3}
            required
          />

          <button
            type="submit"
            className="primary-button"
            disabled={savingNote || !noteText.trim()}
          >
            {savingNote ? "Adding..." : "Add Note"}
          </button>
        </form>

        {invoice.notes?.length ? (
          invoice.notes.map((note) => (
            <div className="invoice-history-item" key={note.id}>
              <p>{note.content || note.note}</p>
              <small>
                {note.author?.name || "User"} · {formatDateTime(note.createdAt)}
              </small>
            </div>
          ))
        ) : (
          <p>No notes available.</p>
        )}
      </section>

      <section className="dashboard-card">
        <div className="card-heading">
          <h3>Credit Notes</h3>
        </div>

        {invoice.creditNotes?.length ? (
          invoice.creditNotes.map((credit) => (
            <div className="invoice-history-item" key={credit.id}>
              <strong>{formatCurrency(credit.amount)}</strong>
              <p>{credit.reason}</p>
              <small>{formatDateTime(credit.createdAt)}</small>
            </div>
          ))
        ) : (
          <p>No credit notes available.</p>
        )}
      </section>
    </AppLayout>
  );
}
