"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Service = {
  id: string;
  service_name: string;
  category: string;
  description: string | null;
  price: number;
  billing_type: string;
  active: boolean;
  created_at?: string;
};

const categories = [
  { value: "website_development", label: "Website Development" },
  { value: "website_care", label: "Website Care" },
  { value: "social_media", label: "Social Media Management" },
  { value: "other", label: "Other" },
];

const billingTypes = [
  { value: "once", label: "Once-off" },
  { value: "monthly", label: "Monthly" },
  { value: "annually", label: "Annually" },
  { value: "custom", label: "Custom" },
];

const emptyForm = {
  service_name: "",
  category: "social_media",
  description: "",
  price: "",
  billing_type: "monthly",
  active: true,
};

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(Number(price) || 0);
}

function categoryLabel(value: string) {
  return categories.find((item) => item.value === value)?.label ?? value;
}

function billingLabel(value: string) {
  return billingTypes.find((item) => item.value === value)?.label ?? value;
}

export default function ServicesPage() {
  const supabase = useMemo(() => createClient(), []);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("services")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      setServices([]);
    } else {
      setServices((data ?? []) as Service[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  function updateField(
    field: keyof typeof emptyForm,
    value: string | boolean
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openNewForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(service: Service) {
    setEditingId(service.id);
    setForm({
      service_name: service.service_name,
      category: service.category,
      description: service.description ?? "",
      price: String(service.price ?? 0),
      billing_type: service.billing_type,
      active: service.active,
    });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  async function saveService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!form.service_name.trim()) {
      setError("Please enter a service name.");
      return;
    }

    const price = Number(form.price);

    if (form.price.trim() === "" || !Number.isFinite(price) || price < 0) {
      setError("Please enter a valid price of zero or more.");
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

    const serviceData = {
      service_name: form.service_name.trim(),
      category: form.category,
      description: form.description.trim() || null,
      price,
      billing_type: form.billing_type,
      active: form.active,
    };

    const result = editingId
      ? await supabase
          .from("services")
          .update(serviceData)
          .eq("id", editingId)
          .select()
      : await supabase
          .from("services")
          .insert({ ...serviceData, owner_id: user.id })
          .select();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    if (!result.data || result.data.length === 0) {
      setError("The service was not saved. Please check your database permissions.");
      setSaving(false);
      return;
    }

    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setMessage(editingId ? "Service updated successfully." : "Service added successfully.");
    setSaving(false);
    await loadServices();
  }

  async function toggleActive(service: Service) {
    setError("");
    setMessage("");

    const { data, error: updateError } = await supabase
      .from("services")
      .update({ active: !service.active })
      .eq("id", service.id)
      .select();

    if (updateError) {
      setError(updateError.message);
      return;
    }

    if (!data || data.length === 0) {
      setError("The service status could not be changed. Check your database permissions.");
      return;
    }

    setMessage(
      service.active
        ? "Service marked as inactive."
        : "Service marked as active."
    );

    await loadServices();
  }

  async function deleteService(service: Service) {
    const confirmed = window.confirm(
      `Permanently delete "${service.service_name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { data, error: deleteError } = await supabase
      .from("services")
      .delete()
      .eq("id", service.id)
      .select("id");

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    if (!data || data.length === 0) {
      setError("The service could not be deleted. Check your database permissions.");
      return;
    }

    setMessage("Service deleted.");
    await loadServices();
  }

  const filteredServices = services.filter((service) => {
    const term = search.toLowerCase();

    const matchesSearch =
      service.service_name.toLowerCase().includes(term) ||
      (service.description ?? "").toLowerCase().includes(term);

    const matchesCategory =
      categoryFilter === "all" || service.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const activeCount = services.filter((service) => service.active).length;
  const inactiveCount = services.length - activeCount;

  return (
    <CrmShell>
      <main className="content contacts-page">
        <header className="page-header">
          <div>
            <h1>Services</h1>
            <p>Manage the services and pricing you offer to your clients.</p>
          </div>

          <div className="action-buttons" style={{ flexWrap: "wrap" }}>
            <Link href="/invoices" className="secondary-button" style={{ textDecoration: "none" }}>Client services &amp; billing</Link>
            <button className="primary-button" onClick={openNewForm}>
              + Add service
            </button>
          </div>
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
            <span>Total services</span>
            <strong>{services.length}</strong>
          </article>
          <article className="stat-card">
            <span>Active services</span>
            <strong>{activeCount}</strong>
          </article>
          <article className="stat-card">
            <span>Inactive services</span>
            <strong>{inactiveCount}</strong>
          </article>
        </section>

        <section className="contacts-panel">
          <div className="contacts-toolbar">
            <input
              type="search"
              placeholder="Search services..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search services"
            />

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="empty-state">Loading services...</p>
          ) : filteredServices.length === 0 ? (
            <div className="empty-state">
              <h3>No services found</h3>
              <p>
                {services.length === 0
                  ? "Add your first service to start building your service list."
                  : "Try another search or category filter."}
              </p>
              {services.length === 0 && (
                <button className="primary-button" onClick={openNewForm}>
                  + Add your first service
                </button>
              )}
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Billing</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredServices.map((service) => (
                    <tr key={service.id}>
                      <td>
                        <strong>{service.service_name}</strong>
                        {service.description && (
                          <p className="service-description">
                            {service.description}
                          </p>
                        )}
                      </td>
                      <td>{categoryLabel(service.category)}</td>
                      <td>{formatPrice(service.price)}</td>
                      <td>{billingLabel(service.billing_type)}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            service.active ? "status-active" : "status-inactive"
                          }`}
                        >
                          {service.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="secondary-button"
                            onClick={() => openEditForm(service)}
                          >
                            Edit
                          </button>
                          <button
                            className="secondary-button"
                            onClick={() => void toggleActive(service)}
                          >
                            {service.active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            className="secondary-button"
                            onClick={() => void deleteService(service)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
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
              aria-labelledby="service-form-title"
            >
              <div className="modal-header">
                <div>
                  <h2 id="service-form-title">
                    {editingId ? "Edit service" : "Add service"}
                  </h2>
                  <p>Enter the service details and pricing.</p>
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

              <form onSubmit={saveService}>
                <div className="form-grid">
                  <label className="form-field form-field-full">
                    Service name *
                    <input
                      required
                      value={form.service_name}
                      onChange={(event) =>
                        updateField("service_name", event.target.value)
                      }
                      placeholder="e.g. Social Media Management"
                    />
                  </label>

                  <label className="form-field">
                    Category *
                    <select
                      value={form.category}
                      onChange={(event) =>
                        updateField("category", event.target.value)
                      }
                    >
                      {categories.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    Price (ZAR) *
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(event) =>
                        updateField("price", event.target.value)
                      }
                      placeholder="0.00"
                    />
                  </label>

                  <label className="form-field">
                    Billing type *
                    <select
                      value={form.billing_type}
                      onChange={(event) =>
                        updateField("billing_type", event.target.value)
                      }
                    >
                      {billingTypes.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field form-field-full">
                    Description
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(event) =>
                        updateField("description", event.target.value)
                      }
                      placeholder="Describe what this service includes..."
                    />
                  </label>

                  <label className="form-field form-field-full checkbox-field">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(event) =>
                        updateField("active", event.target.checked)
                      }
                    />
                    This service is active and available to clients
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
                        : "Add service"}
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