// PM has its own user/portfolio authorization, not the active SBO business.
// Keep business-lock behavior intact for all unrelated and billing/checkout routes.
const residentPaths = /^\/pm-hub\/(?:billing\/my-account|tenant-portal\/communications|tenant-invitations\/accept|document-requests\/my|onboarding\/applications\/my|conversations\/mine|conversations\/\d+\/requester-reply|access\/investors\/(?:portfolio|messages|accept|upload|files\/[^/]+))\/?$/;
const managerReadPaths = /^\/pm-hub\/(?:workspaces\/current|dashboard\/command-center|properties(?:\/search)?|units|work-orders|projects|ledger|tenant-cases|document-packets|property-documents|leads|tenants|tenant-invitations|property-owners)\/?$/;
// Tenant creation and invitation delivery are authorized by the PM workspace
// on the server, not by an unrelated active business. No billing writes.
const managerOnboardingWrites = /^\/pm-hub\/(?:tenants|leases|document-packets|tenants\/\d+\/send-invite)\/?$/;
export function isPmPortfolioScopedRequest(path, method = "get") {
  return (["get","head"].includes(method) && /^\/pm-hub\/billing\/(?:my-account|tenants)\/\d+\/statement\/?$/.test(path)) || (["get","head"].includes(method) && /^\/pm-hub\/billing\/tenants\/\d+\/approved-charge\/?$/.test(path)) || residentPaths.test(path) ||
    (["get", "head"].includes(method) && managerReadPaths.test(path)) ||
    (method === "post" && managerOnboardingWrites.test(path));
}

// These two PM list reads are only independent of unrelated SBO when the caller
// supplies the existing positive PM workspace header and current auth proof.
export function isVerifiedPmInboxRead(path,method,headers,expectedAuthToken,token){
 if(!["get","head"].includes(method)||!/^\/pm-hub\/(?:messages|occupancies)\/?$/.test(path)||!token||expectedAuthToken!==token)return false;
 const name="x-pm-workspace-id";
 const value=typeof headers?.get==="function"?headers.get(name):Object.entries(headers||{}).find(([key])=>key.toLowerCase()===name)?.[1];
 return /^[1-9]\d*$/.test(String(value??"").trim());
}
