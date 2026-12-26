// Existing notification read ownership, only for known authenticated phone surfaces.
const PM_DIRECT=new Set(["/pm/properties/new","/pm/properties","/pm/tenants","/pm/projects","/pm/work-orders","/pm/leasing","/pm/payments"]);
const PERSONAL=new Set(["/customer/tasks","/calendar","/inbox","/customer/inbox","/customer/tickets","/customer/invoices","/customer/settings","/customer/finance","/customer/projects","/customer/new-request","/customer/appointments","/customer/rolodex","/customer/business-cards","/customer/marketplace","/customer/games","/customer/favorites","/customer/discover","/customer/discover/professional","/customer/affiliate","/support","/upgrade","/profile","/profile/legacy","/settings"]);
export function phoneAlertSurface(pathname){
 const path=String(pathname||"").replace(/\/+$/,"")||"/";
 if(["/tenant/accept","/tenant/invite","/investor/accept"].includes(path))return {header:false,sync:false};
 if(/^\/(?:tenant|investor)(?:\/|$)/.test(path))return {header:true,sync:false};
 if(/^\/pm(?:\/|$)/.test(path))return {header:true,sync:!PM_DIRECT.has(path)};
 if(/^\/(?:sbo|employee)(?:\/|$)/.test(path)&&path!=="/employee/invite")return {header:true,sync:true};
 if(path==="/billing/cash-fee-invoices"||/^\/tickets(?:\/|$)/.test(path)||PERSONAL.has(path)||/^\/sync(?:\/|$)/.test(path))return {header:true,sync:true};
 if(["/platform","/platform/support","/platform/business-assist","/platform/business-tech-board"].includes(path))return {header:true,sync:true};
 if(/^\/connect(?:\/|$)/.test(path))return {header:true,sync:false};
 return {header:false,sync:false};
}
