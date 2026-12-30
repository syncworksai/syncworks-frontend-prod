// Marketplace routing requires an expressly chosen active service leaf. Never infer services from a parent category.
export function exactServiceLeaves(categories) {
 const source=Array.isArray(categories)?categories:Array.isArray(categories?.results)?categories.results:[];
 const rows=new Map();
 const idOf=row=>Number(row?.id??row?.pk??row?.value)||0;
 function visit(row,parent=0){
  if(!row||typeof row!=="object")return;
  const id=idOf(row),raw=row.parent_id??row.parent??row.parentId??row.parent_category_id??parent;
  const p=typeof raw==="object"?idOf(raw):Number(raw)||0;
  if(id)rows.set(id,{...row,id,parent_id:p});
  for(const key of ["children","subcategories","sub_categories","items"]){if(Array.isArray(row[key]))row[key].forEach(child=>visit(child,id));}
 }
 source.forEach(row=>visit(row));
 const active=[...rows.values()].filter(row=>row.is_active!==false&&row.active!==false);
 const parents=new Set(active.map(row=>row.parent_id).filter(Boolean));
 // The live API explicitly identifies leaves. Reject incomplete taxonomy rows,
 // even when an apparent leaf has no children in this response.
 return active.filter(row=>row.is_leaf===true&&!parents.has(row.id)&&typeof row.key==="string"&&row.key.trim()&&row.key!=="syncworks-demo-hvac");
}
export function exactSelectedServiceIds(categories, selected) {
 const allowed=new Set(exactServiceLeaves(categories).map(row=>row.id));
 return [...new Set((Array.isArray(selected)?selected:[]).map(Number).filter(id=>allowed.has(id)))];
}
export function marketplaceCoverageReady({city,state,zip,radius,presence,exactIds}) {
 return Boolean(String(city||"").trim()&&String(state||"").trim()&&/^\d{5}(?:-\d{4})?$/.test(String(zip||"").trim())&&
  Number.isFinite(Number(radius))&&Number(radius)>0&&Number(radius)<=200&&["on_site","hybrid","in_person"].includes(presence)&&exactIds?.length>0);
}
