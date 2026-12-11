
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  FolderKanban,
  Plus,
  Target,
  Users,
  Wallet,
  RefreshCw,
  Receipt,
  BriefcaseBusiness,
} from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
  status: string | null;
};

type Contact = {
  id: string;
  first_name: string;
  last_name: string;
  company_name: string | null;
  status: string | null;
};

type Project = {
  id: string;
  project_name: string;
  status: string | null;
  due_date: string | null;
  client_id: string | null;
};

type ClientService = {
  id: string;
  service_name: string;
  agreed_rate: number | null;
  billing_frequency: string | null;
  status: string | null;
  next_billing_date: string | null;
  client_id: string;
};

type Task = {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: string;
  priority: string | null;
  task_type: string;
  client_id: string | null;
  project_id: string | null;
};

type Invoice = {
  id: string;
  document_type: string;
  document_number: string;
  title: string;
  status: string;
  total: number;
  due_date: string | null;
  client_name: string | null;
};

type Payment = {
  id: string;
  amount: number;
  payment_date: string;
  payment_method: string | null;
  payment_reference: string | null;
  client_id: string;
  invoice_id: string | null;
};

type Expense = {
  id: string;
  amount: number;
  expense_date: string;
  description: string;
  supplier: string | null;
  category: string;
};

type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  date: string;
  amount: number;
  type: "payment" | "expense";
};

type MonthSummary = {
  label: string;
  income: number;
  expenses: number;
};

const supabase = createClient();

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "No date";

  const date = new Date(`${value}T00:00:00`);

  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function isActiveStatus(status: string | null) {
  return (status ?? "").toLowerCase() === "active";
}

