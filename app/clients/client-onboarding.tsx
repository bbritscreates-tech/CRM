
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import {
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Plus,
  Trash2,
} from "lucide-react";

type OnboardingStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "not_applicable";

type OnboardingTask = {
  id: string;
  title: string;
  description: string | null;
  status: OnboardingStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
};

type Props = {
  clientId: string;
};

const starterTasks = [
  {
    title: "Confirm services and agreed scope",
    description: "Confirm exactly which services the client has signed up for and what is included.",
  },
  {
    title: "Send and confirm service agreement",
    description: "Send the relevant agreement and confirm acceptance.",
  },
  {
    title: "Collect business and contact details",
    description: "Confirm business name, contact details, address and other relevant information.",
  },
  {
    title: "Collect brand assets",
    description: "Request the client's logo, brand colours, fonts and other visual assets.",
  },
  {
    title: "Collect account access",
    description: "Arrange access to relevant social media accounts, website hosting or other platforms.",
  },
  {
    title: "Confirm goals and target audience",
    description: "Discuss the client's objectives, ideal customers and desired results.",
  },
  {
    title: "Agree content or project plan",
    description: "Confirm the content strategy, deliverables, milestones or project plan.",
  },
  {
    title: "Confirm communication and approval process",
    description: "Agree how communication, feedback and content approvals will be handled.",
  },
  {
    title: "Confirm billing and payment arrangements",
    description: "Confirm pricing, payment dates and billing arrangements.",
  },
  {
    title: "Schedule kickoff or start date",
    description: "Confirm when work will officially begin.",
  },
];

const statusLabels: Record<OnboardingStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  not_applicable: "Not applicable",
};

const statusColors: Record<OnboardingStatus, string> = {
  pending: "#64748b",
  in_progress: "#095bc2",
  completed: "#15803d",
  not_applicable: "#8b5cf6",
};

