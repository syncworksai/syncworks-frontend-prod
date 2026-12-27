import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ModeBar from "../components/ModeBar";
import Button from "../components/ui/Button";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { readInvestorSettings, writeInvestorSettings, investorSettingsAccountId, investorSettingsReturnPath } from "./investorSettingsStorage.mjs";

function Field({ label, hint, children }) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-slate-400">{label}</div>
      {children}
      {hint ? <div className="text-[11px] text-slate-500">{hint}</div> : null}
    </div>
  );
}

function deviceStorage() {
  try { return window.localStorage; } catch { return null; }
}

// Never expose a previously mounted preference draft to a different account.
export default function InvestorSettings() {
  const { user, isAuthed } = useAuth();
  const [sessionChanged, setSessionChanged] = useState(false);
  useEffect(() => {
    const invalidate = (event) => {
      if (event.key === "sw_token" || event.key === null) setSessionChanged(true);
    };
    window.addEventListener("storage", invalidate);
    return () => window.removeEventListener("storage", invalidate);
  }, []);
  const accountId = !sessionChanged && isAuthed ? investorSettingsAccountId(user?.id) : null;
  if (sessionChanged) return <main className="p-6 text-slate-200" role="status">
    Account changed in another tab. Reload this page to continue.
    <Button onClick={() => window.location.reload()}>Reload</Button>
  </main>;
  if (!accountId) return <main className="p-6 text-slate-200" role="status">Reconnect to your account to open Property Owner settings.</main>;
  return <InvestorSettingsEditor key={accountId} accountId={accountId} />;
}

