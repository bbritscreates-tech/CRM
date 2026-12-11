
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  ArrowLeft,
  Building2,
  BriefcaseBusiness,
  Edit2,
  FileText,
  FolderKanban,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";
import ClientOnboarding from "./client-onboarding";

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
  status: string;
  notes: string | null;
  created_at: string;
};

type ClientForm = {
  client_name: string;
  company_name: string;
  email: string;
  phone: string;
  billing_address: string;
  status: "active" | "inactive";
  notes: string;
};

type ClientService = {
  id: string;
  service_name: string;
  description: string | null;
  agreed_rate: number | string;
  billing_frequency: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  notes: string | null;
};

type DocumentRecord = {
  id: string;
  document_type: string;
  document_number: string;
  title: string | null;
  issue_date: string;
  due_date: string | null;
  status: string;
  subtotal: number | string;
  vat_amount: number | string;
  total: number | string;
  notes: string | null;
};

type Payment = {
  id: string;
  invoice_id: string | null;
  payment_date: string;
  amount: number | string;
  payment_method: string | null;
  payment_reference: string | null;
  notes: string | null;
};

type Project = {
  id: string;
  project_name: string;
  description: string | null;
  status: string;
  start_date: string | null;
  due_date: string | null;
  budget: number | string | null;
};

type ProjectService = {
  id: string;
  project_id: string;
  service_name: string;
  description: string | null;
  quantity: number | string;
  unit_price: number | string;
  line_total: number | string;
  notes: string | null;
};

type Communication = {
  id: string;
  communication_type: string;
  subject: string;
  notes: string | null;
  communication_date: string;
  follow_up_date: string | null;
  created_at: string;
};

type Tab =
  | "overview"
  | "services"
  | "documents"
  | "payments"
  | "projects"
  | "communications"
  | "onboarding"

const communicationTypes = [
  { value: "call", label: "Phone call" },
  { value: "email", label: "Email" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "meeting", label: "Meeting" },
  { value: "other", label: "Other" },
];

function getLocalDateTimeValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60_000);
  return localDate.toISOString().slice(0, 16);
}

type CommunicationForm = {
  communication_type: string;
  subject: string;
  notes: string;
  communication_date: string;
  follow_up_date: string;
};

const emptyCommunicationForm: CommunicationForm = {
  communication_type: "call",
  subject: "",
  notes: "",
  communication_date: getLocalDateTimeValue(),
  follow_up_date: "",
};

const emptyForm: ClientForm = {
  client_name: "",
  company_name: "",
  email: "",
  phone: "",
  billing_address: "",
  status: "active",
  notes: "",
};

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(Number(value ?? 0));

const dateLabel = (value: string | null | undefined) => {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-ZA");
};

