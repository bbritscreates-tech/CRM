
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
};

type Invoice = {
  id: string;
  client_id: string | null;
  document_number: string | null;
  title: string | null;
  document_type: string | null;
};

type Payment = {
  id: string;
  client_id: string;
  invoice_id: string | null;
  payment_date: string;
  amount: number;
  payment_method: string | null;
  payment_reference: string | null;
  notes: string | null;
  client_name?: string;
  invoice_number?: string;
};

type Expense = {
  id: string;
  expense_date: string;
  description: string;
  supplier: string | null;
  category: string;
  amount: number;
  payment_method: string | null;
  payment_reference: string | null;
  notes: string | null;
};

type EntryType = "payment" | "expense";
type TabType = "overview" | "payments" | "expenses";

const expenseCategories = [
  "Advertising & Marketing",
  "Bank Charges",
  "Business Equipment",
  "Internet & Phone",
  "Office Supplies",
  "Software & Subscriptions",
  "Travel & Transport",
  "Utilities",
  "Other",
];

const paymentMethods = [
  "EFT",
  "Cash",
  "Card",
  "Yoco",
  "PayPal",
  "Other",
];

const emptyForm = {
  client_id: "",
  invoice_id: "",
  payment_date: new Date().toISOString().slice(0, 10),
  expense_date: new Date().toISOString().slice(0, 10),
  amount: "",
  payment_method: "",
  payment_reference: "",
  notes: "",
  description: "",
  supplier: "",
  category: "Other",
};

type FormData = typeof emptyForm;

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(value || 0);
}

