
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  MessageSquare,
  Phone,
  Mail,
  CalendarDays,
  Search,
  Plus,
  Trash2,
  RefreshCw,
  Users,
  Building2,
  Clock,
  X,
  CheckCircle2,
  Circle,
  ClipboardCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type CommunicationType =
  | "call"
  | "email"
  | "whatsapp"
  | "meeting"
  | "other";

type Contact = {
  id: string;
  first_name: string;
  last_name: string;
  company_name: string | null;
};

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
};

type CommunicationLog = {
  id: string;
  contact_id: string | null;
  client_id: string | null;
  communication_type: CommunicationType;
  subject: string;
  notes: string | null;
  outcome: string | null;
  communication_date: string;
  follow_up_date: string | null;
  follow_up_completed: boolean;
  created_at: string;
};

type CommunicationRecord = CommunicationLog & {
  related_name: string;
  related_company: string | null;
  related_type: "Lead" | "Client";
};

const supabase = createClient();

const localDateTimeValue = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();

  return new Date(now.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 16);
};

const todayValue = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();

  return new Date(now.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const formatDate = (value: string) =>
  new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const typeLabels: Record<CommunicationType, string> = {
  call: "Phone call",
  email: "Email",
  whatsapp: "WhatsApp",
  meeting: "Meeting",
  other: "Other",
};

const typeIcons: Record<CommunicationType, typeof Phone> = {
  call: Phone,
  email: Mail,
  whatsapp: MessageSquare,
  meeting: CalendarDays,
  other: MessageSquare,
};

const styles: Record<string, CSSProperties> = {
  page: {
    padding: "30px",
    maxWidth: "1500px",
    margin: "0 auto",
    width: "100%",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    flexWrap: "wrap",
    marginBottom: "26px",
  },
  eyebrow: {
    color: "#095bc2",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "1.2px",
    marginBottom: "8px",
  },
  heading: {
    fontSize: "27px",
    fontWeight: 750,
    color: "#172033",
    margin: "0 0 8px",
  },
  subtitle: {
    color: "#64748b",
    fontSize: "14px",
    margin: 0,
    lineHeight: 1.6,
  },
  primaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
    padding: "11px 17px",
    background: "linear-gradient(135deg, #095bc2, #1534b6)",
    color: "#fff",
    border: "none",
    borderRadius: "9px",
    fontWeight: 650,
    fontSize: "13px",
    cursor: "pointer",
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "15px",
    marginBottom: "24px",
  },
  statCard: {
    background: "#fff",
    border: "1px solid #e8edf4",
    borderRadius: "12px",
    padding: "19px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  statIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eaf3ff",
    color: "#095bc2",
    flexShrink: 0,
  },
  statValue: {
    fontSize: "23px",
    fontWeight: 750,
    color: "#172033",
    margin: 0,
  },
  statLabel: {
    fontSize: "12px",
    color: "#718096",
    marginTop: "4px",
  },
  panel: {
    background: "#fff",
    border: "1px solid #e8edf4",
    borderRadius: "13px",
    overflow: "hidden",
    marginBottom: "22px",
  },
  panelHeader: {
    padding: "19px 21px",
    borderBottom: "1px solid #edf0f5",
  },
  panelTitle: {
    fontSize: "16px",
    fontWeight: 700,
    color: "#172033",
    margin: 0,
  },
  panelDescription: {
    color: "#718096",
    fontSize: "12px",
    margin: "5px 0 0",
  },
  form: {
    padding: "21px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "16px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },
  fieldLabel: {
    fontSize: "12px",
    fontWeight: 650,
    color: "#475569",
  },
  input: {
    width: "100%",
    minWidth: 0,
    padding: "11px 12px",
    border: "1px solid #dce3ed",
    borderRadius: "8px",
    background: "#fff",
    color: "#172033",
    fontSize: "13px",
    outline: "none",
  },
  textarea: {
    width: "100%",
    minWidth: 0,
    minHeight: "85px",
    padding: "11px 12px",
    border: "1px solid #dce3ed",
    borderRadius: "8px",
    background: "#fff",
    color: "#172033",
    fontSize: "13px",
    resize: "vertical",
    fontFamily: "inherit",
  },
  fullWidth: {
    gridColumn: "1 / -1",
  },
  formActions: {
    gridColumn: "1 / -1",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap",
  },
  secondaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    padding: "10px 15px",
    border: "1px solid #dce3ed",
    borderRadius: "8px",
    background: "#fff",
    color: "#475569",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },
  toolbar: {
    padding: "16px 20px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
    borderBottom: "1px solid #edf0f5",
  },
  searchWrap: {
    position: "relative",
    flex: "1 1 250px",
    minWidth: 0,
  },
  searchIcon: {
    position: "absolute",
    left: "12px",
    top: "50%",
    transform: "translateY(-50%)",
    color: "#94a3b8",
  },
  searchInput: {
    width: "100%",
    padding: "10px 12px 10px 38px",
    border: "1px solid #dce3ed",
    borderRadius: "8px",
    fontSize: "13px",
    outline: "none",
  },
  select: {
    padding: "10px 12px",
    border: "1px solid #dce3ed",
    borderRadius: "8px",
    background: "#fff",
    color: "#475569",
    fontSize: "13px",
    minWidth: "155px",
  },
  tableWrap: {
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1100px",
  },
  th: {
    padding: "13px 17px",
    background: "#f8fafc",
    color: "#64748b",
    textAlign: "left",
    fontSize: "11px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    borderBottom: "1px solid #edf0f5",
  },
  td: {
    padding: "15px 17px",
    borderBottom: "1px solid #f0f2f6",
    color: "#334155",
    fontSize: "13px",
    verticalAlign: "top",
  },
  typeBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 9px",
    borderRadius: "20px",
    background: "#eef5ff",
    color: "#095bc2",
    fontSize: "11px",
    fontWeight: 650,
    whiteSpace: "nowrap",
  },
  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    padding: "5px 8px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: 650,
    whiteSpace: "nowrap",
  },
  actionButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "7px 9px",
    border: "1px solid #dce3ed",
    borderRadius: "7px",
    background: "#fff",
    color: "#475569",
    fontSize: "11px",
    fontWeight: 650,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  deleteButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "33px",
    height: "33px",
    border: "1px solid #fee2e2",
    borderRadius: "8px",
    background: "#fff",
    color: "#dc2626",
    cursor: "pointer",
  },
  alert: {
    padding: "12px 15px",
    borderRadius: "9px",
    fontSize: "13px",
    marginBottom: "18px",
  },
  empty: {
    padding: "45px 20px",
    textAlign: "center",
    color: "#64748b",
  },
  muted: {
    color: "#94a3b8",
    fontSize: "12px",
  },
  outcome: {
    marginTop: "10px",
    padding: "9px 10px",
    borderRadius: "7px",
    background: "#f0f9ff",
    border: "1px solid #dbeafe",
    color: "#1e40af",
    fontSize: "12px",
    lineHeight: 1.5,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
};

