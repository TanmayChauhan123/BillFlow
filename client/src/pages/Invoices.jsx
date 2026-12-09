import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FileText,
  RefreshCw,
  AlertCircle,
  Plus,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  Zap,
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

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN") : "—";

const statusClass = (status) => {
  const classes = {
    DRAFT: "draft",
    ISSUED: "issued",
    PAID: "paid",
    VOID: "void",
  };

  return classes[status] || "draft";
};

export default function Invoices() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const isAdmin = user?.role === "BILLING_ADMIN";

  const [invoices, setInvoices] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [accountManagers, setAccountManagers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [bulkReport, setBulkReport] = useState(null);
  const [bulkError, setBulkError] = useState("");

  // Invoice list filters
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [overdue, setOverdue] = useState(false);
  const [ownerId, setOwnerId] = useState("");
  const [sortBy, setSortBy] = useState("dueDate");
  const [sortOrder, setSortOrder] = useState("asc");

  // Server-side pagination
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [form, setForm] = useState({
    subscriptionId: "",
    periodStart: "",
    periodEnd: "",
    amount: "",
    dueDate: "",
  });

  async function fetchInvoices() {
    try {
      setLoading(true);
      setError("");

      const params = {
        page,
        limit,
        sortBy,
        sortOrder,
      };

      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (overdue) params.overdue = "true";
      if (isAdmin && ownerId) params.ownerId = ownerId;

      const response = await api.get("/invoices", { params });

      setInvoices(response.data.data || []);
      setPagination(
        response.data.pagination || {
          page,
          limit,
          total: response.data.data?.length || 0,
          totalPages: 1,
        },
      );
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load invoices.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchSubscriptions() {
    try {
      setLoadingSubscriptions(true);

      const response = await api.get("/subscriptions");
      const data = response.data.data;

      setSubscriptions(Array.isArray(data) ? data : data?.subscriptions || []);
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Unable to load subscriptions.",
      );
    } finally {
      setLoadingSubscriptions(false);
    }
  }

  async function fetchAccountManagers() {
    if (!isAdmin) return;

    try {
      const response = await api.get("/subscriptions/account-managers");
      const data = response.data.data;

      setAccountManagers(
        Array.isArray(data) ? data : data?.accountManagers || [],
      );
    } catch (err) {
      console.error("Unable to load account managers:", err);
    }
  }

  useEffect(() => {
    fetchInvoices();
  }, [
    page,
    limit,
    search,
    status,
    overdue,
    ownerId,
    sortBy,
    sortOrder,
    isAdmin,
  ]);

  useEffect(() => {
    fetchSubscriptions();
    fetchAccountManagers();
  }, [isAdmin]);

  // Open the invoice form with the subscription already selected.
  useEffect(() => {
    const subscriptionId = location.state?.subscriptionId;

    if (subscriptionId) {
      setForm((previous) => ({
        ...previous,
        subscriptionId,
      }));

      setShowForm(true);
    }
  }, [location.key]);

  function handleFormChange(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleSearchChange(value) {
    setSearch(value);
    setPage(1);
  }

  function handleFilterChange(setter, value) {
    setter(value);
    setPage(1);
  }

  function handleSortChange(value) {
    setSortBy(value);
    setPage(1);
  }

  function toggleSortOrder() {
    setSortOrder((previous) => (previous === "asc" ? "desc" : "asc"));
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setStatus("");
    setOverdue(false);
    setOwnerId("");
    setSortBy("dueDate");
    setSortOrder("asc");
    setPage(1);
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();

    setFormError("");
    setSuccess("");

    if (form.periodEnd < form.periodStart) {
      setFormError("Billing period end must be after the start date.");
      return;
    }

    try {
      setCreating(true);

      const response = await api.post("/invoices", {
        subscriptionId: form.subscriptionId,
        periodStart: form.periodStart,
        periodEnd: form.periodEnd,
        amount: form.amount,
        dueDate: form.dueDate,
      });

      setSuccess("Draft invoice created successfully.");

      const createdInvoice = response.data.data;

      setForm({
        subscriptionId: "",
        periodStart: "",
        periodEnd: "",
        amount: "",
        dueDate: "",
      });

      setShowForm(false);
      setPage(1);

      if (createdInvoice?.id) {
        navigate(`/invoices/${createdInvoice.id}`);
      } else {
        await fetchInvoices();
      }
    } catch (err) {
      setFormError(err.response?.data?.message || "Unable to create invoice.");
    } finally {
      setCreating(false);
    }
  }

  async function handleBulkGenerate() {
    const confirmed = window.confirm(
      "Generate draft invoices for all eligible active subscriptions in the current billing period?",
    );

    if (!confirmed) return;

    try {
      setGenerating(true);
      setBulkError("");
      setSuccess("");
      setBulkReport(null);

      const response = await api.post("/billing/bulk-generate");

      setBulkReport({
        summary: response.data.summary,
        results: response.data.results || [],
      });

      setSuccess(response.data.message || "Bulk invoice generation completed.");

      setPage(1);
      await fetchInvoices();
    } catch (err) {
      setBulkError(
        err.response?.data?.message || "Unable to generate invoices in bulk.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleExportReceivables() {
    try {
      setExporting(true);
      setBulkError("");

      const response = await api.get("/billing/receivables/export", {
        responseType: "blob",
      });

      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8;",
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.setAttribute("download", "billflow-receivables.csv");

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);

      setSuccess("Receivables CSV exported successfully.");
    } catch (err) {
      setBulkError("Unable to export receivables CSV.");
    } finally {
      setExporting(false);
    }
  }

  const totalPages = Math.max(1, pagination.totalPages || 1);

  return (
    <AppLayout title="Invoices">
      <section className="dashboard-welcome">
        <div>
          <p className="eyebrow">BILLING MANAGEMENT</p>
          <h2>Your Invoices</h2>
          <p>Track invoices, payments and outstanding receivables.</p>
        </div>
      </section>

      <section className="dashboard-card recent-card">
        <div className="card-heading">
          <div>
            <h3>All Invoices</h3>
            <p>
              {pagination.total} invoice
              {pagination.total !== 1 ? "s" : ""} found
            </p>
          </div>

          <div className="invoice-toolbar">
            <button
              className="primary-button"
              onClick={() => {
                setShowForm(!showForm);
                setFormError("");
                setSuccess("");
              }}
            >
              {showForm ? <X size={16} /> : <Plus size={16} />}
              {showForm ? "Close" : "Create Invoice"}
            </button>

            <button
              className="icon-button"
              onClick={fetchInvoices}
              aria-label="Refresh invoices"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        {success && <p className="success-message">{success}</p>}
        {isAdmin && (
          <section className="dashboard-card bulk-billing-card">
            <div className="card-heading">
              <div>
                <h3>Billing Operations</h3>
                <p>
                  Generate current-period invoices and export outstanding
                  receivables.
                </p>
              </div>
            </div>

            <div className="bulk-billing-actions">
              <button
                type="button"
                className="primary-button"
                onClick={handleBulkGenerate}
                disabled={generating || exporting}
              >
                <Zap size={16} />
                {generating
                  ? "Generating invoices..."
                  : "Generate Current Period"}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={handleExportReceivables}
                disabled={generating || exporting}
              >
                <Download size={16} />
                {exporting ? "Exporting..." : "Export Receivables CSV"}
              </button>
            </div>

            {bulkError && (
              <div className="dashboard-error">
                <AlertCircle size={18} />
                <p>{bulkError}</p>
              </div>
            )}

            {bulkReport && (
              <div className="bulk-report">
                <h4>Generation Report</h4>

                <div className="bulk-report-summary">
                  <div>
                    <strong>{bulkReport.summary.total}</strong>
                    <span>Total</span>
                  </div>
                  <div>
                    <strong>{bulkReport.summary.generated}</strong>
                    <span>Generated</span>
                  </div>
                  <div>
                    <strong>{bulkReport.summary.skipped}</strong>
                    <span>Skipped</span>
                  </div>
                  <div>
                    <strong>{bulkReport.summary.failed}</strong>
                    <span>Failed</span>
                  </div>
                </div>

                {bulkReport.results.length > 0 ? (
                  <div className="table-wrapper">
                    <table className="invoice-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Result</th>
                          <th>Invoice</th>
                          <th>Details</th>
                        </tr>
                      </thead>

                      <tbody>
                        {bulkReport.results.map((item) => (
                          <tr key={item.subscriptionId}>
                            <td>{item.customerName}</td>
                            <td>
                              <span
                                className={`bulk-result-status ${item.status}`}
                              >
                                {item.status.toUpperCase()}
                              </span>
                            </td>
                            <td>{item.invoiceNumber || "—"}</td>
                            <td>
                              {item.reason || "Invoice generated successfully."}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>No subscriptions were included in this report.</p>
                )}
              </div>
            )}
          </section>
        )}

        {/* Create Invoice Form */}
        {showForm && (
          <section className="dashboard-card invoice-create-card">
            <div className="card-heading">
              <h3>Create Draft Invoice</h3>
            </div>

            {formError && (
              <div className="dashboard-error">
                <AlertCircle size={18} />
                <p>{formError}</p>
              </div>
            )}

            <form onSubmit={handleCreateInvoice}>
              <div className="invoice-details-grid">
                <div>
                  <label>Subscription</label>
                  <select
                    name="subscriptionId"
                    value={form.subscriptionId}
                    onChange={handleFormChange}
                    required
                    disabled={loadingSubscriptions}
                  >
                    <option value="">
                      {loadingSubscriptions
                        ? "Loading subscriptions..."
                        : "Select subscription"}
                    </option>

                    {subscriptions
                      .filter((subscription) => !subscription.archivedAt)
                      .map((subscription) => (
                        <option key={subscription.id} value={subscription.id}>
                          {subscription.customerName} —{" "}
                          {subscription.billingEmail}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label>Invoice Amount (₹)</label>
                  <input
                    type="number"
                    name="amount"
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={handleFormChange}
                    placeholder="Enter amount"
                    required
                  />
                </div>

                <div>
                  <label>Billing Period Start</label>
                  <input
                    type="date"
                    name="periodStart"
                    value={form.periodStart}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div>
                  <label>Billing Period End</label>
                  <input
                    type="date"
                    name="periodEnd"
                    value={form.periodEnd}
                    onChange={handleFormChange}
                    min={form.periodStart || undefined}
                    required
                  />
                </div>

                <div>
                  <label>Due Date</label>
                  <input
                    type="date"
                    name="dueDate"
                    value={form.dueDate}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="primary-button"
                disabled={
                  creating || loadingSubscriptions || subscriptions.length === 0
                }
              >
                {creating ? "Creating..." : "Create Draft Invoice"}
              </button>
            </form>
          </section>
        )}

        {/* Search and Filters */}
        <section className="invoice-filters">
          <div className="invoice-search">
            <Search size={18} />
            <input
              type="search"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search customer name or email..."
            />
          </div>

          <div className="invoice-filter-controls">
            <select
              value={status}
              onChange={(e) => handleFilterChange(setStatus, e.target.value)}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ISSUED">Issued</option>
              <option value="PAID">Paid</option>
              <option value="VOID">Void</option>
            </select>

            <label className="overdue-filter">
              <input
                type="checkbox"
                checked={overdue}
                onChange={(e) =>
                  handleFilterChange(setOverdue, e.target.checked)
                }
              />
              Overdue only
            </label>

            {isAdmin && (
              <select
                value={ownerId}
                onChange={(e) => handleFilterChange(setOwnerId, e.target.value)}
                aria-label="Filter by subscription owner"
              >
                <option value="">All owners</option>

                {accountManagers.map((manager) => (
                  <option key={manager.id} value={manager.id}>
                    {manager.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value)}
              aria-label="Sort invoices"
            >
              <option value="dueDate">Due date</option>
              <option value="amount">Amount</option>
              <option value="status">Status</option>
            </select>

            <button
              type="button"
              className="secondary-button"
              onClick={toggleSortOrder}
              title="Change sort direction"
            >
              {sortOrder === "asc" ? "Ascending ↑" : "Descending ↓"}
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </div>
        </section>

        {/* Invoice List */}
        {loading ? (
          <div className="dashboard-loading">
            <p>Loading invoices...</p>
          </div>
        ) : error ? (
          <div className="dashboard-error">
            <AlertCircle size={22} />
            <p>{error}</p>
            <button onClick={fetchInvoices}>Retry</button>
          </div>
        ) : invoices.length === 0 ? (
          <div className="empty-state">
            <FileText size={30} />
            <p>No invoices match your filters.</p>
            <button className="secondary-button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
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
                          type="button"
                          className="invoice-link"
                          onClick={() => navigate(`/invoices/${invoice.id}`)}
                        >
                          {invoice.invoiceNumber}
                        </button>
                      </td>

                      <td>
                        <strong>
                          {invoice.subscription?.customerName || "—"}
                        </strong>
                        <br />
                        <small>
                          {invoice.subscription?.billingEmail || ""}
                        </small>
                      </td>

                      <td>{formatCurrency(invoice.amount)}</td>

                      <td>{formatDate(invoice.dueDate)}</td>

                      <td>
                        <span
                          className={`invoice-status ${statusClass(
                            invoice.status,
                          )}`}
                        >
                          {invoice.status}
                        </span>

                        {invoice.status === "ISSUED" &&
                          invoice.dueDate &&
                          new Date(invoice.dueDate) <
                            new Date(new Date().toISOString().slice(0, 10)) && (
                            <small className="overdue-label">Overdue</small>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="invoice-pagination">
              <span>
                Page {pagination.page || page} of {totalPages}
                {" · "}
                {pagination.total} total invoices
              </span>

              <div>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((previous) => previous - 1)}
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <button
                  type="button"
                  className="secondary-button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((previous) => previous + 1)}
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </AppLayout>
  );
}
