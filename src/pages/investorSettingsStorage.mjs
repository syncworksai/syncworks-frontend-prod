// Device-only preferences. The legacy unscoped key has no verified owner.
// It is never read, copied, or deleted; access credentials are never persisted.
import { tenantSettingsAccountId } from "./tenantSettingsStorage.mjs";
const prefix = "sw_investor_settings:v2:user:";
export const investorSettingsAccountId = tenantSettingsAccountId;
export function investorSettingsKey(userId) {
  const id = investorSettingsAccountId(userId);
  if (!id) throw new Error("Sign in to your account to save Property Owner settings.");
  return prefix + id;
}
const defaults = Object.freeze({
  full_name: "",
  email: "",
  phone: "",
  mailing_address: "",
  entity_name: "",
  reporting_contact_name: "",
  tax_document_contact: "",
  notify_email: true,
  notify_sms: false,
  notify_push: true,
});
function preferencesOnly(value) {
  const result = { ...defaults };
  for (const [key, fallback] of Object.entries(defaults)) {
    if (typeof value?.[key] === typeof fallback) result[key] = value[key];
  }
  return result;
}
export function readInvestorSettings(storage, userId) {
  const key = investorSettingsKey(userId);
  try { return { ...preferencesOnly(JSON.parse(storage.getItem(key) || "{}")), investor_code: "" }; }
  catch { return { ...defaults, investor_code: "" }; }
}
export function writeInvestorSettings(storage, userId, form) {
  const key = investorSettingsKey(userId);
  if (!storage) throw new Error("Device storage is unavailable. Your settings were not saved.");
  storage.setItem(key, JSON.stringify(preferencesOnly(form)));
}
export function investorSettingsReturnPath(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") ||
      raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) return "/investor";
  try {
    const base = "https://syncworks.invalid";
    const url = new URL(raw, base);
    return url.origin === base && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : "/investor";
  } catch { return "/investor"; }
}
