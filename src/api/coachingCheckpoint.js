import api from "./client";
import {isCoachingSandbox} from "../utils/coachingSandboxGuard";

// Default off. Only use the already-configured authenticated sandbox API;
// never override its origin or fall back to the production host.
export function coachingSandboxEnabled() {
  return isCoachingSandbox({
    enabled: import.meta.env.VITE_SYNCCOACH_SANDBOX,
    sandboxBase: import.meta.env.VITE_SYNCCOACH_SANDBOX_API_BASE,
    activeBase: api.defaults.baseURL,
    sandboxHost: import.meta.env.VITE_SYNCCOACH_SANDBOX_UI_HOST,
    currentHost: typeof window === "undefined" ? null : window.location.host,
  });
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
