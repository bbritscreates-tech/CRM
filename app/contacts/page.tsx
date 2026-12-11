
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Contact = {
  id: string;
  first_name: string;
  last_name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  status: string;
  notes: string | null;
  created_at: string;
};

type Communication = {
  id: string;
  contact_id: string | null;
  client_id: string | null;
  communication_type: string;
  subject: string;
  notes: string | null;
  communication_date: string;
  follow_up_date: string | null;
  created_at: string;
};

const statuses = [
  "new",
  "contacted",
  "qualified",
  "proposal",
  "converted",
  "lost",
];

const communicationTypes = [
  { value: "call", label: "Phone call" },
  { value: "email", label: "Email" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "meeting", label: "Meeting" },
  { value: "other", label: "Other" },
];

const emptyForm = {
  first_name: "",
  last_name: "",
  company_name: "",
  email: "",
  phone: "",
  source: "",
  status: "new",
  notes: "",
};

function getLocalDateTimeValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60_000);

  return localDate.toISOString().slice(0, 16);
}

const emptyCommunicationForm = {
  communication_type: "call",
  subject: "",
  notes: "",
  communication_date: getLocalDateTimeValue(),
  follow_up_date: "",
};

function formatCommunicationDate(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getCommunicationLabel(type: string) {
  return (
    communicationTypes.find((item) => item.value === type)?.label ?? type
  );
}

export default function ContactsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [communications, setCommunications] = useState<Communication[]>([]);
  const [communicationForm, setCommunicationForm] = useState(
    emptyCommunicationForm
  );
  const [communicationsLoading, setCommunicationsLoading] = useState(false);
  const [savingCommunication, setSavingCommunication] = useState(false);
  const [communicationError, setCommunicationError] = useState("");
  const [communicationSuccess, setCommunicationSuccess] = useState("");

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    const { data, error } = await supabase
      .from("contacts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
    } else {
      setContacts((data ?? []) as Contact[]);
    }

    setLoading(false);
  }, [supabase]);

  const loadCommunications = useCallback(
    async (contactId: string) => {
      setCommunicationsLoading(true);
      setCommunicationError("");

      const { data, error } = await supabase
        .from("communication_logs")
        .select("*")
        .eq("contact_id", contactId)
        .order("communication_date", { ascending: false });

      if (error) {
        setCommunicationError(error.message);
        setCommunications([]);
      } else {
        setCommunications((data ?? []) as Communication[]);
      }

      setCommunicationsLoading(false);
    },
    [supabase]
  );

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  useEffect(() => {
    if (selectedContact) {
      void loadCommunications(selectedContact.id);
    } else {
      setCommunications([]);
    }
  }, [selectedContact, loadCommunications]);

  function updateForm(field: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function openNewContactForm() {
    setForm(emptyForm);
    setEditingContactId(null);
    setShowForm(true);
    setErrorMessage("");
    setSuccessMessage("");
  }

  function editContact(contact: Contact) {
    setForm({
      first_name: contact.first_name,
      last_name: contact.last_name,
      company_name: contact.company_name ?? "",
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      source: contact.source ?? "",
      status: contact.status,
      notes: contact.notes ?? "",
    });

    setEditingContactId(contact.id);
    setShowForm(true);
    setErrorMessage("");
    setSuccessMessage("");
  }

  function openCommunicationHistory(contact: Contact) {
    setSelectedContact(contact);
    setCommunicationForm({
      ...emptyCommunicationForm,
      communication_date: getLocalDateTimeValue(),
    });
    setCommunicationError("");
    setCommunicationSuccess("");
  }

  function closeCommunicationHistory() {
    setSelectedContact(null);
    setCommunications([]);
    setCommunicationError("");
    setCommunicationSuccess("");
  }

  async function deleteContact(contactId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this contact? Its communication history will also be deleted. This action cannot be undone."
    );

    if (!confirmed) return;

    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase
      .from("contacts")
      .delete()
      .eq("id", contactId);

    if (error) {
      setErrorMessage(error.message);
    } else {
      if (selectedContact?.id === contactId) {
        closeCommunicationHistory();
      }

      setSuccessMessage("Contact deleted successfully.");
      await loadContacts();
    }
  }

  async function saveContact(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setErrorMessage("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const contactData = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      company_name: form.company_name.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      source: form.source.trim() || null,
      status: form.status,
      notes: form.notes.trim() || null,
    };

    let saveError = null;

    if (editingContactId) {
      const { error } = await supabase
        .from("contacts")
        .update(contactData)
        .eq("id", editingContactId);

      saveError = error;
    } else {
      const { error } = await supabase
        .from("contacts")
        .insert({
          owner_id: user.id,
          ...contactData,
        });

      saveError = error;
    }

    if (saveError) {
      setErrorMessage(saveError.message);
    } else {
      setSuccessMessage(
        editingContactId
          ? "Contact updated successfully."
          : "Contact added successfully."
      );

      setForm(emptyForm);
      setEditingContactId(null);
      setShowForm(false);
      await loadContacts();
    }

    setSaving(false);
  }

  async function saveCommunication(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedContact) return;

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
      contact_id: selectedContact.id,
      client_id: null,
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

      await loadCommunications(selectedContact.id);
    }

    setSavingCommunication(false);
  }

  async function deleteCommunication(communicationId: string) {
    if (!selectedContact) return;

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
      await loadCommunications(selectedContact.id);
    }
  }

  async function convertToClient(contact: Contact) {
    const confirmed = window.confirm(
      `Convert ${contact.first_name} ${contact.last_name} into a client? Their communication history will be transferred to the new client.`
    );

    if (!confirmed) return;

    setErrorMessage("");
    setSuccessMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setErrorMessage("Your session has expired. Please sign in again.");
      return;
    }

    const { data: newClient, error: clientError } = await supabase
      .from("clients")
      .insert({
        owner_id: user.id,
        contact_id: contact.id,
        client_name: `${contact.first_name} ${contact.last_name}`.trim(),
        company_name: contact.company_name,
        email: contact.email,
        phone: contact.phone,
        status: "active",
        notes: contact.notes,
      })
      .select("id")
      .single();

    if (clientError || !newClient) {
      setErrorMessage(
        clientError?.code === "23505"
          ? "This contact has already been converted into a client."
          : clientError?.message ?? "The client could not be created."
      );
      return;
    }

    // Move the communication records to the new client before completing
    // the conversion. The original contact is retained.
    const { error: historyError } = await supabase
      .from("communication_logs")
      .update({
        client_id: newClient.id,
        contact_id: null,
      })
      .eq("contact_id", contact.id);

    const { error: contactError } = await supabase
      .from("contacts")
      .update({ status: "converted" })
      .eq("id", contact.id);

    if (contactError) {
      setErrorMessage(
        "The client was created, but the contact status could not be updated. Please refresh and check the record."
      );
      await loadContacts();
      return;
    }

    if (historyError) {
      setErrorMessage(
        "The client was created and the contact was converted, but the communication history could not be transferred. The original lead and its history have been retained. Please contact support before deleting the lead."
      );
      await loadContacts();
      return;
    }

    if (selectedContact?.id === contact.id) {
      closeCommunicationHistory();
    }

    setSuccessMessage(
      "Contact converted into a client successfully. Communication history transferred."
    );
    await loadContacts();
  }

  const filteredContacts = contacts.filter((contact) => {
    const searchText = search.toLowerCase();

    const matchesSearch = [
      contact.first_name,
      contact.last_name,
      contact.company_name ?? "",
      contact.email ?? "",
      contact.phone ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchText);

    const matchesStatus =
      statusFilter === "all" || contact.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const counts = {
    total: contacts.length,
    new: contacts.filter((c) => c.status === "new").length,
    qualified: contacts.filter((c) => c.status === "qualified").length,
    converted: contacts.filter((c) => c.status === "converted").length,
  };

  return (
    <CrmShell>
      <main className="content contacts-page">
        <div className="contacts-header">
          <div>
            <p className="contacts-eyebrow">CUSTOMER MANAGEMENT</p>
            <h1>Contacts &amp; Leads</h1>
            <p>Manage potential customers and existing contacts.</p>
          </div>

          <button
            type="button"
            className="contacts-add-button"
            onClick={() => {
              if (showForm) {
                setShowForm(false);
                setForm(emptyForm);
                setEditingContactId(null);
              } else {
                openNewContactForm();
              }
            }}
          >
            {showForm ? "Close form" : "+ Add contact"}
          </button>
        </div>

        <div className="contacts-stats">
          <div className="contacts-stat-card">
            <span>Total contacts</span>
            <strong>{counts.total}</strong>
          </div>
          <div className="contacts-stat-card">
            <span>New leads</span>
            <strong>{counts.new}</strong>
          </div>
          <div className="contacts-stat-card">
            <span>Qualified leads</span>
            <strong>{counts.qualified}</strong>
          </div>
          <div className="contacts-stat-card">
            <span>Converted</span>
            <strong>{counts.converted}</strong>
          </div>
        </div>

        {showForm && (
          <section className="contacts-card">
            <div className="contacts-card-heading">
              <h2>
                {editingContactId ? "Edit contact" : "Add a new contact"}
              </h2>
              <p>Enter the customer&apos;s details below.</p>
            </div>

            <form onSubmit={saveContact} className="contacts-form">
              <div className="contacts-form-grid">
                <div className="contacts-field">
                  <label htmlFor="first_name">First name *</label>
                  <input
                    id="first_name"
                    value={form.first_name}
                    onChange={(e) => updateForm("first_name", e.target.value)}
                    required
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="last_name">Last name *</label>
                  <input
                    id="last_name"
                    value={form.last_name}
                    onChange={(e) => updateForm("last_name", e.target.value)}
                    required
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="company_name">Business / Company</label>
                  <input
                    id="company_name"
                    value={form.company_name}
                    onChange={(e) => updateForm("company_name", e.target.value)}
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="contact_email">Email address</label>
                  <input
                    id="contact_email"
                    type="email"
                    value={form.email}
                    onChange={(e) => updateForm("email", e.target.value)}
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="contact_phone">Phone number</label>
                  <input
                    id="contact_phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => updateForm("phone", e.target.value)}
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="source">Lead source</label>
                  <select
                    id="source"
                    value={form.source}
                    onChange={(e) => updateForm("source", e.target.value)}
                  >
                    <option value="">Select source</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Instagram">Instagram</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Website">Website</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Referral">Referral</option>
                    <option value="Google">Google</option>
                    <option value="Cold outreach">Cold outreach</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="contacts-field">
                  <label htmlFor="status">Lead status</label>
                  <select
                    id="status"
                    value={form.status}
                    onChange={(e) => updateForm("status", e.target.value)}
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="contacts-field contacts-full-width">
                  <label htmlFor="notes">Notes</label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => updateForm("notes", e.target.value)}
                    placeholder="Record requirements, conversations or follow-ups..."
                  />
                </div>
              </div>

              <div className="contacts-form-actions">
                <button
                  type="button"
                  className="contacts-cancel-button"
                  onClick={() => {
                    setShowForm(false);
                    setForm(emptyForm);
                    setEditingContactId(null);
                  }}
                >
                  Cancel
                </button>

                <button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingContactId
                      ? "Update contact"
                      : "Save contact"}
                </button>
              </div>
            </form>
          </section>
        )}

        {errorMessage && (
          <div className="contacts-alert contacts-alert-error">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="contacts-alert contacts-alert-success">
            {successMessage}
          </div>
        )}

        {selectedContact && (
          <section className="contacts-card">
            <div className="contacts-card-heading">
              <div>
                <p className="contacts-eyebrow">CONTACT RECORD</p>
                <h2>
                  Communication history — {selectedContact.first_name}{" "}
                  {selectedContact.last_name}
                </h2>
                <p>
                  {selectedContact.company_name || "Individual contact"}
                  {selectedContact.email
                    ? ` · ${selectedContact.email}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                className="contacts-cancel-button"
                onClick={closeCommunicationHistory}
              >
                Close history
              </button>
            </div>

            <div className="contacts-card-heading">
              <h3>Record a communication</h3>
              <p>
                Add a record whenever you contact this lead or receive a
                message from them.
              </p>
            </div>

            <form onSubmit={saveCommunication} className="contacts-form">
              <div className="contacts-form-grid">
                <div className="contacts-field">
                  <label htmlFor="communication_type">
                    Communication type *
                  </label>
                  <select
                    id="communication_type"
                    value={communicationForm.communication_type}
                    onChange={(e) =>
                      setCommunicationForm((previous) => ({
                        ...previous,
                        communication_type: e.target.value,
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
                </div>

                <div className="contacts-field">
                  <label htmlFor="communication_date">Date and time *</label>
                  <input
                    id="communication_date"
                    type="datetime-local"
                    value={communicationForm.communication_date}
                    onChange={(e) =>
                      setCommunicationForm((previous) => ({
                        ...previous,
                        communication_date: e.target.value,
                      }))
                    }
                    required
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="communication_subject">Subject *</label>
                  <input
                    id="communication_subject"
                    value={communicationForm.subject}
                    onChange={(e) =>
                      setCommunicationForm((previous) => ({
                        ...previous,
                        subject: e.target.value,
                      }))
                    }
                    placeholder="e.g. Discussed website requirements"
                    required
                  />
                </div>

                <div className="contacts-field">
                  <label htmlFor="follow_up_date">Follow-up date</label>
                  <input
                    id="follow_up_date"
                    type="date"
                    value={communicationForm.follow_up_date}
                    onChange={(e) =>
                      setCommunicationForm((previous) => ({
                        ...previous,
                        follow_up_date: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="contacts-field contacts-full-width">
                  <label htmlFor="communication_notes">Notes</label>
                  <textarea
                    id="communication_notes"
                    rows={3}
                    value={communicationForm.notes}
                    onChange={(e) =>
                      setCommunicationForm((previous) => ({
                        ...previous,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="What was discussed? Were any decisions made?"
                  />
                </div>
              </div>

              {communicationError && (
                <div className="contacts-alert contacts-alert-error">
                  {communicationError}
                </div>
              )}

              {communicationSuccess && (
                <div className="contacts-alert contacts-alert-success">
                  {communicationSuccess}
                </div>
              )}

              <div className="contacts-form-actions">
                <button type="submit" disabled={savingCommunication}>
                  {savingCommunication
                    ? "Saving..."
                    : "Save communication"}
                </button>
              </div>
            </form>

            <div className="contacts-card-heading">
              <h3>Previous communications</h3>
              <p>
                {communications.length}{" "}
                {communications.length === 1 ? "record" : "records"} saved
              </p>
            </div>

            {communicationsLoading ? (
              <p className="contacts-empty">Loading communication history...</p>
            ) : communications.length === 0 ? (
              <div className="contacts-empty">
                <h3>No communication records yet</h3>
                <p>
                  Add the first record above to start tracking conversations
                  with this lead.
                </p>
              </div>
            ) : (
              <div className="contacts-communication-list">
                {communications.map((communication) => (
                  <article
                    key={communication.id}
                    className="contacts-communication-item"
                  >
                    <div className="contacts-communication-heading">
                      <div>
                        <span className="contact-status">
                          {getCommunicationLabel(
                            communication.communication_type
                          )}
                        </span>
                        <h3>{communication.subject}</h3>
                        <small>
                          {formatCommunicationDate(
                            communication.communication_date
                          )}
                        </small>
                      </div>

                      <button
                        type="button"
                        className="contacts-delete-button"
                        onClick={() =>
                          deleteCommunication(communication.id)
                        }
                      >
                        Delete
                      </button>
                    </div>

                    {communication.notes && (
                      <p className="contacts-communication-notes">
                        {communication.notes}
                      </p>
                    )}

                    {communication.follow_up_date && (
                      <p className="contacts-follow-up">
                        <strong>Follow-up:</strong>{" "}
                        {new Date(
                          `${communication.follow_up_date}T00:00:00`
                        ).toLocaleDateString("en-ZA", {
                          dateStyle: "medium",
                        })}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="contacts-card">
          <div className="contacts-card-heading">
            <h2>All contacts</h2>
            <p>Your saved leads and customer records.</p>
          </div>

          <div className="contacts-toolbar">
            <input
              type="search"
              placeholder="Search contacts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by lead status"
            >
              <option value="all">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="contacts-empty">Loading contacts...</p>
          ) : filteredContacts.length === 0 ? (
            <div className="contacts-empty">
              <h3>No contacts found</h3>
              <p>
                {contacts.length === 0
                  ? "Add your first contact to get started."
                  : "Try changing your search or filter."}
              </p>
            </div>
          ) : (
            <div className="contacts-table-wrap">
              <table className="contacts-table">
                <thead>
                  <tr>
                    <th>Contact</th>
                    <th>Company</th>
                    <th>Email / Phone</th>
                    <th>Source</th>
                    <th>Status &amp; actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContacts.map((contact) => (
                    <tr key={contact.id}>
                      <td>
                        <strong>
                          {contact.first_name} {contact.last_name}
                        </strong>
                      </td>
                      <td>{contact.company_name || "—"}</td>
                      <td>
                        <div>{contact.email || "—"}</div>
                        <small>{contact.phone || ""}</small>
                      </td>
                      <td>{contact.source || "—"}</td>
                      <td>
                        <span
                          className={`contact-status status-${contact.status}`}
                        >
                          {contact.status}
                        </span>

                        <div className="contacts-row-actions">
                          <button
                            type="button"
                            className="contacts-edit-button"
                            onClick={() => editContact(contact)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="contacts-edit-button"
                            onClick={() =>
                              openCommunicationHistory(contact)
                            }
                          >
                            View history
                          </button>

                          <button
                            type="button"
                            className="contacts-delete-button"
                            onClick={() => deleteContact(contact.id)}
                          >
                            Delete
                          </button>

                          {contact.status !== "converted" && (
                            <button
                              type="button"
                              className="contacts-convert-button"
                              onClick={() => convertToClient(contact)}
                            >
                              Convert to client
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </CrmShell>
  );
}
