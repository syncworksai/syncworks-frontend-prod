// Presentation projections only: never fabricate financial or workspace values.
const finite=value=>{const n=typeof value==="number"?value:typeof value==="string"&&/^-?\d+(?:\.\d+)?$/.test(value.trim())?Number(value):NaN;return Number.isFinite(n)?n:null};
const count=value=>{const n=finite(value);return Number.isSafeInteger(n)&&n>=0?n:null};
const text=value=>typeof value==="string"&&value.trim()?value.trim():"";
export function desktopBusinessRows(data){
 const source=Array.isArray(data)?data:Array.isArray(data?.results)?data.results:Array.isArray(data?.value)?data.value:null;
 if(!source)return null;
 const seen=new Set();
 return source.filter(member=>member?.workspace_hidden!==true&&member?.is_active!==false&&member?.active!==false).flatMap(member=>{
  const business=member?.business&&typeof member.business==="object"?member.business:member;
  const id=String(member?.business_id??business?.id??"").trim(),name=text(business?.name)||text(business?.business_name)||text(member?.business_name);
  if(!id||!name||seen.has(id))return [];seen.add(id);return [{id,name}];
 });
}
export function desktopBusinessKpis(data,requestBusinessId,verifiedId){
 if(!verifiedId||String(requestBusinessId||"")!==String(verifiedId)||data?.next)return null;
 const rows=Array.isArray(data)?data:Array.isArray(data?.results)?data.results:null;
 if(!rows?.length||rows.some(row=>!/^\d{4}-\d{2}-\d{2}$/.test(String(row?.day||""))))return null;
 const sorted=[...rows].sort((a,b)=>a.day.localeCompare(b.day));
 const sum=key=>{const values=sorted.map(row=>count(row[key]));return values.some(v=>v===null)?null:values.reduce((a,b)=>a+b,0)};
 return {open:count(sorted.at(-1)?.tickets_open_count),completed:sum("tickets_completed_count"),paidInvoices:sum("paid_invoice_count"),collectedCents:sum("gmv_paid_cents")};
}
export function desktopPmSummary(data,verifiedId){
 if(!verifiedId||String(data?.workspace?.id??"")!==String(verifiedId))return null;
 const first=Array.isArray(data?.properties)?data.properties.find(row=>text(row?.name)):null;
 return {propertyName:first?text(first.name):"",properties:count(data?.kpis?.properties),units:count(data?.kpis?.units),occupied:count(data?.kpis?.occupied_units),openWorkOrders:count(data?.kpis?.open_work_orders),collected:finite(data?.financials?.month_revenue)};
}
export function desktopTodayRows(rows,now,status){
 if(!["ready","stale"].includes(status))return [];
 return (Array.isArray(rows)?rows:[]).filter(row=>{
  const when=new Date(row?.start_at||"");
  return Number.isFinite(when.getTime())&&when.toDateString()===now.toDateString()&&String(row.status||"").toUpperCase()==="ACTIVE"&&!["TASK","PROJECT"].includes(String(row.metadata?.entity_type||"").toUpperCase());
 }).sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at));
}
export function desktopWeekRows(events,tasks,now,status){
 const today=new Date(now);today.setHours(0,0,0,0);const end=new Date(today);end.setDate(end.getDate()+7);
 const within=value=>{const t=Date.parse(value);return Number.isFinite(t)&&t>=today.getTime()&&t<end.getTime()};
 const out=[];
 if(["ready","stale"].includes(status?.tasks))for(const row of Array.isArray(tasks)?tasks:[]){
  const date=row?.metadata?.task_deadline;
  if(String(row?.status||"").toUpperCase()==="ACTIVE"&&String(row.metadata?.entity_type||"").toUpperCase()==="TASK"&&!["DONE","ARCHIVED"].includes(String(row.metadata?.task_status||"OPEN").toUpperCase())&&within(date))out.push({id:"task:"+String(row.id),title:text(row.title)||"Untitled task",kind:"task",date,route:"/customer/tasks"});
 }
 if(["ready","stale"].includes(status?.calendar))for(const row of Array.isArray(events)?events:[]){
  if(String(row?.status||"").toUpperCase()==="ACTIVE"&&!["TASK","PROJECT"].includes(String(row.metadata?.entity_type||"").toUpperCase())&&within(row.start_at)&&new Date(row.start_at).toDateString()!==now.toDateString())out.push({id:"event:"+String(row.id),title:text(row.title)||"Untitled event",kind:"event",date:row.start_at,route:"/calendar"});
 }
 return out.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
}
export const DESKTOP_TOOL_ROUTES=Object.freeze([
 ["Home","/customer"],["Tasks / To-do","/customer/tasks"],["Calendar / Schedule","/calendar"],["Inbox / Messages","/customer/inbox"],["Requests","/customer/tickets"],["Concierge / Need Someone?","/customer?concierge=1"],["Apps","/customer?workspace=apps"],["Personal","/customer?workspace=personal"],["Business workspace","/customer?workspace=business"],["Property Management","/pm"],["Finance","/customer/finance"],["SYNCFIT / Health","/customer/health"],["SyncSports","/connect/sports"],["Projects","/customer/projects?scope=personal"],["Contacts / Rolodex","/customer/rolodex"],["Social / Groups","/connect"],["Settings","/settings"],["Profile","/profile"],["Help","/learn"],["Plans","/customer/plans"]
]);
export function desktopToolMatches(query){
 const value=String(query||"").trim().toLowerCase();
 if(!value)return [];
 return DESKTOP_TOOL_ROUTES.filter(([label,route])=>value.split(/\s+/).every(word=>(label+" "+route).toLowerCase().includes(word))).slice(0,7);
}

// The desktop built-in shortcuts already cover these saved pin IDs.
export function desktopExtraPinnedIds(cards){const builtIn=new Set(["fitness","finance","sports","projects"]);return [...new Set(Array.isArray(cards)?cards:[])].filter(id=>!builtIn.has(id));}

// Positive membership proof only. Network failure is unknown, never proof of
// no workspace, and never grants visibility to company or portfolio records.
export function desktopHomeVisibility(workspace,access={}){
 const business=workspace?.businessStatus==="ready"&&Array.isArray(workspace?.businesses)&&workspace.businesses.some(row=>Boolean(row?.id));
 const property=workspace?.pmStatus==="ready"&&Boolean(workspace?.pm?.id);
 const pending=[workspace?.businessStatus,workspace?.pmStatus].some(state=>state==="loading");
 const unknown=!((workspace?.businessStatus==="none"||business)&&(workspace?.pmStatus==="none"||property));
 return {business:Boolean(business),property:Boolean(property),pending,unknown,finance:access.finance===true,fitness:access.fitness===true,growth:access.growth===true&&Boolean(business),trading:access.trading===true};
}
