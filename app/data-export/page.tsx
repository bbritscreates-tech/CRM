
"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  ShieldCheck,
  Users,
  BriefcaseBusiness,
  Layers3,
  ReceiptText,
  Wallet,
  ClipboardList,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type ExportItem = {
  id: string;
  title: string;
  description: string;
  table: string;
  icon: typeof Users;
};

const exportItems: ExportItem[] = [
  {
    id: "clients",
    title: "Clients",
    description: "Client details, contact information and account status.",
    table: "clients",
    icon: Users,
  },
  {
    id: "contacts",
    title: "Leads & Contacts",
    description: "Lead names, contact details, sources and statuses.",
    table: "contacts",
    icon: Users,
  },
  {
    id: "projects",
    title: "Projects",
    description: "Project details, budgets, deadlines and progress.",
    table: "projects",
    icon: BriefcaseBusiness,
  },
  {
    id: "services",
    title: "Services",
    description: "Your service catalogue, pricing and billing types.",
    table: "services",
    icon: Layers3,
  },
  {
    id: "client-services",
    title: "Client Services",
    description: "Agreed client services, rates and billing schedules.",
    table: "client_services",
    icon: Layers3,
  },
  {
    id: "invoices",
    title: "Invoices & Quotes",
    description: "Invoice and quote details, totals, dates and statuses.",
    table: "invoices",
    icon: ReceiptText,
  },
  {
    id: "payments",
    title: "Payments",
    description: "Payment dates, amounts, methods and references.",
    table: "payments",
    icon: Wallet,
  },
  {
    id: "expenses",
    title: "Expenses",
    description: "Business expenses, suppliers, categories and amounts.",
    table: "expenses",
    icon: Wallet,
  },
  {
    id: "tasks",
    title: "Tasks",
    description: "Task descriptions, priorities, due dates and statuses.",
    table: "tasks",
    icon: ClipboardList,
  },
];

function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return "";

  let text: string;

  if (typeof value === "object") {
    text = JSON.stringify(value);
  } else {
    text = String(value);
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: Record<string, unknown>[], table: string) {
  if (rows.length === 0) return false;

  const columns = Array.from(
    new Set(rows.flatMap((row) => Object.keys(row)))
  );

  const csv = [
    columns.map(escapeCsvValue).join(","),
    ...rows.map((row) =>
      columns.map((column) => escapeCsvValue(row[column])).join(",")
    ),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = `${table}-export-${date}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return true;
}

export default function DataExportPage() {
  const supabase = useMemo(() => createClient(), []);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  async function handleExport(item: ExportItem) {
    if (loadingId) return;

    setLoadingId(item.id);
    setMessage(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          "You must be signed in to export your business records. Please sign in again."
        );
      }

      const { data, error } = await supabase
        .from(item.table)
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      const rows = (data ?? []) as Record<string, unknown>[];

      if (rows.length === 0) {
        setMessage({
          type: "info",
          text: `There are no ${item.title.toLowerCase()} records to export yet.`,
        });
        return;
      }

      const downloaded = downloadCsv(rows, item.table);

      if (downloaded) {
        setMessage({
          type: "success",
          text: `${item.title}: ${rows.length} record${rows.length === 1 ? "" : "s"} exported successfully.`,
        });
      }
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? `Could not export ${item.title.toLowerCase()}: ${error.message}`
            : "An unexpected error occurred while exporting your data.",
      });
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <CrmShell>
      <div className="content data-export-page mx-auto w-full max-w-7xl space-y-7 p-4 sm:p-6 lg:p-8">
        <header>
          <div className="data-export-eyebrow">
            <Archive size={17} />
            DATA MANAGEMENT
          </div>

          <h1 className="data-export-title">Data Backup &amp; Export</h1>

          <p className="data-export-description">
            Download copies of your business records as CSV files for
            safekeeping, reviewing or opening in Excel.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="data-export-info-card">
            <div className="data-export-icon mb-4">
              <FileSpreadsheet size={22} />
            </div>
            <h2>CSV downloads</h2>
            <p className="mt-2">
              Export individual record types into files that can be opened
              in spreadsheet applications.
            </p>
          </div>

          <div className="data-export-info-card">
            <div className="data-export-icon data-export-icon--cyan mb-4">
              <ShieldCheck size={22} />
            </div>
            <h2>Account-scoped exports</h2>
            <p className="mt-2">
              Each export requests records belonging to your signed-in
              account and remains subject to Supabase access policies.
            </p>
          </div>

          <div className="data-export-info-card sm:col-span-2 lg:col-span-1">
            <div className="data-export-icon data-export-icon--amber mb-4">
              <Archive size={22} />
            </div>
            <h2>Keep your own copies</h2>
            <p className="mt-2">
              Store exported files somewhere secure. CSV exports are not a
              full database backup and do not include database settings.
            </p>
          </div>
        </div>

        {message && (
          <div
            role="status"
            className={`data-export-message ${
              message.type === "success"
                ? "data-export-message--success"
                : message.type === "error"
                  ? "data-export-message--error"
                  : "data-export-message--info"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="mt-0.5 shrink-0" size={19} />
            ) : (
              <AlertCircle className="mt-0.5 shrink-0" size={19} />
            )}
            <p>{message.text}</p>
          </div>
        )}

        <section>
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Export your records
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose a category to download its records as a separate CSV file.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {exportItems.map((item) => {
              const Icon = item.icon;
              const isLoading = loadingId === item.id;
              const isDisabled = loadingId !== null;

              return (
                <div key={item.id} className="data-export-card">
                  <div className="flex items-start gap-3">
                    <div className="data-export-icon shrink-0">
                      <Icon size={20} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3>{item.title}</h3>
                      <p className="mt-1">{item.description}</p>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => handleExport(item)}
                      disabled={isDisabled}
                      className="data-export-button"
                    >
                      {isLoading ? (
                        <>
                          <LoaderCircle size={17} className="animate-spin" />
                          Preparing export...
                        </>
                      ) : (
                        <>
                          <Download size={17} />
                          Export CSV
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="data-export-warning">
          <h2>Before you rely on an export</h2>
          <ul className="mt-2 list-disc space-y-1">
            <li>
              Download the categories you need and store them securely.
            </li>
            <li>
              Keep the original CSV files unchanged if you intend to use them
              as reference copies.
            </li>
            <li>
              This page does not restore records, create a ZIP archive or
              replace a full Supabase database backup.
            </li>
          </ul>
        </div>
      </div>
    </CrmShell>
  );
}
