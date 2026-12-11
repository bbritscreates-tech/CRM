"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
  email: string | null;
};

type Service = {
  id: string;
  service_name: string;
  category: string;
  price: number;
  billing_type: string;
};

type ClientService = {
  id: string;
  client_id: string;
  service_id: string | null;
  service_name: string;
  description: string | null;
  agreed_rate: number;
  billing_frequency: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  notes: string | null;
};

type Document = {
  id: string;
  client_id: string | null;
  document_type: "quote" | "invoice";
  document_number: string;
  title: string;
  issue_date: string;
  due_date: string | null;
  status: string;
  client_name: string;
  subtotal: number;
  vat_rate: number;
  vat_amount: number;
  total: number;
  notes: string | null;
};

type DocumentItem = {
  id?: string;
  invoice_id?: string;
  service_id: string | null;
  client_service_id: string | null;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
};

type DocumentItemDraft = {
  key: string;
  service_id: string;
  client_service_id: string;
  item_name: string;
  description: string;
  quantity: string;
  unit_price: string;
};

type Payment = {
  id: string;
  invoice_id: string | null;
  client_id: string;
  payment_date: string;
  amount: number;
  payment_method: string | null;
  payment_reference: string | null;
  notes: string | null;
};

type Tab = "overview" | "services" | "documents" | "payments";

const FREQUENCIES = [
  "once",
  "weekly",
  "monthly",
  "quarterly",
  "annually",
  "custom",
];

const SERVICE_STATUSES = ["active", "paused", "cancelled", "completed"];

const DOCUMENT_STATUSES = [
  "draft",
  "sent",
  "accepted",
  "rejected",
  "paid",
  "partially_paid",
  "overdue",
  "cancelled",
];

const money = (value: number) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(Number(value) || 0);

const dateLabel = (value: string | null) => {
  if (!value) return "—";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-ZA");
};

const today = () => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

const frequencyLabel = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

const displayStatus = (value: string) =>
  value.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());

