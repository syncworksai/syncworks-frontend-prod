import api from "./client";

// Default off. Only use the already-configured authenticated sandbox API;
// never override its origin or fall back to the production host.
export function coachingSandboxEnabled() {
  if (import.meta.env.VITE_SYNCCOACH_SANDBOX !== "true") return false;
  try {
    const configured = new URL(import.meta.env.VITE_SYNCCOACH_SANDBOX_API_BASE);
    const active = new URL(api.defaults.baseURL);
    const host = import.meta.env.VITE_SYNCCOACH_SANDBOX_UI_HOST;
    return Boolean(host && typeof window !== "undefined" &&
      window.location.host === host &&
      configured.protocol === "https:" &&
      configured.hostname !== "syncworks-backend-prod.onrender.com" &&
      !configured.username && !configured.password && !configured.search && !configured.hash &&
      configured.href.replace(/\/$/, "") === active.href.replace(/\/$/, "") &&
      configured.pathname.replace(/\/$/, "") === "/api/v1");
  } catch {
    return false;
  }
}

const PATH = "/sync-ai/coach/checkpoint/";
function requireSandbox() {
  if (!coachingSandboxEnabled()) throw new Error("Coaching sandbox unavailable.");
}
export async function readCheckpoint(signal) {
  requireSandbox();
  return (await api.get(PATH, {signal})).data;
}
export async function writeCheckpoint(payload, signal) {
  requireSandbox();
  return (await api.post(PATH, payload, {signal})).data;
}
export async function deleteCheckpoint(payload, signal) {
  requireSandbox();
  return (await api.delete(PATH, {data: payload, signal})).data;
}
