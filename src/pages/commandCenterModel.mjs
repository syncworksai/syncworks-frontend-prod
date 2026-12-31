export const CATEGORIES = Object.freeze(["Income & jobs","Finance","Health","SyncWorks pilot","SyncFit","Social","SyncSports","Property","Design ideas"]);
export const NAMESPACE="syncworks:command-center:v1";
const trim=value=>typeof value==="string"?value.trim():"";
const canonical=value=>trim(value).normalize("NFKC").replace(/\s+/g," ").toLowerCase();
const datestr=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const exact=(object,keys)=>object&&typeof object==="object"&&!Array.isArray(object)&&Object.keys(object).every(k=>keys.includes(k));
export const template=JSON.stringify({sourceDate:"2027-01-01",source:"Reviewed update",items:[{category:"SyncWorks pilot",type:"Task",status:"Open",title:"Review the synthetic pilot checklist"},{category:"Design ideas",type:"Decision",status:"Recorded",title:"Review the fictional demo before rollout"}]},null,2);
export function parseSummary(input){
 if(typeof input!=="string"||input.length>18000)throw Error("Paste a structured summary under 18 KB.");
 let body;try{body=JSON.parse(input)}catch{throw Error("Use the structured JSON format shown in the example.");}
 if(!exact(body,["sourceDate","source","items"])||!datestr(body.sourceDate)||!trim(body.source)||trim(body.source).length>60||/[\u0000-\u001f\u007f]/.test(body.source)||!Array.isArray(body.items)||!body.items.length||body.items.length>20)throw Error("Provide a valid source date, source label and 1–20 items.");
 const seen=new Set();
 return body.items.map((item,index)=>{
  if(!exact(item,["category","type","status","title"])||!CATEGORIES.includes(item.category)||!["Task","Decision","Note"].includes(item.type)||!["Open","Done","Recorded","Review"].includes(item.status)||!trim(item.title)||trim(item.title).length>180||/[\u0000-\u001f\u007f]/.test(item.title))throw Error("Check category, type, status and title on item "+(index+1)+".");
  const allowed=item.type==="Task"?["Open","Done","Review"]:["Recorded","Review"];
  if(!allowed.includes(item.status))throw Error("Status does not match the item type on item "+(index+1)+".");
  const value={sourceDate:body.sourceDate,source:trim(body.source),category:item.category,type:item.type,status:item.status,title:trim(item.title)};
  const key=localKey(value);if(seen.has(key))throw Error("Duplicate item in this summary: "+(index+1));seen.add(key);return value;
 });
}
export const localKey=item=>JSON.stringify([item.sourceDate,item.category,item.type,canonical(item.title)]);
export const storageKey=owner=>/^[1-9]\d*$/.test(String(owner||""))?"sw-command-center-v1:"+owner:null;
export function normalizeLocal(value){
 if(!Array.isArray(value)||value.length>100)return [];
 try{
  const entries=value.map(item=>parseSummary(JSON.stringify({sourceDate:item.sourceDate,source:item.source,items:[{category:item.category,type:item.type,status:item.status,title:item.title}]}))[0]);
  return entries.filter((x,i,a)=>x.type!=="Task"&&a.findIndex(y=>localKey(y)===localKey(x))===i);
 }catch{return []}
}
export function accountItems(rows){
 const source=Array.isArray(rows)?rows:[];
 const entities=source.filter(row=>/^[1-9]\d*$/.test(String(row?.id||""))&&String(row?.status||"").toUpperCase()==="ACTIVE"&&["TASK","PROJECT"].includes(row?.metadata?.entity_type));
 const categories=new Map(CATEGORIES.map(x=>[canonical(x),x]));
 function match(row){const m=row?.metadata||{};for(const raw of [m.command_center_category,m.planning_area,m.task_category,m.category]){const value=categories.get(canonical(raw));if(value)return value;}
  const label=canonical([m.planning_area,m.task_category,m.category].filter(Boolean).join(" "));
  if(/job|income|career|freelance|employment/.test(label))return "Income & jobs";
  if(/fitness|syncfit|workout/.test(label))return "SyncFit";
  if(/sport|softball/.test(label))return "SyncSports";
  if(/property|rent|tenant/.test(label))return "Property";
  if(/social|marketing|growth/.test(label))return "Social";
  if(/design|idea/.test(label))return "Design ideas";
  if(/syncworks|business|launch|pilot/.test(label)||m.project_type==="BUSINESS")return "SyncWorks pilot";
  return null;}
 const projectCategory=new Map(entities.filter(x=>x.metadata.entity_type==="PROJECT").map(row=>[String(row.id),match(row)]));
 return entities.map(row=>({id:row.id,title:row.title||"Untitled",type:row.metadata.entity_type==="TASK"?"Task":"Project",category:match(row)||projectCategory.get(String(row.metadata.project_id))||"Uncategorized",status:row.metadata.entity_type==="TASK"?(row.metadata.task_status||"OPEN"):(row.metadata.project_status||"ACTIVE"),sourceDate:row.metadata.command_center_source_date||null,source:row.metadata.command_center_source||"SyncWorks account",raw:row})).filter(row=>row.status!=="ARCHIVED");
}
export async function taskKey(item){
 const bytes=new TextEncoder().encode(localKey(item));
 const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
}
export function duplicateTask(rows,item,key){
 return (rows||[]).find(row=>row?.metadata?.entity_type==="TASK"&&(
  (row.source==="MANUAL"&&row.external_calendar_id===NAMESPACE&&row.external_event_id===key) ||
  canonical(row.title)===canonical(item.title)
 ));
}
export async function saveReviewedTask({item,readFresh,post,scopeValid,now=new Date()}){
 if(item.type!=="Task"||item.status!=="Open")throw Error("Only an explicitly reviewed Open task can be added.");
 if(!scopeValid())throw Error("Account changed. No task sent.");
 const key=await taskKey(item),rows=await readFresh();
 if(!scopeValid())throw Error("Account changed. No task sent.");
 const duplicate=duplicateTask(rows,item,key);
 if(duplicate)return {status:"duplicate",row:duplicate};
 const payload={title:item.title,description:"",source:"MANUAL",external_calendar_id:NAMESPACE,external_event_id:key,start_at:now.toISOString(),end_at:new Date(now.getTime()+1800000).toISOString(),all_day:false,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Chicago",metadata:{entity_type:"TASK",task_status:"OPEN",task_priority:"NORMAL",task_unscheduled:true,fixed:false,origin:"COMMAND_CENTER",task_category:item.category,command_center_category:item.category,command_center_source_date:item.sourceDate,command_center_source:item.source}};
 let row;
 try{row=(await post(payload))?.data;}catch{return {status:"uncertain"};}
 if(!scopeValid()||!(/^[1-9]\d*$/.test(String(row?.id||"")))||row.title!==item.title||row.source!=="MANUAL"||row.external_calendar_id!==NAMESPACE||row.external_event_id!==key||row.metadata?.task_status!=="OPEN")return {status:"uncertain"};
 return {status:"saved",row};
}
