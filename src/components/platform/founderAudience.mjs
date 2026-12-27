export const AUDIENCES=["USERS","BUSINESSES"];
export function initialAudience(search){
 const params=new URLSearchParams(search);
 const audience=AUDIENCES.includes(params.get("audience"))?params.get("audience"):"USERS";
 const raw=params.get("target");
 const target=raw&&/^\d+$/.test(raw)?Number(raw):0;
 return {audience,selection:"SELECTED",ids:Number.isSafeInteger(target)&&target>0?[target]:[]};
}
export function toggleTarget(ids,id){
 if(!Number.isSafeInteger(id)||id<1)return ids;
 return ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];
}
export function composerPayload(audience,selection,ids,title,body){
 return {audience,selection,purpose:"OPERATIONAL",ids:selection==="ALL"?[]:[...new Set(ids)].sort((a,b)=>a-b),title:title.trim(),body:body.trim()};
}
export function audienceKey(payload){return JSON.stringify(payload)}
export function directoryReceipt(data,audience,page){
 return data?.audience===audience&&data?.page===page&&Number.isInteger(data.count)&&data.count>=0&&Number.isInteger(data.total)&&data.total>=data.count&&Array.isArray(data.results)&&data.results.every(row=>Number.isSafeInteger(row.id)&&typeof row.eligible==="boolean")?data:null;
}
export function previewReceipt(data,key){
 if(data?.sent!==false||data?.channel!=="INTERNAL_INBOX"||typeof data.preview_token!=="string"||!Number.isInteger(data.recipient_count)||data.recipient_count<0||!Number.isInteger(data.target_count)||!Number.isInteger(data.excluded_count)||!Number.isInteger(data.duplicate_owner_count)||data.target_count!==data.recipient_count+data.excluded_count+data.duplicate_owner_count||!Array.isArray(data.recipient_sample)||!Array.isArray(data.excluded_sample))return null;
 return {...data,key};
}