export default function InvoicesPage() {
  const supabase = useMemo(() => createClient(), []);

  const [clients, setClients] = useState<Client[]>([]);
  const [catalogue, setCatalogue] = useState<Service[]>([]);
  const [services, setServices] = useState<ClientService[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [documentItems, setDocumentItems] = useState<DocumentItem[]>([]);
  const [itemDrafts, setItemDrafts] = useState<DocumentItemDraft[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [serviceModal, setServiceModal] = useState(false);
  const [documentModal, setDocumentModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);

  const [editingService, setEditingService] = useState<ClientService | null>(null);
  const [editingDocument, setEditingDocument] = useState<Document | null>(null);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);

  const [serviceForm, setServiceForm] = useState({
    client_id: "",
    service_id: "",
    service_name: "",
    description: "",
    agreed_rate: "0",
    billing_frequency: "monthly",
    start_date: today(),
    end_date: "",
    status: "active",
    notes: "",
  });

  const [documentForm, setDocumentForm] = useState({
    client_id: "",
    document_type: "quote" as "quote" | "invoice",
    document_number: "",
    title: "",
    issue_date: today(),
    due_date: "",
    status: "draft",
    client_name: "",
    subtotal: "0",
    vat_rate: "15",
    notes: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    client_id: "",
    invoice_id: "",
    payment_date: today(),
    amount: "",
    payment_method: "EFT",
    payment_reference: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const results = await Promise.all([
      supabase.from("clients")
        .select("id, client_name, company_name, email")
        .order("client_name"),
      supabase.from("services")
        .select("id, service_name, category, price, billing_type")
        .eq("active", true)
        .order("service_name"),
      supabase.from("client_services")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("invoices")
        .select("*")
        .order("issue_date", { ascending: false }),
      supabase.from("document_items")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase.from("payments")
        .select("*")
        .order("payment_date", { ascending: false }),
    ]);

    const errors = results
      .map((result) => result.error?.message)
      .filter(Boolean);

    if (errors.length) setError(errors.join(" | "));

    setClients((results[0].data ?? []) as Client[]);
    setCatalogue((results[1].data ?? []) as Service[]);
    setServices((results[2].data ?? []) as ClientService[]);
    setDocuments((results[3].data ?? []) as Document[]);
    setDocumentItems((results[4].data ?? []) as DocumentItem[]);
    setPayments((results[5].data ?? []) as Payment[]);

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const clientName = (clientId: string | null) => {
    if (!clientId) return "Unlinked client";
    const client = clients.find((item) => item.id === clientId);
    return client
      ? client.company_name || client.client_name
      : "Unknown client";
  };

  const invoicePaid = (document: Document) =>
    payments
      .filter((payment) => payment.invoice_id === document.id)
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const invoiceBalance = (document: Document) =>
    Math.max(0, Number(document.total || 0) - invoicePaid(document));

  const financials = useMemo(() => {
    const activeMonthlyValue = services
      .filter((service) => service.status === "active")
      .reduce((sum, service) => {
        const rate = Number(service.agreed_rate || 0);
        if (service.billing_frequency === "monthly") return sum + rate;
        if (service.billing_frequency === "weekly") return sum + rate * 52 / 12;
        if (service.billing_frequency === "quarterly") return sum + rate / 3;
        if (service.billing_frequency === "annually") return sum + rate / 12;
        return sum;
      }, 0);

    const invoiceDocuments = documents.filter(
      (document) => document.document_type === "invoice"
    );

    const invoiced = invoiceDocuments.reduce(
      (sum, document) => sum + Number(document.total || 0), 0
    );

    const received = payments.reduce(
      (sum, payment) => sum + Number(payment.amount || 0), 0
    );

    const outstanding = invoiceDocuments.reduce(
      (sum, document) => sum + invoiceBalance(document), 0
    );

    return {
      activeMonthlyValue,
      invoiced,
      received,
      outstanding,
      activeServices: services.filter((service) => service.status === "active").length,
      pendingQuotes: documents.filter(
        (document) =>
          document.document_type === "quote" &&
          ["draft", "sent"].includes(document.status)
      ).length,
    };
  }, [services, documents, payments]);

  const filteredServices = services.filter((service) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      service.service_name.toLowerCase().includes(term) ||
      clientName(service.client_id).toLowerCase().includes(term);

    return matchesSearch &&
      (statusFilter === "all" || service.status === statusFilter);
  });

  const filteredDocuments = documents.filter((document) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      document.document_number.toLowerCase().includes(term) ||
      document.title.toLowerCase().includes(term) ||
      document.client_name.toLowerCase().includes(term);

    return matchesSearch &&
      (statusFilter === "all" || document.status === statusFilter);
  });

  const filteredPayments = payments.filter((payment) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      clientName(payment.client_id).toLowerCase().includes(term) ||
      (payment.payment_reference || "").toLowerCase().includes(term);

    return matchesSearch;
  });

  const resetNotices = () => {
    setError("");
    setMessage("");
  };

  const saveService = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    resetNotices();

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const payload = {
      owner_id: authData.user.id,
      client_id: serviceForm.client_id,
      service_id: serviceForm.service_id || null,
      service_name: serviceForm.service_name.trim(),
      description: serviceForm.description.trim() || null,
      agreed_rate: Number(serviceForm.agreed_rate),
      billing_frequency: serviceForm.billing_frequency,
      start_date: serviceForm.start_date || null,
      end_date: serviceForm.end_date || null,
      status: serviceForm.status,
      notes: serviceForm.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingService
      ? await supabase.from("client_services").update(payload).eq("id", editingService.id)
      : await supabase.from("client_services").insert(payload);

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setServiceModal(false);
    setEditingService(null);
    setMessage("Client service saved successfully.");
    setSaving(false);
    await loadData();
  };

  const draftLineTotal = (item: DocumentItemDraft) =>
    Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.unit_price) || 0);

  const itemSubtotal = itemDrafts.reduce((sum, item) => sum + draftLineTotal(item), 0);
  const effectiveSubtotal = itemDrafts.length > 0
    ? Math.round(itemSubtotal * 100) / 100
    : Math.max(0, Number(documentForm.subtotal) || 0);

  const addCustomItem = () => setItemDrafts((current) => [...current, {
    key: `${Date.now()}-${Math.random()}`,
    service_id: "",
    client_service_id: "",
    item_name: "",
    description: "",
    quantity: "1",
    unit_price: "0",
  }]);

  const addCatalogueItem = (serviceId: string) => {
    const service = catalogue.find((item) => item.id === serviceId);
    if (!service) return;
    setItemDrafts((current) => [...current, {
      key: `${Date.now()}-${Math.random()}`,
      service_id: service.id,
      client_service_id: "",
      item_name: service.service_name,
      description: "",
      quantity: "1",
      unit_price: String(service.price ?? 0),
    }]);
  };

  const addClientServiceItem = (clientServiceId: string) => {
    const service = services.find((item) => item.id === clientServiceId);
    if (!service) return;
    setItemDrafts((current) => [...current, {
      key: `${Date.now()}-${Math.random()}`,
      service_id: service.service_id || "",
      client_service_id: service.id,
      item_name: service.service_name,
      description: service.description || "",
      quantity: "1",
      unit_price: String(service.agreed_rate ?? 0),
    }]);
  };

  const updateItemDraft = (key: string, field: keyof Omit<DocumentItemDraft, "key">, value: string) => {
    setItemDrafts((current) => current.map((item) => item.key === key ? { ...item, [field]: value } : item));
  };

  const saveDocument = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    resetNotices();

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const client = clients.find((item) => item.id === documentForm.client_id);
    if (itemDrafts.some((item) => !item.item_name.trim() || Number(item.quantity) <= 0 || Number(item.unit_price) < 0)) {
      setError("Each document item needs a name, a quantity greater than zero, and a non-negative price.");
      setSaving(false);
      return;
    }

    const subtotal = effectiveSubtotal;
    const vatRate = Math.min(100, Math.max(0, Number(documentForm.vat_rate) || 0));
    const vatAmount = Math.round(subtotal * vatRate) / 100;

    const payload = {
      owner_id: authData.user.id,
      client_id: documentForm.client_id || null,
      document_type: documentForm.document_type,
      document_number: documentForm.document_number.trim(),
      title: documentForm.title.trim(),
      issue_date: documentForm.issue_date,
      due_date: documentForm.due_date || null,
      status: documentForm.status,
      client_name: documentForm.client_name.trim() ||
        (client ? client.company_name || client.client_name : ""),
      client_email: client?.email || null,
      subtotal,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      total: subtotal + vatAmount,
      notes: documentForm.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingDocument
      ? await supabase.from("invoices").update(payload).eq("id", editingDocument.id).select("id").single()
      : await supabase.from("invoices").insert(payload).select("id").single();

    if (result.error || !result.data?.id) {
      setError(result.error?.message || "Could not save the document record.");
      setSaving(false);
      return;
    }

    const documentId = result.data.id as string;
    const { error: clearItemsError } = await supabase.from("document_items").delete().eq("invoice_id", documentId);
    if (clearItemsError) {
      setError(`Document saved, but its item list could not be updated: ${clearItemsError.message}`);
      setSaving(false);
      await loadData();
      return;
    }

    if (itemDrafts.length > 0) {
      const itemPayload = itemDrafts.map((item) => {
        const quantity = Math.max(0, Number(item.quantity) || 0);
        const unitPrice = Math.max(0, Number(item.unit_price) || 0);
        return {
          owner_id: authData.user!.id,
          invoice_id: documentId,
          service_id: item.service_id || null,
          client_service_id: item.client_service_id || null,
          item_name: item.item_name.trim(),
          description: item.description.trim() || null,
          quantity,
          unit_price: unitPrice,
          line_total: Math.round(quantity * unitPrice * 100) / 100,
          updated_at: new Date().toISOString(),
        };
      });
      const { error: itemError } = await supabase.from("document_items").insert(itemPayload);
      if (itemError) {
        setError(`Document saved, but its items could not be saved: ${itemError.message}`);
        setSaving(false);
        await loadData();
        return;
      }
    }

    setItemDrafts([]);
    setDocumentModal(false);
    setEditingDocument(null);
    setMessage("Quote/invoice record saved successfully.");
    setSaving(false);
    await loadData();
  };

  const savePayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    resetNotices();

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const selectedDocument = documents.find(
      (document) => document.id === paymentForm.invoice_id
    );

    const payload = {
      owner_id: authData.user.id,
      client_id: paymentForm.client_id,
      invoice_id: paymentForm.invoice_id || null,
      payment_date: paymentForm.payment_date,
      amount: Number(paymentForm.amount),
      payment_method: paymentForm.payment_method.trim() || null,
      payment_reference: paymentForm.payment_reference.trim() || null,
      notes: paymentForm.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    if (selectedDocument && selectedDocument.document_type !== "invoice") {
      setError("Payments can only be linked to invoices, not quotes.");
      setSaving(false);
      return;
    }

    const result = editingPayment
      ? await supabase.from("payments").update(payload).eq("id", editingPayment.id)
      : await supabase.from("payments").insert(payload);

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    if (selectedDocument) {
      const newPaid = payments
        .filter((payment) =>
          payment.invoice_id === selectedDocument.id &&
          payment.id !== editingPayment?.id
        )
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
        + Number(paymentForm.amount);

      const total = Number(selectedDocument.total || 0);
      const newStatus =
        newPaid >= total ? "paid" : newPaid > 0 ? "partially_paid" : selectedDocument.status;

      await supabase
        .from("invoices")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", selectedDocument.id);
    }

    setPaymentModal(false);
    setEditingPayment(null);
    setMessage("Payment saved successfully.");
    setSaving(false);
    await loadData();
  };

  const deleteRecord = async (
    table: "client_services" | "invoices" | "payments",
    id: string,
    label: string
  ) => {
    if (!window.confirm(`Delete this ${label}? This cannot be undone.`)) return;
    resetNotices();

    const { error: deleteError } = await supabase.from(table).delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage(`${label.charAt(0).toUpperCase()}${label.slice(1)} deleted.`);
    await loadData();
  };

  const openNewService = () => {
    setEditingService(null);
    setServiceForm({
      client_id: "",
      service_id: "",
      service_name: "",
      description: "",
      agreed_rate: "0",
      billing_frequency: "monthly",
      start_date: today(),
      end_date: "",
      status: "active",
      notes: "",
    });
    resetNotices();
    setServiceModal(true);
  };

  const openEditService = (service: ClientService) => {
    setEditingService(service);
    setServiceForm({
      client_id: service.client_id,
      service_id: service.service_id || "",
      service_name: service.service_name,
      description: service.description || "",
      agreed_rate: String(service.agreed_rate),
      billing_frequency: service.billing_frequency,
      start_date: service.start_date || "",
      end_date: service.end_date || "",
      status: service.status,
      notes: service.notes || "",
    });
    resetNotices();
    setServiceModal(true);
  };

  const openNewDocument = () => {
    setEditingDocument(null);
    setItemDrafts([]);
    setDocumentForm({
      client_id: "",
      document_type: "quote",
      document_number: "",
      title: "",
      issue_date: today(),
      due_date: "",
      status: "draft",
      client_name: "",
      subtotal: "0",
      vat_rate: "15",
      notes: "",
    });
    resetNotices();
    setDocumentModal(true);
  };

  const openEditDocument = (document: Document) => {
    setEditingDocument(document);
    setItemDrafts(documentItems.filter((item) => item.invoice_id === document.id).map((item, index) => ({
      key: item.id || `${document.id}-${index}`,
      service_id: item.service_id || "",
      client_service_id: item.client_service_id || "",
      item_name: item.item_name,
      description: item.description || "",
      quantity: String(item.quantity ?? 1),
      unit_price: String(item.unit_price ?? 0),
    })));
    setDocumentForm({
      client_id: document.client_id || "",
      document_type: document.document_type,
      document_number: document.document_number,
      title: document.title,
      issue_date: document.issue_date || today(),
      due_date: document.due_date || "",
      status: document.status,
      client_name: document.client_name,
      subtotal: String(document.subtotal ?? 0),
      vat_rate: String(document.vat_rate ?? 15),
      notes: document.notes || "",
    });
    resetNotices();
    setDocumentModal(true);
  };

  const openNewPayment = () => {
    setEditingPayment(null);
    setPaymentForm({
      client_id: "",
      invoice_id: "",
      payment_date: today(),
      amount: "",
      payment_method: "EFT",
      payment_reference: "",
      notes: "",
    });
    resetNotices();
    setPaymentModal(true);
  };

  const openEditPayment = (payment: Payment) => {
    setEditingPayment(payment);
    setPaymentForm({
      client_id: payment.client_id,
      invoice_id: payment.invoice_id || "",
      payment_date: payment.payment_date,
      amount: String(payment.amount),
      payment_method: payment.payment_method || "EFT",
      payment_reference: payment.payment_reference || "",
      notes: payment.notes || "",
    });
    resetNotices();
    setPaymentModal(true);
  };

  const selectedService = catalogue.find((item) => item.id === serviceForm.service_id);
  const serviceVatAmount = Math.round(
    effectiveSubtotal *
    Math.max(0, Number(documentForm.vat_rate) || 0)
  ) / 100;

  return (
    <CrmShell>
      <div className="content contacts-page">
        <div className="page-header">
          <div>
            <h1>Client Services &amp; Billing</h1>
            <p>Track client agreements, quotes, invoices and payments in one place.</p>
          </div>
        </div>

        {error && <div className="settings-alert">{error}</div>}
        {message && <div className="settings-alert">{message}</div>}

        <div className="stats-grid">
          <div className="stat-card">
            <span>Active services</span>
            <strong>{financials.activeServices}</strong>
          </div>
          <div className="stat-card">
            <span>Monthly recurring value</span>
            <strong>{money(financials.activeMonthlyValue)}</strong>
          </div>
          <div className="stat-card">
            <span>Total invoiced</span>
            <strong>{money(financials.invoiced)}</strong>
          </div>
          <div className="stat-card">
            <span>Payments recorded</span>
            <strong>{money(financials.received)}</strong>
          </div>
          <div className="stat-card">
            <span>Outstanding balance</span>
            <strong>{money(financials.outstanding)}</strong>
          </div>
          <div className="stat-card">
            <span>Quotes awaiting decision</span>
            <strong>{financials.pendingQuotes}</strong>
          </div>
        </div>

        <div className="contacts-panel">
          <div className="contacts-toolbar">
            <div className="action-buttons" style={{ flexWrap: "wrap" }}>
              {([
                ["overview", "Overview"],
                ["services", "Client services"],
                ["documents", "Quotes & invoices"],
                ["payments", "Payments"],
              ] as [Tab, string][]).map(([value, label]) => (
                <button
                  key={value}
                  className={tab === value ? "primary-button" : "secondary-button"}
                  onClick={() => {
                    setTab(value);
                    setSearch("");
                    setStatusFilter("all");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {tab !== "overview" && (
            <div className="contacts-toolbar">
              <input
                className="search-input"
                placeholder="Search records..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {tab !== "payments" && (
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="all">All statuses</option>
                  {(tab === "services" ? SERVICE_STATUSES : DOCUMENT_STATUSES).map((status) => (
                    <option key={status} value={status}>{displayStatus(status)}</option>
                  ))}
                </select>
              )}
              <button
                className="primary-button"
                onClick={() => {
                  if (tab === "services") openNewService();
                  if (tab === "documents") openNewDocument();
                  if (tab === "payments") openNewPayment();
                }}
              >
                + Add {tab === "services" ? "service" : tab === "documents" ? "document" : "payment"}
              </button>
            </div>
          )}

          {loading ? (
            <div className="empty-state">Loading client and billing records...</div>
          ) : tab === "overview" ? (
            <div className="table-wrapper">
              <h3>Client financial summary</h3>
              {clients.length === 0 ? (
                <div className="empty-state">Add clients first to start tracking their services.</div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Active services</th>
                      <th>Recurring monthly value</th>
                      <th>Invoiced</th>
                      <th>Paid</th>
                      <th>Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((client) => {
                      const clientServices = services.filter(
                        (service) => service.client_id === client.id && service.status === "active"
                      );
                      const monthly = clientServices.reduce((sum, service) => {
                        const rate = Number(service.agreed_rate || 0);
                        if (service.billing_frequency === "monthly") return sum + rate;
                        if (service.billing_frequency === "weekly") return sum + rate * 52 / 12;
                        if (service.billing_frequency === "quarterly") return sum + rate / 3;
                        if (service.billing_frequency === "annually") return sum + rate / 12;
                        return sum;
                      }, 0);

                      const clientInvoices = documents.filter(
                        (document) => document.document_type === "invoice" && document.client_id === client.id
                      );
                      const invoiced = clientInvoices.reduce((sum, document) => sum + Number(document.total || 0), 0);
                      const paid = payments
                        .filter((payment) => payment.client_id === client.id)
                        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
                      const outstanding = clientInvoices.reduce(
                        (sum, document) => sum + invoiceBalance(document), 0
                      );

                      return (
                        <tr key={client.id}>
                          <td><strong>{client.company_name || client.client_name}</strong></td>
                          <td>{clientServices.length}</td>
                          <td>{money(monthly)}</td>
                          <td>{money(invoiced)}</td>
                          <td>{money(paid)}</td>
                          <td>{money(outstanding)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          ) : tab === "services" ? (
            filteredServices.length === 0 ? (
              <div className="empty-state">
                <h3>No client services found</h3>
                <p>Add a service agreement to start tracking what a client buys.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Client</th><th>Service</th><th>Agreed rate</th>
                      <th>Frequency</th><th>Start date</th><th>Status</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredServices.map((service) => (
                      <tr key={service.id}>
                        <td>{clientName(service.client_id)}</td>
                        <td>
                          <strong>{service.service_name}</strong>
                          {service.description && <div className="service-description">{service.description}</div>}
                        </td>
                        <td>{money(Number(service.agreed_rate))}</td>
                        <td>{frequencyLabel(service.billing_frequency)}</td>
                        <td>{dateLabel(service.start_date)}</td>
                        <td><span className={`status-badge ${service.status === "active" ? "status-active" : service.status === "cancelled" ? "status-inactive" : ""}`}>{displayStatus(service.status)}</span></td>
                        <td>
                          <div className="action-buttons">
                            <button className="secondary-button" onClick={() => openEditService(service)}>Edit</button>
                            <button className="secondary-button" onClick={() => void deleteRecord("client_services", service.id, "service record")}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === "documents" ? (
            filteredDocuments.length === 0 ? (
              <div className="empty-state">
                <h3>No quote or invoice records found</h3>
                <p>Record the document number from your existing invoicing app.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Number</th><th>Type</th><th>Client</th><th>Issue date</th>
                      <th>Status</th><th>Total</th><th>Balance</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDocuments.map((document) => (
                      <tr key={document.id}>
                        <td><strong>{document.document_number}</strong><div className="service-description">{document.title}</div>{documentItems.filter((item) => item.invoice_id === document.id).length > 0 && <div className="service-description">{documentItems.filter((item) => item.invoice_id === document.id).length} item(s)</div>}</td>
                        <td>{document.document_type === "quote" ? "Quote" : "Invoice"}</td>
                        <td>{document.client_name}</td>
                        <td>{dateLabel(document.issue_date)}</td>
                        <td><span className={`status-badge ${document.status === "paid" || document.status === "accepted" ? "status-active" : document.status === "cancelled" || document.status === "rejected" || document.status === "overdue" ? "status-inactive" : ""}`}>{displayStatus(document.status)}</span></td>
                        <td>{money(Number(document.total))}</td>
                        <td>{document.document_type === "invoice" ? money(invoiceBalance(document)) : "—"}</td>
                        <td><div className="action-buttons"><button className="secondary-button" onClick={() => openEditDocument(document)}>Edit</button><button className="secondary-button" onClick={() => void deleteRecord("invoices", document.id, "document record")}>Delete</button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredPayments.length === 0 ? (
            <div className="empty-state">
              <h3>No payments recorded</h3>
              <p>Record payments as they arrive to calculate outstanding balances.</p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>Client</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Reference</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => {
                    const invoice = documents.find((document) => document.id === payment.invoice_id);
                    return (
                      <tr key={payment.id}>
                        <td>{dateLabel(payment.payment_date)}</td>
                        <td>{clientName(payment.client_id)}</td>
                        <td>{invoice?.document_number || "—"}</td>
                        <td>{money(Number(payment.amount))}</td>
                        <td>{payment.payment_method || "—"}</td>
                        <td>{payment.payment_reference || "—"}</td>
                        <td><div className="action-buttons"><button className="secondary-button" onClick={() => openEditPayment(payment)}>Edit</button><button className="secondary-button" onClick={() => void deleteRecord("payments", payment.id, "payment record")}>Delete</button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {serviceModal && (
          <div className="modal-backdrop">
            <div className="modal-card" role="dialog" aria-modal="true">
              <div className="modal-header">
                <h2>{editingService ? "Edit client service" : "Add client service"}</h2>
                <button type="button" className="modal-close" onClick={() => setServiceModal(false)}>×</button>
              </div>
              <form onSubmit={saveService}>
                <div className="form-grid">
                  <label className="form-field form-field-full">Client
                    <select required value={serviceForm.client_id} onChange={(event) => setServiceForm({ ...serviceForm, client_id: event.target.value })}>
                      <option value="">Select client</option>
                      {clients.map((client) => <option key={client.id} value={client.id}>{client.company_name || client.client_name}</option>)}
                    </select>
                  </label>
                  <label className="form-field form-field-full">Choose from service catalogue (optional)
                    <select value={serviceForm.service_id} onChange={(event) => {
                      const item = catalogue.find((service) => service.id === event.target.value);
                      setServiceForm({
                        ...serviceForm,
                        service_id: event.target.value,
                        service_name: item?.service_name || serviceForm.service_name,
                        agreed_rate: item ? String(item.price) : serviceForm.agreed_rate,
                        billing_frequency: item ? item.billing_type : serviceForm.billing_frequency,
                      });
                    }}>
                      <option value="">Enter a custom service below</option>
                      {catalogue.map((item) => <option key={item.id} value={item.id}>{item.service_name} — {money(Number(item.price))}</option>)}
                    </select>
                  </label>
                  <label className="form-field form-field-full">Service name
                    <input required value={serviceForm.service_name} onChange={(event) => setServiceForm({ ...serviceForm, service_name: event.target.value })} />
                  </label>
                  <label className="form-field">Agreed rate (ZAR)
                    <input required type="number" min="0" step="0.01" value={serviceForm.agreed_rate} onChange={(event) => setServiceForm({ ...serviceForm, agreed_rate: event.target.value })} />
                  </label>
                  <label className="form-field">Billing frequency
                    <select value={serviceForm.billing_frequency} onChange={(event) => setServiceForm({ ...serviceForm, billing_frequency: event.target.value })}>
                      {FREQUENCIES.map((frequency) => <option key={frequency} value={frequency}>{frequencyLabel(frequency)}</option>)}
                    </select>
                  </label>
                  <label className="form-field">Start date
                    <input type="date" value={serviceForm.start_date} onChange={(event) => setServiceForm({ ...serviceForm, start_date: event.target.value })} />
                  </label>
                  <label className="form-field">End date
                    <input type="date" value={serviceForm.end_date} onChange={(event) => setServiceForm({ ...serviceForm, end_date: event.target.value })} />
                  </label>
                  <label className="form-field">Status
                    <select value={serviceForm.status} onChange={(event) => setServiceForm({ ...serviceForm, status: event.target.value })}>
                      {SERVICE_STATUSES.map((status) => <option key={status} value={status}>{displayStatus(status)}</option>)}
                    </select>
                  </label>
                  <label className="form-field form-field-full">Description
                    <textarea rows={2} value={serviceForm.description} onChange={(event) => setServiceForm({ ...serviceForm, description: event.target.value })} />
                  </label>
                  <label className="form-field form-field-full">Notes
                    <textarea rows={2} value={serviceForm.notes} onChange={(event) => setServiceForm({ ...serviceForm, notes: event.target.value })} />
                  </label>
                </div>
                <div className="modal-actions">
                  <button type="button" className="secondary-button" onClick={() => setServiceModal(false)}>Cancel</button>
                  <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save service"}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {documentModal && (
          <div className="modal-backdrop">
            <div className="modal-card" role="dialog" aria-modal="true">
              <div className="modal-header">
                <h2>{editingDocument ? "Edit document record" : "Record quote or invoice"}</h2>
                <button type="button" className="modal-close" onClick={() => setDocumentModal(false)}>×</button>
              </div>
              <form onSubmit={saveDocument}>
                <div className="form-grid">
                  <label className="form-field">Type
                    <select value={documentForm.document_type} onChange={(event) => setDocumentForm({ ...documentForm, document_type: event.target.value as "quote" | "invoice" })}>
                      <option value="quote">Quote</option><option value="invoice">Invoice</option>
                    </select>
                  </label>
                  <label className="form-field">Quote / invoice number
                    <input required value={documentForm.document_number} onChange={(event) => setDocumentForm({ ...documentForm, document_number: event.target.value })} />
                  </label>
                  <label className="form-field form-field-full">Title / services covered
                    <input required value={documentForm.title} onChange={(event) => setDocumentForm({ ...documentForm, title: event.target.value })} placeholder="e.g. Website care plan — December" />
                  </label>
                  <label className="form-field form-field-full">Client
                    <select value={documentForm.client_id} onChange={(event) => {
                      const client = clients.find((item) => item.id === event.target.value);
                      setDocumentForm({
                        ...documentForm,
                        client_id: event.target.value,
                        client_name: client ? client.company_name || client.client_name : "",
                      });
                    }}>
                      <option value="">Unlinked / legacy record</option>
                      {clients.map((client) => <option key={client.id} value={client.id}>{client.company_name || client.client_name}</option>)}
                    </select>
                  </label>
                  <label className="form-field">Client name (saved on document)
                    <input required value={documentForm.client_name} onChange={(event) => setDocumentForm({ ...documentForm, client_name: event.target.value })} />
                  </label>
                  <label className="form-field">Status
                    <select value={documentForm.status} onChange={(event) => setDocumentForm({ ...documentForm, status: event.target.value })}>
                      {DOCUMENT_STATUSES.map((status) => <option key={status} value={status}>{displayStatus(status)}</option>)}
                    </select>
                  </label>
                  <label className="form-field">Issue date
                    <input required type="date" value={documentForm.issue_date} onChange={(event) => setDocumentForm({ ...documentForm, issue_date: event.target.value })} />
                  </label>
                  <label className="form-field">Due date
                    <input type="date" value={documentForm.due_date} onChange={(event) => setDocumentForm({ ...documentForm, due_date: event.target.value })} />
                  </label>
                  <div className="form-field form-field-full">
                    <strong>Document items</strong>
                    <p className="service-description">Add items from your service catalogue, the client's agreed services, or enter custom items. Prices saved here are snapshots and will not change your catalogue or client rates.</p>
                    <div className="form-grid" style={{ marginTop: 10 }}>
                      <label className="form-field">Add catalogue service
                        <select defaultValue="" onChange={(event) => { if (event.target.value) addCatalogueItem(event.target.value); event.target.value = ""; }}>
                          <option value="">Choose a service...</option>
                          {catalogue.map((service) => <option key={service.id} value={service.id}>{service.service_name} — {money(Number(service.price))}</option>)}
                        </select>
                      </label>
                      <label className="form-field">Add client's agreed service
                        <select defaultValue="" onChange={(event) => { if (event.target.value) addClientServiceItem(event.target.value); event.target.value = ""; }}>
                          <option value="">Choose an assigned service...</option>
                          {services.filter((service) => service.status === "active" && (!documentForm.client_id || service.client_id === documentForm.client_id)).map((service) => <option key={service.id} value={service.id}>{clientName(service.client_id)} · {service.service_name} — {money(Number(service.agreed_rate))}</option>)}
                        </select>
                      </label>
                    </div>
                    {itemDrafts.map((item, index) => (
                      <div key={item.key} className="form-grid" style={{ border: "1px solid var(--line, #e9edf3)", borderRadius: 10, padding: 12, marginTop: 10 }}>
                        <label className="form-field form-field-full">Item name
                          <input required value={item.item_name} onChange={(event) => updateItemDraft(item.key, "item_name", event.target.value)} />
                        </label>
                        <label className="form-field form-field-full">Description (optional)
                          <input value={item.description} onChange={(event) => updateItemDraft(item.key, "description", event.target.value)} />
                        </label>
                        <label className="form-field">Quantity
                          <input required type="number" min="0.01" step="0.01" value={item.quantity} onChange={(event) => updateItemDraft(item.key, "quantity", event.target.value)} />
                        </label>
                        <label className="form-field">Unit price (ZAR)
                          <input required type="number" min="0" step="0.01" value={item.unit_price} onChange={(event) => updateItemDraft(item.key, "unit_price", event.target.value)} />
                        </label>
                        <div className="form-field"><span>Line total</span><strong>{money(draftLineTotal(item))}</strong></div>
                        <div className="form-field" style={{ display: "flex", alignItems: "end" }}><button type="button" className="secondary-button" onClick={() => setItemDrafts((current) => current.filter((draft) => draft.key !== item.key))}>Remove item</button></div>
                      </div>
                    ))}
                    <div className="action-buttons" style={{ marginTop: 10 }}>
                      <button type="button" className="secondary-button" onClick={addCustomItem}>+ Add custom item</button>
                    </div>
                    {itemDrafts.length === 0 && <label className="form-field form-field-full" style={{ marginTop: 10 }}>Subtotal (ZAR) — for legacy records without item lines
                      <input required type="number" min="0" step="0.01" value={documentForm.subtotal} onChange={(event) => setDocumentForm({ ...documentForm, subtotal: event.target.value })} />
                    </label>}
                    {itemDrafts.length > 0 && <div className="service-description" style={{ marginTop: 10 }}>Items subtotal: {money(effectiveSubtotal)}</div>}
                  </div>
                  <label className="form-field">VAT rate (%)
                    <input required type="number" min="0" max="100" step="0.01" value={documentForm.vat_rate} onChange={(event) => setDocumentForm({ ...documentForm, vat_rate: event.target.value })} />
                  </label>
                  <div className="form-field form-field-full">
                    <div className="service-description">VAT: {money(serviceVatAmount)}</div>
                    <strong>Total: {money(effectiveSubtotal + serviceVatAmount)}</strong>
                  </div>
                  <label className="form-field form-field-full">Notes
                    <textarea rows={3} value={documentForm.notes} onChange={(event) => setDocumentForm({ ...documentForm, notes: event.target.value })} />
                  </label>
                </div>
                <div className="modal-actions">
                  <button type="button" className="secondary-button" onClick={() => setDocumentModal(false)}>Cancel</button>
                  <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save record"}</button>
                </div>
              </form>
            </div>
          </div>
        )}
    </div>
    </CrmShell>
     );
}
    