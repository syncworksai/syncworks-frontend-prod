// Property 360 is an authenticated owner-only endpoint and supplies VERIFIED_RELATION
// only for actual property, unit, lease or occupancy links. Never use name-only guesses.
const id = value => value && typeof value === "object" ? value.id : value;
const same = (left,right) => left != null && right != null && String(left)===String(right);
export function authorizedResidentPreviewTenants(summary, property, workspace, tenants) {
  if (!workspace?.id || !property?.id || !same(summary?.property?.id,property.id)
      || ((property.workspace??property.workspace_id)!=null && !same(id(property.workspace??property.workspace_id),workspace.id))
      || !Array.isArray(tenants) || !Array.isArray(summary?.tenants)) return [];
  const verified = new Set(summary.tenants.filter(row=>row?.id!=null && row.link_status==="VERIFIED_RELATION").map(row=>String(row.id)));
  return tenants.filter(tenant=>tenant?.id!=null && verified.has(String(tenant.id))
    && ((tenant.workspace??tenant.workspace_id)==null || same(id(tenant.workspace??tenant.workspace_id),workspace.id)));
}