function formatDate(value: string) {
  if (!value) return "—";

  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function getMonthStart() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

export default function ExpensesPage() {
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<EntryType>("payment");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in to view your financial records.");
      setLoading(false);
      return;
    }

    const [
      paymentsResult,
      expensesResult,
      clientsResult,
      invoicesResult,
    ] = await Promise.all([
      supabase
        .from("payments")
        .select("*")
        .order("payment_date", { ascending: false }),

      supabase
        .from("expenses")
        .select("*")
        .order("expense_date", { ascending: false }),

      supabase
        .from("clients")
        .select("id, client_name, company_name")
        .order("client_name"),

      supabase
        .from("invoices")
        .select("id, client_id, document_number, title, document_type")
        .order("created_at", { ascending: false }),
    ]);

    const firstError =
      paymentsResult.error ||
      expensesResult.error ||
      clientsResult.error ||
      invoicesResult.error;

    if (firstError) {
      setError(firstError.message);
      setLoading(false);
      return;
    }

    const clientList = (clientsResult.data || []) as Client[];
    const invoiceList = (invoicesResult.data || []) as Invoice[];

    const enrichedPayments = ((paymentsResult.data || []) as Payment[]).map(
      (payment) => {
        const client = clientList.find(
          (item) => item.id === payment.client_id
        );

        const invoice = invoiceList.find(
          (item) => item.id === payment.invoice_id
        );

        return {
          ...payment,
          client_name: client?.company_name || client?.client_name || "Unknown client",
          invoice_number: invoice?.document_number || "",
        };
      }
    );

    setPayments(enrichedPayments);
    setExpenses((expensesResult.data || []) as Expense[]);
    setClients(clientList);
    setInvoices(invoiceList);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const monthStart = getMonthStart();

  const monthlyPayments = useMemo(
    () =>
      payments
        .filter((payment) => payment.payment_date >= monthStart)
        .reduce((total, payment) => total + Number(payment.amount), 0),
    [payments, monthStart]
  );

  const monthlyExpenses = useMemo(
    () =>
      expenses
        .filter((expense) => expense.expense_date >= monthStart)
        .reduce((total, expense) => total + Number(expense.amount), 0),
    [expenses, monthStart]
  );

  const totalPayments = useMemo(
    () => payments.reduce((total, payment) => total + Number(payment.amount), 0),
    [payments]
  );

  const totalExpenses = useMemo(
    () => expenses.reduce((total, expense) => total + Number(expense.amount), 0),
    [expenses]
  );

  const filteredPayments = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return payments;

    return payments.filter((payment) =>
      [
        payment.client_name,
        payment.invoice_number,
        payment.payment_method,
        payment.payment_reference,
        payment.notes,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [payments, search]);

  const filteredExpenses = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return expenses;

    return expenses.filter((expense) =>
      [
        expense.description,
        expense.supplier,
        expense.category,
        expense.payment_method,
        expense.payment_reference,
        expense.notes,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [expenses, search]);

  const availableInvoices = useMemo(
    () =>
      invoices.filter(
        (invoice) =>
          invoice.client_id === form.client_id &&
          invoice.document_type === "invoice"
      ),
    [invoices, form.client_id]
  );

  function openNew(type: EntryType) {
    setEntryType(type);
    setEditingId(null);
    setForm({
      ...emptyForm,
      payment_date: new Date().toISOString().slice(0, 10),
      expense_date: new Date().toISOString().slice(0, 10),
    });
    setError("");
    setModalOpen(true);
  }

  function openEditPayment(payment: Payment) {
    setEntryType("payment");
    setEditingId(payment.id);
    setForm({
      ...emptyForm,
      client_id: payment.client_id,
      invoice_id: payment.invoice_id || "",
      payment_date: payment.payment_date,
      amount: String(payment.amount),
      payment_method: payment.payment_method || "",
      payment_reference: payment.payment_reference || "",
      notes: payment.notes || "",
    });
    setError("");
    setModalOpen(true);
  }

  function openEditExpense(expense: Expense) {
    setEntryType("expense");
    setEditingId(expense.id);
    setForm({
      ...emptyForm,
      expense_date: expense.expense_date,
      description: expense.description,
      supplier: expense.supplier || "",
      category: expense.category,
      amount: String(expense.amount),
      payment_method: expense.payment_method || "",
      payment_reference: expense.payment_reference || "",
      notes: expense.notes || "",
    });
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter an amount greater than zero.");
      setSaving(false);
      return;
    }

    let result;

    if (entryType === "payment") {
      if (!form.client_id) {
        setError("Please select a client.");
        setSaving(false);
        return;
      }

      const paymentData = {
        owner_id: user.id,
        client_id: form.client_id,
        invoice_id: form.invoice_id || null,
        payment_date: form.payment_date,
        amount,
        payment_method: form.payment_method || null,
        payment_reference: form.payment_reference.trim() || null,
        notes: form.notes.trim() || null,
      };

      result = editingId
        ? await supabase
            .from("payments")
            .update(paymentData)
            .eq("id", editingId)
        : await supabase.from("payments").insert(paymentData);
    } else {
      if (!form.description.trim()) {
        setError("Please enter an expense description.");
        setSaving(false);
        return;
      }

      const expenseData = {
        owner_id: user.id,
        expense_date: form.expense_date,
        description: form.description.trim(),
        supplier: form.supplier.trim() || null,
        category: form.category,
        amount,
        payment_method: form.payment_method || null,
        payment_reference: form.payment_reference.trim() || null,
        notes: form.notes.trim() || null,
      };

      result = editingId
        ? await supabase
            .from("expenses")
            .update(expenseData)
            .eq("id", editingId)
        : await supabase.from("expenses").insert(expenseData);
    }

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    await loadData();
  }

  async function handleDelete(type: EntryType, id: string) {
    const confirmed = window.confirm(
      type === "payment"
        ? "Are you sure you want to delete this payment?"
        : "Are you sure you want to delete this expense?"
    );

    if (!confirmed) return;

    setError("");

    const result = await supabase
      .from(type === "payment" ? "payments" : "expenses")
      .delete()
      .eq("id", id);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    await loadData();
  }

  const netMonthly = monthlyPayments - monthlyExpenses;
  const netOverall = totalPayments - totalExpenses;

  return (
    <CrmShell>
      <div className="content contacts-page">
        <div className="page-header">
          <div>
            <h1>Payments & Expenses</h1>
            <p>Keep track of money received and business spending.</p>
          </div>

          <button
            className="secondary-button"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {error && !modalOpen && (
          <div className="alert alert-error">{error}</div>
        )}

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-card-icon">
              <TrendingUp size={20} />
            </div>
            <div>
              <span className="stat-label">Income this month</span>
              <h2>{formatCurrency(monthlyPayments)}</h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-icon">
              <TrendingDown size={20} />
            </div>
            <div>
              <span className="stat-label">Expenses this month</span>
              <h2>{formatCurrency(monthlyExpenses)}</h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-icon">
              <Wallet size={20} />
            </div>
            <div>
              <span className="stat-label">Net this month</span>
              <h2>{formatCurrency(netMonthly)}</h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-icon">
              <Wallet size={20} />
            </div>
            <div>
              <span className="stat-label">Overall net recorded</span>
              <h2>{formatCurrency(netOverall)}</h2>
            </div>
          </div>
        </div>

        <div className="contacts-panel">
          <div className="panel-header">
            <div>
              <h2>Financial records</h2>
              <p>View and manage your business transactions.</p>
            </div>
          </div>

          <div className="toolbar">
            <div className="search-box">
              <Search size={17} />
              <input
                type="text"
                placeholder="Search records..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="toolbar-actions">
              <button
                className="secondary-button"
                onClick={() => openNew("payment")}
              >
                <Plus size={16} />
                Add payment
              </button>

              <button
                className="primary-button"
                onClick={() => openNew("expense")}
              >
                <Plus size={16} />
                Add expense
              </button>
            </div>
          </div>

          <div className="tabs">
            <button
              className={activeTab === "overview" ? "tab active" : "tab"}
              onClick={() => setActiveTab("overview")}
            >
              Overview
            </button>
            <button
              className={activeTab === "payments" ? "tab active" : "tab"}
              onClick={() => setActiveTab("payments")}
            >
              Payments received ({payments.length})
            </button>
            <button
              className={activeTab === "expenses" ? "tab active" : "tab"}
              onClick={() => setActiveTab("expenses")}
            >
              Expenses ({expenses.length})
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              <RefreshCw size={24} />
              <p>Loading financial records...</p>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <div className="overview-grid">
                  <div className="overview-card">
                    <div className="overview-card-heading">
                      <ArrowUpRight size={20} />
                      <h3>Recent payments</h3>
                    </div>

                    {filteredPayments.slice(0, 5).length === 0 ? (
                      <p className="empty-message">No payments recorded yet.</p>
                    ) : (
                      filteredPayments.slice(0, 5).map((payment) => (
                        <div className="overview-row" key={payment.id}>
                          <div>
                            <strong>{payment.client_name}</strong>
                            <span>{formatDate(payment.payment_date)}</span>
                          </div>
                          <strong className="income-text">
                            +{formatCurrency(Number(payment.amount))}
                          </strong>
                        </div>
                      ))
                    )}

                    <button
                      className="text-button"
                      onClick={() => setActiveTab("payments")}
                    >
                      View all payments
                    </button>
                  </div>

                  <div className="overview-card">
                    <div className="overview-card-heading">
                      <ArrowDownRight size={20} />
                      <h3>Recent expenses</h3>
                    </div>

                    {filteredExpenses.slice(0, 5).length === 0 ? (
                      <p className="empty-message">No expenses recorded yet.</p>
                    ) : (
                      filteredExpenses.slice(0, 5).map((expense) => (
                        <div className="overview-row" key={expense.id}>
                          <div>
                            <strong>{expense.description}</strong>
                            <span>
                              {expense.category} · {formatDate(expense.expense_date)}
                            </span>
                          </div>
                          <strong className="expense-text">
                            -{formatCurrency(Number(expense.amount))}
                          </strong>
                        </div>
                      ))
                    )}

                    <button
                      className="text-button"
                      onClick={() => setActiveTab("expenses")}
                    >
                      View all expenses
                    </button>
                  </div>
                </div>
              )}

              {activeTab === "payments" && (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Client</th>
                        <th>Invoice</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th>Amount</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPayments.map((payment) => (
                        <tr key={payment.id}>
                          <td>{formatDate(payment.payment_date)}</td>
                          <td>{payment.client_name}</td>
                          <td>{payment.invoice_number || "—"}</td>
                          <td>{payment.payment_method || "—"}</td>
                          <td>{payment.payment_reference || "—"}</td>
                          <td className="income-text">
                            {formatCurrency(Number(payment.amount))}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                className="icon-button"
                                title="Edit payment"
                                onClick={() => openEditPayment(payment)}
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                className="icon-button danger"
                                title="Delete payment"
                                onClick={() => handleDelete("payment", payment.id)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {filteredPayments.length === 0 && (
                        <tr>
                          <td colSpan={7}>
                            <div className="empty-state">
                              No payments found.
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "expenses" && (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Description</th>
                        <th>Supplier</th>
                        <th>Category</th>
                        <th>Method</th>
                        <th>Amount</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredExpenses.map((expense) => (
                        <tr key={expense.id}>
                          <td>{formatDate(expense.expense_date)}</td>
                          <td>{expense.description}</td>
                          <td>{expense.supplier || "—"}</td>
                          <td>{expense.category}</td>
                          <td>{expense.payment_method || "—"}</td>
                          <td className="expense-text">
                            {formatCurrency(Number(expense.amount))}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                className="icon-button"
                                title="Edit expense"
                                onClick={() => openEditExpense(expense)}
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                className="icon-button danger"
                                title="Delete expense"
                                onClick={() => handleDelete("expense", expense.id)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {filteredExpenses.length === 0 && (
                        <tr>
                          <td colSpan={7}>
                            <div className="empty-state">
                              No expenses found.
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        {modalOpen && (
          <div className="modal-backdrop" onClick={closeModal}>
            <div
              className="modal-card"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="modal-header">
                <div>
                  <h2>
                    {editingId ? "Edit " : "Add "}
                    {entryType === "payment" ? "payment" : "expense"}
                  </h2>
                  <p>
                    {entryType === "payment"
                      ? "Record money received from a client."
                      : "Record a business expense."}
                  </p>
                </div>
                <button
                  className="icon-button"
                  onClick={closeModal}
                  disabled={saving}
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSave}>
                <div className="form-grid">
                  {entryType === "payment" ? (
                    <>
                      <div className="form-field form-field-full">
                        <label>Client *</label>
                        <select
                          required
                          value={form.client_id}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              client_id: event.target.value,
                              invoice_id: "",
                            })
                          }
                        >
                          <option value="">Select a client</option>
                          {clients.map((client) => (
                            <option key={client.id} value={client.id}>
                              {client.company_name || client.client_name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field form-field-full">
                        <label>Invoice (optional)</label>
                        <select
                          value={form.invoice_id}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              invoice_id: event.target.value,
                            })
                          }
                          disabled={!form.client_id}
                        >
                          <option value="">Not linked to an invoice</option>
                          {availableInvoices.map((invoice) => (
                            <option key={invoice.id} value={invoice.id}>
                              {invoice.document_number || "Invoice"} — {invoice.title || ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Payment date *</label>
                        <input
                          type="date"
                          required
                          value={form.payment_date}
                          onChange={(event) =>
                            setForm({ ...form, payment_date: event.target.value })
                          }
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="form-field form-field-full">
                        <label>Description *</label>
                        <input
                          required
                          value={form.description}
                          onChange={(event) =>
                            setForm({ ...form, description: event.target.value })
                          }
                          placeholder="e.g. Monthly internet subscription"
                        />
                      </div>

                      <div className="form-field">
                        <label>Expense date *</label>
                        <input
                          type="date"
                          required
                          value={form.expense_date}
                          onChange={(event) =>
                            setForm({ ...form, expense_date: event.target.value })
                          }
                        />
                      </div>

                      <div className="form-field">
                        <label>Category *</label>
                        <select
                          required
                          value={form.category}
                          onChange={(event) =>
                            setForm({ ...form, category: event.target.value })
                          }
                        >
                          {expenseCategories.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field form-field-full">
                        <label>Supplier / Business</label>
                        <input
                          value={form.supplier}
                          onChange={(event) =>
                            setForm({ ...form, supplier: event.target.value })
                          }
                          placeholder="e.g. Internet provider"
                        />
                      </div>
                    </>
                  )}

                  <div className="form-field">
                    <label>Amount (R) *</label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={form.amount}
                      onChange={(event) =>
                        setForm({ ...form, amount: event.target.value })
                      }
                      placeholder="0.00"
                    />
                  </div>

                  <div className="form-field">
                    <label>Payment method</label>
                    <select
                      value={form.payment_method}
                      onChange={(event) =>
                        setForm({ ...form, payment_method: event.target.value })
                      }
                    >
                      <option value="">Select method</option>
                      {paymentMethods.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field form-field-full">
                    <label>Payment reference</label>
                    <input
                      value={form.payment_reference}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          payment_reference: event.target.value,
                        })
                      }
                      placeholder="Optional transaction reference"
                    />
                  </div>

                  <div className="form-field form-field-full">
                    <label>Notes</label>
                    <textarea
                      rows={3}
                      value={form.notes}
                      onChange={(event) =>
                        setForm({ ...form, notes: event.target.value })
                      }
                      placeholder="Additional information..."
                    />
                  </div>
                </div>

                {error && (
                  <div className="alert alert-error">{error}</div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={closeModal}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : editingId ? "Save changes" : "Save record"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </CrmShell>
  );
}
