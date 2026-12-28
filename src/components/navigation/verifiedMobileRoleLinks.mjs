// The existing authenticated portal and membership endpoints are authoritative.
// Keep only IDs/link booleans, never retain balances, tenant names, or other records.
export function verifiedMobileRoleLinks(tenant,employee){
 const rows=Array.isArray(employee)?employee:Array.isArray(employee?.results)?employee.results:[];
 return {tenant:Boolean(tenant?.tenant?.id||tenant?.account?.tenant_id),employees:[...new Set(rows.filter(row=>row?.is_active===true&&String(row?.role||"").toUpperCase()!=="OWNER").map(row=>typeof row?.business==="object"?row.business?.id:row?.business).filter(id=>id!==null&&id!==undefined&&String(id).trim()!=="").map(String))]};
}

// Only status/IDs are retained from already authorized portal reads.
export function portalWorkspaceStatus(tenantResult,investorResult){
 const tenant=tenantResult?.status==="fulfilled"?tenantResult.value?.data:null;
 const owner=investorResult?.status==="fulfilled"?investorResult.value?.data:null;
 return {tenant:tenantResult?.status==="fulfilled"&&(tenant?.tenant?.id||tenant?.account?.tenant_id)?"connected":tenantResult?.status==="rejected"&&tenantResult.reason?.response?.status===404&&tenantResult.reason?.response?.data?.detail==="No connected tenant account was found."?"unlinked":"unavailable",
 owner:investorResult?.status==="fulfilled"&&Array.isArray(owner?.portfolios)?(owner.portfolios.some(row=>Number.isInteger(row?.grant_id)&&row.grant_id>0)?"connected":"unlinked"):"unavailable"};
}
