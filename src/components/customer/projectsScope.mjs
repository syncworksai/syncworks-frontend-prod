// A single owner-scoped project app. Business here means the existing private
// founder tracker, not a shared organization or employee workspace.
export const projectsFounderAccess=user=>String(user?.email||"").trim().toLowerCase()==="jacoblord7@outlook.com";
export const projectViewScope=(user,requested)=>projectsFounderAccess(user)&&requested!=="personal"?"business":"personal";
export const projectRecordScope=row=>["PERSONAL","HOME"].includes(String(row?.metadata?.project_type||"").toUpperCase())?"personal":"business";
export const projectTypeAllowed=(scope,type)=>scope==="personal"?["PERSONAL","HOME"].includes(type):scope==="business"&&type==="BUSINESS";
export function projectsRecordsForScope(rows,scope){
 const values=Array.isArray(rows)?rows:[];
 const projects=values.filter(x=>String(x?.metadata?.entity_type||"").toUpperCase()==="PROJECT"&&projectRecordScope(x)===scope);
 const ids=new Set(projects.map(x=>String(x.id)));
 return values.filter(x=>projects.includes(x)||(String(x?.metadata?.entity_type||"").toUpperCase()==="TASK"&&ids.has(String(x.metadata?.project_id||""))));
}