export default function ClientOnboarding({ clientId }: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [tasks, setTasks] = useState<OnboardingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState("");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("client_onboarding_tasks")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: true });

    if (loadError) {
      setError(loadError.message);
      setTasks([]);
    } else {
      setTasks((data || []) as OnboardingTask[]);
    }

    setLoading(false);
  }, [clientId, supabase]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const completedCount = tasks.filter(
    (task) =>
      task.status === "completed" ||
      task.status === "not_applicable"
  ).length;

  const progress =
    tasks.length > 0
      ? Math.round((completedCount / tasks.length) * 100)
      : 0;

  async function createStarterChecklist() {
    setSaving(true);
    setError("");
    setNotice("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setError("Please sign in again before creating the checklist.");
      setSaving(false);
      return;
    }

    const rows = starterTasks.map((task) => ({
      owner_id: user.id,
      client_id: clientId,
      title: task.title,
      description: task.description,
      status: "pending" as const,
    }));

    const { error: insertError } = await supabase
      .from("client_onboarding_tasks")
      .insert(rows);

    if (insertError) {
      setError(insertError.message);
    } else {
      setNotice("Starter checklist created successfully.");
      await loadTasks();
    }

    setSaving(false);
  }

  async function addCustomTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newTitle.trim()) {
      setError("Please enter a task title.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setError("Please sign in again before adding a task.");
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("client_onboarding_tasks")
      .insert({
        owner_id: user.id,
        client_id: clientId,
        title: newTitle.trim(),
        description: newDescription.trim() || null,
        due_date: newDueDate || null,
        status: "pending",
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setNewTitle("");
      setNewDescription("");
      setNewDueDate("");
      setNotice("Task added successfully.");
      await loadTasks();
    }

    setSaving(false);
  }

  
async function updateStatus(
  task: OnboardingTask,
  status: OnboardingStatus
) {
  setError("");
  setNotice("");

  const completedAt =
    status === "completed" ? new Date().toISOString() : null;

  const { data, error: updateError } = await supabase
    .from("client_onboarding_tasks")
    .update({
      status: status,
      completed_at: completedAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", task.id)
    .eq("client_id", clientId)
    .select("id, status")
    .single();

  if (updateError) {
    setError(`Could not update task: ${updateError.message}`);
    return;
  }

  if (!data || data.status !== status) {
    setError("The task status was not updated. Please try again.");
    return;
  }

  setTasks((currentTasks) =>
    currentTasks.map((item) =>
      item.id === task.id
        ? {
            ...item,
            status,
            completed_at: completedAt,
          }
        : item
    )
  );
}


  async function saveNotes(task: OnboardingTask) {
    setError("");
    setNotice("");

    const { error: updateError } = await supabase
      .from("client_onboarding_tasks")
      .update({
        description: editingNotes.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", task.id)
      .eq("client_id", clientId);

    if (updateError) {
      setError(updateError.message);
    } else {
      setEditingNotesId(null);
      setEditingNotes("");
      setNotice("Task notes saved.");
      await loadTasks();
    }
  }

  async function deleteTask(task: OnboardingTask) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${task.title}"?`
    );

    if (!confirmed) return;

    setError("");
    setNotice("");

    const { error: deleteError } = await supabase
      .from("client_onboarding_tasks")
      .delete()
      .eq("id", task.id)
      .eq("client_id", clientId);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setNotice("Task deleted.");
      await loadTasks();
    }
  }

  const styles: Record<string, React.CSSProperties> = {
    panel: {
      background: "#ffffff",
      border: "1px solid #e2e8f0",
      borderRadius: 14,
      padding: 22,
      color: "#1e293b",
    },
    muted: {
      color: "#64748b",
      fontSize: 13,
    },
    button: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      padding: "9px 14px",
      borderRadius: 8,
      border: "none",
      background: "#095bc2",
      color: "#ffffff",
      fontWeight: 600,
      cursor: "pointer",
      fontSize: 13,
    },
    secondaryButton: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      padding: "8px 11px",
      borderRadius: 8,
      border: "1px solid #cbd5e1",
      background: "#ffffff",
      color: "#334155",
      fontWeight: 500,
      cursor: "pointer",
      fontSize: 12,
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "10px 12px",
      border: "1px solid #cbd5e1",
      borderRadius: 8,
      background: "#ffffff",
      color: "#1e293b",
      fontSize: 13,
      outline: "none",
    },
  };

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section style={styles.panel}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <ClipboardCheck size={21} color="#095bc2" />
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                Client onboarding
              </h3>
            </div>
            <p style={{ ...styles.muted, margin: "7px 0 0" }}>
              Track the steps required to get this client ready.
            </p>
          </div>

          {tasks.length === 0 && !loading && (
            <button
              type="button"
              style={styles.button}
              onClick={createStarterChecklist}
              disabled={saving}
            >
              <ClipboardCheck size={15} />
              {saving ? "Creating..." : "Create starter checklist"}
            </button>
          )}
        </div>

        {tasks.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                marginBottom: 9,
                fontSize: 13,
              }}
            >
              <strong>Onboarding progress</strong>
              <span style={{ color: "#64748b" }}>
                {completedCount} of {tasks.length} completed
              </span>
            </div>

            <div
              style={{
                height: 9,
                background: "#e2e8f0",
                borderRadius: 20,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${progress}%`,
                  background: "linear-gradient(90deg, #095bc2, #0bc5ea)",
                  borderRadius: 20,
                  transition: "width 0.2s ease",
                }}
              />
            </div>

            <div
              style={{
                marginTop: 7,
                textAlign: "right",
                color: "#095bc2",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {progress}%
            </div>
          </div>
        )}

        {loading && (
          <p style={{ ...styles.muted, marginTop: 22 }}>
            Loading onboarding tasks...
          </p>
        )}

        {!loading && tasks.length === 0 && (
          <div
            style={{
              marginTop: 24,
              padding: 25,
              border: "1px dashed #cbd5e1",
              borderRadius: 10,
              textAlign: "center",
            }}
          >
            <ClipboardCheck
              size={30}
              color="#94a3b8"
              style={{ margin: "0 auto 10px" }}
            />
            <strong style={{ display: "block", fontSize: 14 }}>
              No onboarding checklist yet
            </strong>
            <p style={{ ...styles.muted, margin: "7px 0 0" }}>
              Create the starter checklist to begin tracking this client's
              onboarding.
            </p>
          </div>
        )}
      </section>

      {error && (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: "#fef2f2",
            color: "#b91c1c",
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: "#f0fdf4",
            color: "#166534",
            fontSize: 13,
          }}
        >
          {notice}
        </div>
      )}

      {!loading && tasks.length > 0 && (
        <section style={styles.panel}>
          <h3 style={{ margin: "0 0 16px", fontSize: 16 }}>
            Onboarding checklist
          </h3>

          <div style={{ display: "grid", gap: 12 }}>
            {tasks.map((task) => (
              <div
                key={task.id}
                style={{
                  padding: 15,
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  background:
                    task.status === "completed" ? "#f8fafc" : "#ffffff",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", gap: 10, minWidth: 0 }}>
                    {task.status === "completed" ? (
                      <CheckCircle2
                        size={19}
                        color="#15803d"
                        style={{ flexShrink: 0, marginTop: 1 }}
                      />
                    ) : (
                      <Circle
                        size={19}
                        color={statusColors[task.status]}
                        style={{ flexShrink: 0, marginTop: 1 }}
                      />
                    )}

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: 14,
                          color: "#1e293b",
                          textDecoration:
                            task.status === "completed"
                              ? "line-through"
                              : "none",
                        }}
                      >
                        {task.title}
                      </strong>

                      {task.description && (
                        <p
                          style={{
                            ...styles.muted,
                            margin: "5px 0 0",
                            lineHeight: 1.5,
                          }}
                        >
                          {task.description}
                        </p>
                      )}

                      {task.due_date && (
                        <p style={{ ...styles.muted, margin: "7px 0 0" }}>
                          Due: {new Date(`${task.due_date}T00:00:00`).toLocaleDateString("en-ZA")}
                        </p>
                      )}

                      <span
                        style={{
                          display: "inline-block",
                          marginTop: 9,
                          padding: "4px 8px",
                          borderRadius: 20,
                          background: `${statusColors[task.status]}15`,
                          color: statusColors[task.status],
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        {statusLabels[task.status]}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    title="Delete task"
                    onClick={() => void deleteTask(task)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#94a3b8",
                      cursor: "pointer",
                      padding: 4,
                      flexShrink: 0,
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 9,
                    flexWrap: "wrap",
                    alignItems: "center",
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  <select
                    aria-label={`Status for ${task.title}`}
                    value={task.status}
                    onChange={(event) =>
                      void updateStatus(
                        task,
                        event.target.value as OnboardingStatus
                      )
                    }
                    style={{
                      ...styles.input,
                      width: "auto",
                      minWidth: 145,
                      padding: "7px 9px",
                    }}
                  >
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    style={styles.secondaryButton}
                    onClick={() => {
                      setEditingNotesId(task.id);
                      setEditingNotes(task.description || "");
                    }}
                  >
                    Edit notes
                  </button>
                </div>

                {editingNotesId === task.id && (
                  <div style={{ marginTop: 12, display: "grid", gap: 9 }}>
                    <textarea
                      value={editingNotes}
                      onChange={(event) => setEditingNotes(event.target.value)}
                      placeholder="Add notes or details for this task..."
                      rows={3}
                      style={{
                        ...styles.input,
                        resize: "vertical",
                        fontFamily: "inherit",
                      }}
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        style={styles.button}
                        onClick={() => void saveNotes(task)}
                      >
                        Save notes
                      </button>
                      <button
                        type="button"
                        style={styles.secondaryButton}
                        onClick={() => {
                          setEditingNotesId(null);
                          setEditingNotes("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section style={styles.panel}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Plus size={19} color="#095bc2" />
          <h3 style={{ margin: 0, fontSize: 16 }}>Add a custom task</h3>
        </div>

        <p style={{ ...styles.muted, margin: "7px 0 16px" }}>
          Add any additional onboarding steps required for this client.
        </p>

        <form onSubmit={addCustomTask} style={{ display: "grid", gap: 12 }}>
          <div>
            <label
              htmlFor="onboarding-title"
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 6,
              }}
            >
              Task title *
            </label>
            <input
              id="onboarding-title"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="e.g. Arrange website hosting"
              style={styles.input}
              required
            />
          </div>

          <div>
            <label
              htmlFor="onboarding-description"
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 6,
              }}
            >
              Description or notes
            </label>
            <textarea
              id="onboarding-description"
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
              placeholder="Add any useful details..."
              rows={3}
              style={{
                ...styles.input,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          <div>
            <label
              htmlFor="onboarding-due-date"
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 6,
              }}
            >
              Due date
            </label>
            <input
              id="onboarding-due-date"
              type="date"
              value={newDueDate}
              onChange={(event) => setNewDueDate(event.target.value)}
              style={{ ...styles.input, maxWidth: 250 }}
            />
          </div>

          <div>
            <button
              type="submit"
              style={styles.button}
              disabled={saving}
            >
              <Plus size={15} />
              {saving ? "Saving..." : "Add task"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
