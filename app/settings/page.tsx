
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import CrmShell from "@/components/crm-shell";

type BusinessSettings = {
  company_name: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  vat_registered: boolean;
  vat_rate: number;
  currency: string;
  timezone: string;
};

const initialSettings: BusinessSettings = {
  company_name: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  vat_registered: false,
  vat_rate: 15,
  currency: "ZAR",
  timezone: "Africa/Johannesburg",
};

export default function SettingsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [settings, setSettings] =
    useState<BusinessSettings>(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    async function loadSettings() {
      setErrorMessage("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setErrorMessage("Please sign in to view your business settings.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("business_settings")
        .select("*")
        .eq("owner_id", user.id)
        .single();

      if (error) {
        setErrorMessage(`Could not load settings: ${error.message}`);
      } else if (data) {
        setSettings({
          company_name: data.company_name ?? "",
          email: data.email ?? "",
          phone: data.phone ?? "",
          website: data.website ?? "",
          address: data.address ?? "",
          vat_registered: data.vat_registered ?? false,
          vat_rate: Number(data.vat_rate ?? 15),
          currency: data.currency ?? "ZAR",
          timezone: data.timezone ?? "Africa/Johannesburg",
        });
      }

      setLoading(false);
    }

    void loadSettings();
  }, [supabase]);

  function updateField<K extends keyof BusinessSettings>(
    field: K,
    value: BusinessSettings[K]
  ) {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSuccessMessage("");
  }

  async function saveSettings(e: React.FormEvent<HTMLFormElement>) {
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

    const { error } = await supabase
      .from("business_settings")
      .update({
        company_name: settings.company_name.trim() || null,
        email: settings.email.trim() || null,
        phone: settings.phone.trim() || null,
        website: settings.website.trim() || null,
        address: settings.address.trim() || null,
        vat_registered: settings.vat_registered,
        vat_rate: settings.vat_rate,
        currency: settings.currency,
        timezone: settings.timezone,
        updated_at: new Date().toISOString(),
      })
      .eq("owner_id", user.id);

    if (error) {
      setErrorMessage(`Could not save settings: ${error.message}`);
    } else {
      setSuccessMessage("Your business settings have been saved.");
    }

    setSaving(false);
  }

  return (
    <CrmShell>
      <main className="content">
        <div className="settings-page">
          <div className="settings-header">
            <div>
              <p className="settings-eyebrow">CONFIGURATION</p>
              <h1>Business Settings</h1>
              <p>
                Manage your company information and business preferences.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="settings-card">
              <p>Loading business settings...</p>
            </div>
          ) : (
            <form onSubmit={saveSettings} className="settings-form">
              <section className="settings-card">
                <div className="settings-card-heading">
                  <h2>Business Information</h2>
                  <p>Your company&apos;s basic contact details.</p>
                </div>

                <div className="settings-grid">
                  <div className="settings-field">
                    <label htmlFor="company_name">Business name</label>
                    <input
                      id="company_name"
                      value={settings.company_name}
                      onChange={(e) =>
                        updateField("company_name", e.target.value)
                      }
                      placeholder="Brits Web Solutions"
                    />
                  </div>

                  <div className="settings-field">
                    <label htmlFor="email">Business email</label>
                    <input
                      id="email"
                      type="email"
                      value={settings.email}
                      onChange={(e) =>
                        updateField("email", e.target.value)
                      }
                      placeholder="business@example.com"
                    />
                  </div>

                  <div className="settings-field">
                    <label htmlFor="phone">Business phone</label>
                    <input
                      id="phone"
                      type="tel"
                      value={settings.phone}
                      onChange={(e) =>
                        updateField("phone", e.target.value)
                      }
                      placeholder="+27..."
                    />
                  </div>

                  <div className="settings-field">
                    <label htmlFor="website">Website</label>
                    <input
                      id="website"
                      type="url"
                      value={settings.website}
                      onChange={(e) =>
                        updateField("website", e.target.value)
                      }
                      placeholder="https://example.com"
                    />
                  </div>

                  <div className="settings-field settings-full-width">
                    <label htmlFor="address">Business address</label>
                    <textarea
                      id="address"
                      rows={3}
                      value={settings.address}
                      onChange={(e) =>
                        updateField("address", e.target.value)
                      }
                      placeholder="Enter your business address"
                    />
                  </div>
                </div>
              </section>

              <section className="settings-card">
                <div className="settings-card-heading">
                  <h2>Tax &amp; VAT</h2>
                  <p>Configure your business VAT preferences.</p>
                </div>

                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.vat_registered}
                    onChange={(e) =>
                      updateField("vat_registered", e.target.checked)
                    }
                  />
                  <span>My business is registered for VAT.</span>
                </label>

                <div className="settings-field settings-vat-field">
                  <label htmlFor="vat_rate">VAT rate (%)</label>
                  <input
                    id="vat_rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={settings.vat_rate}
                    disabled={!settings.vat_registered}
                    onChange={(e) =>
                      updateField("vat_rate", Number(e.target.value))
                    }
                  />
                  <small>
                    The standard South African VAT rate is currently 15%.
                    Only enable VAT if your business is registered.
                  </small>
                </div>
              </section>

              <section className="settings-card">
                <div className="settings-card-heading">
                  <h2>Regional Preferences</h2>
                  <p>Set your currency and business timezone.</p>
                </div>

                <div className="settings-grid">
                  <div className="settings-field">
                    <label htmlFor="currency">Currency</label>
                    <select
                      id="currency"
                      value={settings.currency}
                      onChange={(e) =>
                        updateField("currency", e.target.value)
                      }
                    >
                      <option value="ZAR">ZAR — South African Rand</option>
                    </select>
                  </div>

                  <div className="settings-field">
                    <label htmlFor="timezone">Timezone</label>
                    <select
                      id="timezone"
                      value={settings.timezone}
                      onChange={(e) =>
                        updateField("timezone", e.target.value)
                      }
                    >
                      <option value="Africa/Johannesburg">
                        Africa/Johannesburg (SAST)
                      </option>
                    </select>
                  </div>
                </div>
              </section>

              {errorMessage && (
                <div
                  className="settings-alert settings-alert-error"
                  role="alert"
                >
                  {errorMessage}
                </div>
              )}

              {successMessage && (
                <div
                  className="settings-alert settings-alert-success"
                  role="status"
                >
                  {successMessage}
                </div>
              )}

              <div className="settings-actions">
                <button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Business Settings"}
                </button>
              </div>
            </form>
          )}

          {!loading && errorMessage && (
            <p className="settings-load-error" role="alert">
              Check your connection and reload the page if the settings
              could not be loaded.
            </p>
          )}
        </div>
      </main>
    </CrmShell>
  );
}
