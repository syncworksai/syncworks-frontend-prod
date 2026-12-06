import api, { getToken, getActiveBusinessId } from "./client";

// Share only concurrent reads in the same authenticated browser context.
// No persistent cache and no reuse of completed reads.
let inFlight = null;
let generation = 0;
function invalidateCalendarRead() { generation += 1; inFlight = null; }
if (typeof window !== 'undefined') {
  for (const event of ['sw:calendar-updated', 'syncworks:tasks-changed', 'sw:activeBusinessChanged']) {
    window.addEventListener(event, invalidateCalendarRead);
  }
}
function scopeMatches(scope) {
  return scope.token === getToken() && scope.business === getActiveBusinessId() && scope.generation === generation;
}
async function readActiveEvents(scope) {
  const events = [];
  let next = "/personal-calendar/events/";
  const seen = new Set();
  const base = new URL(api.defaults.baseURL, window.location.origin);
  for (let page = 0; page < 40 && next; page += 1) {
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    if (seen.has(next)) throw new Error("Calendar pagination did not complete.");
    seen.add(next);
    if (/^https?:\/\//i.test(next)) {
      const url = new URL(next);
      if (url.origin !== base.origin || url.pathname !== base.pathname.replace(/\/$/, "") + "/personal-calendar/events/") {
        throw new Error("Unexpected calendar pagination destination.");
      }
    } else if (!/^\/personal-calendar\/events\/(?:\?.*)?$/.test(next)) {
      throw new Error("Unexpected calendar pagination path.");
    }
    const response = await api.get(next, page === 0 ? { params: { status: "ACTIVE", page_size: 200 } } : undefined);
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    const data = response.data;
    if (!Array.isArray(data) && !Array.isArray(data?.results)) throw new Error("Calendar returned an unexpected response.");
    events.push(...(Array.isArray(data) ? data : data.results));
    next = Array.isArray(data) ? null : data?.next || null;
  }
  if (next) throw new Error("Calendar pagination exceeded its safety limit.");
  return events.filter(event => String(event?.status || "ACTIVE").toUpperCase() === "ACTIVE");
}
export async function fetchPersonalCalendarEvents() {
  const scope = {token: getToken(), business: getActiveBusinessId(), generation};
  if (!scope.token) throw new Error("Sign in to load your calendar.");
  if (inFlight && scopeMatches(inFlight.scope)) {
    const rows = await inFlight.promise;
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    return structuredClone(rows);
  }
  const entry = {scope, promise: readActiveEvents(scope)};
  inFlight = entry;
  try {
    const rows = await entry.promise;
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    return structuredClone(rows);
  } finally {
    if (inFlight === entry) inFlight = null;
  }
}
