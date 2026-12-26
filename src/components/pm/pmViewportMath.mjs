// Actual visible chrome bounds, not a second guessed header height.
export function pmMobileInsets(viewportHeight,headerBottom,dockTops=[]) {
  const height=Math.max(0,Number(viewportHeight)||0);
  const top=Math.min(height,Math.max(0,Number(headerBottom)||0));
  const visible=dockTops.filter(value=>Number.isFinite(value)&&value>=top&&value<height);
  const end=visible.length?Math.max(top,Math.min(...visible)-6):height;
  return {top:Math.round(top),bottom:Math.round(height-end)};
}

/* Explicit owner-only phone migration, preserving all specialty/portal routes. */
export function pmSimplePhoneRoute(path) {
  const pathname=String(path||"").replace(/\/+$/,"")||"/";
  return ["/pm","/pm/properties","/pm/tenants","/pm/work-orders","/pm/leasing","/pm/projects","/pm/investors","/pm/payment-setup","/pm/document-requests","/pm/rent-increases","/pm/team"].includes(pathname) || /^\/pm\/properties\/\d+$/.test(pathname);
}
export function pmDirectMobileDockRoute(path) {
  return ["/pm/properties","/pm/payments","/pm/tenants","/pm/work-orders","/pm/leasing","/pm/projects"].includes(String(path||"").replace(/\/+$/,""));
}
