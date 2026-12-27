import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ModeBar from "../components/ModeBar";
import Button from "../components/ui/Button";
import WorkspaceDrawer from "../components/shell/WorkspaceDrawer";
import { useAnchoredPhoneDrawer } from "../components/shell/useAnchoredPhoneDrawer";
import "./TenantSettingsPhone.css";
import { acceptTenantInvitation } from "../api/pmTenantPortal";
import { useAuth } from "../auth/AuthContext";
import { readTenantSettings, writeTenantSettings, tenantSettingsAccountId, tenantSettingsReturnPath } from "./tenantSettingsStorage.mjs";

function Field({ label, hint, children }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs text-slate-400">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-slate-500">{hint}</span> : null}
    </label>
  );
}

function TenantSettingsSection({phone,section,title,summary,activePanel,setPanel,busy,error,notice,children}) {
  if (!phone) return <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 mb-6">{children}</div>;
  const dismiss=()=>{if(!busy)setPanel("");};
  return <><button type="button" className="sw-tenant-settings-tile" aria-expanded={activePanel===section} disabled={busy} onClick={()=>setPanel(section)}><span><strong>{title}</strong><small>{summary}</small></span><span aria-hidden="true">›</span></button>
    {activePanel===section?<WorkspaceDrawer label={title} variant="side" data-tenant-settings-panel={section} onDismiss={dismiss}><div data-flow-content className="sw-tenant-settings-panel"><header><strong>{title}</strong><button type="button" onClick={dismiss} disabled={busy} aria-label={"Close "+title}>×</button></header><div className="sw-tenant-settings-panel-body">{error?<p role="alert" className="text-red-300">{error}</p>:null}{notice?<p role="status" className="text-emerald-200">{notice}</p>:null}{children}</div><footer><button type="button" onClick={dismiss} disabled={busy}>Done</button></footer></div></WorkspaceDrawer>:null}
  </>;
}

function deviceStorage() {
  try { return window.localStorage; } catch { return null; }
}

// Key the editor by a verified account ID so an account change never reuses
// another account's mounted form state or pending redirect.
export default function TenantSettings() {
  const { user, isAuthed } = useAuth();
  const [sessionChanged, setSessionChanged] = useState(false);
  // A different tab can replace the shared session token before AuthContext
  // revalidates this tab. Hide the editor until a fresh page authenticates.
  useEffect(() => {
    const invalidate = (event) => {
      if (event.key === "sw_token" || event.key === null) setSessionChanged(true);
    };
    window.addEventListener("storage", invalidate);
    return () => window.removeEventListener("storage", invalidate);
  }, []);
  const accountId = !sessionChanged && isAuthed ? tenantSettingsAccountId(user?.id) : null;
  if (sessionChanged) return <main className="p-6 text-slate-200" role="status">
    Account changed in another tab. Reload this page to continue.
    <Button onClick={() => window.location.reload()}>Reload</Button>
  </main>;
  if (!accountId) return <main className="p-6 text-slate-200" role="status">Reconnect to your account to open tenant settings.</main>;
  return <TenantSettingsEditor key={accountId} accountId={accountId} />;
}