function InvestorSettingsEditor({ accountId }) {
  const nav = useNavigate();
  const loc = useLocation();
  const redirectTimerRef = useRef(null);
  const activeRef = useRef(false);

  const qs = useMemo(() => new URLSearchParams(loc.search), [loc.search]);
  const returnTo = useMemo(() => investorSettingsReturnPath(qs.get("return") || qs.get("return_to")), [qs]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState(false);
  const [ok, setOk] = useState("");
  const [err, setErr] = useState("");

  const [form, setForm] = useState(() => readInvestorSettings(deviceStorage(), accountId));

  const clearRedirectTimer = useCallback(() => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
  }, []);

  const load = useCallback(async () => {
    clearRedirectTimer();
    setLoading(true);
    setErr("");
    setOk("");
    try {
      setForm(readInvestorSettings(deviceStorage(), accountId));
    } catch (e) {
      setErr(e?.message || "Failed to load property-owner settings.");
    } finally {
      setLoading(false);
    }
  }, [accountId, clearRedirectTimer]);

  async function save() {
    if (loading || saving || busyCode) return;
    clearRedirectTimer();
    setSaving(true);
    setErr("");
    setOk("");

    try {
      writeInvestorSettings(deviceStorage(), accountId, form);
      setOk("Property Owner settings saved. Returning…");
      redirectTimerRef.current = setTimeout(() => {
        nav(returnTo, { replace: true });
      }, 900);
    } catch (e) {
      setErr(e?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function claimCode() {
    if (loading || saving || busyCode) return;
    clearRedirectTimer();
    setBusyCode(true);
    setErr("");
    setOk("");

    try {
      const code = String(form.investor_code || "").trim();
      if (!code) {
        setErr("Enter the invitation code from your management company.");
        return;
      }

      await api.post("/pm-hub/access/investors/accept/", { code });
      if (!activeRef.current) return;
      setForm(prev => ({ ...prev, investor_code: "" }));
      setOk("Property Owner / Partner portal linked. Redirecting…");
      redirectTimerRef.current = setTimeout(() => {
        nav("/investor/properties", { replace: true });
      }, 700);

    } catch (e) {
      if (activeRef.current) setErr(e?.response?.data?.detail || "Unable to accept the property-owner invitation code.");
    } finally {
      if (activeRef.current) setBusyCode(false);
    }
  }

  useEffect(() => {
    activeRef.current = true;
    void load();
    return () => { activeRef.current = false; clearRedirectTimer(); };
  }, [clearRedirectTimer, load]);

  return (
    <div data-classic-portal-settings="investor" className="min-h-screen bg-[#020617] text-slate-100">
      <ModeBar
        title="Property Owner / Partner Settings"
        subtitle="Identity • Entity details • Notifications • Claim linking"
        rightActions={
          <Button tone="slate" onClick={() => nav(returnTo)}>
            Back
          </Button>
        }
      />

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-4">
        <div className="rounded-3xl border border-slate-800 bg-slate-950/40 p-6 shadow-[0_0_60px_rgba(0,0,0,0.24)]">
          {loading ? <div className="text-sm text-slate-400">Loading…</div> : null}

          {err ? (
            <div className="text-sm text-red-300 bg-red-900/20 border border-red-800 rounded-xl p-3 mb-4">
              {err}
            </div>
          ) : null}

          {ok ? (
            <div className="text-sm text-emerald-200 bg-emerald-900/15 border border-emerald-700/30 rounded-xl p-3 mb-4">
              {ok}
            </div>
          ) : null}

          <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 mb-6">
            <div className="font-semibold">Property Owner / Partner Profile</div>
            <div className="text-xs text-slate-400 mt-1">
              These preferences are saved on this device for your signed-in account. They do not change your verified login, ownership, reporting or property-management records. Older shared-device preferences are not restored; review your own details before saving.
            </div>

            <div className="mt-4 grid md:grid-cols-2 gap-4">
              <Field label="Full Name">
                <input
                  value={form.full_name}
                  onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="Your full name"
                />
              </Field>

              <Field label="Email">
                <input
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="owner@email.com"
                />
              </Field>

              <Field label="Phone">
                <input
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="(555) 555-5555"
                />
              </Field>

              <Field label="Entity / Company Name">
                <input
                  value={form.entity_name}
                  onChange={(e) => setForm((p) => ({ ...p, entity_name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="ABC Holdings LLC"
                />
              </Field>

              <div className="md:col-span-2">
                <Field label="Mailing Address">
                  <input
                    value={form.mailing_address}
                    onChange={(e) => setForm((p) => ({ ...p, mailing_address: e.target.value }))}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                    placeholder="123 Main St, City, ST"
                  />
                </Field>
              </div>

              <Field label="Reporting Contact Name">
                <input
                  value={form.reporting_contact_name}
                  onChange={(e) => setForm((p) => ({ ...p, reporting_contact_name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="Primary reporting contact"
                />
              </Field>

              <Field label="Tax / Document Contact">
                <input
                  value={form.tax_document_contact}
                  onChange={(e) => setForm((p) => ({ ...p, tax_document_contact: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="Tax document contact"
                />
              </Field>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 mb-6">
            <div className="font-semibold">Property Owner Invitation Code</div>
            <div className="text-xs text-slate-400 mt-1">
              Paste the secure code sent by your PM company. The invited email must match your Personal account.
            </div>

            <div className="mt-4 grid md:grid-cols-[1fr_auto] gap-3 items-end">
              <Field label="Owner / Partner Code" hint="From your management company email">
                <input
                  value={form.investor_code}
                  onChange={(e) => setForm((p) => ({ ...p, investor_code: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono"
                  placeholder="Enter code"
                />
              </Field>

              <Button tone="cyan" onClick={claimCode} disabled={loading || saving || busyCode}>
                {busyCode ? "Linking…" : "Claim Code"}
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 mb-6">
            <div className="font-semibold">Notifications</div>

            <div className="mt-3 space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!form.notify_email}
                  onChange={(e) => setForm((p) => ({ ...p, notify_email: e.target.checked }))}
                />
                <span>Email alerts</span>
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!form.notify_sms}
                  onChange={(e) => setForm((p) => ({ ...p, notify_sms: e.target.checked }))}
                />
                <span>SMS alerts</span>
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!form.notify_push}
                  onChange={(e) => setForm((p) => ({ ...p, notify_push: e.target.checked }))}
                />
                <span>In-app alerts</span>
              </label>
            </div>
          </div>

          <div className="mt-6 flex gap-2 flex-wrap">
            <Button tone="cyan" onClick={save} disabled={loading || saving || busyCode}>
              {saving ? "Saving…" : "Save Property Owner Settings"}
            </Button>
            <Button tone="slate" onClick={load} disabled={loading || saving || busyCode}>
              Reset
            </Button>
            <Button tone="indigo" className="ml-auto" onClick={() => nav(returnTo)}>
              Dashboard
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}