
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Wallet,
  Users,
  FileText,
  BriefcaseBusiness,
  BarChart3,
} from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Payment = {
  id: string;
  invoice_id: string | null;
  payment_date: string;
  amount: number;
  client_id: string;
};

type Expense = {
  id: string;
  expense_date: string;
  amount: number;
  category: string;
};

type Invoice = {
  id: string;
  document_type: string;
  status: string;
  total: number;
  issue_date: string;
  due_date: string | null;
};

type Client = {
  id: string;
  status: string | null;
  created_at: string;
};

type Project = {
  id: string;
  status: string;
  budget: number | null;
};

type MonthlyFigure = {
  key: string;
  label: string;
  income: number;
  expenses: number;
};

const currency = (value: number) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 2,
  }).format(value || 0);

const shortCurrency = (value: number) => {
  const amount = value || 0;

  if (Math.abs(amount) >= 1_000_000) {
    return `R${(amount / 1_000_000).toFixed(1)}m`;
  }

  if (Math.abs(amount) >= 1_000) {
    return `R${(amount / 1_000).toFixed(1)}k`;
  }

  return `R${amount.toFixed(0)}`;
};

function monthKey(date: string) {
  return date.slice(0, 7);
}

function getMonthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString("en-ZA", {
    month: "short",
    year: "2-digit",
  });
}

