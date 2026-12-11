
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
};

type Project = {
  id: string;
  project_name: string;
  client_id: string | null;
};

type Task = {
  id: string;
  owner_id: string;
  client_id: string | null;
  project_id: string | null;
  client_service_id: string | null;
  invoice_id: string | null;
  title: string;
  description: string | null;
  task_type: string;
  due_date: string | null;
  status: string;
  priority: string;
  source_key: string | null;
  created_at: string;
};

type RecurringService = {
  id: string;
  owner_id: string;
  client_id: string;
  service_name: string;
  billing_frequency: string;
  next_billing_date: string | null;
  status: string;
};

type OutstandingInvoice = {
  id: string;
  owner_id: string;
  client_id: string | null;
  document_number: string | null;
  title: string | null;
  due_date: string;
  status: string;
  total: number | string | null;
};

type Payment = {
  invoice_id: string;
  amount: number | string;
};

const taskStatuses = [
  { value: "open", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const priorities = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
];

const taskTypes = [
  { value: "manual", label: "General task" },
  { value: "invoice_preparation", label: "Prepare invoice" },
  { value: "payment_follow_up", label: "Payment follow-up" },
  { value: "project_deadline", label: "Project deadline" },
];

const emptyForm = {
  title: "",
  description: "",
  task_type: "manual",
  client_id: "",
  project_id: "",
  due_date: "",
  status: "open",
  priority: "normal",
};

function getToday() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function addDaysToDate(dateString: string, days: number) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  date.setDate(date.getDate() + days);

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(value: string | null) {
  if (!value) return "No due date";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatStatus(value: string) {
  return taskStatuses.find((item) => item.value === value)?.label ?? value;
}

function formatPriority(value: string) {
  return priorities.find((item) => item.value === value)?.label ?? value;
}

function formatTaskType(value: string) {
  return taskTypes.find((item) => item.value === value)?.label ?? value;
}

function isOpen(task: Task) {
  return !["completed", "cancelled"].includes(task.status);
}

function isOverdue(task: Task) {
  return Boolean(task.due_date && task.due_date < getToday() && isOpen(task));
}

function isDueToday(task: Task) {
  return Boolean(task.due_date === getToday() && isOpen(task));
}

function isDueSoon(task: Task) {
  if (!task.due_date || !isOpen(task)) return false;

  const today = new Date(`${getToday()}T00:00:00`);
  const due = new Date(`${task.due_date}T00:00:00`);
  const days = Math.round((due.getTime() - today.getTime()) / 86400000);

  return days >= 0 && days <= 7;
}

export default function TasksPage() {
  const supabase = useMemo(() => createClient(), []);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("open");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const syncAutomaticTasks = useCallback(async () => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return "Could not check automatic reminders. Please sign in again.";
    }

    const today = getToday();
    const thirtyDaysFromNow = addDaysToDate(today, 30);

    // Fetch recurring services, overdue invoices and existing
    // automatic tasks belonging to the signed-in user.
    const [servicesResult, invoicesResult, existingTasksResult] =
      await Promise.all([
        supabase
          .from("client_services")
          .select(
            "id, owner_id, client_id, service_name, billing_frequency, next_billing_date, status"
          )
          .eq("owner_id", user.id)
          .eq("status", "active")
          .neq("billing_frequency", "once")
          .not("next_billing_date", "is", null)
          .gte("next_billing_date", today)
          .lte("next_billing_date", thirtyDaysFromNow),

        supabase
          .from("invoices")
          .select(
            "id, owner_id, client_id, document_number, title, due_date, status, total"
          )
          .eq("owner_id", user.id)
          .eq("document_type", "invoice")
          .in("status", ["sent", "partially_paid", "overdue"])
          .not("due_date", "is", null)
          .lt("due_date", today),

        supabase
          .from("tasks")
          .select("source_key")
          .eq("owner_id", user.id)
          .not("source_key", "is", null),
      ]);

    if (servicesResult.error) {
      return `Could not check recurring services: ${servicesResult.error.message}`;
    }

    if (invoicesResult.error) {
      return `Could not check overdue invoices: ${invoicesResult.error.message}`;
    }

    if (existingTasksResult.error) {
      return `Could not check existing reminders: ${existingTasksResult.error.message}`;
    }

    const services = (servicesResult.data ?? []) as RecurringService[];
    const invoices = (invoicesResult.data ?? []) as OutstandingInvoice[];

    const existingKeys = new Set(
      (existingTasksResult.data ?? [])
        .map((task) => task.source_key)
        .filter((key): key is string => Boolean(key))
    );

    // Generate invoice-preparation reminders.
    const preparationTasks = services.flatMap((service) => {
      const billingDate = service.next_billing_date;

      if (!billingDate) return [];

      const sourceKey = `invoice_preparation:${service.id}:${billingDate}`;

      if (existingKeys.has(sourceKey)) return [];

      const reminderDate = addDaysToDate(billingDate, -7);

      return [
        {
          owner_id: user.id,
          client_id: service.client_id,
          client_service_id: service.id,
          invoice_id: null,
          project_id: null,
          title: `Prepare invoice - ${service.service_name}`,
          description: `Prepare the invoice for this ${service.billing_frequency} service. The billing date is ${billingDate}.`,
          task_type: "invoice_preparation",
          due_date: reminderDate,
          status: "open",
          priority: "normal",
          source_key: sourceKey,
        },
      ];
    });

    // Calculate actual outstanding balances using payment records.
    let paymentFollowUpTasks: Array<{
      owner_id: string;
      client_id: string | null;
      client_service_id: null;
      invoice_id: string;
      project_id: null;
      title: string;
      description: string;
      task_type: string;
      due_date: string;
      status: string;
      priority: string;
      source_key: string;
    }> = [];

    if (invoices.length > 0) {
      const invoiceIds = invoices.map((invoice) => invoice.id);

      const { data: paymentData, error: paymentsError } = await supabase
        .from("payments")
        .select("invoice_id, amount")
        .eq("owner_id", user.id)
        .in("invoice_id", invoiceIds);

      if (paymentsError) {
        return `Could not calculate outstanding invoice balances: ${paymentsError.message}`;
      }

      const payments = (paymentData ?? []) as Payment[];

      const paidByInvoice = new Map<string, number>();

      payments.forEach((payment) => {
        const current = paidByInvoice.get(payment.invoice_id) ?? 0;
        paidByInvoice.set(
          payment.invoice_id,
          current + Number(payment.amount ?? 0)
        );
      });

      paymentFollowUpTasks = invoices.flatMap((invoice) => {
        const invoiceTotal = Number(invoice.total ?? 0);
        const totalPaid = paidByInvoice.get(invoice.id) ?? 0;
        const outstandingBalance =
          Math.round((invoiceTotal - totalPaid) * 100) / 100;

        // Ignore invoices with no remaining balance.
        if (outstandingBalance <= 0) return [];

        const sourceKey = `payment_follow_up:${invoice.id}`;

        // Never create another automatic follow-up for this invoice.
        if (existingKeys.has(sourceKey)) return [];

        const invoiceReference =
          invoice.document_number || invoice.title || invoice.id;

        const formattedBalance = outstandingBalance.toLocaleString("en-ZA", {
          style: "currency",
          currency: "ZAR",
        });

        return [
          {
            owner_id: user.id,
            client_id: invoice.client_id,
            client_service_id: null,
            invoice_id: invoice.id,
            project_id: null,
            title: `Follow up payment - ${invoiceReference}`,
            description:
              `Invoice ${invoiceReference} is overdue. ` +
              `Original due date: ${invoice.due_date}. ` +
              `Outstanding balance: ${formattedBalance}. ` +
              `Please contact the client and update the payment record.`,
            task_type: "payment_follow_up",
            due_date: today,
            status: "open",
            priority: "high",
            source_key: sourceKey,
          },
        ];
      });
    }

    const newTasks = [...preparationTasks, ...paymentFollowUpTasks];

    if (newTasks.length === 0) return null;

    const { error: insertError } = await supabase
      .from("tasks")
      .insert(newTasks);

    if (insertError) {
      return `Could not create automatic reminders: ${insertError.message}`;
    }

    return null;
  }, [supabase]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const reminderError = await syncAutomaticTasks();

    if (reminderError) {
      setError(reminderError);
    }

    const [taskResult, clientResult, projectResult] = await Promise.all([
      supabase.from("tasks").select("*").order("due_date", {
        ascending: true,
        nullsFirst: false,
      }),

      supabase
        .from("clients")
        .select("id, client_name, company_name")
        .order("client_name", { ascending: true }),

      supabase
        .from("projects")
        .select("id, project_name, client_id")
        .order("project_name", { ascending: true }),
    ]);

    if (taskResult.error) {
      setTasks([]);
      setError((current) =>
        current
          ? `${current} | Could not load tasks: ${taskResult.error.message}`
          : `Could not load tasks: ${taskResult.error.message}`
      );
    } else {
      setTasks((taskResult.data ?? []) as Task[]);
    }

    if (clientResult.error) {
      setClients([]);
      setError((current) =>
        current
          ? `${current} | Could not load clients: ${clientResult.error.message}`
          : `Could not load clients: ${clientResult.error.message}`
      );
    } else {
      setClients((clientResult.data ?? []) as Client[]);
    }

    if (projectResult.error) {
      setProjects([]);
      setError((current) =>
        current
          ? `${current} | Could not load projects: ${projectResult.error.message}`
          : `Could not load projects: ${projectResult.error.message}`
      );
    } else {
      setProjects((projectResult.data ?? []) as Project[]);
    }

    setLoading(false);
  }, [supabase, syncAutomaticTasks]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((current) => {
      const updated = { ...current, [field]: value };

      if (field === "client_id" && updated.project_id) {
        const selectedProject = projects.find(
          (project) => project.id === updated.project_id
        );

        if (
          selectedProject?.client_id &&
          selectedProject.client_id !== value
        ) {
          updated.project_id = "";
        }
      }

      return updated;
    });
  }

  function openNewForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(task: Task) {
    setEditingId(task.id);

    setForm({
      title: task.title,
      description: task.description ?? "",
      task_type: task.task_type || "manual",
      client_id: task.client_id ?? "",
      project_id: task.project_id ?? "",
      due_date: task.due_date ?? "",
      status: task.status || "open",
      priority: task.priority || "normal",
    });

    setError("");
    setMessage("");
    setShowForm(true);
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!form.title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    if (
      form.project_id &&
      form.client_id &&
      projects.some(
        (project) =>
          project.id === form.project_id &&
          project.client_id &&
          project.client_id !== form.client_id
      )
    ) {
      setError("Please select a project belonging to the chosen client.");
      return;
    }

    setSaving(true);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Your session may have expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const selectedProject = projects.find(
      (project) => project.id === form.project_id
    );

    const taskData = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      task_type: form.task_type,
      client_id: form.client_id || selectedProject?.client_id || null,
      project_id: form.project_id || null,
      due_date: form.due_date || null,
      status: form.status,
      priority: form.priority,
    };

    const result = editingId
      ? await supabase
          .from("tasks")
          .update(taskData)
          .eq("id", editingId)
          .select("id")
      : await supabase
          .from("tasks")
          .insert({ ...taskData, owner_id: user.id })
          .select("id");

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    if (!result.data?.length) {
      setError(
        "The task could not be saved. Please check your database permissions."
      );
      setSaving(false);
      return;
    }

    const wasEditing = Boolean(editingId);

    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setMessage(
      wasEditing
        ? "Task updated successfully."
        : "Task created successfully."
    );
    setSaving(false);

    await loadData();
  }

  async function updateTaskStatus(task: Task, status: string) {
    setError("");
    setMessage("");

    const { data, error: updateError } = await supabase
      .from("tasks")
      .update({ status })
      .eq("id", task.id)
      .select("id");

    if (updateError) {
      setError(updateError.message);
      return;
    }

    if (!data?.length) {
      setError("The task status could not be updated.");
      return;
    }

    setMessage(
      status === "completed"
        ? "Task marked as completed."
        : "Task status updated."
    );

    await loadData();
  }

  async function deleteTask(task: Task) {
    const confirmed = window.confirm(
      `Delete the task "${task.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { data, error: deleteError } = await supabase
      .from("tasks")
      .delete()
      .eq("id", task.id)
      .select("id");

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    if (!data?.length) {
      setError("The task could not be deleted. Check your permissions.");
      return;
    }

    setMessage("Task deleted successfully.");
    await loadData();
  }

  const filteredTasks = tasks.filter((task) => {
    const term = search.trim().toLowerCase();

    const client = clients.find((item) => item.id === task.client_id);
    const project = projects.find((item) => item.id === task.project_id);

    const clientName = client
      ? client.company_name || client.client_name
      : "";

    const matchesSearch =
      task.title.toLowerCase().includes(term) ||
      (task.description ?? "").toLowerCase().includes(term) ||
      clientName.toLowerCase().includes(term) ||
      (project?.project_name ?? "").toLowerCase().includes(term);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "open" && isOpen(task)) ||
      (statusFilter === "overdue" && isOverdue(task)) ||
      (statusFilter === "due_today" && isDueToday(task)) ||
      task.status === statusFilter;

    const matchesPriority =
      priorityFilter === "all" || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const openCount = tasks.filter(isOpen).length;
  const overdueCount = tasks.filter(isOverdue).length;
  const dueTodayCount = tasks.filter(isDueToday).length;
  const dueSoonCount = tasks.filter(isDueSoon).length;
  const completedCount = tasks.filter(
    (task) => task.status === "completed"
  ).length;

  const availableProjects = projects.filter(
    (project) =>
      !form.client_id ||
      !project.client_id ||
      project.client_id === form.client_id
  );

  return (
    <CrmShell>
      <main className="content contacts-page">
        <header className="page-header">
          <div>
            <h1>Tasks</h1>
            <p>
              Organise your work, keep track of deadlines and follow up with
              clients.
            </p>
          </div>

          <button className="primary-button" onClick={openNewForm}>
            + Add task
          </button>
        </header>

        {error && (
          <div className="settings-alert error" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="settings-alert success" role="status">
            {message}
          </div>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span>Open tasks</span>
            <strong>{openCount}</strong>
          </article>

          <article className="stat-card">
            <span>Overdue</span>
            <strong>{overdueCount}</strong>
          </article>

          <article className="stat-card">
            <span>Due today</span>
            <strong>{dueTodayCount}</strong>
          </article>

          <article className="stat-card">
            <span>Due within 7 days</span>
            <strong>{dueSoonCount}</strong>
          </article>

          <article className="stat-card">
            <span>Completed</span>
            <strong>{completedCount}</strong>
          </article>
        </section>

        <section className="contacts-panel">
          <div className="contacts-toolbar">
            <input
              type="search"
              placeholder="Search tasks, clients or projects..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search tasks"
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="open">Open tasks</option>
              <option value="all">All tasks</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="overdue">Overdue</option>
              <option value="due_today">Due today</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              aria-label="Filter by priority"
            >
              <option value="all">All priorities</option>
              {priorities.map((priority) => (
                <option key={priority.value} value={priority.value}>
                  {priority.label} priority
                </option>
              ))}
            </select>
          </div>

          {!loading && (
            <p className="project-results-count">
              Showing {filteredTasks.length} of {tasks.length} tasks
            </p>
          )}

          {loading ? (
            <p className="empty-state">Loading tasks...</p>
          ) : filteredTasks.length === 0 ? (
            <div className="empty-state">
              <h3>No tasks found</h3>
              <p>
                {tasks.length === 0
                  ? "Create your first task to start organising your work."
                  : "Try another search or filter."}
              </p>

              {tasks.length === 0 && (
                <button className="primary-button" onClick={openNewForm}>
                  + Add your first task
                </button>
              )}
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Client / project</th>
                    <th>Type</th>
                    <th>Due date</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTasks.map((task) => {
                    const client = clients.find(
                      (item) => item.id === task.client_id
                    );
                    const project = projects.find(
                      (item) => item.id === task.project_id
                    );

                    return (
                      <tr key={task.id}>
                        <td>
                          <strong>{task.title}</strong>
                          {task.description && (
                            <p className="service-description">
                              {task.description}
                            </p>
                          )}
                        </td>

                        <td>
                          <div>
                            {client
                              ? client.company_name || client.client_name
                              : "—"}
                          </div>
                          {project && <small>{project.project_name}</small>}
                        </td>

                        <td>{formatTaskType(task.task_type)}</td>

                        <td>
                          <div className="project-deadline">
                            <span>{formatDate(task.due_date)}</span>
                            {isOverdue(task) && (
                              <small className="project-deadline-overdue">
                                Overdue
                              </small>
                            )}
                            {isDueToday(task) && (
                              <small className="project-deadline-warning">
                                Due today
                              </small>
                            )}
                            {isDueSoon(task) &&
                              !isDueToday(task) &&
                              !isOverdue(task) && (
                                <small className="project-deadline-warning">
                                  Due soon
                                </small>
                              )}
                          </div>
                        </td>

                        <td>
                          <span
                            className={`status-badge status-${task.priority}`}
                          >
                            {formatPriority(task.priority)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`status-badge status-${task.status}`}
                          >
                            {formatStatus(task.status)}
                          </span>
                        </td>

                        <td>
                          <div className="action-buttons">
                            {task.status !== "completed" && (
                              <button
                                className="secondary-button"
                                onClick={() =>
                                  void updateTaskStatus(task, "completed")
                                }
                              >
                                Complete
                              </button>
                            )}

                            <button
                              className="secondary-button"
                              onClick={() => openEditForm(task)}
                            >
                              Edit
                            </button>

                            <button
                              className="secondary-button"
                              onClick={() => void deleteTask(task)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {showForm && (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) {
                setShowForm(false);
              }
            }}
          >
            <section
              className="modal-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="task-form-title"
            >
              <div className="modal-header">
                <div>
                  <h2 id="task-form-title">
                    {editingId ? "Edit task" : "Add task"}
                  </h2>
                  <p>
                    Add a task and optionally link it to a client or project.
                  </p>
                </div>

                <button
                  className="modal-close"
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  aria-label="Close form"
                >
                  ×
                </button>
              </div>

              <form onSubmit={saveTask}>
                <div className="form-grid">
                  <label className="form-field form-field-full">
                    Task title *
                    <input
                      required
                      value={form.title}
                      onChange={(event) =>
                        updateField("title", event.target.value)
                      }
                      placeholder="e.g. Follow up with client about quote"
                    />
                  </label>

                  <label className="form-field form-field-full">
                    Description
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(event) =>
                        updateField("description", event.target.value)
                      }
                      placeholder="Details, notes or next steps..."
                    />
                  </label>

                  <label className="form-field">
                    Task type
                    <select
                      value={form.task_type}
                      onChange={(event) =>
                        updateField("task_type", event.target.value)
                      }
                    >
                      {taskTypes.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    Due date
                    <input
                      type="date"
                      value={form.due_date}
                      onChange={(event) =>
                        updateField("due_date", event.target.value)
                      }
                    />
                  </label>

                  <label className="form-field">
                    Client
                    <select
                      value={form.client_id}
                      onChange={(event) =>
                        updateField("client_id", event.target.value)
                      }
                    >
                      <option value="">No client linked</option>
                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.company_name || client.client_name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    Project
                    <select
                      value={form.project_id}
                      onChange={(event) =>
                        updateField("project_id", event.target.value)
                      }
                    >
                      <option value="">No project linked</option>
                      {availableProjects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.project_name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    Priority
                    <select
                      value={form.priority}
                      onChange={(event) =>
                        updateField("priority", event.target.value)
                      }
                    >
                      {priorities.map((priority) => (
                        <option key={priority.value} value={priority.value}>
                          {priority.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    Status
                    <select
                      value={form.status}
                      onChange={(event) =>
                        updateField("status", event.target.value)
                      }
                    >
                      {taskStatuses.map((status) => (
                        <option key={status.value} value={status.value}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="modal-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setShowForm(false)}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    className="primary-button"
                    type="submit"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save changes"
                        : "Create task"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </CrmShell>
  );
}
