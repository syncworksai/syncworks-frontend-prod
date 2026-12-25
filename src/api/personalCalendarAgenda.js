import api, { getToken } from "./client";

// Personal calendar reads belong to the authenticated account, not a business selector.
// Share only concurrent reads in the same authenticated browser context.
// No persistent cache and no reuse of completed reads.
let inFlight = null;
let generation = 0;
function invalidateCalendarRead() { generation += 1; inFlight = null; }
if (typeof window !== 'undefined') {
  for (const event of ['sw:calendar-updated', 'syncworks:tasks-changed']) {
    window.addEventListener(event, invalidateCalendarRead);
  }
}
function scopeMatches(scope) {
  return scope.token === getToken() && scope.generation === generation;
}
async function readActiveEvents(scope, maxDurationMs=0) {
  const deadline=maxDurationMs>0?Date.now()+maxDurationMs:0;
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
    const remaining=deadline?deadline-Date.now():0;
    if(deadline&&remaining<=0){const error=new Error("Calendar read took too long.");error.code="ECONNABORTED";throw error;}
    const options=page===0?{params:{status:"ACTIVE",page_size:200}}:{};
    if(deadline)options.timeout=Math.max(1,remaining);
    const response=await api.get(next,options);
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    const data = response.data;
    if (!Array.isArray(data) && !Array.isArray(data?.results)) throw new Error("Calendar returned an unexpected response.");
    events.push(...(Array.isArray(data) ? data : data.results));
    next = Array.isArray(data) ? null : data?.next || null;
  }
  if (next) throw new Error("Calendar pagination exceeded its safety limit.");
  return events.filter(event => String(event?.status || "ACTIVE").toUpperCase() === "ACTIVE");
}
export async function fetchPersonalCalendarEvents({maxDurationMs=0}={}) {
  const scope = {token: getToken(), generation};
  if (!scope.token) throw new Error("Sign in to load your calendar.");
  if (inFlight && scopeMatches(inFlight.scope)) {
    const rows = await inFlight.promise;
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    return structuredClone(rows);
  }
  const entry = {scope, promise: readActiveEvents(scope,maxDurationMs)};
  inFlight = entry;
  try {
    const rows = await entry.promise;
    if (!scopeMatches(scope)) throw new Error("Calendar account context changed.");
    return structuredClone(rows);
  } finally {
    if (inFlight === entry) inFlight = null;
  }
}