export default function CommunicationsPage() {
  const [logs, setLogs] = useState<CommunicationRecord[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [personFilter, setPersonFilter] = useState("all");

  const [communicationType, setCommunicationType] =
    useState<CommunicationType>("call");
  const [relatedType, setRelatedType] = useState<"lead" | "client">("lead");
  const [relatedId, setRelatedId] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState("");
  const [communicationDate, setCommunicationDate] =
    useState(localDateTimeValue);
  const [followUpDate, setFollowUpDate] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        { data: logData, error: logError },
        { data: contactData, error: contactError },
        { data: clientData, error: clientError },
      ] = await Promise.all([
        supabase
          .from("communication_logs")
          .select("*")
          .order("communication_date", { ascending: false }),
        supabase
          .from("contacts")
          .select("id, first_name, last_name, company_name"),
        supabase
          .from("clients")
          .select("id, client_name, company_name"),
      ]);

      if (logError) throw logError;
      if (contactError) throw contactError;
      if (clientError) throw clientError;

      const contactList = (contactData ?? []) as Contact[];
      const clientList = (clientData ?? []) as Client[];
      const logList = (logData ?? []) as CommunicationLog[];

      setContacts(contactList);
      setClients(clientList);

      const contactMap = new Map(
        contactList.map((contact) => [
          contact.id,
          {
            name: `${contact.first_name} ${contact.last_name}`.trim(),
            company: contact.company_name,
          },
        ])
      );

      const clientMap = new Map(
        clientList.map((client) => [
          client.id,
          {
            name: client.client_name,
            company: client.company_name,
          },
        ])
      );

      const records: CommunicationRecord[] = logList.map((log) => {
        if (log.client_id) {
          const related = clientMap.get(log.client_id);

          return {
            ...log,
            related_name: related?.name ?? "Unknown client",
            related_company: related?.company ?? null,
            related_type: "Client",
          };
        }

        const related = log.contact_id
          ? contactMap.get(log.contact_id)
          : undefined;

        return {
          ...log,
          related_name: related?.name ?? "Unknown lead",
          related_company: related?.company ?? null,
          related_type: "Lead",
        };
      });

      setLogs(records);
    } catch (err) {
      console.error("Communication log loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load communication records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredLogs = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return logs.filter((log) => {
      const matchesSearch =
        !searchTerm ||
        log.subject.toLowerCase().includes(searchTerm) ||
        log.related_name.toLowerCase().includes(searchTerm) ||
        (log.related_company ?? "").toLowerCase().includes(searchTerm) ||
        (log.notes ?? "").toLowerCase().includes(searchTerm) ||
        (log.outcome ?? "").toLowerCase().includes(searchTerm);

      const matchesType =
        typeFilter === "all" || log.communication_type === typeFilter;

      const matchesPerson =
        personFilter === "all" ||
        (personFilter === "leads" && log.related_type === "Lead") ||
        (personFilter === "clients" && log.related_type === "Client");

      return matchesSearch && matchesType && matchesPerson;
    });
  }, [logs, search, typeFilter, personFilter]);

  const today = todayValue();

  const followUpsDue = logs.filter(
    (log) =>
      log.follow_up_date &&
      log.follow_up_date.slice(0, 10) <= today &&
      !log.follow_up_completed
  ).length;

  const followUpsCompleted = logs.filter(
    (log) => log.follow_up_date && log.follow_up_completed
  ).length;

  const resetForm = () => {
    setCommunicationType("call");
    setRelatedType("lead");
    setRelatedId("");
    setSubject("");
    setNotes("");
    setOutcome("");
    setCommunicationDate(localDateTimeValue());
    setFollowUpDate("");
  };

  const saveCommunication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!relatedId) {
      setError("Please select a lead or client.");
      return;
    }

    if (!subject.trim()) {
      setError("Please enter a subject.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("You must be signed in to save a record.");

      const { error: insertError } = await supabase
        .from("communication_logs")
        .insert({
          owner_id: user.id,
          contact_id: relatedType === "lead" ? relatedId : null,
          client_id: relatedType === "client" ? relatedId : null,
          communication_type: communicationType,
          subject: subject.trim(),
          notes: notes.trim() || null,
          outcome: outcome.trim() || null,
          communication_date: new Date(communicationDate).toISOString(),
          follow_up_date: followUpDate || null,
          follow_up_completed: false,
        });

      if (insertError) throw insertError;

      resetForm();
      setShowForm(false);
      setMessage("Communication record saved successfully.");
      await loadData();
    } catch (err) {
      console.error("Communication save error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not save the communication record."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleFollowUp = async (log: CommunicationRecord) => {
    if (!log.follow_up_date || updatingId) return;

    setUpdatingId(log.id);
    setError("");
    setMessage("");

    try {
      const nextCompleted = !log.follow_up_completed;

      const { error: updateError } = await supabase
        .from("communication_logs")
        .update({ follow_up_completed: nextCompleted })
        .eq("id", log.id);

      if (updateError) throw updateError;

      setLogs((current) =>
        current.map((item) =>
          item.id === log.id
            ? { ...item, follow_up_completed: nextCompleted }
            : item
        )
      );

      setMessage(
        nextCompleted
          ? "Follow-up marked as completed."
          : "Follow-up reopened."
      );
    } catch (err) {
      console.error("Follow-up update error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not update the follow-up."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteCommunication = async (id: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this communication record?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("communication_logs")
      .delete()
      .eq("id", id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Communication record deleted.");
    await loadData();
  };

  const selectedPeople = relatedType === "lead" ? contacts : clients;

  const totalLeads = logs.filter(
    (log) => log.related_type === "Lead"
  ).length;

  const totalClients = logs.filter(
    (log) => log.related_type === "Client"
  ).length;

  return (
    <CrmShell>
      <main style={styles.page}>
        <div style={styles.header}>
          <div>
            <div style={styles.eyebrow}>CUSTOMER RELATIONSHIP MANAGEMENT</div>
            <h1 style={styles.heading}>Communication Log</h1>
            <p style={styles.subtitle}>
              Keep track of conversations, client interactions and lead
              follow-ups in one place.
            </p>
          </div>

          <button
            type="button"
            style={styles.primaryButton}
            onClick={() => {
              setShowForm((current) => !current);
              setMessage("");
              setError("");
            }}
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? "Close form" : "Add communication"}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              ...styles.alert,
              background: "#fef2f2",
              color: "#b91c1c",
              border: "1px solid #fecaca",
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              ...styles.alert,
              background: "#ecfdf5",
              color: "#047857",
              border: "1px solid #a7f3d0",
            }}
          >
            {message}
          </div>
        )}

        <section style={styles.stats}>
          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              <MessageSquare size={20} />
            </div>
            <div>
              <p style={styles.statValue}>{logs.length}</p>
              <div style={styles.statLabel}>Total communications</div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              <Users size={20} />
            </div>
            <div>
              <p style={styles.statValue}>{totalLeads}</p>
              <div style={styles.statLabel}>Lead communications</div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              <Building2 size={20} />
            </div>
            <div>
              <p style={styles.statValue}>{totalClients}</p>
              <div style={styles.statLabel}>Client communications</div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div
              style={{
                ...styles.statIcon,
                background: "#fff7ed",
                color: "#c2410c",
              }}
            >
              <Clock size={20} />
            </div>
            <div>
              <p style={styles.statValue}>{followUpsDue}</p>
              <div style={styles.statLabel}>Outstanding follow-ups due</div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div
              style={{
                ...styles.statIcon,
                background: "#ecfdf5",
                color: "#047857",
              }}
            >
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p style={styles.statValue}>{followUpsCompleted}</p>
              <div style={styles.statLabel}>Completed follow-ups</div>
            </div>
          </div>
        </section>

        {showForm && (
          <section style={styles.panel}>
            <div style={styles.panelHeader}>
              <h2 style={styles.panelTitle}>Add communication record</h2>
              <p style={styles.panelDescription}>
                Record the conversation, its outcome and any next steps.
              </p>
            </div>

            <form onSubmit={saveCommunication} style={styles.form}>
              <div style={styles.field}>
                <label style={styles.fieldLabel}>Related to</label>
                <select
                  style={styles.input}
                  value={relatedType}
                  onChange={(event) => {
                    setRelatedType(event.target.value as "lead" | "client");
                    setRelatedId("");
                  }}
                >
                  <option value="lead">Lead</option>
                  <option value="client">Client</option>
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.fieldLabel}>
                  Select {relatedType === "lead" ? "lead" : "client"}
                </label>
                <select
                  style={styles.input}
                  value={relatedId}
                  onChange={(event) => setRelatedId(event.target.value)}
                  required
                >
                  <option value="">Choose...</option>
                  {selectedPeople.map((person) => (
                    <option key={person.id} value={person.id}>
                      {"first_name" in person
                        ? `${person.first_name} ${person.last_name}`.trim()
                        : person.client_name}
                      {person.company_name
                        ? ` — ${person.company_name}`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.fieldLabel}>Communication type</label>
                <select
                  style={styles.input}
                  value={communicationType}
                  onChange={(event) =>
                    setCommunicationType(
                      event.target.value as CommunicationType
                    )
                  }
                >
                  <option value="call">Phone call</option>
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="meeting">Meeting</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.fieldLabel}>Date and time</label>
                <input
                  type="datetime-local"
                  style={styles.input}
                  value={communicationDate}
                  onChange={(event) =>
                    setCommunicationDate(event.target.value)
                  }
                  required
                />
              </div>

              <div style={{ ...styles.field, ...styles.fullWidth }}>
                <label style={styles.fieldLabel}>Subject</label>
                <input
                  type="text"
                  style={styles.input}
                  placeholder="e.g. Discussed website requirements"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  required
                />
              </div>

              <div style={{ ...styles.field, ...styles.fullWidth }}>
                <label style={styles.fieldLabel}>
                  Outcome (optional)
                </label>
                <textarea
                  style={styles.textarea}
                  placeholder="e.g. Client requested a quote; waiting for their feedback; meeting booked for next week..."
                  value={outcome}
                  onChange={(event) => setOutcome(event.target.value)}
                />
                <span style={styles.muted}>
                  Record the result of the conversation or the client's current
                  position.
                </span>
              </div>

              <div style={styles.field}>
                <label style={styles.fieldLabel}>
                  Follow-up date (optional)
                </label>
                <input
                  type="date"
                  style={styles.input}
                  value={followUpDate}
                  onChange={(event) => setFollowUpDate(event.target.value)}
                />
                <span style={styles.muted}>
                  You can mark this follow-up as completed later.
                </span>
              </div>

              <div style={{ ...styles.field, ...styles.fullWidth }}>
                <label style={styles.fieldLabel}>Notes (optional)</label>
                <textarea
                  style={styles.textarea}
                  placeholder="Add details about the conversation, decisions or next steps..."
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </div>

              <div style={styles.formActions}>
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={() => {
                    resetForm();
                    setShowForm(false);
                    setError("");
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  style={{
                    ...styles.primaryButton,
                    opacity: saving ? 0.7 : 1,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                  disabled={saving}
                >
                  <Plus size={16} />
                  {saving ? "Saving..." : "Save communication"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <h2 style={styles.panelTitle}>All communications</h2>
            <p style={styles.panelDescription}>
              Your communication history for leads and clients, newest first.
              Outcomes and follow-up progress appear alongside each record.
            </p>
          </div>

          <div style={styles.toolbar}>
            <div style={styles.searchWrap}>
              <Search size={17} style={styles.searchIcon} />
              <input
                type="search"
                style={styles.searchInput}
                placeholder="Search names, subjects, notes or outcomes..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              style={styles.select}
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label="Filter by communication type"
            >
              <option value="all">All types</option>
              <option value="call">Phone calls</option>
              <option value="email">Emails</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="meeting">Meetings</option>
              <option value="other">Other</option>
            </select>

            <select
              style={styles.select}
              value={personFilter}
              onChange={(event) => setPersonFilter(event.target.value)}
              aria-label="Filter by lead or client"
            >
              <option value="all">Leads &amp; clients</option>
              <option value="leads">Leads only</option>
              <option value="clients">Clients only</option>
            </select>

            <button
              type="button"
              style={styles.secondaryButton}
              onClick={() => void loadData()}
              title="Refresh communication records"
              aria-label="Refresh communication records"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div style={styles.empty}>Loading communication records...</div>
          ) : filteredLogs.length === 0 ? (
            <div style={styles.empty}>
              <MessageSquare
                size={32}
                style={{ color: "#94a3b8", marginBottom: "12px" }}
              />
              <p
                style={{
                  color: "#334155",
                  fontWeight: 650,
                  margin: "0 0 6px",
                }}
              >
                {logs.length === 0
                  ? "No communication records yet"
                  : "No matching records"}
              </p>
              <p style={{ fontSize: "13px", margin: 0 }}>
                {logs.length === 0
                  ? "Add your first communication record to get started."
                  : "Try changing your search or filters."}
              </p>
            </div>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Contact / Client</th>
                    <th style={styles.th}>Type</th>
                    <th style={styles.th}>Subject, notes &amp; outcome</th>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Follow-up</th>
                    <th style={styles.th}>Status / action</th>
                    <th style={styles.th}>Delete</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredLogs.map((log) => {
                    const TypeIcon = typeIcons[log.communication_type];
                    const hasFollowUp = Boolean(log.follow_up_date);
                    const followUpIsDue =
                      hasFollowUp &&
                      log.follow_up_date!.slice(0, 10) <= today &&
                      !log.follow_up_completed;

                    return (
                      <tr key={log.id}>
                        <td style={styles.td}>
                          <div
                            style={{
                              fontWeight: 700,
                              color: "#1e293b",
                              marginBottom: "5px",
                            }}
                          >
                            {log.related_name}
                          </div>
                          {log.related_company && (
                            <div style={styles.muted}>
                              {log.related_company}
                            </div>
                          )}
                          <span
                            style={{
                              display: "inline-block",
                              marginTop: "7px",
                              fontSize: "10px",
                              fontWeight: 700,
                              color:
                                log.related_type === "Lead"
                                  ? "#075985"
                                  : "#047857",
                              background:
                                log.related_type === "Lead"
                                  ? "#e0f2fe"
                                  : "#d1fae5",
                              padding: "4px 7px",
                              borderRadius: "5px",
                            }}
                          >
                            {log.related_type}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <span style={styles.typeBadge}>
                            <TypeIcon size={13} />
                            {typeLabels[log.communication_type] ??
                              log.communication_type}
                          </span>
                        </td>

                        <td style={{ ...styles.td, maxWidth: "340px" }}>
                          <div
                            style={{
                              fontWeight: 650,
                              color: "#1e293b",
                              marginBottom: "5px",
                            }}
                          >
                            {log.subject}
                          </div>

                          {log.notes && (
                            <div
                              style={{
                                color: "#718096",
                                fontSize: "12px",
                                lineHeight: 1.5,
                                whiteSpace: "pre-wrap",
                                overflowWrap: "anywhere",
                              }}
                            >
                              {log.notes}
                            </div>
                          )}

                          {log.outcome && (
                            <div style={styles.outcome}>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  fontWeight: 700,
                                  marginBottom: "4px",
                                }}
                              >
                                <ClipboardCheck size={14} />
                                Outcome
                              </div>
                              {log.outcome}
                            </div>
                          )}

                          {!log.notes && !log.outcome && (
                            <span style={styles.muted}>
                              No notes or outcome recorded
                            </span>
                          )}
                        </td>

                        <td style={styles.td}>
                          {formatDateTime(log.communication_date)}
                        </td>

                        <td style={styles.td}>
                          {log.follow_up_date ? (
                            <span
                              style={{
                                color: followUpIsDue ? "#c2410c" : "#475569",
                                fontWeight: followUpIsDue ? 700 : 500,
                                fontSize: "12px",
                              }}
                            >
                              {formatDate(log.follow_up_date)}
                              {followUpIsDue && (
                                <span
                                  style={{
                                    display: "block",
                                    fontSize: "10px",
                                    marginTop: "4px",
                                  }}
                                >
                                  Overdue / due
                                </span>
                              )}
                            </span>
                          ) : (
                            <span style={styles.muted}>No follow-up</span>
                          )}
                        </td>

                        <td style={styles.td}>
                          {hasFollowUp ? (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-start",
                                gap: "8px",
                              }}
                            >
                              <span
                                style={{
                                  ...styles.statusBadge,
                                  background: log.follow_up_completed
                                    ? "#ecfdf5"
                                    : followUpIsDue
                                      ? "#fff7ed"
                                      : "#eff6ff",
                                  color: log.follow_up_completed
                                    ? "#047857"
                                    : followUpIsDue
                                      ? "#c2410c"
                                      : "#1d4ed8",
                                }}
                              >
                                {log.follow_up_completed ? (
                                  <CheckCircle2 size={13} />
                                ) : (
                                  <Circle size={13} />
                                )}
                                {log.follow_up_completed
                                  ? "Completed"
                                  : followUpIsDue
                                    ? "Outstanding"
                                    : "Pending"}
                              </span>

                              <button
                                type="button"
                                style={{
                                  ...styles.actionButton,
                                  opacity:
                                    updatingId === log.id ? 0.65 : 1,
                                  cursor:
                                    updatingId === log.id
                                      ? "not-allowed"
                                      : "pointer",
                                }}
                                disabled={updatingId !== null}
                                onClick={() => void toggleFollowUp(log)}
                              >
                                {log.follow_up_completed ? (
                                  <Circle size={13} />
                                ) : (
                                  <CheckCircle2 size={13} />
                                )}
                                {updatingId === log.id
                                  ? "Updating..."
                                  : log.follow_up_completed
                                    ? "Reopen"
                                    : "Mark complete"}
                              </button>
                            </div>
                          ) : (
                            <span style={styles.muted}>Not required</span>
                          )}
                        </td>

                        <td style={styles.td}>
                          <button
                            type="button"
                            style={styles.deleteButton}
                            onClick={() => void deleteCommunication(log.id)}
                            title="Delete communication"
                            aria-label="Delete communication"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filteredLogs.length > 0 && (
            <div
              style={{
                padding: "13px 20px",
                color: "#718096",
                fontSize: "12px",
              }}
            >
              Showing {filteredLogs.length} of {logs.length} communication
              records
            </div>
          )}
        </section>
      </main>
    </CrmShell>
  );
}