function isClosedTask(status: string) {
  return ["completed", "cancelled"].includes(status.toLowerCase());
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingTask, setSavingTask] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [clients, setClients] = useState<Client[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [services, setServices] = useState<ClientService[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const today = new Date();
  const todayString = localDateString(today);

  const greeting = today.getHours() < 12
    ? "Good morning"
    : today.getHours() < 17
      ? "Good afternoon"
      : "Good evening";

  const formattedToday = new Intl.DateTimeFormat("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Johannesburg",
  }).format(today);

  const loadDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error("Please sign in to view your dashboard.");
      }

      const [
        clientsResult,
        contactsResult,
        projectsResult,
        servicesResult,
        tasksResult,
        invoicesResult,
        paymentsResult,
        expensesResult,
      ] = await Promise.all([
        supabase
          .from("clients")
          .select("*")
          .eq("owner_id", user.id),

        supabase
          .from("contacts")
          .select("*")
          .eq("owner_id", user.id),

        supabase
          .from("projects")
          .select("*")
          .eq("owner_id", user.id),

        supabase
          .from("client_services")
          .select("*")
          .eq("owner_id", user.id),

        supabase
          .from("tasks")
          .select("*")
          .eq("owner_id", user.id)
          .order("due_date", { ascending: true }),

        supabase
          .from("invoices")
          .select("*")
          .eq("owner_id", user.id)
          .eq("document_type", "invoice"),

        supabase
          .from("payments")
          .select("*")
          .eq("owner_id", user.id)
          .order("payment_date", { ascending: false }),

        supabase
          .from("expenses")
          .select("*")
          .eq("owner_id", user.id)
          .order("expense_date", { ascending: false }),
      ]);

      const results = [
        clientsResult,
        contactsResult,
        projectsResult,
        servicesResult,
        tasksResult,
        invoicesResult,
        paymentsResult,
        expensesResult,
      ];

      const failedResult = results.find((result) => result.error);

      if (failedResult?.error) {
        throw failedResult.error;
      }

      setClients((clientsResult.data ?? []) as Client[]);
      setContacts((contactsResult.data ?? []) as Contact[]);
      setProjects((projectsResult.data ?? []) as Project[]);
      setServices((servicesResult.data ?? []) as ClientService[]);
      setTasks((tasksResult.data ?? []) as Task[]);
      setInvoices((invoicesResult.data ?? []) as Invoice[]);
      setPayments((paymentsResult.data ?? []) as Payment[]);
      setExpenses((expensesResult.data ?? []) as Expense[]);
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading the dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeClients = clients.filter((client) =>
    isActiveStatus(client.status)
  ).length;

  const openOpportunities = contacts.filter((contact) => {
    const status = (contact.status ?? "").toLowerCase();

    return ![
      "converted",
      "won",
      "lost",
      "closed",
      "inactive",
    ].includes(status);
  }).length;

  const activeProjects = projects.filter((project) => {
    const status = (project.status ?? "").toLowerCase();

    return ![
      "completed",
      "cancelled",
      "cancelled ",
      "closed",
    ].includes(status);
  });

  const activeServices = services.filter((service) =>
    isActiveStatus(service.status)
  );

  const monthlyIncome = useMemo(() => {
    const monthStart = localDateString(startOfMonth(today));

    return payments
      .filter((payment) => payment.payment_date >= monthStart)
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  }, [payments, todayString]);

  const monthlyExpenses = useMemo(() => {
    const monthStart = localDateString(startOfMonth(today));

    return expenses
      .filter((expense) => expense.expense_date >= monthStart)
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  }, [expenses, todayString]);

  const netCashFlow = monthlyIncome - monthlyExpenses;

  const paymentTotals = useMemo(() => {
    const totals: Record<string, number> = {};

    payments.forEach((payment) => {
      if (!payment.invoice_id) return;

      totals[payment.invoice_id] =
        (totals[payment.invoice_id] ?? 0) + Number(payment.amount || 0);
    });

    return totals;
  }, [payments]);

  const outstandingInvoices = useMemo(() => {
    return invoices
      .map((invoice) => {
        const paid = paymentTotals[invoice.id] ?? 0;
        const balance = Math.max(0, Number(invoice.total || 0) - paid);

        return {
          ...invoice,
          paid,
          balance,
          overdue:
            Boolean(invoice.due_date) &&
            invoice.due_date! < todayString &&
            balance > 0,
        };
      })
      .filter((invoice) => invoice.balance > 0)
      .sort((a, b) => {
        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;

        return (a.due_date ?? "").localeCompare(b.due_date ?? "");
      });
  }, [invoices, paymentTotals, todayString]);

  const totalOutstanding = outstandingInvoices.reduce(
    (sum, invoice) => sum + invoice.balance,
    0
  );

  const overdueInvoices = outstandingInvoices.filter(
    (invoice) => invoice.overdue
  );

  const overdueAmount = overdueInvoices.reduce(
    (sum, invoice) => sum + invoice.balance,
    0
  );

  const openTasks = tasks.filter(
    (task) =>
      !isClosedTask(task.status) &&
      ["open", "in_progress"].includes(task.status)
  );

  const overdueTasks = openTasks.filter(
    (task) => task.due_date && task.due_date < todayString
  );

  const upcomingTasks = openTasks
    .filter((task) => !task.due_date || task.due_date >= todayString)
    .sort((a, b) => {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;

      return a.due_date.localeCompare(b.due_date);
    });

  const dashboardTasks = [...overdueTasks, ...upcomingTasks].slice(0, 6);

  const upcomingDeadlines = activeProjects
    .filter((project) => project.due_date)
    .sort((a, b) =>
      (a.due_date ?? "").localeCompare(b.due_date ?? "")
    )
    .slice(0, 5);

  const recentActivity = useMemo<ActivityItem[]>(() => {
    const paymentItems: ActivityItem[] = payments.map((payment) => {
      const client = clients.find(
        (item) => item.id === payment.client_id
      );

      return {
        id: `payment-${payment.id}`,
        title: client?.company_name || client?.client_name || "Client payment",
        detail: payment.payment_reference
          ? `Payment received · ${payment.payment_reference}`
          : "Payment received",
        date: payment.payment_date,
        amount: Number(payment.amount || 0),
        type: "payment",
      };
    });

    const expenseItems: ActivityItem[] = expenses.map((expense) => ({
      id: `expense-${expense.id}`,
      title: expense.description,
      detail: expense.supplier
        ? `Expense · ${expense.supplier}`
        : `Expense · ${expense.category}`,
      date: expense.expense_date,
      amount: Number(expense.amount || 0),
      type: "expense",
    }));

    return [...paymentItems, ...expenseItems]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [payments, expenses, clients]);

  const sixMonthSummary = useMemo<MonthSummary[]>(() => {
    const months: MonthSummary[] = [];

    for (let i = 5; i >= 0; i--) {
      const date = new Date(
        today.getFullYear(),
        today.getMonth() - i,
        1
      );

      const year = date.getFullYear();
      const month = date.getMonth();

      const monthPayments = payments
        .filter((payment) => {
          const paymentDate = new Date(
            `${payment.payment_date}T00:00:00`
          );

          return (
            paymentDate.getFullYear() === year &&
            paymentDate.getMonth() === month
          );
        })
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

      const monthExpenses = expenses
        .filter((expense) => {
          const expenseDate = new Date(
            `${expense.expense_date}T00:00:00`
          );

          return (
            expenseDate.getFullYear() === year &&
            expenseDate.getMonth() === month
          );
        })
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

      months.push({
        label: new Intl.DateTimeFormat("en-ZA", {
          month: "short",
        }).format(date),
        income: monthPayments,
        expenses: monthExpenses,
      });
    }

    return months;
  }, [payments, expenses, todayString]);

  const chartMaximum = Math.max(
    1,
    ...sixMonthSummary.map((month) =>
      Math.max(month.income, month.expenses)
    )
  );

  async function toggleTask(task: Task) {
    const newStatus =
      task.status === "completed" ? "open" : "completed";

    setSavingTask(task.id);
    setError("");

    const { error: updateError } = await supabase
      .from("tasks")
      .update({ status: newStatus })
      .eq("id", task.id);

    if (updateError) {
      console.error("Task update error:", updateError);
      setError("The task could not be updated. Please try again.");
      setSavingTask(null);
      return;
    }

    setTasks((previous) =>
      previous.map((item) =>
        item.id === task.id
          ? { ...item, status: newStatus }
          : item
      )
    );

    setSavingTask(null);
  }

  return (
    <CrmShell>
      <div className="content">
        <div className="welcome-row">
          <div>
            <div className="eyebrow">{formattedToday}</div>
            <h1>
              {greeting}<span className="wave">✦</span>
            </h1>
            <p className="subheading">
              Here's what's happening with your business today.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="secondary-button"
              onClick={() => loadDashboard(true)}
              disabled={refreshing}
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <Link href="/clients" className="primary-button">
              <Plus size={17} />
              View clients
              <ChevronDown size={15} />
            </Link>
          </div>
        </div>

        {error && (
          <div className="setup-banner">
            <div className="setup-icon">
              <AlertCircle size={17} />
            </div>
            <div>
              <strong>Dashboard notice</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="panel p-8 text-center">
            <RefreshCw
              size={24}
              className="animate-spin mx-auto mb-3"
            />
            <strong>Loading your business overview...</strong>
            <p className="subheading mt-2">
              Fetching your latest CRM records.
            </p>
          </div>
        ) : (
          <>
            <section className="metrics-grid">
              <Metric
                title="Active clients"
                value={String(activeClients)}
                note={`${clients.length} total client records`}
                icon={<Users size={19} />}
                tone="blue"
              />

              <Metric
                title="Open opportunities"
                value={String(openOpportunities)}
                note="Contacts in your pipeline"
                icon={<Target size={19} />}
                tone="violet"
              />

              <Metric
                title="Monthly income"
                value={formatCurrency(monthlyIncome)}
                note="Payments received this month"
                icon={<ArrowUpRight size={19} />}
                tone="teal"
              />

              <Metric
                title="Tasks to action"
                value={String(openTasks.length)}
                note={`${overdueTasks.length} overdue`}
                icon={<CalendarDays size={19} />}
                tone="amber"
              />
            </section>

            <section className="metrics-grid mt-4">
              <Metric
                title="Active projects"
                value={String(activeProjects.length)}
                note={`${projects.length} total projects`}
                icon={<FolderKanban size={19} />}
                tone="blue"
              />

              <Metric
                title="Recurring services"
                value={String(activeServices.length)}
                note="Currently active client services"
                icon={<BriefcaseBusiness size={19} />}
                tone="violet"
              />

              <Metric
                title="Monthly expenses"
                value={formatCurrency(monthlyExpenses)}
                note="Expenses recorded this month"
                icon={<ArrowDownRight size={19} />}
                tone="amber"
              />

              <Metric
                title="Net cash flow"
                value={formatCurrency(netCashFlow)}
                note="Monthly income less expenses"
                icon={<Wallet size={19} />}
                tone="teal"
              />
            </section>

            <section className="dashboard-grid mt-6">
              <div className="panel revenue-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Financial overview</h2>
                    <p>Income and expenses over the last six months</p>
                  </div>

                  <Link href="/expenses" className="text-link">
                    View finances
                  </Link>
                </div>

                <div className="flex flex-wrap gap-4 mb-5 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-sm bg-blue-600" />
                    Income
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-sm bg-cyan-400" />
                    Expenses
                  </div>
                </div>

                <div className="space-y-4">
                  {sixMonthSummary.map((month) => (
                    <div key={month.label}>
                      <div className="flex justify-between text-xs mb-2">
                        <strong>{month.label}</strong>
                        <span className="text-gray-500">
                          {formatCurrency(month.income)} income
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{
                              width: `${(month.income / chartMaximum) * 100}%`,
                            }}
                          />
                        </div>

                        <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-cyan-400"
                            style={{
                              width: `${(month.expenses / chartMaximum) * 100}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="text-right text-xs text-gray-500 mt-1">
                        Expenses: {formatCurrency(month.expenses)}
                      </div>
                    </div>
                  ))}
                </div>

                {payments.length === 0 && expenses.length === 0 && (
                  <p className="text-sm text-gray-500 mt-5">
                    Your chart will start showing trends once you record
                    payments and expenses.
                  </p>
                )}
              </div>

              <div className="panel tasks-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Tasks to action</h2>
                    <p>Overdue and upcoming work</p>
                  </div>

                  <Link href="/tasks" className="text-link">
                    View all
                  </Link>
                </div>

                {dashboardTasks.length === 0 ? (
                  <div className="empty-chart">
                    <div className="chart-icon">
                      <Check size={23} />
                    </div>
                    <strong>You're all caught up</strong>
                    <span>
                      There are no open tasks with upcoming or overdue
                      dates.
                    </span>
                  </div>
                ) : (
                  <div className="task-list">
                    {dashboardTasks.map((task) => {
                      const overdue =
                        Boolean(task.due_date) &&
                        task.due_date! < todayString;

                      const completed = task.status === "completed";

                      return (
                        <div
                          className={`task-row ${
                            completed ? "task-done" : ""
                          }`}
                          key={task.id}
                        >
                          <button
                            type="button"
                            className={`task-check ${
                              completed ? "checked" : ""
                            }`}
                            onClick={() => toggleTask(task)}
                            disabled={savingTask === task.id}
                            aria-label={
                              completed
                                ? "Reopen task"
                                : "Mark task complete"
                            }
                          >
                            {savingTask === task.id ? (
                              <RefreshCw
                                size={12}
                                className="animate-spin"
                              />
                            ) : completed ? (
                              <Check size={12} />
                            ) : null}
                          </button>

                          <Link
                            href="/tasks"
                            className="task-copy min-w-0"
                          >
                            <strong>{task.title}</strong>
                            <small>
                              {task.due_date
                                ? `${formatDate(task.due_date)} · `
                                : ""}
                              {task.task_type.replaceAll("_", " ")}
                            </small>
                          </Link>

                          <span
                            className={`text-xs ${
                              overdue
                                ? "text-red-600 font-semibold"
                                : "text-gray-400"
                            }`}
                          >
                            {overdue ? "Overdue" : task.priority ?? ""}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="task-footer">
                  <Clock3 size={14} />
                  {overdueTasks.length} overdue · {openTasks.length} open
                </div>
              </div>
            </section>

            <section className="dashboard-grid mt-6">
              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Outstanding invoices</h2>
                    <p>Payments still due from clients</p>
                  </div>

                  <Link href="/invoices" className="text-link">
                    View invoices
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-5">
                  <div className="rounded-xl bg-gray-50 p-4">
                    <span className="text-xs text-gray-500">
                      Outstanding balance
                    </span>
                    <strong className="block text-lg mt-1">
                      {formatCurrency(totalOutstanding)}
                    </strong>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-4">
                    <span className="text-xs text-gray-500">
                      Overdue balance
                    </span>
                    <strong className="block text-lg mt-1 text-red-600">
                      {formatCurrency(overdueAmount)}
                    </strong>
                  </div>
                </div>

                {outstandingInvoices.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">
                    No outstanding invoice balances. Great work!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {outstandingInvoices.slice(0, 5).map((invoice) => (
                      <div
                        key={invoice.id}
                        className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 last:border-0"
                      >
                        <div className="min-w-0">
                          <strong className="block text-sm truncate">
                            {invoice.document_number}
                          </strong>
                          <span className="text-xs text-gray-500">
                            {invoice.client_name || invoice.title}
                            {" · "}
                            Due {formatDate(invoice.due_date)}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <strong className="block text-sm">
                            {formatCurrency(invoice.balance)}
                          </strong>
                          {invoice.overdue && (
                            <span className="text-xs text-red-600">
                              Overdue
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Project deadlines</h2>
                    <p>Upcoming active project due dates</p>
                  </div>

                  <Link href="/projects" className="text-link">
                    View projects
                  </Link>
                </div>

                {upcomingDeadlines.length === 0 ? (
                  <div className="empty-chart">
                    <div className="chart-icon">
                      <CalendarDays size={23} />
                    </div>
                    <strong>No upcoming deadlines</strong>
                    <span>
                      Active project deadlines will appear here.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {upcomingDeadlines.map((project) => {
                      const overdue =
                        Boolean(project.due_date) &&
                        project.due_date! < todayString;

                      return (
                        <div
                          key={project.id}
                          className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 last:border-0"
                        >
                          <div className="min-w-0">
                            <strong className="block text-sm truncate">
                              {project.project_name}
                            </strong>
                            <span className="text-xs text-gray-500">
                              {project.status || "Active"}
                            </span>
                          </div>

                          <span
                            className={`text-xs shrink-0 ${
                              overdue
                                ? "text-red-600 font-semibold"
                                : "text-gray-500"
                            }`}
                          >
                            {formatDate(project.due_date)}
                            {overdue ? " · Overdue" : ""}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section className="panel activity-panel mt-6">
              <div className="panel-heading">
                <div>
                  <h2>Recent financial activity</h2>
                  <p>Latest payments received and expenses recorded</p>
                </div>

                <Link href="/expenses" className="text-link">
                  View finances
                </Link>
              </div>

              {recentActivity.length === 0 ? (
                <div className="empty-chart">
                  <div className="chart-icon">
                    <Activity size={23} />
                  </div>
                  <strong>No financial activity yet</strong>
                  <span>
                    Payments and expenses will appear here when recorded.
                  </span>
                </div>
              ) : (
                <div className="activity-table">
                  {recentActivity.map((item) => (
                    <div className="activity-row" key={item.id}>
                      <div
                        className={`activity-avatar ${
                          item.type === "payment" ? "green" : "purple"
                        }`}
                      >
                        {item.type === "payment" ? (
                          <ArrowDownRight size={17} />
                        ) : (
                          <Receipt size={17} />
                        )}
                      </div>

                      <div className="activity-copy">
                        <strong>{item.title}</strong>
                        <span>{item.detail}</span>
                      </div>

                      <div className="text-right shrink-0">
                        <strong
                          className={`block text-sm ${
                            item.type === "payment"
                              ? "text-green-600"
                              : "text-gray-700"
                          }`}
                        >
                          {item.type === "payment" ? "+" : "-"}
                          {formatCurrency(item.amount)}
                        </strong>
                        <time>{formatDate(item.date)}</time>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <footer className="footer">
          <span>© 2026 Brits Web Solutions</span>
          <span>
            Private workspace <i /> South Africa · SAST
          </span>
        </footer>
      </div>
    </CrmShell>
  );
}

function Metric({
  title,
  value,
  note,
  icon,
  tone,
}: {
  title: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className={`metric-icon ${tone}`}>{icon}</div>
      </div>

      <div className="metric-value">{value}</div>
      <div className="metric-note">{note}</div>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="panel flex items-center gap-3 hover:shadow-md transition-shadow"
    >
      <div className="metric-icon blue">{icon}</div>
      <div>
        <strong className="block text-sm">{title}</strong>
        <span className="text-xs text-gray-500">{description}</span>
      </div>
    </Link>
  );
}