const pretty = (value: string | null | undefined) => {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const communicationDateLabel = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const communicationTypeLabel = (value: string) =>
  communicationTypes.find((type) => type.value === value)?.label ?? value;

const thStyle: CSSProperties = {
  padding: "12px 10px",
  textAlign: "left",
  borderBottom: "1px solid var(--line, #e9edf3)",
  color: "var(--muted, #7b8799)",
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const tdStyle: CSSProperties = {
  padding: "14px 10px",
  textAlign: "left",
  borderBottom: "1px solid var(--line, #e9edf3)",
  verticalAlign: "top",
  fontSize: 13,
};

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState<ClientForm>(emptyForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [clientServices, setClientServices] = useState<ClientService[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectServices, setProjectServices] = useState<ProjectService[]>([]);

  const [communications, setCommunications] = useState<Communication[]>([]);
  const [communicationForm, setCommunicationForm] =
    useState<CommunicationForm>(emptyCommunicationForm);
  const [savingCommunication, setSavingCommunication] = useState(false);
  const [communicationError, setCommunicationError] = useState("");
  const [communicationSuccess, setCommunicationSuccess] = useState("");

  const supabase = useMemo(() => createClient(), []);
  const selectedClient = clients.find((client) => client.id === selectedClientId);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    const { data, error } = await supabase
      .from("clients")
      .select(
        "id, client_name, company_name, email, phone, billing_address, status, notes, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(`Could not load clients: ${error.message}`);
      setClients([]);
    } else {
      setClients((data ?? []) as Client[]);
    }

    setLoading(false);
  }, [supabase]);

  const loadClientDetails = useCallback(
    async (clientId: string) => {
      setDetailLoading(true);
      setDetailError("");
      setProjectServices([]);

      const [
        servicesResult,
        documentsResult,
        paymentsResult,
        projectsResult,
        communicationsResult,
      ] = await Promise.all([
        supabase
          .from("client_services")
          .select("*")
          .eq("client_id", clientId)
          .order("created_at", { ascending: false }),

        supabase
          .from("invoices")
          .select("*")
          .eq("client_id", clientId)
          .order("issue_date", { ascending: false }),

        supabase
          .from("payments")
          .select("*")
          .eq("client_id", clientId)
          .order("payment_date", { ascending: false }),

        supabase
          .from("projects")
          .select("*")
          .eq("client_id", clientId)
          .order("created_at", { ascending: false }),

        supabase
          .from("communication_logs")
          .select("*")
          .eq("client_id", clientId)
          .order("communication_date", { ascending: false }),
      ]);

      const errors = [
        servicesResult.error,
        documentsResult.error,
        paymentsResult.error,
        projectsResult.error,
        communicationsResult.error,
      ].filter(Boolean);

      if (errors.length) {
        setDetailError(
          `Some client records could not be loaded: ${errors
            .map((item) => item?.message)
            .join("; ")}`
        );
      }

      const loadedProjects = (projectsResult.data ?? []) as Project[];

      setClientServices((servicesResult.data ?? []) as ClientService[]);
      setDocuments((documentsResult.data ?? []) as DocumentRecord[]);
      setPayments((paymentsResult.data ?? []) as Payment[]);
      setProjects(loadedProjects);
      setCommunications((communicationsResult.data ?? []) as Communication[]);

      if (loadedProjects.length > 0) {
        const { data, error } = await supabase
          .from("project_services")
          .select(
            "id, project_id, service_name, description, quantity, unit_price, line_total, notes"
          )
          .in("project_id", loadedProjects.map((project) => project.id))
          .order("created_at", { ascending: true });

        if (error) {
          setDetailError((current) =>
            current
              ? `${current} | Could not load project services: ${error.message}`
              : `Could not load project services: ${error.message}`
          );
        } else {
          setProjectServices((data ?? []) as ProjectService[]);
        }
      }

      setDetailLoading(false);
    },
    [supabase]
  );

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (selectedClientId) {
      void loadClientDetails(selectedClientId);
    }
  }, [selectedClientId, loadClientDetails]);

  function openNewClientForm() {
    setEditingId(null);
    setForm(emptyForm);
    setErrorMessage("");
    setSuccessMessage("");
    setShowForm(true);
  }

  function openEditClient(client: Client) {
    setEditingId(client.id);
    setForm({
      client_name: client.client_name,
      company_name: client.company_name ?? "",
      email: client.email ?? "",
      phone: client.phone ?? "",
      billing_address: client.billing_address ?? "",
      status: client.status === "inactive" ? "inactive" : "active",
      notes: client.notes ?? "",
    });
    setErrorMessage("");
    setSuccessMessage("");
    setShowForm(true);
  }

  function updateForm<K extends keyof ClientForm>(
    field: K,
    value: ClientForm[K]
  ) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    const clientName = form.client_name.trim();

    if (!clientName) {
      setErrorMessage("Please enter the client's name.");
      setSaving(false);
      return;
    }

    const payload = {
      client_name: clientName,
      company_name: form.company_name.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      billing_address: form.billing_address.trim() || null,
      status: form.status,
      notes: form.notes.trim() || null,
    };

    if (editingId) {
      const { error } = await supabase
        .from("clients")
        .update(payload)
        .eq("id", editingId);

      if (error) {
        setErrorMessage(`Could not update client: ${error.message}`);
        setSaving(false);
        return;
      }

      setSuccessMessage("Client updated successfully.");
    } else {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setErrorMessage("Your session could not be verified. Please sign in again.");
        setSaving(false);
        return;
      }

      const { error } = await supabase.from("clients").insert({
        ...payload,
        owner_id: user.id,
        contact_id: null,
      });

      if (error) {
        setErrorMessage(`Could not add client: ${error.message}`);
        setSaving(false);
        return;
      }

      setSuccessMessage("Client added successfully.");
    }

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    await loadClients();

    if (selectedClientId) {
      await loadClientDetails(selectedClientId);
    }

    setSaving(false);
  }

  async function deleteClient(client: Client) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${client.client_name}? This cannot be undone. Related records may also be deleted.`
    );

    if (!confirmed) return;

    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase
      .from("clients")
      .delete()
      .eq("id", client.id);

    if (error) {
      setErrorMessage(`Could not delete client: ${error.message}`);
      return;
    }

    if (selectedClientId === client.id) {
      setSelectedClientId(null);
    }

    setSuccessMessage(`${client.client_name} was deleted.`);
    await loadClients();
  }

  async function saveCommunication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedClient) return;

    setSavingCommunication(true);
    setCommunicationError("");
    setCommunicationSuccess("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setCommunicationError(
        "Your session has expired. Please sign in again."
      );
      setSavingCommunication(false);
      return;
    }

    const { error } = await supabase.from("communication_logs").insert({
      owner_id: user.id,
      client_id: selectedClient.id,
      contact_id: null,
      communication_type: communicationForm.communication_type,
      subject: communicationForm.subject.trim(),
      notes: communicationForm.notes.trim() || null,
      communication_date: new Date(
        communicationForm.communication_date
      ).toISOString(),
      follow_up_date: communicationForm.follow_up_date || null,
    });

    if (error) {
      setCommunicationError(error.message);
    } else {
      setCommunicationSuccess("Communication record added successfully.");
      setCommunicationForm({
        ...emptyCommunicationForm,
        communication_date: getLocalDateTimeValue(),
      });
      await loadClientDetails(selectedClient.id);
    }

    setSavingCommunication(false);
  }

  async function deleteCommunication(communicationId: string) {
    if (!selectedClient) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this communication record?"
    );

    if (!confirmed) return;

    setCommunicationError("");
    setCommunicationSuccess("");

    const { error } = await supabase
      .from("communication_logs")
      .delete()
      .eq("id", communicationId);

    if (error) {
      setCommunicationError(error.message);
    } else {
      setCommunicationSuccess("Communication record deleted.");
      await loadClientDetails(selectedClient.id);
    }
  }

  const filteredClients = clients.filter((client) => {
    const term = searchTerm.toLowerCase().trim();

    const matchesSearch =
      !term ||
      [client.client_name, client.company_name, client.email, client.phone].some(
        (value) => value?.toLowerCase().includes(term)
      );

    const matchesStatus =
      statusFilter === "all" || client.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const activeCount = clients.filter((client) => client.status === "active").length;
  const inactiveCount = clients.filter((client) => client.status === "inactive").length;

  const totalInvoiced = documents
    .filter((document) => document.document_type === "invoice")
    .reduce((sum, document) => sum + Number(document.total || 0), 0);

  const totalPaid = payments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const outstanding = Math.max(0, totalInvoiced - totalPaid);

  const quoteCount = documents.filter(
    (document) => document.document_type === "quote"
  ).length;

  const invoiceCount = documents.filter(
    (document) => document.document_type === "invoice"
  ).length;

  const activeServices = clientServices.filter(
    (service) => service.status === "active"
  );

  function openClient(client: Client) {
    setSelectedClientId(client.id);
    setActiveTab("overview");
    setErrorMessage("");
    setSuccessMessage("");
    setCommunicationError("");
    setCommunicationSuccess("");
    setCommunicationForm({
      ...emptyCommunicationForm,
      communication_date: getLocalDateTimeValue(),
    });
  }

  function tabButton(tab: Tab, label: string, count?: number) {
    return (
      <button
        key={tab}
        type="button"
        className={activeTab === tab ? "primary-button" : "secondary-button"}
        onClick={() => setActiveTab(tab)}
        style={{ whiteSpace: "nowrap" }}
      >
        {label}
        {count !== undefined && (
          <span style={{ marginLeft: 7, opacity: 0.8 }}>{count}</span>
        )}
      </button>
    );
  }

  return (
    <CrmShell>
      <main className="content">
        {selectedClient ? (
          <>
            <div className="welcome-row">
              <div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setSelectedClientId(null)}
                  style={{ marginBottom: 12 }}
                >
                  <ArrowLeft size={16} />
                  Back to clients
                </button>

                <div className="eyebrow">CLIENT MANAGEMENT</div>
                <h1>{selectedClient.client_name}</h1>
                <p className="subheading">
                  {selectedClient.company_name || "Individual client"} ·{" "}
                  {selectedClient.status === "inactive" ? "Inactive" : "Active"}
                </p>
              </div>

              <div className="action-buttons" style={{ flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => openEditClient(selectedClient)}
                >
                  <Edit2 size={16} />
                  Edit client
                </button>

                <Link
                  href="/invoices"
                  className="primary-button"
                  style={{ textDecoration: "none" }}
                >
                  <FileText size={16} />
                  Open billing tracker
                </Link>
              </div>
            </div>

            {detailError && (
              <div className="client-message client-error" role="alert">
                {detailError}
              </div>
            )}

            {detailLoading ? (
              <section className="panel" style={{ padding: 24 }}>
                Loading client records...
              </section>
            ) : (
              <>
                <section className="metrics-grid" style={{ marginBottom: 22 }}>
                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Active services</span>
                      <div className="metric-icon blue">
                        <BriefcaseBusiness size={19} />
                      </div>
                    </div>
                    <div className="metric-value">{activeServices.length}</div>
                    <div className="metric-note">Services currently provided</div>
                  </div>

                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Quotes</span>
                      <div className="metric-icon violet">
                        <FileText size={19} />
                      </div>
                    </div>
                    <div className="metric-value">{quoteCount}</div>
                    <div className="metric-note">Recorded quote references</div>
                  </div>

                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Total invoiced</span>
                      <div className="metric-icon teal">
                        <Wallet size={19} />
                      </div>
                    </div>
                    <div className="metric-value">{money(totalInvoiced)}</div>
                    <div className="metric-note">{invoiceCount} recorded invoices</div>
                  </div>

                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Outstanding</span>
                      <div className="metric-icon amber">
                        <Wallet size={19} />
                      </div>
                    </div>
                    <div className="metric-value">{money(outstanding)}</div>
                    <div className="metric-note">
                      Invoiced amount less recorded payments
                    </div>
                  </div>
                </section>

                <div
                  className="action-buttons"
                  style={{ flexWrap: "wrap", marginBottom: 20, gap: 8 }}
                >
                  {tabButton("overview", "Overview")}
                  {tabButton("services", "Services", clientServices.length)}
                  {tabButton("documents", "Quotes & invoices", documents.length)}
                  {tabButton("payments", "Payments", payments.length)}
                  {tabButton("projects", "Projects", projects.length)}
                  {tabButton(
                    "communications",
                    "Communication",
                    communications.length
                  )}
                  {tabButton("onboarding", "Onboarding")}
                </div>

                {activeTab === "overview" && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                      gap: 20,
                    }}
                  >
                    <section className="panel" style={{ padding: 22 }}>
                      <div className="panel-heading">
                        <div>
                          <h2>Contact details</h2>
                          <p>Information saved for this client.</p>
                        </div>
                      </div>

                      <div style={{ display: "grid", gap: 16 }}>
                        <div>
                          <div className="eyebrow">CLIENT / CONTACT</div>
                          <div style={{ fontWeight: 600 }}>
                            {selectedClient.client_name}
                          </div>
                        </div>

                        {selectedClient.company_name && (
                          <div>
                            <div className="eyebrow">COMPANY</div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <Building2 size={16} />
                              {selectedClient.company_name}
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="eyebrow">EMAIL</div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <Mail size={16} />
                            {selectedClient.email || "Not provided"}
                          </div>
                        </div>

                        <div>
                          <div className="eyebrow">PHONE</div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <Phone size={16} />
                            {selectedClient.phone || "Not provided"}
                          </div>
                        </div>

                        <div>
                          <div className="eyebrow">BILLING ADDRESS</div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <MapPin size={16} />
                            {selectedClient.billing_address || "Not provided"}
                          </div>
                        </div>

                        <div>
                          <div className="eyebrow">CLIENT SINCE</div>
                          {dateLabel(selectedClient.created_at)}
                        </div>

                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => openEditClient(selectedClient)}
                        >
                          <Edit2 size={16} />
                          Edit contact details and notes
                        </button>
                      </div>
                    </section>

                    <section className="panel" style={{ padding: 22 }}>
                      <div className="panel-heading">
                        <div>
                          <h2>Financial summary</h2>
                          <p>Based on the records stored in this CRM.</p>
                        </div>
                      </div>

                      <div style={{ display: "grid", gap: 16 }}>
                        <div>
                          <div className="eyebrow">TOTAL INVOICED</div>
                          <div className="metric-value">{money(totalInvoiced)}</div>
                        </div>
                        <div>
                          <div className="eyebrow">PAYMENTS RECORDED</div>
                          <div className="metric-value">{money(totalPaid)}</div>
                        </div>
                        <div>
                          <div className="eyebrow">OUTSTANDING BALANCE</div>
                          <div
                            className="metric-value"
                            style={{
                              color: outstanding > 0 ? "#b45309" : "#15803d",
                            }}
                          >
                            {money(outstanding)}
                          </div>
                        </div>
                        <p className="metric-note">
                          These figures depend on invoices and payments being
                          recorded correctly. Quotes are excluded from invoiced
                          totals.
                        </p>
                        <Link
                          href="/invoices"
                          className="primary-button"
                          style={{ textDecoration: "none" }}
                        >
                          Manage services and billing
                        </Link>
                      </div>
                    </section>

                    <section className="panel" style={{ padding: 22 }}>
                      <div className="panel-heading">
                        <div>
                          <h2>Client notes</h2>
                          <p>Internal information about this client.</p>
                        </div>
                      </div>
                      <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
                        {selectedClient.notes || "No client notes have been added yet."}
                      </p>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => openEditClient(selectedClient)}
                      >
                        <Edit2 size={16} />
                        Edit notes
                      </button>
                    </section>

                    <section className="panel" style={{ padding: 22 }}>
                      <div className="panel-heading">
                        <div>
                          <h2>Recent activity</h2>
                          <p>A quick look at this client's records.</p>
                        </div>
                      </div>
                      <div style={{ display: "grid", gap: 14 }}>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveTab("services")}
                          style={{ justifyContent: "space-between" }}
                        >
                          Services <strong>{clientServices.length}</strong>
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveTab("documents")}
                          style={{ justifyContent: "space-between" }}
                        >
                          Quotes and invoices <strong>{documents.length}</strong>
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveTab("payments")}
                          style={{ justifyContent: "space-between" }}
                        >
                          Payments <strong>{payments.length}</strong>
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveTab("projects")}
                          style={{ justifyContent: "space-between" }}
                        >
                          Projects <strong>{projects.length}</strong>
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveTab("communications")}
                          style={{ justifyContent: "space-between" }}
                        >
                          Communication history{" "}
                          <strong>{communications.length}</strong>
                        </button>
                      </div>
                    </section>
                  </div>
                )}

                {activeTab === "services" && (
                  <section className="panel" style={{ padding: 22 }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Services for {selectedClient.client_name}</h2>
                        <p>
                          Client-specific services and agreed rates, separate
                          from your standard catalogue prices.
                        </p>
                      </div>
                      <Link
                        href="/invoices"
                        className="primary-button"
                        style={{ textDecoration: "none" }}
                      >
                        Manage services
                      </Link>
                    </div>

                    {clientServices.length === 0 ? (
                      <div className="client-empty-state">
                        <BriefcaseBusiness size={25} />
                        <h3>No services recorded</h3>
                        <p>
                          Add the services this client receives in the billing
                          tracker.
                        </p>
                        <Link
                          href="/invoices"
                          className="primary-button"
                          style={{ textDecoration: "none" }}
                        >
                          Open billing tracker
                        </Link>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                          <thead>
                            <tr>
                              <th style={thStyle}>Service</th>
                              <th style={thStyle}>Agreed rate</th>
                              <th style={thStyle}>Frequency</th>
                              <th style={thStyle}>Status</th>
                              <th style={thStyle}>Start date</th>
                              <th style={thStyle}>End date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientServices.map((service) => (
                              <tr key={service.id}>
                                <td style={tdStyle}>
                                  <strong>{service.service_name}</strong>
                                  {service.description && (
                                    <div className="metric-note">
                                      {service.description}
                                    </div>
                                  )}
                                  {service.notes && (
                                    <div className="metric-note">
                                      Notes: {service.notes}
                                    </div>
                                  )}
                                </td>
                                <td style={tdStyle}>{money(service.agreed_rate)}</td>
                                <td style={tdStyle}>{pretty(service.billing_frequency)}</td>
                                <td style={tdStyle}>{pretty(service.status)}</td>
                                <td style={tdStyle}>{dateLabel(service.start_date)}</td>
                                <td style={tdStyle}>{dateLabel(service.end_date)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                )}

                {activeTab === "documents" && (
                  <section className="panel" style={{ padding: 22 }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Quotes and invoices</h2>
                        <p>Document references and amounts recorded for this client.</p>
                      </div>
                      <Link
                        href="/invoices"
                        className="primary-button"
                        style={{ textDecoration: "none" }}
                      >
                        Manage records
                      </Link>
                    </div>

                    {documents.length === 0 ? (
                      <div className="client-empty-state">
                        <FileText size={25} />
                        <h3>No quotes or invoices recorded</h3>
                        <p>
                          Add the reference, status and amount in your billing
                          tracker when you create a document in your separate
                          invoicing app.
                        </p>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                          <thead>
                            <tr>
                              <th style={thStyle}>Type / reference</th>
                              <th style={thStyle}>Title</th>
                              <th style={thStyle}>Issue date</th>
                              <th style={thStyle}>Due date</th>
                              <th style={thStyle}>Status</th>
                              <th style={thStyle}>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {documents.map((document) => (
                              <tr key={document.id}>
                                <td style={tdStyle}>
                                  <strong>{document.document_number}</strong>
                                  <div className="metric-note">
                                    {pretty(document.document_type)}
                                  </div>
                                </td>
                                <td style={tdStyle}>{document.title || "—"}</td>
                                <td style={tdStyle}>{dateLabel(document.issue_date)}</td>
                                <td style={tdStyle}>{dateLabel(document.due_date)}</td>
                                <td style={tdStyle}>{pretty(document.status)}</td>
                                <td style={tdStyle}>
                                  <strong>{money(document.total)}</strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                )}

                {activeTab === "payments" && (
                  <section className="panel" style={{ padding: 22 }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Payment history</h2>
                        <p>Payments recorded against this client's account.</p>
                      </div>
                      <Link
                        href="/invoices"
                        className="primary-button"
                        style={{ textDecoration: "none" }}
                      >
                        Manage payments
                      </Link>
                    </div>

                    <div className="metrics-grid" style={{ marginBottom: 20 }}>
                      <div className="metric-card">
                        <div className="metric-note">Total payments recorded</div>
                        <div className="metric-value">{money(totalPaid)}</div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-note">Number of payments</div>
                        <div className="metric-value">{payments.length}</div>
                      </div>
                    </div>

                    {payments.length === 0 ? (
                      <div className="client-empty-state">
                        <Wallet size={25} />
                        <h3>No payments recorded</h3>
                        <p>
                          When this client pays you, record the payment in the
                          billing tracker.
                        </p>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                          <thead>
                            <tr>
                              <th style={thStyle}>Date</th>
                              <th style={thStyle}>Amount</th>
                              <th style={thStyle}>Method</th>
                              <th style={thStyle}>Reference</th>
                              <th style={thStyle}>Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {payments.map((payment) => (
                              <tr key={payment.id}>
                                <td style={tdStyle}>{dateLabel(payment.payment_date)}</td>
                                <td style={tdStyle}>
                                  <strong>{money(payment.amount)}</strong>
                                </td>
                                <td style={tdStyle}>{payment.payment_method || "—"}</td>
                                <td style={tdStyle}>{payment.payment_reference || "—"}</td>
                                <td style={tdStyle}>{payment.notes || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                )}

                {activeTab === "projects" && (
                  <section className="panel" style={{ padding: 22 }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Client projects</h2>
                        <p>
                          Projects associated with this client, including their
                          individual service line items.
                        </p>
                      </div>
                      <Link
                        href="/projects"
                        className="primary-button"
                        style={{ textDecoration: "none" }}
                      >
                        Open projects
                      </Link>
                    </div>

                    {projects.length === 0 ? (
                      <div className="client-empty-state">
                        <FolderKanban size={25} />
                        <h3>No projects linked</h3>
                        <p>
                          Create a project and associate it with this client on
                          the Projects page.
                        </p>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                          <thead>
                            <tr>
                              <th style={thStyle}>Project</th>
                              <th style={thStyle}>Status</th>
                              <th style={thStyle}>Start date</th>
                              <th style={thStyle}>Due date</th>
                              <th style={thStyle}>Services included</th>
                              <th style={thStyle}>Budget</th>
                            </tr>
                          </thead>
                          <tbody>
                            {projects.map((project) => {
                              const items = projectServices.filter(
                                (service) => service.project_id === project.id
                              );

                              return (
                                <tr key={project.id}>
                                  <td style={tdStyle}>
                                    <strong>{project.project_name}</strong>
                                    {project.description && (
                                      <div className="metric-note">
                                        {project.description}
                                      </div>
                                    )}
                                  </td>
                                  <td style={tdStyle}>{pretty(project.status)}</td>
                                  <td style={tdStyle}>{dateLabel(project.start_date)}</td>
                                  <td style={tdStyle}>{dateLabel(project.due_date)}</td>
                                  <td style={tdStyle}>
                                    {items.length === 0 ? (
                                      <span className="metric-note">
                                        No services added
                                      </span>
                                    ) : (
                                      <div
                                        style={{
                                          display: "grid",
                                          gap: 12,
                                          minWidth: 200,
                                        }}
                                      >
                                        {items.map((service) => (
                                          <div key={service.id}>
                                            <strong>{service.service_name}</strong>
                                            <div className="metric-note">
                                              {Number(service.quantity)} ×{" "}
                                              {money(service.unit_price)}
                                            </div>
                                            <div>
                                              Line total:{" "}
                                              <strong>{money(service.line_total)}</strong>
                                            </div>
                                            {service.description && (
                                              <div className="metric-note">
                                                {service.description}
                                              </div>
                                            )}
                                            {service.notes && (
                                              <div className="metric-note">
                                                Notes: {service.notes}
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </td>
                                  <td style={tdStyle}>
                                    {project.budget == null ? "—" : money(project.budget)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                )}

                {activeTab === "communications" && (
                  <section className="panel client-communications-panel" style={{ padding: 22 }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Communication history</h2>
                        <p>
                          Keep a record of conversations and follow-ups with{" "}
                          {selectedClient.client_name}.
                        </p>
                      </div>
                      <div className="client-communication-count">
                        <MessageSquare size={17} />
                        {communications.length}{" "}
                        {communications.length === 1 ? "record" : "records"}
                      </div>
                    </div>

                    <div className="client-communication-form-section">
                      <h3>Record a communication</h3>
                      <p>
                        Add a phone call, email, WhatsApp message, meeting or
                        another interaction.
                      </p>

                      <form onSubmit={saveCommunication}>
                        <div className="client-communication-form-grid">
                          <label>
                            Communication type *
                            <select
                              value={communicationForm.communication_type}
                              onChange={(event) =>
                                setCommunicationForm((previous) => ({
                                  ...previous,
                                  communication_type: event.target.value,
                                }))
                              }
                              required
                            >
                              {communicationTypes.map((type) => (
                                <option key={type.value} value={type.value}>
                                  {type.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label>
                            Date and time *
                            <input
                              type="datetime-local"
                              value={communicationForm.communication_date}
                              onChange={(event) =>
                                setCommunicationForm((previous) => ({
                                  ...previous,
                                  communication_date: event.target.value,
                                }))
                              }
                              required
                            />
                          </label>

                          <label>
                            Subject *
                            <input
                              value={communicationForm.subject}
                              onChange={(event) =>
                                setCommunicationForm((previous) => ({
                                  ...previous,
                                  subject: event.target.value,
                                }))
                              }
                              placeholder="e.g. Discussed monthly content plan"
                              required
                            />
                          </label>

                          <label>
                            Follow-up date
                            <input
                              type="date"
                              value={communicationForm.follow_up_date}
                              onChange={(event) =>
                                setCommunicationForm((previous) => ({
                                  ...previous,
                                  follow_up_date: event.target.value,
                                }))
                              }
                            />
                          </label>

                          <label className="client-communication-full">
                            Notes
                            <textarea
                              rows={4}
                              value={communicationForm.notes}
                              onChange={(event) =>
                                setCommunicationForm((previous) => ({
                                  ...previous,
                                  notes: event.target.value,
                                }))
                              }
                              placeholder="What was discussed? Were any decisions made or actions agreed?"
                            />
                          </label>
                        </div>

                        {communicationError && (
                          <div className="client-message client-error" role="alert">
                            {communicationError}
                          </div>
                        )}

                        {communicationSuccess && (
                          <div className="client-message client-success" role="status">
                            {communicationSuccess}
                          </div>
                        )}

                        <div className="client-communication-form-actions">
                          <button
                            type="submit"
                            className="primary-button"
                            disabled={savingCommunication}
                          >
                            <Plus size={16} />
                            {savingCommunication
                              ? "Saving..."
                              : "Save communication"}
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className="client-communication-history">
                      <div className="client-communication-history-heading">
                        <div>
                          <h3>Previous communications</h3>
                          <p>Most recent conversations appear first.</p>
                        </div>
                      </div>

                      {communications.length === 0 ? (
                        <div className="client-empty-state">
                          <MessageSquare size={27} />
                          <h3>No communication records yet</h3>
                          <p>
                            Your calls, emails, WhatsApp messages and meetings
                            will appear here once recorded.
                          </p>
                        </div>
                      ) : (
                        <div className="client-communication-list">
                          {communications.map((communication) => (
                            <article
                              key={communication.id}
                              className="client-communication-item"
                            >
                              <div className="client-communication-item-heading">
                                <div>
                                  <span className="client-communication-type">
                                    {communicationTypeLabel(
                                      communication.communication_type
                                    )}
                                  </span>
                                  <h4>{communication.subject}</h4>
                                  <span className="client-communication-date">
                                    {communicationDateLabel(
                                      communication.communication_date
                                    )}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  className="client-communication-delete"
                                  onClick={() =>
                                    void deleteCommunication(communication.id)
                                  }
                                  aria-label={`Delete communication: ${communication.subject}`}
                                  title="Delete communication"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>

                              {communication.notes && (
                                <p className="client-communication-notes">
                                  {communication.notes}
                                </p>
                              )}

                              {communication.follow_up_date && (
                                <div className="client-communication-follow-up">
                                  <strong>Follow-up:</strong>{" "}
                                  {dateLabel(communication.follow_up_date)}
                                </div>
                              )}
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}
                {activeTab === "onboarding" && (
  <ClientOnboarding clientId={selectedClient.id} />
)}
              </>
            )}
          </>
        ) : (
          <>
            <div className="welcome-row">
              <div>
                <div className="eyebrow">BUSINESS MANAGEMENT</div>
                <h1>Clients</h1>
                <p className="subheading">
                  Manage client details, services, projects and billing history.
                </p>
              </div>

              <button
                type="button"
                className="primary-button"
                onClick={openNewClientForm}
              >
                <Plus size={17} />
                Add client
              </button>
            </div>

            {errorMessage && (
              <div className="client-message client-error" role="alert">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="client-message client-success" role="status">
                {successMessage}
              </div>
            )}

            <section className="metrics-grid" style={{ marginBottom: 22 }}>
              <div className="metric-card">
                <div className="metric-top">
                  <span>Total clients</span>
                  <div className="metric-icon blue">
                    <Users size={19} />
                  </div>
                </div>
                <div className="metric-value">{clients.length}</div>
                <div className="metric-note">All saved client records</div>
              </div>

              <div className="metric-card">
                <div className="metric-top">
                  <span>Active clients</span>
                  <div className="metric-icon teal">
                    <Users size={19} />
                  </div>
                </div>
                <div className="metric-value">{activeCount}</div>
                <div className="metric-note">Currently active</div>
              </div>

              <div className="metric-card">
                <div className="metric-top">
                  <span>Inactive clients</span>
                  <div className="metric-icon amber">
                    <Users size={19} />
                  </div>
                </div>
                <div className="metric-value">{inactiveCount}</div>
                <div className="metric-note">Not currently active</div>
              </div>
            </section>

            <section className="panel" style={{ padding: 22 }}>
              <div className="panel-heading">
                <div>
                  <h2>Your clients</h2>
                  <p>Search your records or filter by client status.</p>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 12,
                  marginBottom: 20,
                }}
              >
                <label style={{ display: "grid", gap: 6 }}>
                  <span className="eyebrow">SEARCH CLIENTS</span>
                  <div style={{ position: "relative" }}>
                    <Search
                      size={17}
                      style={{
                        position: "absolute",
                        left: 12,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--muted, #7b8799)",
                      }}
                    />
                    <input
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Name, company, email or phone"
                      style={{ width: "100%", paddingLeft: 38 }}
                    />
                  </div>
                </label>

                <label style={{ display: "grid", gap: 6 }}>
                  <span className="eyebrow">CLIENT STATUS</span>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="all">All clients</option>
                    <option value="active">Active only</option>
                    <option value="inactive">Inactive only</option>
                  </select>
                </label>
              </div>

              {loading ? (
                <div className="client-empty-state">Loading clients...</div>
              ) : clients.length === 0 ? (
                <div className="client-empty-state">
                  <Users size={28} />
                  <h3>No clients yet</h3>
                  <p>Add your first client to start tracking their services and projects.</p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={openNewClientForm}
                  >
                    <Plus size={17} />
                    Add your first client
                  </button>
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="client-empty-state">
                  <Search size={25} />
                  <h3>No matching clients</h3>
                  <p>Try changing the search term or status filter.</p>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("all");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Client</th>
                        <th style={thStyle}>Contact details</th>
                        <th style={thStyle}>Status</th>
                        <th style={thStyle}>Added</th>
                        <th style={thStyle}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredClients.map((client) => (
                        <tr key={client.id}>
                          <td style={tdStyle}>
                            <button
                              type="button"
                              onClick={() => openClient(client)}
                              style={{
                                padding: 0,
                                border: 0,
                                background: "transparent",
                                color: "var(--blue, #3867e8)",
                                fontWeight: 700,
                                cursor: "pointer",
                                textAlign: "left",
                              }}
                            >
                              {client.client_name}
                            </button>
                            {client.company_name && (
                              <div className="metric-note">{client.company_name}</div>
                            )}
                          </td>
                          <td style={tdStyle}>
                            {client.email && (
                              <div style={{ marginBottom: 4 }}>{client.email}</div>
                            )}
                            {client.phone && (
                              <div className="metric-note">{client.phone}</div>
                            )}
                            {!client.email && !client.phone && "—"}
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "4px 9px",
                                borderRadius: 20,
                                fontSize: 12,
                                background:
                                  client.status === "inactive" ? "#f1f3f5" : "#e5f7ed",
                                color:
                                  client.status === "inactive" ? "#5d6673" : "#167447",
                              }}
                            >
                              {pretty(client.status)}
                            </span>
                          </td>
                          <td style={tdStyle}>{dateLabel(client.created_at)}</td>
                          <td style={tdStyle}>
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 8,
                              }}
                            >
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => openClient(client)}
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => openEditClient(client)}
                                aria-label={`Edit ${client.client_name}`}
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => void deleteClient(client)}
                                aria-label={`Delete ${client.client_name}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {!loading && filteredClients.length > 0 && (
                <p className="metric-note" style={{ marginTop: 16 }}>
                  Showing {filteredClients.length} of {clients.length} clients.
                </p>
              )}
            </section>
          </>
        )}
      </main>

      {showForm && (
        <div
          className="client-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setShowForm(false);
            }
          }}
        >
          <section
            className="client-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="client-form-title"
          >
            <div className="client-modal-heading">
              <div>
                <h2 id="client-form-title">
                  {editingId ? "Edit client" : "Add a client"}
                </h2>
                <p>
                  {editingId
                    ? "Update this client's information."
                    : "Enter the details you have available."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveClient}>
              <div className="client-form-grid">
                <label>
                  Client name *
                  <input
                    required
                    value={form.client_name}
                    onChange={(event) =>
                      updateForm("client_name", event.target.value)
                    }
                    placeholder="e.g. Sarah Smith"
                  />
                </label>

                <label>
                  Company name
                  <input
                    value={form.company_name}
                    onChange={(event) =>
                      updateForm("company_name", event.target.value)
                    }
                    placeholder="Business name, if applicable"
                  />
                </label>

                <label>
                  Email address
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      updateForm("email", event.target.value)
                    }
                    placeholder="name@example.com"
                  />
                </label>

                <label>
                  Phone number
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      updateForm("phone", event.target.value)
                    }
                    placeholder="Contact number"
                  />
                </label>

                <label className="client-form-full">
                  Billing address
                  <textarea
                    rows={2}
                    value={form.billing_address}
                    onChange={(event) =>
                      updateForm("billing_address", event.target.value)
                    }
                    placeholder="Street, town, province and postal code"
                  />
                </label>

                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateForm("status", event.target.value as ClientForm["status"])
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>

                <label className="client-form-full">
                  Notes
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(event) => updateForm("notes", event.target.value)}
                    placeholder="Optional notes about this client"
                  />
                </label>
              </div>

              {errorMessage && (
                <p className="client-form-error" role="alert">
                  {errorMessage}
                </p>
              )}

              <div className="client-form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save changes"
                      : "Add client"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </CrmShell>
  );
}
