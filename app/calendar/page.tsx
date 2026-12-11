
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { ChevronLeft, ChevronRight, CalendarDays, RefreshCw } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type Task = {
  id: string;
  title: string;
  description: string | null;
  task_type: string;
  due_date: string | null;
  status: string;
  priority: string;
  client_id: string | null;
  project_id: string | null;
};

type Project = {
  id: string;
  project_name: string;
  due_date: string | null;
  status: string;
  client_id: string | null;
};

type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  type: "task" | "project";
  category: string;
  status: string;
  priority?: string;
  href: string;
};

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value: string) {
  return parseDate(value).toLocaleDateString("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatMonth(date: Date) {
  return date.toLocaleDateString("en-ZA", {
    month: "long",
    year: "numeric",
  });
}

function formatTaskType(value: string) {
  const types: Record<string, string> = {
    manual: "General task",
    invoice_preparation: "Invoice preparation",
    payment_follow_up: "Payment follow-up",
    project_deadline: "Project deadline",
  };

  return types[value] ?? value.replaceAll("_", " ");
}

function formatStatus(value: string) {
  const statuses: Record<string, string> = {
    open: "To do",
    in_progress: "In progress",
    completed: "Completed",
    cancelled: "Cancelled",
  };

  return statuses[value] ?? value;
}

function getEventStyle(event: CalendarEvent): CSSProperties {
  if (event.type === "project") {
    return {
      background: "#e8f4ff",
      color: "#095bc2",
      borderLeft: "3px solid #095bc2",
    };
  }

  if (event.category === "payment_follow_up") {
    return {
      background: "#fff0ed",
      color: "#b54732",
      borderLeft: "3px solid #d65b45",
    };
  }

  if (event.category === "invoice_preparation") {
    return {
      background: "#e9f8f7",
      color: "#087e79",
      borderLeft: "3px solid #0a94a0",
    };
  }

  if (event.status === "completed") {
    return {
      background: "#edf1ed",
      color: "#667466",
      borderLeft: "3px solid #829382",
      opacity: 0.75,
    };
  }

  if (event.status === "cancelled") {
    return {
      background: "#f1f1f1",
      color: "#888888",
      borderLeft: "3px solid #aaaaaa",
      opacity: 0.65,
    };
  }

  return {
    background: "#eef2ff",
    color: "#3c4caa",
    borderLeft: "3px solid #5968c7",
  };
}

export default function CalendarPage() {
  const supabase = useMemo(() => createClient(), []);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));

  const today = dateKey(new Date());

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in again to view your calendar.");
      setTasks([]);
      setProjects([]);
      setLoading(false);
      return;
    }

    const [taskResult, projectResult] = await Promise.all([
      supabase
        .from("tasks")
        .select(
          "id, title, description, task_type, due_date, status, priority, client_id, project_id"
        )
        .eq("owner_id", user.id)
        .not("due_date", "is", null),

      supabase
        .from("projects")
        .select("id, project_name, due_date, status, client_id")
        .eq("owner_id", user.id)
        .not("due_date", "is", null),
    ]);

    if (taskResult.error) {
      setError(`Could not load tasks: ${taskResult.error.message}`);
      setTasks([]);
    } else {
      setTasks((taskResult.data ?? []) as Task[]);
    }

    if (projectResult.error) {
      setError((current) =>
        current
          ? `${current} | Could not load projects: ${projectResult.error.message}`
          : `Could not load projects: ${projectResult.error.message}`
      );
      setProjects([]);
    } else {
      setProjects((projectResult.data ?? []) as Project[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const events = useMemo<CalendarEvent[]>(() => {
    const taskEvents: CalendarEvent[] = tasks
      .filter((task) => Boolean(task.due_date))
      .map((task) => ({
        id: `task-${task.id}`,
        title: task.title,
        date: task.due_date as string,
        type: "task",
        category: task.task_type,
        status: task.status,
        priority: task.priority,
        href: "/tasks",
      }));

    const projectEvents: CalendarEvent[] = projects
      .filter((project) => Boolean(project.due_date))
      .map((project) => ({
        id: `project-${project.id}`,
        title: project.project_name,
        date: project.due_date as string,
        type: "project",
        category: "project_deadline",
        status: project.status,
        href: "/projects",
      }));

    return [...taskEvents, ...projectEvents].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [tasks, projects]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      1
    );

    const lastDay = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + 1,
      0
    );

    // Monday is the first day of the calendar week.
    const startOffset = (firstDay.getDay() + 6) % 7;
    const endOffset = (lastDay.getDay() + 6) % 7;

    const startDate = new Date(firstDay);
    startDate.setDate(firstDay.getDate() - startOffset);

    const endDate = new Date(lastDay);
    endDate.setDate(lastDay.getDate() + (6 - endOffset));

    const days: Date[] = [];
    const cursor = new Date(startDate);

    while (cursor <= endDate) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    return days;
  }, [currentMonth]);

  const selectedEvents = events.filter(
    (event) => event.date === selectedDate
  );

  const monthEvents = events.filter((event) => {
    const date = parseDate(event.date);

    return (
      date.getFullYear() === currentMonth.getFullYear() &&
      date.getMonth() === currentMonth.getMonth()
    );
  });

  const overdueCount = events.filter(
    (event) =>
      event.type === "task" &&
      event.date < today &&
      !["completed", "cancelled"].includes(event.status)
  ).length;

  const projectDeadlineCount = monthEvents.filter(
    (event) => event.type === "project"
  ).length;

  const taskCount = monthEvents.filter(
    (event) => event.type === "task"
  ).length;

  function changeMonth(amount: number) {
    setCurrentMonth(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() + amount,
          1
        )
    );
  }

  function goToToday() {
    const now = new Date();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(dateKey(now));
  }

  const calendarStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    borderTop: "1px solid #e7eaf0",
    borderLeft: "1px solid #e7eaf0",
  };

  const dayStyle: CSSProperties = {
    minHeight: "125px",
    padding: "9px",
    borderRight: "1px solid #e7eaf0",
    borderBottom: "1px solid #e7eaf0",
    background: "#ffffff",
    minWidth: 0,
  };

  const agendaCardStyle: CSSProperties = {
    padding: "13px 15px",
    border: "1px solid #e7eaf0",
    borderRadius: "9px",
    background: "#ffffff",
  };

  return (
    <CrmShell>
      <main className="content contacts-page">
        <header className="page-header">
          <div>
            <h1>Calendar</h1>
            <p>
              View your tasks, client reminders and project deadlines in one
              place.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={15} style={{ marginRight: 6 }} />
            Refresh
          </button>
        </header>

        {error && (
          <div className="settings-alert error" role="alert">
            {error}
          </div>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <span>Tasks this month</span>
            <strong>{taskCount}</strong>
          </article>

          <article className="stat-card">
            <span>Project deadlines</span>
            <strong>{projectDeadlineCount}</strong>
          </article>

          <article className="stat-card">
            <span>Overdue tasks</span>
            <strong>{overdueCount}</strong>
          </article>

          <article className="stat-card">
            <span>Total calendar entries</span>
            <strong>{monthEvents.length}</strong>
          </article>
        </section>

        <section
          className="contacts-panel"
          style={{ padding: "18px", overflow: "hidden" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginBottom: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <CalendarDays size={23} color="#095bc2" />
              <h2 style={{ margin: 0, fontSize: "20px" }}>
                {formatMonth(currentMonth)}
              </h2>
            </div>

            <div
              style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
              }}
            >
              <button
                type="button"
                className="secondary-button"
                onClick={goToToday}
              >
                Today
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => changeMonth(-1)}
                aria-label="Previous month"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => changeMonth(1)}
                aria-label="Next month"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              marginBottom: "0",
            }}
          >
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
              (day) => (
                <div
                  key={day}
                  style={{
                    textAlign: "center",
                    padding: "10px 2px",
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#667085",
                  }}
                >
                  {day}
                </div>
              )
            )}
          </div>

          {loading ? (
            <div className="empty-state">Loading calendar...</div>
          ) : (
            <div style={calendarStyle}>
              {calendarDays.map((day) => {
                const key = dateKey(day);
                const isCurrentMonth =
                  day.getMonth() === currentMonth.getMonth();
                const isToday = key === today;
                const isSelected = key === selectedDate;

                const dayEvents = events.filter(
                  (event) => event.date === key
                );

                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    aria-label={`${formatDate(key)}, ${dayEvents.length} events`}
                    aria-pressed={isSelected}
                    style={{
                      ...dayStyle,
                      cursor: "pointer",
                      textAlign: "left",
                      background: isSelected ? "#f0f6ff" : "#ffffff",
                      outline: isSelected
                        ? "2px solid #095bc2"
                        : "none",
                      outlineOffset: "-2px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "7px",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "27px",
                          height: "27px",
                          borderRadius: "50%",
                          background: isToday ? "#095bc2" : "transparent",
                          color: isToday
                            ? "#ffffff"
                            : isCurrentMonth
                              ? "#252b36"
                              : "#aeb4bf",
                          fontWeight: isToday || isSelected ? 700 : 500,
                          fontSize: "13px",
                        }}
                      >
                        {day.getDate()}
                      </span>

                      {dayEvents.length > 0 && (
                        <span
                          style={{
                            fontSize: "10px",
                            color: "#667085",
                          }}
                        >
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                      }}
                    >
                      {dayEvents.slice(0, 3).map((event) => (
                        <div
                          key={event.id}
                          style={{
                            ...getEventStyle(event),
                            borderRadius: "3px",
                            padding: "4px 5px",
                            fontSize: "10px",
                            lineHeight: 1.35,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={event.title}
                        >
                          {event.title}
                        </div>
                      ))}

                      {dayEvents.length > 3 && (
                        <span
                          style={{
                            fontSize: "10px",
                            color: "#667085",
                          }}
                        >
                          +{dayEvents.length - 3} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "16px",
              flexWrap: "wrap",
              marginTop: "16px",
              fontSize: "12px",
              color: "#667085",
            }}
          >
            {[
              { label: "General tasks", color: "#5968c7" },
              { label: "Invoice preparation", color: "#0a94a0" },
              { label: "Payment follow-up", color: "#d65b45" },
              { label: "Project deadlines", color: "#095bc2" },
            ].map((item) => (
              <span
                key={item.label}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span
                  style={{
                    width: "9px",
                    height: "9px",
                    borderRadius: "2px",
                    background: item.color,
                  }}
                />
                {item.label}
              </span>
            ))}
          </div>
        </section>

        <section className="contacts-panel" style={{ marginTop: "20px" }}>
          <div style={{ padding: "18px 20px 10px" }}>
            <h2 style={{ margin: 0, fontSize: "18px" }}>
              {formatDate(selectedDate)}
            </h2>
            <p style={{ margin: "5px 0 0", color: "#667085", fontSize: "13px" }}>
              {selectedEvents.length} calendar{" "}
              {selectedEvents.length === 1 ? "entry" : "entries"} on this date
            </p>
          </div>

          <div
            style={{
              padding: "10px 20px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            {selectedEvents.length === 0 ? (
              <div className="empty-state">
                <h3>Nothing scheduled</h3>
                <p>
                  There are no tasks or project deadlines scheduled for this
                  date.
                </p>
              </div>
            ) : (
              selectedEvents.map((event) => (
                <article
                  key={event.id}
                  style={{
                    ...agendaCardStyle,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "14px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginBottom: "6px",
                      }}
                    >
                      <span
                        style={{
                          ...getEventStyle(event),
                          padding: "4px 8px",
                          borderRadius: "4px",
                          fontSize: "11px",
                          fontWeight: 600,
                        }}
                      >
                        {event.type === "project"
                          ? "Project deadline"
                          : formatTaskType(event.category)}
                      </span>

                      {event.priority && (
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#667085",
                          }}
                        >
                          {event.priority.charAt(0).toUpperCase() +
                            event.priority.slice(1)}{" "}
                          priority
                        </span>
                      )}
                    </div>

                    <strong style={{ display: "block", fontSize: "14px" }}>
                      {event.title}
                    </strong>

                    <span
                      style={{
                        display: "inline-block",
                        marginTop: "5px",
                        fontSize: "12px",
                        color: "#667085",
                      }}
                    >
                      {event.type === "task"
                        ? formatStatus(event.status)
                        : `Project status: ${event.status}`}
                    </span>
                  </div>

                  <Link
                    href={event.href}
                    className="secondary-button"
                    style={{ textDecoration: "none" }}
                  >
                    {event.type === "project"
                      ? "View projects"
                      : "View tasks"}
                  </Link>
                </article>
              ))
            )}
          </div>
        </section>
      </main>
    </CrmShell>
  );
}
