export const HOUSEHOLD_LAB_SOURCE="SYNTHETIC_HOUSEHOLD_FINANCE_LAB";
export const LAB_SCOPES=["summary","balances","bills","income","transactions","budgets","debt_plan","with_ai"];
export const emptyLabScopes=()=>Object.fromEntries(LAB_SCOPES.map(key=>[key,false]));
export const labInitial=()=>({household:"home-demo",viewer:"alex",period:"daily",events:[]});
export function validLabReceipt(response,request,accountId){
 const live=response?.live_actions,receipt=response?.read_receipt;
 return Boolean(accountId&&response?.source===HOUSEHOLD_LAB_SOURCE&&String(response.viewer_account_id)===String(accountId)&&
  response.household===request.household&&response.viewer===request.viewer&&response.period===request.period&&
  receipt?.household===request.household&&receipt.viewer===request.viewer&&receipt.event_count===request.events.length&&
  receipt.mode==="SIMULATED_READ_ONLY"&&response.audience_revision===receipt.revision&&Array.isArray(response.audience)&&
  Array.isArray(response.members)&&response.whitney?.source==="FICTIONAL_RECORDED_SCHEDULES"&&response.whitney?.recipient==="SYDNEY_REVIEW_ONLY"&&response.whitney?.balance_status==="NOT_VERIFIED"&&
  response.whitney?.delivery==="NOT_SENT_NO_ACTION"&&Array.isArray(response.whitney?.members)&&Array.isArray(response.whitney?.draft_reminders)&&
  Array.isArray(response.audit)&&live?.records_written===false&&live?.money_moved===false&&live?.messages_sent===false&&live?.provider_called===false);
}
export function labEvent(request,response,type,scopes,member){
 if(!response||response.household!==request.household||response.viewer!==request.viewer||request.events.length>=40)return null;
 const event={id:"e"+(request.events.length+1),type,household:request.household,actor:request.viewer};
 if(["grant","preference","revoke"].includes(type)){
   event.owner=request.viewer;
   if(type==="grant"||type==="preference")event.scopes=Object.fromEntries(LAB_SCOPES.map(key=>[key,scopes?.[key]===true]));
   if(type==="grant")event.revision=response.audience_revision;
 }else if(["join","remove"].includes(type)){if(!member)return null;event.member=member;}
 else return null;
 return {...request,events:[...request.events,event]};
}