export default function ReportsPage() {
  const supabase = createClient();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in to view your business reports.");
      setLoading(false);
      return;
    }

    const [
      paymentsResult,
      expensesResult,
      invoicesResult,
      clientsResult,
      projectsResult,
    ] = await Promise.all([
      supabase
        .from("payments")
        .select("id, invoice_id, payment_date, amount, client_id")
        .order("payment_date", { ascending: true }),

      supabase
        .from("expenses")
        .select("id, expense_date, amount, category")
        .order("expense_date", { ascending: true }),

      supabase
        .from("invoices")
        .select("id, document_type, status, total, issue_date, due_date"),

      supabase.from("clients").select("id, status, created_at"),

      supabase.from("projects").select("id, status, budget"),
    ]);

    const firstError =
      paymentsResult.error ||
      expensesResult.error ||
      invoicesResult.error ||
      clientsResult.error ||
      projectsResult.error;

    if (firstError) {
      setError(firstError.message);
      setLoading(false);
      return;
    }

    setPayments((paymentsResult.data || []) as Payment[]);
    setExpenses((expensesResult.data || []) as Expense[]);
    setInvoices((invoicesResult.data || []) as Invoice[]);
    setClients((clientsResult.data || []) as Client[]);
    setProjects((projectsResult.data || []) as Project[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(
    today.getMonth() + 1
  ).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const currentMonth = todayKey.slice(0, 7);

  const currentMonthPayments = useMemo(
    () =>
      payments
        .filter((payment) => monthKey(payment.payment_date) === currentMonth)
        .reduce((sum, payment) => sum + Number(payment.amount), 0),
    [payments, currentMonth]
  );

  const currentMonthExpenses = useMemo(
    () =>
      expenses
        .filter((expense) => monthKey(expense.expense_date) === currentMonth)
        .reduce((sum, expense) => sum + Number(expense.amount), 0),
    [expenses, currentMonth]
  );

  const totalIncome = useMemo(
    () => payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
    [payments]
  );

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, expense) => sum + Number(expense.amount), 0),
    [expenses]
  );

  const netThisMonth = currentMonthPayments - currentMonthExpenses;
  const overallNet = totalIncome - totalExpenses;

  const activeClients = clients.filter(
    (client) => client.status === "active"
  ).length;

  // Only actual invoices are included; quotes are excluded.
  const actualInvoices = useMemo(
    () =>
      invoices.filter(
        (invoice) =>
          (invoice.document_type || "").toLowerCase() === "invoice"
      ),
    [invoices]
  );

  // Calculate the total received against each invoice.
  const paymentsByInvoice = useMemo(() => {
    const totals = new Map<string, number>();

    payments.forEach((payment) => {
      if (!payment.invoice_id) return;

      totals.set(
        payment.invoice_id,
        (totals.get(payment.invoice_id) || 0) + Number(payment.amount || 0)
      );
    });

    return totals;
  }, [payments]);

  // Only issued, unpaid invoices contribute to the outstanding balance.
  const openInvoices = useMemo(
    () =>
      actualInvoices.filter((invoice) =>
        ["sent", "partially_paid", "overdue"].includes(
          (invoice.status || "").toLowerCase()
        )
      ),
    [actualInvoices]
  );

  const outstandingInvoiceValue = useMemo(
    () =>
      openInvoices.reduce((sum, invoice) => {
        const total = Number(invoice.total || 0);
        const paid = paymentsByInvoice.get(invoice.id) || 0;
        const balance = Math.max(total - paid, 0);

        return sum + balance;
      }, 0),
    [openInvoices, paymentsByInvoice]
  );

  const overdueInvoices = useMemo(
    () =>
      actualInvoices.filter(
        (invoice) =>
          invoice.due_date &&
          invoice.due_date < todayKey &&
          !["paid", "cancelled", "draft", "void"].includes(
            (invoice.status || "").toLowerCase()
          ) &&
          Math.max(
            Number(invoice.total || 0) -
              (paymentsByInvoice.get(invoice.id) || 0),
            0
          ) > 0
      ),
    [actualInvoices, todayKey, paymentsByInvoice]
  );

  const completedProjects = projects.filter((project) =>
    ["completed", "complete"].includes(project.status.toLowerCase())
  ).length;

  const monthlyFigures = useMemo(() => {
    const figures: MonthlyFigure[] = [];

    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(
        today.getFullYear(),
        today.getMonth() - offset,
        1
      );

      const key = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;

      figures.push({
        key,
        label: getMonthLabel(key),
        income: payments
          .filter((payment) => monthKey(payment.payment_date) === key)
          .reduce((sum, payment) => sum + Number(payment.amount), 0),
        expenses: expenses
          .filter((expense) => monthKey(expense.expense_date) === key)
          .reduce((sum, expense) => sum + Number(expense.amount), 0),
      });
    }

    return figures;
  }, [payments, expenses, currentMonth]);

  const maxChartValue = Math.max(
    1,
    ...monthlyFigures.flatMap((month) => [month.income, month.expenses])
  );

  const invoiceStatusCounts = useMemo(() => {
    const counts = new Map<string, number>();

    actualInvoices.forEach((invoice) => {
      const status = invoice.status || "unknown";
      counts.set(status, (counts.get(status) || 0) + 1);
    });

    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [actualInvoices]);

  const topExpenseCategories = useMemo(() => {
    const totals = new Map<string, number>();

    expenses
      .filter((expense) => monthKey(expense.expense_date) === currentMonth)
      .forEach((expense) => {
        const category = expense.category || "Other";

        totals.set(
          category,
          (totals.get(category) || 0) + Number(expense.amount)
        );
      });

    return Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  }, [expenses, currentMonth]);

  return (
    <CrmShell>
      <div className="content contacts-page reports-page">
        <div className="page-header">
          <div>
            <h1>Business Performance Reports</h1>
            <p>
              Understand your income, spending, clients and business activity.
            </p>
          </div>

          <button
            className="secondary-button"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh reports
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="contacts-panel">
            <div className="empty-state">
              <RefreshCw size={24} />
              <p>Loading business performance data...</p>
            </div>
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-card-icon">
                  <TrendingUp size={20} />
                </div>
                <div>
                  <span className="stat-label">Income this month</span>
                  <h2>{currency(currentMonthPayments)}</h2>
                  <small>Payments actually received</small>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-card-icon">
                  <TrendingDown size={20} />
                </div>
                <div>
                  <span className="stat-label">Expenses this month</span>
                  <h2>{currency(currentMonthExpenses)}</h2>
                  <small>Recorded business expenses</small>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-card-icon">
                  <Wallet size={20} />
                </div>
                <div>
                  <span className="stat-label">Net cash flow this month</span>
                  <h2>{currency(netThisMonth)}</h2>
                  <small>Income minus expenses</small>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-card-icon">
                  <Users size={20} />
                </div>
                <div>
                  <span className="stat-label">Active clients</span>
                  <h2>{activeClients}</h2>
                  <small>{clients.length} total client records</small>
                </div>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-card-icon">
                  <Wallet size={20} />
                </div>
                <div>
                  <span className="stat-label">All-time net recorded</span>
                  <h2>{currency(overallNet)}</h2>
                  <small>Recorded income less expenses</small>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-card-icon">
                  <FileText size={20} />
                </div>
                <div>
                  <span className="stat-label">Outstanding invoices</span>
                  <h2>{currency(outstandingInvoiceValue)}</h2>
                  <small>
                    {openInvoices.filter(
                      (invoice) =>
                        Math.max(
                          Number(invoice.total || 0) -
                            (paymentsByInvoice.get(invoice.id) || 0),
                          0
                        ) > 0
                    ).length}{" "}
                    invoices requiring payment
                  </small>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-card-icon">
                  <FileText size={20} />
                </div>
                <div>
                  <span className="stat-label">Overdue invoices</span>
                  <h2>{overdueInvoices.length}</h2>
                  <small>Unpaid invoices past their due date</small>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-card-icon">
                  <BriefcaseBusiness size={20} />
                </div>
                <div>
                  <span className="stat-label">Completed projects</span>
                  <h2>{completedProjects}</h2>
                  <small>{projects.length} total project records</small>
                </div>
              </div>
            </div>

            <div className="contacts-panel">
              <div className="panel-header">
                <div>
                  <h2>Income and expenses</h2>
                  <p>Monthly cash movement over the last six months.</p>
                </div>
              </div>

              <div className="report-chart">
                <div className="chart-legend">
                  <span>
                    <i className="legend-dot income-dot" />
                    Income
                  </span>
                  <span>
                    <i className="legend-dot expense-dot" />
                    Expenses
                  </span>
                </div>

                <div className="chart-grid">
                  {monthlyFigures.map((month) => (
                    <div className="chart-month" key={month.key}>
                      <div className="chart-bars">
                        <div
                          className="chart-bar income-bar"
                          style={{
                            height: `${Math.max(
                              month.income > 0 ? 3 : 0,
                              (month.income / maxChartValue) * 100
                            )}%`,
                          }}
                          title={`Income: ${currency(month.income)}`}
                        />
                        <div
                          className="chart-bar expense-bar"
                          style={{
                            height: `${Math.max(
                              month.expenses > 0 ? 3 : 0,
                              (month.expenses / maxChartValue) * 100
                            )}%`,
                          }}
                          title={`Expenses: ${currency(month.expenses)}`}
                        />
                      </div>
                      <span className="chart-month-label">{month.label}</span>
                    </div>
                  ))}
                </div>

                <div className="chart-scale-note">
                  <BarChart3 size={15} />
                  <span>
                    Largest monthly amount: {shortCurrency(maxChartValue)}
                  </span>
                </div>
              </div>

              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Income received</th>
                      <th>Expenses</th>
                      <th>Net cash flow</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyFigures.map((month) => (
                      <tr key={month.key}>
                        <td>{month.label}</td>
                        <td>{currency(month.income)}</td>
                        <td>{currency(month.expenses)}</td>
                        <td
                          className={
                            month.income - month.expenses >= 0
                              ? "income-text"
                              : "expense-text"
                          }
                        >
                          {currency(month.income - month.expenses)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="overview-grid">
              <div className="overview-card">
                <div className="overview-card-heading">
                  <FileText size={20} />
                  <h3>Invoice status breakdown</h3>
                </div>

                {invoiceStatusCounts.length === 0 ? (
                  <p className="empty-message">
                    No invoices recorded yet.
                  </p>
                ) : (
                  invoiceStatusCounts.map(([status, count]) => (
                    <div className="overview-row" key={status}>
                      <div>
                        <strong>
                          {status
                            .replace(/_/g, " ")
                            .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                        </strong>
                        <span>Invoice records</span>
                      </div>
                      <strong>{count}</strong>
                    </div>
                  ))
                )}
              </div>

              <div className="overview-card">
                <div className="overview-card-heading">
                  <TrendingDown size={20} />
                  <h3>Expense categories this month</h3>
                </div>

                {topExpenseCategories.length === 0 ? (
                  <p className="empty-message">
                    No expenses recorded for this month.
                  </p>
                ) : (
                  topExpenseCategories.map(([category, amount]) => (
                    <div className="overview-row" key={category}>
                      <div>
                        <strong>{category}</strong>
                        <span>Current month</span>
                      </div>
                      <strong>{currency(amount)}</strong>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="contacts-panel">
              <div className="panel-header">
                <div>
                  <h2>Reporting notes</h2>
                  <p>How to interpret these figures.</p>
                </div>
              </div>

              <div className="reporting-notes">
                <p>
                  <strong>Income:</strong> based on recorded payments, not the
                  total value of invoices issued.
                </p>
                <p>
                  <strong>Net cash flow:</strong> recorded payments minus
                  recorded expenses. This is not a formal accounting profit
                  calculation.
                </p>
                <p>
                  <strong>Outstanding invoices:</strong> shows the remaining
                  balance on issued invoices with sent, partially paid or
                  overdue status. Payments linked to each invoice are deducted.
                  Draft invoices and quotes are excluded.
                </p>
                <p>
                  <strong>Overdue invoices:</strong> issued invoices with a
                  due date before today and a remaining balance greater than
                  zero.
                </p>
                <p>
                  <strong>Recurring revenue:</strong> is available separately
                  on your Revenue Forecast page and is not added to cash
                  received.
                </p>
                <p>
                  <strong>Project budgets:</strong> are not counted as income.
                  A budget is not proof that a client has paid.
                </p>
                <p>
                  <strong>Report period:</strong> monthly charts show the
                  current month and the five preceding calendar months.
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </CrmShell>
  );
}
