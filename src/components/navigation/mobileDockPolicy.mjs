export const DEFAULTS = {
  CUSTOMER: ["home", "workspace", "apps", "appearance"],
  SBO: ["home", "requests", "inbox", "more"],
  EMPLOYEE: ["home", "schedule", "inbox", "requests"],
  PM: ["home", "schedule", "inbox", "more"],
};

export const ALLOWED = {
  CUSTOMER: ["home", "workspace", "apps", "appearance", "new_request", "health", "requests", "schedule", "inbox", "marketplace", "sports", "map", "tools", "more"],
  SBO: ["home", "requests", "schedule", "inbox", "customers", "marketplace", "map", "tools", "more"],
  EMPLOYEE: ["home", "requests", "schedule", "inbox", "customers", "map", "tools", "more"],
  PM: ["home", "requests", "schedule", "inbox", "customers", "map", "tools", "more"],
};

export function mobileDockMode(mode) {
  return Object.prototype.hasOwnProperty.call(DEFAULTS, mode) ? mode : null;
}

export function mobileDockItems(mode, items) {
  if (!mobileDockMode(mode)) return [];
  if (Array.isArray(items) && items.length === 4) {
    const allowed = new Set(ALLOWED[mode]);
    const unique = [...new Set(items.filter(item => allowed.has(item)))];
    if (unique.length === 4) return unique;
  }
  return [...DEFAULTS[mode]];
}

export function mobileDockPreference(mode, raw) {
  if (!mobileDockMode(mode)) return [];
  try { return mobileDockItems(mode, JSON.parse(raw || "null")); }
  catch { return mobileDockItems(mode, null); }
}
