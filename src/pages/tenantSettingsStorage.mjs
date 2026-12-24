// Settings are a device-local preference draft, never a tenant/lease record.
// The former shared key has no trustworthy owner and is deliberately not read,
// copied, or deleted. Invitation credentials are never persisted.
const prefix = "sw_tenant_settings:v2:user:";

export function tenantSettingsAccountId(userId) {
  const value = typeof userId === "number" || typeof userId === "string" ? String(userId) : "";
  return /^[1-9][0-9]*$/.test(value) ? value : null;
}

export function tenantSettingsKey(userId) {
  const id = tenantSettingsAccountId(userId);
  if (!id) throw new Error("Sign in to your account to save tenant settings.");
  return prefix + id;
}

const defaults = Object.freeze({
  full_name: "",
  email: "",
  phone: "",
  mailing_address: "",
  preferred_contact_method: "email",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  notify_email: true,
  notify_sms: false,
  notify_push: true,
});

function preferencesOnly(value) {
  const result = { ...defaults };
  for (const [key, fallback] of Object.entries(defaults)) {
    if (typeof value?.[key] === typeof fallback) result[key] = value[key];
  }
  if (!["email", "sms", "phone", "app"].includes(result.preferred_contact_method)) {
    result.preferred_contact_method = defaults.preferred_contact_method;
  }
  return result;
}

export function readTenantSettings(storage, userId) {
  // Fail closed before touching storage when identity is absent/invalid.
  const key = tenantSettingsKey(userId);
  try {
    return { ...preferencesOnly(JSON.parse(storage.getItem(key) || "{}")), tenant_code: "" };
  } catch {
    return { ...defaults, tenant_code: "" };
  }
}

export function writeTenantSettings(storage, userId, form) {
  const key = tenantSettingsKey(userId);
  if (!storage) throw new Error("Device storage is unavailable. Your settings were not saved.");
  storage.setItem(key, JSON.stringify(preferencesOnly(form)));
}

export function tenantSettingsReturnPath(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") ||
      raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) return "/tenant";
  try {
    const base = "https://syncworks.invalid";
    const url = new URL(raw, base);
    return url.origin === base && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : "/tenant";
  } catch {
    return "/tenant";
  }
}
