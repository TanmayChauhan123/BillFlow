import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  CreditCard,
  FileText,
  Users,
  Settings,
  LogOut,
  Bell,
  Search,
  ArrowUpRight,
  TrendingUp,
  Wallet,
  AlertCircle,
  CheckCircle2,
  Clock,
  LoaderCircle,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const STATUS_COLORS = {
  DRAFT: "#94a3b8",
  ISSUED: "#60a5fa",
  PAID: "#34d399",
  VOID: "#f87171",
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function MetricCard({ title, value, icon: Icon, description }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className="metric-icon">
          <Icon size={19} />
        </div>
      </div>

      <h2>{value}</h2>
      <p>{description}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchDashboard() {
      try {
        const response = await api.get("/dashboard");

        if (active) {
          setDashboard(response.data.data);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || "Unable to load dashboard data.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDashboard();

    return () => {
      active = false;
    };
  }, []);

  const metrics = dashboard?.metrics;

  const statusData =
    dashboard?.statusBreakdown?.filter((item) => item.count > 0) || [];

  const planData = dashboard?.planBreakdown || [];
  const revenueData = dashboard?.weeklyRevenue || [];
  const recentInvoices = dashboard?.recentInvoices || [];

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">
            <CreditCard size={22} />
          </div>
          <span>BillFlow</span>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <a className="nav-item active" href="/">
            <LayoutDashboard size={18} />
            Dashboard
          </a>

          <a className="nav-item" href="#" onClick={(e) => e.preventDefault()}>
            <CreditCard size={18} />
            Subscriptions
          </a>

          <a className="nav-item" href="#" onClick={(e) => e.preventDefault()}>
            <FileText size={18} />
            Invoices
          </a>

          <a className="nav-item" href="#" onClick={(e) => e.preventDefault()}>
            <Users size={18} />
            Customers
          </a>
        </nav>

        <div className="sidebar-section-label">PREFERENCES</div>

        <nav className="sidebar-nav">
          <a className="nav-item" href="#" onClick={(e) => e.preventDefault()}>
            <Settings size={18} />
            Settings
          </a>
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

          <button className="sidebar-logout" onClick={logout}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="topbar">
          <div>
            <p className="breadcrumb">Workspace / Dashboard</p>
            <h1>Dashboard</h1>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" aria-label="Search">
              <Search size={19} />
            </button>

            <button className="icon-button" aria-label="Notifications">
              <Bell size={19} />
            </button>

            <div className="topbar-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
          </div>
        </header>

        {loading ? (
          <div className="dashboard-loading">
            <LoaderCircle className="loading-spinner" size={30} />
            <p>Loading your dashboard...</p>
          </div>
        ) : error ? (
          <div className="dashboard-error">
            <AlertCircle size={22} />
            <p>{error}</p>
            <button onClick={() => window.location.reload()}>Retry</button>
          </div>
        ) : (
          <>
            <section className="dashboard-welcome">
              <div>
                <p className="eyebrow">BILLING OVERVIEW</p>
                <h2>Welcome back, {user?.name?.split(" ")[0]}!</h2>
                <p>Here's what's happening with your billing workspace.</p>
              </div>

              <span className="role-chip">{user?.role?.replace("_", " ")}</span>
            </section>

            <section className="metrics-grid">
              <MetricCard
                title="Total Subscriptions"
                value={metrics.totalSubscriptions}
                icon={CreditCard}
                description={`${metrics.activeSubscriptions} currently active`}
              />

              <MetricCard
                title="Invoices Issued"
                value={metrics.invoicesIssuedThisMonth}
                icon={FileText}
                description="Issued this month"
              />

              <MetricCard
                title="Revenue Collected"
                value={formatCurrency(metrics.revenueCollectedThisMonth)}
                icon={TrendingUp}
                description="Collected this month"
              />

              <MetricCard
                title="Receivables"
                value={formatCurrency(metrics.receivables)}
                icon={Wallet}
                description="Outstanding issued invoices"
              />
            </section>

            <section className="dashboard-grid">
              <div className="dashboard-card revenue-card">
                <div className="card-heading">
                  <div>
                    <h3>Revenue Overview</h3>
                    <p>Collected revenue over the last 8 weeks</p>
                  </div>
                  <TrendingUp size={19} />
                </div>

                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={revenueData}>
                      <defs>
                        <linearGradient
                          id="revenueGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#55d6ae"
                            stopOpacity={0.3}
                          />
                          <stop
                            offset="95%"
                            stopColor="#55d6ae"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        stroke="#293449"
                        strokeDasharray="3 3"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="weekStart"
                        tickFormatter={(date) =>
                          new Date(date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })
                        }
                        stroke="#78879e"
                        fontSize={11}
                      />

                      <YAxis
                        stroke="#78879e"
                        fontSize={11}
                        tickFormatter={(value) =>
                          `₹${Number(value).toLocaleString("en-IN")}`
                        }
                      />

                      <Tooltip
                        formatter={(value) => [
                          formatCurrency(value),
                          "Revenue",
                        ]}
                        labelFormatter={(label) => formatDate(label)}
                        contentStyle={{
                          background: "#121a2a",
                          border: "1px solid #293449",
                          borderRadius: "10px",
                        }}
                      />

                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#55d6ae"
                        strokeWidth={3}
                        fill="url(#revenueGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="dashboard-card status-card">
                <div className="card-heading">
                  <div>
                    <h3>Invoice Status</h3>
                    <p>Current invoice distribution</p>
                  </div>
                  <FileText size={19} />
                </div>

                <div className="chart-container pie-container">
                  {statusData.length === 0 ? (
                    <div className="empty-chart">
                      <FileText size={32} />
                      <p>No invoices available yet</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusData}
                          dataKey="count"
                          nameKey="status"
                          innerRadius={65}
                          outerRadius={95}
                          paddingAngle={4}
                        >
                          {statusData.map((item) => (
                            <Cell
                              key={item.status}
                              fill={STATUS_COLORS[item.status]}
                            />
                          ))}
                        </Pie>

                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="status-legend">
                  {dashboard.statusBreakdown.map((item) => (
                    <div className="legend-item" key={item.status}>
                      <span>
                        <i
                          style={{
                            background: STATUS_COLORS[item.status],
                          }}
                        />
                        {item.status}
                      </span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="dashboard-grid lower-grid">
              <div className="dashboard-card">
                <div className="card-heading">
                  <div>
                    <h3>Plan Performance</h3>
                    <p>Subscription invoice breakdown</p>
                  </div>
                  <ArrowUpRight size={19} />
                </div>

                {planData.length === 0 ? (
                  <div className="empty-state">
                    <CreditCard size={30} />
                    <p>No subscription data available yet.</p>
                  </div>
                ) : (
                  <div className="plan-list">
                    {planData.map((plan) => (
                      <div className="plan-row" key={plan.planName}>
                        <div>
                          <strong>{plan.planName}</strong>
                          <span>{plan.invoiceCount} invoices</span>
                        </div>

                        <div className="plan-amount">
                          <strong>{formatCurrency(plan.totalAmount)}</strong>
                          <span>
                            Collected: {formatCurrency(plan.collectedAmount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="dashboard-card overdue-card">
                <div className="card-heading">
                  <div>
                    <h3>Overdue Attention</h3>
                    <p>Invoices requiring follow-up</p>
                  </div>
                  <AlertCircle size={19} />
                </div>

                <div className="overdue-summary">
                  <div>
                    <span>Overdue invoices</span>
                    <strong>{metrics.overdueInvoices}</strong>
                  </div>

                  <div>
                    <span>Overdue amount</span>
                    <strong>{formatCurrency(metrics.overdueAmount)}</strong>
                  </div>
                </div>

                {metrics.overdueInvoices === 0 ? (
                  <div className="no-overdue">
                    <CheckCircle2 size={20} />
                    <span>No overdue invoices. Great work!</span>
                  </div>
                ) : (
                  <div className="overdue-warning">
                    <Clock size={18} />
                    <span>Follow up on outstanding payments.</span>
                  </div>
                )}
              </div>
            </section>

            <section className="dashboard-card recent-card">
              <div className="card-heading">
                <div>
                  <h3>Recent Invoices</h3>
                  <p>Your latest invoice activity</p>
                </div>
                <FileText size={19} />
              </div>

              {recentInvoices.length === 0 ? (
                <div className="empty-state">
                  <FileText size={30} />
                  <p>No invoices have been created yet.</p>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="invoice-table">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Customer</th>
                        <th>Plan</th>
                        <th>Amount</th>
                        <th>Due Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentInvoices.map((invoice) => (
                        <tr key={invoice.id}>
                          <td>{invoice.invoiceNumber}</td>
                          <td>{invoice.customerName}</td>
                          <td>{invoice.planName}</td>
                          <td>{formatCurrency(invoice.amount)}</td>
                          <td>{formatDate(invoice.dueDate)}</td>
                          <td>
                            <span
                              className={`invoice-status ${invoice.status.toLowerCase()}`}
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
          </>
        )}
      </main>
    </div>
  );
}