function TenantSettingsEditor({ accountId }) {
  const nav = useNavigate();
  const loc = useLocation();
  const redirectTimerRef = useRef(null);
  const activeRef = useRef(false);
  const layoutRef = useRef(null);
  const [phone,setPhone] = useState(()=>window.matchMedia("(max-width:767px)").matches);
  const [activePanel,setPanel] = useState("");
  useEffect(()=>{const media=window.matchMedia("(max-width:767px)");const update=()=>{setPhone(media.matches);setPanel("");};media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
  useAnchoredPhoneDrawer(layoutRef,phone);

  const qs = useMemo(() => new URLSearchParams(loc.search), [loc.search]);
  const returnTo = useMemo(() => tenantSettingsReturnPath(qs.get("return") || qs.get("return_to")), [qs]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState(false);
  const [ok, setOk] = useState("");
  const [err, setErr] = useState("");

  const [form, setForm] = useState(() => readTenantSettings(deviceStorage(), accountId));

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
      setForm(readTenantSettings(deviceStorage(), accountId));
    } catch (e) {
      setErr(e?.message || "Failed to load tenant settings.");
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
      writeTenantSettings(deviceStorage(), accountId, form);
      setOk("Tenant settings saved. Returning…");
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
      const code = String(form.tenant_code || "").trim();
      if (!code) {
        setErr("Enter your tenant invite code.");
        return;
      }

      await acceptTenantInvitation(code);
      if (!activeRef.current) return;
      setForm(prev => ({ ...prev, tenant_code: "" }));
      setOk("Tenant invite accepted. Redirecting…");
      redirectTimerRef.current = setTimeout(() => {
        nav("/tenant", { replace: true });
      }, 700);
    } catch (e) {
      if (activeRef.current) setErr(e?.response?.data?.detail || "Unable to accept tenant invite.");
    } finally {
      if (activeRef.current) setBusyCode(false);
    }
  }

  useEffect(() => {
    activeRef.current = true;
    void load();
    return () => {
      activeRef.current = false;
      clearRedirectTimer();
    };
  }, [clearRedirectTimer, load]);

  return (
    <div data-classic-portal-settings="tenant" className="min-h-screen bg-[#020617] text-slate-100">
      <ModeBar
        title="Tenant Settings"
        subtitle="Profile • Contact preferences • Invite linking"
        rightActions={
          <Button tone="slate" onClick={() => nav(returnTo)}>
            Back
          </Button>
        }
      />

      <main ref={layoutRef} className="sw-tenant-settings-body max-w-3xl mx-auto px-4 py-6 space-y-4">
        <div className="sw-tenant-settings-card rounded-3xl border border-slate-800 bg-slate-950/40 p-6 shadow-[0_0_60px_rgba(0,0,0,0.24)]">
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

          {phone?<p className="sw-tenant-settings-intro">Tenant settings <small>Review your device preferences. Save when finished.</small></p>:null}
          <TenantSettingsSection phone={phone} section="profile" title="Tenant Profile" summary="Contact and emergency details" activePanel={activePanel} setPanel={setPanel} busy={loading||saving||busyCode}>
            <div className="font-semibold">Tenant Profile</div>
            <div className="text-xs text-slate-400 mt-1">
              These preferences are saved on this device for your signed-in account. They do not change your lease or management records.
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
                  placeholder="tenant@email.com"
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

              <Field label="Preferred Contact Method">
                <select
                  value={form.preferred_contact_method}
                  onChange={(e) => setForm((p) => ({ ...p, preferred_contact_method: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                >
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                  <option value="phone">Phone</option>
                  <option value="app">In App</option>
                </select>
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

              <Field label="Emergency Contact Name">
                <input
                  value={form.emergency_contact_name}
                  onChange={(e) => setForm((p) => ({ ...p, emergency_contact_name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="Emergency contact"
                />
              </Field>

              <Field label="Emergency Contact Phone">
                <input
                  value={form.emergency_contact_phone}
                  onChange={(e) => setForm((p) => ({ ...p, emergency_contact_phone: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="(555) 555-5555"
                />
              </Field>
            </div>
          </TenantSettingsSection>

          <TenantSettingsSection phone={phone} section="invite" title="Tenant Invite Link" summary="Link your existing tenant portal" activePanel={activePanel} setPanel={setPanel} busy={loading||saving||busyCode} error={err} notice={ok}>
            <div className="font-semibold">Tenant Invite Link</div>
            <div className="text-xs text-slate-400 mt-1">
              Use your tenant code if your portal is not linked yet.
            </div>

            <div className="mt-4 grid md:grid-cols-[1fr_auto] gap-3 items-end">
              <Field label="Tenant Code" hint="Example: SW-TENANT-XXXX">
                <input
                  value={form.tenant_code}
                  onChange={(e) => setForm((p) => ({ ...p, tenant_code: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono"
                  placeholder="Enter code"
                />
              </Field>

              <Button tone="cyan" onClick={claimCode} disabled={loading || saving || busyCode}>
                {busyCode ? "Linking…" : "Claim Code"}
              </Button>
            </div>
          </TenantSettingsSection>

          <TenantSettingsSection phone={phone} section="notifications" title="Notifications" summary="Email, SMS and in-app preferences" activePanel={activePanel} setPanel={setPanel} busy={loading||saving||busyCode}>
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
          </TenantSettingsSection>

          <div className="sw-tenant-settings-actions mt-6 flex gap-2 flex-wrap">
            <Button tone="cyan" onClick={save} disabled={loading || saving || busyCode}>
              {saving ? "Saving…" : "Save Tenant Settings"}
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
