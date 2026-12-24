// PM has its own user/portfolio authorization, not the active SBO business.
// Keep business-lock behavior intact for all unrelated and billing/checkout routes.
const residentPaths = /^\/pm-hub\/(?:billing\/my-account|tenant-portal\/communications|tenant-invitations\/accept|document-requests\/my|onboarding\/applications\/my|conversations\/mine|conversations\/\d+\/requester-reply|access\/investors\/(?:portfolio|messages|accept|upload|files\/[^/]+))\/?$/;
const managerReadPaths = /^\/pm-hub\/(?:workspaces\/current|dashboard\/command-center|properties(?:\/search)?|units|work-orders|projects|ledger|tenant-cases|document-packets|property-documents|leads|tenants|tenant-invitations|property-owners)\/?$/;
export function isPmPortfolioScopedRequest(path, method = "get") {
  return residentPaths.test(path) ||
    (["get", "head"].includes(method) && managerReadPaths.test(path));
}
