
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  AlertCircle,
  CalendarDays,
  RefreshCw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import CrmShell from "@/components/crm-shell";
import { createClient } from "@/lib/supabase-browser";

type BillingFrequency =
  | "once"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "annually"
  | "custom";

type ClientService = {
  id: string;
  client_id: string;
  service_name: string;
  agreed_rate: number;
  billing_frequency: BillingFrequency;
  start_date: string | null;
  end_date: string | null;
  next_billing_date: string | null;
  status: string;
};

type Client = {
  id: string;
  client_name: string;
  company_name: string | null;
};

type ForecastItem = {
  serviceName: string;
  clientName: string;
  amount: number;
  billingDate: string;
  frequency: string;
};

type ForecastMonth = {
  key: string;
  label: string;
  amount: number;
  items: ForecastItem[];
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonths(dateString: string, months: number) {
  const [year, month, day] = dateString.split("-").map(Number);
  const firstOfTargetMonth = new Date(
    Date.UTC(year, month - 1 + months, 1)
  );
  const lastDay = new Date(
    Date.UTC(
      firstOfTargetMonth.getUTCFullYear(),
      firstOfTargetMonth.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  firstOfTargetMonth.setUTCDate(Math.min(day, lastDay));
  return firstOfTargetMonth.toISOString().slice(0, 10);
}

function nextBillingDate(
  date: string,
  frequency: BillingFrequency
): string | null {
  switch (frequency) {
    case "weekly":
      return addDays(date, 7);
    case "monthly":
      return addMonths(date, 1);
    case "quarterly":
      return addMonths(date, 3);
    case "annually":
      return addMonths(date, 12);
    default:
      return null;
  }
}

function frequencyLabel(frequency: BillingFrequency) {
  const labels: Record<BillingFrequency, string> = {
    once: "Once-off",
    weekly: "Weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
    annually: "Annually",
    custom: "Custom",
  };

  return labels[frequency] || frequency;
}

function formatDate(date: string) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function monthLabel(date: Date) {
  return date.toLocaleDateString("en-ZA", {
    month: "long",
    year: "numeric",
  });
}

export default function RevenueForecastPage() {
  const supabase = useMemo(() => createClient(), []);

  const [services, setServices] = useState<ClientService[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadForecastData = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: serviceData, error: serviceError } = await supabase
      .from("client_services")
      .select(
        "id, client_id, service_name, agreed_rate, billing_frequency, start_date, end_date, next_billing_date, status"
      )
      .eq("status", "active");

    if (serviceError) {
      setError(serviceError.message);
      setServices([]);
      setClients([]);
      setLoading(false);
      return;
    }

    const loadedServices = (serviceData || []) as ClientService[];
    setServices(loadedServices);

    const clientIds = [
      ...new Set(loadedServices.map((service) => service.client_id)),
    ];

    if (clientIds.length > 0) {
      const { data: clientData, error: clientError } = await supabase
        .from("clients")
        .select("id, client_name, company_name")
        .in("id", clientIds);

      if (clientError) {
        setError(clientError.message);
        setClients([]);
      } else {
        setClients((clientData || []) as Client[]);
      }
    } else {
      setClients([]);
    }

    setLastUpdated(new Date());
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadForecastData();
  }, [loadForecastData]);

  const today = localDateString(new Date());

  const clientLookup = useMemo(() => {
    return new Map(
      clients.map((client) => [
        client.id,
        client.company_name || client.client_name,
      ])
    );
  }, [clients]);

  const activeServices = useMemo(() => {
    return services.filter((service) => {
      const started =
        !service.start_date || service.start_date <= today;
      const notEnded =
        !service.end_date || service.end_date >= today;

      return started && notEnded;
    });
  }, [services, today]);

  const monthlyRecurringRevenue = useMemo(() => {
    return activeServices.reduce((total, service) => {
      const rate = Number(service.agreed_rate) || 0;

      switch (service.billing_frequency) {
        case "monthly":
          return total + rate;
        case "annually":
          return total + rate / 12;
        case "quarterly":
          return total + rate / 3;
        case "weekly":
          return total + (rate * 52) / 12;
        default:
          return total;
      }
    }, 0);
  }, [activeServices]);

  const annualRecurringRevenue = monthlyRecurringRevenue * 12;

  const forecastMonths = useMemo<ForecastMonth[]>(() => {
    const currentMonth = new Date();
    const months: ForecastMonth[] = [];

    for (let i = 0; i < 12; i++) {
      const date = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() + i,
        1
      );

      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");

      months.push({
        key: `${year}-${month}`,
        label: monthLabel(date),
        amount: 0,
        items: [],
      });
    }

    const monthLookup = new Map(
      months.map((month) => [month.key, month])
    );

    const forecastEnd = `${months[11].key}-31`;

    services.forEach((service) => {
      if (service.status !== "active" || !service.next_billing_date) {
        return;
      }

      const started =
        !service.start_date || service.start_date <= today;
      const notEnded =
        !service.end_date || service.end_date >= today;

      if (!started || !notEnded) return;

      const frequency = service.billing_frequency;
      const amount = Number(service.agreed_rate) || 0;

      if (amount <= 0) return;

      let dueDate = service.next_billing_date;

      // Move recurring billing dates forward if they are already past.
      if (
        ["weekly", "monthly", "quarterly", "annually"].includes(frequency)
      ) {
        let safety = 0;

        while (dueDate < today && safety < 500) {
          const next = nextBillingDate(dueDate, frequency);
          if (!next) break;
          dueDate = next;
          safety++;
        }
      }

      let safety = 0;

      while (dueDate <= forecastEnd && safety < 100) {
        if (service.start_date && dueDate < service.start_date) {
          const next = nextBillingDate(dueDate, frequency);
          if (!next) break;
          dueDate = next;
          safety++;
          continue;
        }

        if (service.end_date && dueDate > service.end_date) {
          break;
        }

        const month = monthLookup.get(dueDate.slice(0, 7));

        if (month && dueDate >= today) {
          const clientName =
            clientLookup.get(service.client_id) || "Unknown client";

          month.amount += amount;
          month.items.push({
            serviceName: service.service_name,
            clientName,
            amount,
            billingDate: dueDate,
            frequency: frequencyLabel(frequency),
          });
        }

        const next = nextBillingDate(dueDate, frequency);

        if (!next) break;

        dueDate = next;
        safety++;
      }
    });

    months.forEach((month) => {
      month.items.sort((a, b) =>
        a.billingDate.localeCompare(b.billingDate)
      );
    });

    return months;
  }, [services, clientLookup, today]);

  const totalForecast = forecastMonths.reduce(
    (total, month) => total + month.amount,
    0
  );

  const highestMonth = forecastMonths.reduce(
    (highest, month) =>
      month.amount > highest.amount ? month : highest,
    forecastMonths[0]
  );

  const maxMonthlyForecast = Math.max(
    ...forecastMonths.map((month) => month.amount),
    1
  );

  const upcomingServices = useMemo(() => {
    return services
      .filter(
        (service) =>
          service.next_billing_date &&
          service.next_billing_date >= today &&
          (!service.end_date ||
            service.next_billing_date <= service.end_date)
      )
      .sort((a, b) =>
        (a.next_billing_date || "").localeCompare(
          b.next_billing_date || ""
        )
      );
  }, [services, today]);

  const styles: Record<string, CSSProperties> = {
    page: {
      maxWidth: 1450,
      margin: "0 auto",
      padding: "30px",
      color: "#17243b",
    },
    heading: {
      fontSize: 25,
      fontWeight: 750,
      letterSpacing: "-0.6px",
      margin: 0,
      color: "#17243b",
    },
    subtitle: {
      color: "#7b8799",
      fontSize: 13,
      marginTop: 7,
      lineHeight: 1.6,
    },
    card: {
      background: "#ffffff",
      border: "1px solid #e9edf3",
      borderRadius: 13,
      padding: 20,
      minWidth: 0,
    },
    cardLabel: {
      fontSize: 12,
      color: "#7b8799",
      fontWeight: 600,
    },
    cardValue: {
      fontSize: 25,
      fontWeight: 750,
      letterSpacing: "-0.5px",
      marginTop: 10,
      color: "#17243b",
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: 700,
      margin: 0,
      color: "#17243b",
    },
    muted: {
      fontSize: 12,
      color: "#7b8799",
    },
    button: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      padding: "9px 13px",
      border: "1px solid #dce3ed",
      borderRadius: 8,
      background: "#ffffff",
      color: "#334155",
      fontSize: 12,
      fontWeight: 600,
      cursor: "pointer",
    },
  };

  return (
    <CrmShell>
      <main className="content revenue-forecast-page" style={styles.page}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 26,
          }}
        >
          <div>
            <h1 style={styles.heading}>Revenue Forecast</h1>
            <p style={styles.subtitle}>
              Understand your recurring revenue and upcoming client billings
              over the next 12 months.
            </p>
          </div>

          <button
            type="button"
            style={styles.button}
            onClick={() => void loadForecastData()}
            disabled={loading}
          >
            <RefreshCw size={14} />
            {loading ? "Refreshing..." : "Refresh data"}
          </button>
        </div>

        {error && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              padding: 14,
              marginBottom: 20,
              border: "1px solid #fecaca",
              borderRadius: 9,
              background: "#fef2f2",
              color: "#b91c1c",
              fontSize: 13,
            }}
          >
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 15,
            marginBottom: 22,
          }}
        >
          <div style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={styles.cardLabel}>Monthly recurring revenue</span>
              <TrendingUp size={19} color="#095bc2" />
            </div>
            <div style={styles.cardValue}>
              {loading ? "—" : money(monthlyRecurringRevenue)}
            </div>
            <p style={styles.muted}>
              Normalised monthly value of active recurring services
            </p>
          </div>

          <div style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={styles.cardLabel}>Annual recurring revenue</span>
              <Wallet size={19} color="#0a94e0" />
            </div>
            <div style={styles.cardValue}>
              {loading ? "—" : money(annualRecurringRevenue)}
            </div>
            <p style={styles.muted}>
              Monthly recurring revenue multiplied by 12
            </p>
          </div>

          <div style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={styles.cardLabel}>12-month billing forecast</span>
              <CalendarDays size={19} color="#0bc5ea" />
            </div>
            <div style={styles.cardValue}>
              {loading ? "—" : money(totalForecast)}
            </div>
            <p style={styles.muted}>
              Scheduled billings within the next 12 calendar months
            </p>
          </div>

          <div style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={styles.cardLabel}>Active recurring services</span>
              <Wallet size={19} color="#1534b6" />
            </div>
            <div style={styles.cardValue}>
              {loading ? "—" : activeServices.length}
            </div>
            <p style={styles.muted}>
              Services currently within their active date range
            </p>
          </div>
        </div>

        <section style={{ ...styles.card, marginBottom: 22 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 22,
            }}
          >
            <div>
              <h2 style={styles.sectionTitle}>12-month revenue projection</h2>
              <p style={{ ...styles.muted, marginTop: 6 }}>
                Expected scheduled billings, based on each service's next
                billing date and frequency.
              </p>
            </div>
            <span
              style={{
                padding: "6px 10px",
                borderRadius: 20,
                background: "#eff6ff",
                color: "#095bc2",
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              12 months
            </span>
          </div>

          {loading ? (
            <p style={styles.muted}>Loading forecast...</p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(12, minmax(42px, 1fr))",
                gap: 9,
                alignItems: "end",
                minHeight: 205,
                overflowX: "auto",
                paddingBottom: 4,
              }}
            >
              {forecastMonths.map((month) => {
                const height =
                  month.amount > 0
                    ? Math.max(
                        8,
                        (month.amount / maxMonthlyForecast) * 135
                      )
                    : 3;

                return (
                  <div
                    key={month.key}
                    title={`${month.label}: ${money(month.amount)}`}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 8,
                      minWidth: 42,
                      height: 190,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 650,
                        color: month.amount > 0 ? "#334155" : "#a0aaba",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {month.amount > 0
                        ? money(month.amount).replace(".00", "")
                        : "—"}
                    </span>
                    <div
                      style={{
                        width: "65%",
                        maxWidth: 48,
                        height,
                        borderRadius: "6px 6px 2px 2px",
                        background:
                          month.amount > 0
                            ? "linear-gradient(180deg, #0bc5ea, #095bc2)"
                            : "#e9edf3",
                        transition: "height 0.2s ease",
                      }}
                    />
                    <span
                      style={{
                        fontSize: 10,
                        color: "#7b8799",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {month.label.slice(0, 3)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {!loading && highestMonth.amount > 0 && (
            <p style={{ ...styles.muted, marginTop: 12 }}>
              Highest projected month:{" "}
              <strong style={{ color: "#17243b" }}>
                {highestMonth.label} — {money(highestMonth.amount)}
              </strong>
            </p>
          )}
        </section>

        <section style={{ ...styles.card, marginBottom: 22 }}>
          <h2 style={styles.sectionTitle}>Monthly forecast breakdown</h2>
          <p style={{ ...styles.muted, marginTop: 6, marginBottom: 17 }}>
            Expand each month to see the client services included in its
            projected billing total.
          </p>

          {loading ? (
            <p style={styles.muted}>Loading monthly breakdown...</p>
          ) : (
            <div style={{ display: "grid", gap: 9 }}>
              {forecastMonths.map((month) => (
                <details
                  key={month.key}
                  style={{
                    border: "1px solid #e9edf3",
                    borderRadius: 9,
                    background: "#ffffff",
                    overflow: "hidden",
                  }}
                >
                  <summary
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      padding: "14px 15px",
                      cursor: "pointer",
                      listStylePosition: "inside",
                      fontSize: 13,
                    }}
                  >
                    <strong>{month.label}</strong>
                    <span
                      style={{
                        fontWeight: 700,
                        color: month.amount > 0 ? "#095bc2" : "#7b8799",
                      }}
                    >
                      {money(month.amount)}
                    </span>
                  </summary>

                  <div
                    style={{
                      borderTop: "1px solid #e9edf3",
                      padding: 14,
                    }}
                  >
                    {month.items.length === 0 ? (
                      <p style={{ ...styles.muted, margin: 0 }}>
                        No scheduled billings for this month.
                      </p>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table
                          style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            fontSize: 12,
                            textAlign: "left",
                          }}
                        >
                          <thead>
                            <tr style={{ color: "#7b8799" }}>
                              <th style={{ padding: "8px 10px" }}>Client</th>
                              <th style={{ padding: "8px 10px" }}>Service</th>
                              <th style={{ padding: "8px 10px" }}>Billing date</th>
                              <th style={{ padding: "8px 10px" }}>Frequency</th>
                              <th style={{ padding: "8px 10px", textAlign: "right" }}>
                                Amount
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {month.items.map((item, index) => (
                              <tr
                                key={`${item.serviceName}-${item.billingDate}-${index}`}
                                style={{ borderTop: "1px solid #f1f5f9" }}
                              >
                                <td style={{ padding: "10px" }}>
                                  {item.clientName}
                                </td>
                                <td style={{ padding: "10px" }}>
                                  {item.serviceName}
                                </td>
                                <td style={{ padding: "10px" }}>
                                  {formatDate(item.billingDate)}
                                </td>
                                <td style={{ padding: "10px" }}>
                                  {item.frequency}
                                </td>
                                <td
                                  style={{
                                    padding: "10px",
                                    textAlign: "right",
                                    fontWeight: 650,
                                  }}
                                >
                                  {money(item.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>Upcoming client billings</h2>
          <p style={{ ...styles.muted, marginTop: 6, marginBottom: 17 }}>
            The next billing date currently recorded for each active service.
          </p>

          {loading ? (
            <p style={styles.muted}>Loading upcoming billings...</p>
          ) : upcomingServices.length === 0 ? (
            <p style={styles.muted}>
              No upcoming billing dates are currently recorded.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 12,
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr style={{ color: "#7b8799" }}>
                    <th style={{ padding: "10px" }}>Client</th>
                    <th style={{ padding: "10px" }}>Service</th>
                    <th style={{ padding: "10px" }}>Next billing date</th>
                    <th style={{ padding: "10px" }}>Frequency</th>
                    <th style={{ padding: "10px", textAlign: "right" }}>
                      Agreed rate
                    </th>
                    <th style={{ padding: "10px" }}>End date</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingServices.map((service) => (
                    <tr
                      key={service.id}
                      style={{ borderTop: "1px solid #f1f5f9" }}
                    >
                      <td style={{ padding: "12px 10px", fontWeight: 600 }}>
                        {clientLookup.get(service.client_id) || "Unknown client"}
                      </td>
                      <td style={{ padding: "12px 10px" }}>
                        {service.service_name}
                      </td>
                      <td style={{ padding: "12px 10px" }}>
                        {formatDate(service.next_billing_date || "")}
                      </td>
                      <td style={{ padding: "12px 10px" }}>
                        {frequencyLabel(service.billing_frequency)}
                      </td>
                      <td
                        style={{
                          padding: "12px 10px",
                          textAlign: "right",
                          fontWeight: 650,
                        }}
                      >
                        {money(Number(service.agreed_rate) || 0)}
                      </td>
                      <td style={{ padding: "12px 10px" }}>
                        {service.end_date
                          ? formatDate(service.end_date)
                          : "No end date"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div
          style={{
            marginTop: 18,
            padding: 13,
            borderRadius: 9,
            background: "#f1f6fc",
            color: "#64748b",
            fontSize: 11,
            lineHeight: 1.7,
          }}
        >
          <strong style={{ color: "#334155" }}>Forecast notes:</strong>
          <br />
          MRR and ARR use normalised values for active recurring services.
          Annual rates are divided by 12 for MRR. Quarterly and weekly rates
          are also normalised. Once-off and custom services are not included
          in MRR or ARR.
          <br />
          The 12-month forecast uses scheduled billing dates. Monthly,
          quarterly, annual and weekly services repeat according to their
          billing frequency. Once-off and custom services are included only
          for their next recorded billing date. Services are not forecast
          after their end date.
          <br />
          These are expected billings, not confirmed payments. Actual
          collections may differ.
        </div>

        {lastUpdated && !loading && (
          <p
            style={{
              ...styles.muted,
              textAlign: "right",
              marginTop: 13,
            }}
          >
            Last refreshed: {lastUpdated.toLocaleString("en-ZA")}
          </p>
        )}
      </main>
    </CrmShell>
  );
}
