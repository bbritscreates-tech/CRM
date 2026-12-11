
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
};

type Service = {
  id: string;
  service_name: string;
  price: number;
  active: boolean;
};

type ProjectService = {
  id: string | null;
  service_id: string | null;
  service_name: string;
  description: string;
  quantity: string;
  unit_price: string;
  notes: string;
};

type SavedProjectService = {
  id: string;
  project_id: string;
  service_id: string | null;
  service_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
  notes: string | null;
};

type Project = {
  id: string;
  client_id: string | null;
  project_name: string;
  description: string | null;
  status: string;
  start_date: string | null;
  due_date: string | null;
  budget: number;
  created_at: string;
  clients?: Client | null;
};

const statuses = [
  { value: "not_started", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const emptyForm = {
  project_name: "",
  client_id: "",
  description: "",
  status: "not_started",
  start_date: "",
  due_date: "",
  budget: "0",
};

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(Number(value) || 0);
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getToday() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function statusLabel(value: string) {
  return statuses.find((item) => item.value === value)?.label ?? value;
}

function isOpenProject(project: Project) {
  return !["completed", "cancelled"].includes(project.status);
}

function isOverdue(project: Project) {
  return Boolean(
    project.due_date &&
      project.due_date < getToday() &&
      isOpenProject(project)
  );
}

function isDueSoon(project: Project) {
  if (!project.due_date || !isOpenProject(project)) return false;

  const today = new Date(`${getToday()}T00:00:00`);
  const deadline = new Date(`${project.due_date}T00:00:00`);
  const daysRemaining = Math.round(
    (deadline.getTime() - today.getTime()) / 86400000
  );

  return daysRemaining >= 0 && daysRemaining <= 7;
}

function dueDateLabel(project: Project) {
  if (!project.due_date) return "No deadline";
  if (isOverdue(project)) return "Overdue";

  if (project.due_date === getToday() && isOpenProject(project)) {
    return "Due today";
  }

  if (isDueSoon(project)) return "Due soon";

  return "";
}

function calculateLineTotal(item: ProjectService) {
  return (
    (Number(item.quantity) || 0) *
    (Number(item.unit_price) || 0)
  );
}

export default function ProjectsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [projectServiceTotals, setProjectServiceTotals] = useState<
    Record<string, number>
  >({});

  const [loading, setLoading] = useState(true);
  const [loadingLines, setLoadingLines] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const [projectServices, setProjectServices] = useState<ProjectService[]>([]);
  const [originalServiceIds, setOriginalServiceIds] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const [
      projectResult,
      clientResult,
      serviceResult,
      projectServiceResult,
    ] = await Promise.all([
      supabase
        .from("projects")
        .select("*, clients(id, client_name, company_name)")
        .order("created_at", { ascending: false }),

      supabase
        .from("clients")
        .select("id, client_name, company_name")
        .order("client_name", { ascending: true }),

      supabase
        .from("services")
        .select("id, service_name, price, active")
        .eq("active", true)
        .order("service_name", { ascending: true }),

      supabase
        .from("project_services")
        .select("id, project_id, line_total"),
    ]);

    if (projectResult.error) {
      setProjects([]);
      setError(projectResult.error.message);
    } else {
      setProjects((projectResult.data ?? []) as Project[]);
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

    if (serviceResult.error) {
      setServices([]);
      setError((current) =>
        current
          ? `${current} | Could not load services: ${serviceResult.error.message}`
          : `Could not load services: ${serviceResult.error.message}`
      );
    } else {
      setServices((serviceResult.data ?? []) as Service[]);
    }

    if (projectServiceResult.error) {
      setProjectServiceTotals({});
      setError((current) =>
        current
          ? `${current} | Could not load project services: ${projectServiceResult.error.message}`
          : `Could not load project services: ${projectServiceResult.error.message}`
      );
    } else {
      const totals: Record<string, number> = {};

      for (const item of projectServiceResult.data ?? []) {
        totals[item.project_id] =
          (totals[item.project_id] ?? 0) + Number(item.line_total || 0);
      }

      setProjectServiceTotals(totals);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openNewForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setProjectServices([]);
    setOriginalServiceIds([]);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  async function openEditForm(project: Project) {
    setEditingId(project.id);

    setForm({
      project_name: project.project_name,
      client_id: project.client_id ?? "",
      description: project.description ?? "",
      status: project.status,
      start_date: project.start_date ?? "",
      due_date: project.due_date ?? "",
      budget: String(project.budget ?? 0),
    });

    setProjectServices([]);
    setOriginalServiceIds([]);
    setError("");
    setMessage("");
    setLoadingLines(true);
    setShowForm(true);

    const { data, error: lineError } = await supabase
      .from("project_services")
      .select(
        "id, project_id, service_id, service_name, description, quantity, unit_price, line_total, notes"
      )
      .eq("project_id", project.id)
      .order("created_at", { ascending: true });

    if (lineError) {
      setError(`Could not load this project's services: ${lineError.message}`);
      setLoadingLines(false);
      return;
    }

    const savedLines = (data ?? []) as SavedProjectService[];

    setProjectServices(
      savedLines.map((item) => ({
        id: item.id,
        service_id: item.service_id,
        service_name: item.service_name,
        description: item.description ?? "",
        quantity: String(item.quantity),
        unit_price: String(item.unit_price),
        notes: item.notes ?? "",
      }))
    );

    setOriginalServiceIds(savedLines.map((item) => item.id));
    setLoadingLines(false);
  }

  function addServiceLine() {
    setProjectServices((current) => [
      ...current,
      {
        id: null,
        service_id: null,
        service_name: "",
        description: "",
        quantity: "1",
        unit_price: "0",
        notes: "",
      },
    ]);
  }

  function updateServiceLine(
    index: number,
    field: keyof ProjectService,
    value: string
  ) {
    setProjectServices((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        if (field === "service_id") {
          const selectedService = services.find(
            (service) => service.id === value
          );

          if (selectedService) {
            return {
              ...item,
              service_id: selectedService.id,
              service_name: selectedService.service_name,
              unit_price: String(selectedService.price ?? 0),
            };
          }

          return {
            ...item,
            service_id: null,
          };
        }

        return { ...item, [field]: value };
      })
    );
  }

  function removeServiceLine(index: number) {
    setProjectServices((current) =>
      current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  const servicesTotal = projectServices.reduce(
    (sum, item) => sum + calculateLineTotal(item),
    0
  );

  async function saveProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!form.project_name.trim()) {
      setError("Please enter a project name.");
      return;
    }

    if (
      form.start_date &&
      form.due_date &&
      form.due_date < form.start_date
    ) {
      setError("The due date cannot be earlier than the start date.");
      return;
    }

    const budget = Number(form.budget);

    if (
      form.budget.trim() === "" ||
      !Number.isFinite(budget) ||
      budget < 0
    ) {
      setError("Please enter a valid budget of zero or more.");
      return;
    }

    for (const item of projectServices) {
      if (!item.service_name.trim()) {
        setError("Enter a name for every project service.");
        return;
      }

      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);

      if (!Number.isFinite(quantity) || quantity <= 0) {
        setError("Each service quantity must be greater than zero.");
        return;
      }

      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        setError("Each service price must be zero or more.");
        return;
      }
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

    const projectData = {
      project_name: form.project_name.trim(),
      client_id: form.client_id || null,
      description: form.description.trim() || null,
      status: form.status,
      start_date: form.start_date || null,
      due_date: form.due_date || null,
      budget,
    };

    const result = editingId
      ? await supabase
          .from("projects")
          .update(projectData)
          .eq("id", editingId)
          .select()
      : await supabase
          .from("projects")
          .insert({ ...projectData, owner_id: user.id })
          .select();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    const savedProject = result.data?.[0] as Project | undefined;

    if (!savedProject) {
      setError(
        "The project was not saved. Please check your database permissions."
      );
      setSaving(false);
      return;
    }

    // Save each project service separately from recurring client services.
    let lineSaveError = "";

    for (const item of projectServices) {
      const lineData = {
        owner_id: user.id,
        project_id: savedProject.id,
        service_id: item.service_id || null,
        service_name: item.service_name.trim(),
        description: item.description.trim() || null,
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        line_total: calculateLineTotal(item),
        notes: item.notes.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const lineResult = item.id
        ? await supabase
            .from("project_services")
            .update(lineData)
            .eq("id", item.id)
            .eq("project_id", savedProject.id)
            .select("id")
        : await supabase
            .from("project_services")
            .insert(lineData)
            .select("id");

      if (lineResult.error || !lineResult.data?.length) {
        lineSaveError =
          lineResult.error?.message ??
          "A project service could not be saved. Please check your permissions.";
        break;
      }
    }

    // Delete only lines that existed before editing and were removed.
    if (!lineSaveError) {
      const retainedIds = new Set(
        projectServices
          .map((item) => item.id)
          .filter((id): id is string => Boolean(id))
      );

      const removedIds = originalServiceIds.filter(
        (id) => !retainedIds.has(id)
      );

      for (const id of removedIds) {
        const deleteResult = await supabase
          .from("project_services")
          .delete()
          .eq("id", id)
          .eq("project_id", savedProject.id);

        if (deleteResult.error) {
          lineSaveError = deleteResult.error.message;
          break;
        }
      }
    }

    if (lineSaveError) {
      setError(
        `The project details were saved, but some service changes were not completed: ${lineSaveError} Please review the project before continuing.`
      );
      setSaving(false);
      await loadData();
      return;
    }

    const wasEditing = Boolean(editingId);

    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setProjectServices([]);
    setOriginalServiceIds([]);
    setMessage(
      wasEditing
        ? "Project and service details updated successfully."
        : "Project and service details created successfully."
    );
    setSaving(false);

    await loadData();
  }

  async function deleteProject(project: Project) {
    const confirmed = window.confirm(
      `Permanently delete the project "${project.project_name}" and its project service records?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { data, error: deleteError } = await supabase
      .from("projects")
      .delete()
      .eq("id", project.id)
      .select("id");

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    if (!data || data.length === 0) {
      setError(
        "The project could not be deleted. Check your database permissions."
      );
      return;
    }

    setMessage("Project deleted successfully.");
    await loadData();
  }

  const filteredProjects = projects.filter((project) => {
    const term = search.trim().toLowerCase();

    const clientName =
      project.clients?.company_name || project.clients?.client_name || "";

    const matchesSearch =
      project.project_name.toLowerCase().includes(term) ||
      (project.description ?? "").toLowerCase().includes(term) ||
      clientName.toLowerCase().includes(term);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "overdue" && isOverdue(project)) ||
      (statusFilter === "due_soon" && isDueSoon(project)) ||
      project.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const activeCount = projects.filter(
    (project) =>
      project.status === "in_progress" ||
      project.status === "not_started"
  ).length;

  const completedCount = projects.filter(
    (project) => project.status === "completed"
  ).length;

  const overdueCount = projects.filter(isOverdue).length;
  const dueSoonCount = projects.filter(isDueSoon).length;

  const totalBudget = projects
    .filter((project) => project.status !== "cancelled")
    .reduce((sum, project) => sum + Number(project.budget || 0), 0);

  const totalServiceValue = projects
    .filter((project) => project.status !== "cancelled")
    .reduce(
      (sum, project) => sum + (projectServiceTotals[project.id] ?? 0),
      0
    );

  return (
    <CrmShell>
      <main className="content contacts-page">
        <header className="page-header">
          <div>
            <h1>Projects</h1>
            <p>
              Organise client work, manage project services and monitor
              deadlines.
            </p>
          </div>

          <button className="primary-button" onClick={openNewForm}>
            + Add project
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
            <span>Total projects</span>
            <strong>{projects.length}</strong>
          </article>

          <article className="stat-card">
            <span>Active projects</span>
            <strong>{activeCount}</strong>
          </article>

          <article className="stat-card">
            <span>Completed projects</span>
            <strong>{completedCount}</strong>
          </article>

          <article className="stat-card">
            <span>Overdue projects</span>
            <strong>{overdueCount}</strong>
          </article>

          <article className="stat-card">
            <span>Due within 7 days</span>
            <strong>{dueSoonCount}</strong>
          </article>

          <article className="stat-card">
            <span>Combined project budgets</span>
            <strong>{formatPrice(totalBudget)}</strong>
          </article>

          <article className="stat-card">
            <span>Project service value</span>
            <strong>{formatPrice(totalServiceValue)}</strong>
          </article>
        </section>

        <section className="contacts-panel">
          <div className="contacts-toolbar">
            <input
              type="search"
              placeholder="Search projects or clients..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search projects"
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter projects"
            >
              <option value="all">All projects</option>
              {statuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
              <option value="overdue">Overdue</option>
              <option value="due_soon">Due within 7 days</option>
            </select>
          </div>

          {!loading && (
            <p className="project-results-count">
              Showing {filteredProjects.length} of {projects.length} projects
            </p>
          )}

          {loading ? (
            <p className="empty-state">Loading projects...</p>
          ) : filteredProjects.length === 0 ? (
            <div className="empty-state">
              <h3>No projects found</h3>
              <p>
                {projects.length === 0
                  ? "Create your first project to start tracking client work."
                  : "Try a different search or filter."}
              </p>

              {projects.length === 0 && (
                <button className="primary-button" onClick={openNewForm}>
                  + Add your first project
                </button>
              )}
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Status</th>
                    <th>Start date</th>
                    <th>Due date</th>
                    <th>Budget</th>
                    <th>Service total</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProjects.map((project) => {
                    const deadlineLabel = dueDateLabel(project);

                    return (
                      <tr key={project.id}>
                        <td>
                          <strong>{project.project_name}</strong>
                          {project.description && (
                            <p className="service-description">
                              {project.description}
                            </p>
                          )}
                        </td>

                        <td>
                          {project.clients?.company_name ||
                            project.clients?.client_name ||
                            "Unassigned"}
                        </td>

                        <td>
                          <span
                            className={`status-badge status-${project.status}`}
                          >
                            {statusLabel(project.status)}
                          </span>
                        </td>

                        <td>{formatDate(project.start_date)}</td>

                        <td>
                          <div className="project-deadline">
                            <span>{formatDate(project.due_date)}</span>
                            {deadlineLabel && (
                              <small
                                className={
                                  deadlineLabel === "Overdue"
                                    ? "project-deadline-overdue"
                                    : deadlineLabel === "Due soon" ||
                                        deadlineLabel === "Due today"
                                      ? "project-deadline-warning"
                                      : "project-deadline-normal"
                                }
                              >
                                {deadlineLabel}
                              </small>
                            )}
                          </div>
                        </td>

                        <td>{formatPrice(Number(project.budget || 0))}</td>

                        <td>
                          {formatPrice(
                            projectServiceTotals[project.id] ?? 0
                          )}
                        </td>

                        <td>
                          <div className="action-buttons">
                            <button
                              className="secondary-button"
                              onClick={() => void openEditForm(project)}
                            >
                              Edit
                            </button>

                            <button
                              className="secondary-button"
                              onClick={() => void deleteProject(project)}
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
              aria-labelledby="project-form-title"
            >
              <div className="modal-header">
                <div>
                  <h2 id="project-form-title">
                    {editingId ? "Edit project" : "Add project"}
                  </h2>
                  <p>
                    Record project details and the individual services
                    included in this job.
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

              <form onSubmit={saveProject}>
                <div className="form-grid">
                  <label className="form-field form-field-full">
                    Project name *
                    <input
                      required
                      value={form.project_name}
                      onChange={(event) =>
                        updateField("project_name", event.target.value)
                      }
                      placeholder="e.g. Company website redesign"
                    />
                  </label>

                  <label className="form-field form-field-full">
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
                    Status *
                    <select
                      value={form.status}
                      onChange={(event) =>
                        updateField("status", event.target.value)
                      }
                    >
                      {statuses.map((status) => (
                        <option key={status.value} value={status.value}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    Project budget (ZAR) *
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.budget}
                      onChange={(event) =>
                        updateField("budget", event.target.value)
                      }
                    />
                  </label>

                  <label className="form-field">
                    Start date
                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(event) =>
                        updateField("start_date", event.target.value)
                      }
                    />
                  </label>

                  <label className="form-field">
                    Due date
                    <input
                      type="date"
                      value={form.due_date}
                      min={form.start_date || undefined}
                      onChange={(event) =>
                        updateField("due_date", event.target.value)
                      }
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
                      placeholder="Project scope, deliverables and notes..."
                    />
                  </label>
                </div>

                <div className="project-services-editor">
                  <div className="project-services-heading">
                    <div>
                      <h3>Project services</h3>
                      <p>
                        These are one-off items for this project. They do not
                        create recurring client services.
                      </p>
                    </div>

                    <button
                      className="secondary-button"
                      type="button"
                      onClick={addServiceLine}
                      disabled={saving || loadingLines}
                    >
                      + Add service
                    </button>
                  </div>

                  {loadingLines ? (
                    <p className="empty-state">Loading project services...</p>
                  ) : projectServices.length === 0 ? (
                    <div className="empty-state">
                      <p>
                        No service items added. You can add services from your
                        catalogue or enter a custom one-off item.
                      </p>
                    </div>
                  ) : (
                    <div className="project-service-lines">
                      {projectServices.map((item, index) => (
                        <div
                          className="project-service-line"
                          key={item.id ?? `new-${index}`}
                        >
                          <div className="form-grid">
                            <label className="form-field form-field-full">
                              Catalogue service
                              <select
                                value={item.service_id ?? ""}
                                onChange={(event) =>
                                  updateServiceLine(
                                    index,
                                    "service_id",
                                    event.target.value
                                  )
                                }
                              >
                                <option value="">
                                  Custom item / no catalogue link
                                </option>
                                {services.map((service) => (
                                  <option
                                    key={service.id}
                                    value={service.id}
                                  >
                                    {service.service_name} —{" "}
                                    {formatPrice(Number(service.price))}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="form-field form-field-full">
                              Item name *
                              <input
                                required
                                value={item.service_name}
                                onChange={(event) =>
                                  updateServiceLine(
                                    index,
                                    "service_name",
                                    event.target.value
                                  )
                                }
                                placeholder="e.g. Website development"
                              />
                            </label>

                            <label className="form-field">
                              Quantity *
                              <input
                                required
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={item.quantity}
                                onChange={(event) =>
                                  updateServiceLine(
                                    index,
                                    "quantity",
                                    event.target.value
                                  )
                                }
                              />
                            </label>

                            <label className="form-field">
                              Unit price (ZAR) *
                              <input
                                required
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unit_price}
                                onChange={(event) =>
                                  updateServiceLine(
                                    index,
                                    "unit_price",
                                    event.target.value
                                  )
                                }
                              />
                            </label>

                            <label className="form-field form-field-full">
                              Description
                              <textarea
                                rows={2}
                                value={item.description}
                                onChange={(event) =>
                                  updateServiceLine(
                                    index,
                                    "description",
                                    event.target.value
                                  )
                                }
                                placeholder="Optional scope or deliverables"
                              />
                            </label>

                            <label className="form-field form-field-full">
                              Notes
                              <input
                                value={item.notes}
                                onChange={(event) =>
                                  updateServiceLine(
                                    index,
                                    "notes",
                                    event.target.value
                                  )
                                }
                                placeholder="Optional internal notes"
                              />
                            </label>
                          </div>

                          <div className="project-service-line-footer">
                            <span>
                              Line total:{" "}
                              <strong>
                                {formatPrice(calculateLineTotal(item))}
                              </strong>
                            </span>

                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() => removeServiceLine(index)}
                              disabled={saving}
                            >
                              Remove item
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="project-services-total">
                    <span>Project services total</span>
                    <strong>{formatPrice(servicesTotal)}</strong>
                  </div>

                  <p className="project-services-note">
                    The project budget remains a separate field. The service
                    total is calculated from the quantities and agreed prices
                    above.
                  </p>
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
                    disabled={saving || loadingLines}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save changes"
                        : "Create project"}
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
