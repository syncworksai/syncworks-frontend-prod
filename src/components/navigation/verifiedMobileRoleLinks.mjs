// The existing authenticated portal and membership endpoints are authoritative.
// Keep only IDs/link booleans, never retain balances, tenant names, or other records.
export function verifiedMobileRoleLinks(tenant,employee){
 const rows=Array.isArray(employee)?employee:Array.isArray(employee?.results)?employee.results:[];
 return {tenant:Boolean(tenant?.tenant?.id||tenant?.account?.tenant_id),employees:[...new Set(rows.filter(row=>row?.is_active===true).map(row=>typeof row?.business==="object"?row.business?.id:row?.business).filter(id=>id!==null&&id!==undefined&&String(id).trim()!=="").map(String))]};
}
