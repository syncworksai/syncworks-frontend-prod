// Pure deployment guard: a sandbox flag alone must not enable this panel.
export function isCoachingSandbox({enabled, sandboxBase, activeBase, sandboxHost, currentHost}) {
  if (enabled !== "true" || !sandboxHost || currentHost !== sandboxHost) return false;
  try {
    const configured = new URL(sandboxBase);
    const active = new URL(activeBase);
    return configured.protocol === "https:" &&
      configured.hostname !== "syncworks-backend-prod.onrender.com" &&
      !configured.username && !configured.password && !configured.search && !configured.hash &&
      configured.href.replace(/\/$/, "") === active.href.replace(/\/$/, "") &&
      configured.pathname.replace(/\/$/, "") === "/api/v1";
  } catch {
    return false;
  }
}
