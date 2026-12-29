export const HOUSEHOLD_LAB_SOURCE="SYNTHETIC_HOUSEHOLD_FINANCE_LAB";
export const LAB_SCOPES=["summary","balances","bills","income","transactions","budgets","debt_plan","with_ai"];
export const emptyLabScopes=()=>Object.fromEntries(LAB_SCOPES.map(key=>[key,false]));
export const HOUSEHOLD_INVITE_PREVIEW_PATH="/private?tab=household-finance-lab&view=invite";
export const labInitial=()=>({household:"home-demo",viewer:"alex",period:"daily",events:[]});
export const labOwnerView=request=>request?.household==="home-demo"&&request?.viewer==="alex"||request?.household==="other-demo"&&request?.viewer==="visitor";
const inviteStates=["ISSUED","REQUESTED","USED","REVOKED","EXPIRED","AUDIENCE_CHANGED"];
export function validLabInvite(invite,request){
 if(invite===null)return true;
 return Boolean(labOwnerView(request)&&invite&&typeof invite==="object"&&Object.keys(invite).sort().join(",")==="hours_remaining,id,shareable_token,simulated,status,target"&&invite.simulated===true&&invite.shareable_token===false&&
  typeof invite.id==="string"&&/^e[1-9][0-9]{0,5}$/.test(invite.id)&&["pending","sam"].includes(invite.target)&&
  inviteStates.includes(invite.status)&&Number.isInteger(invite.hours_remaining)&&invite.hours_remaining>=0&&invite.hours_remaining<=24);
}
export function labInviteEvent(request,response,type){
 if(!labOwnerView(request)||!response||response.household!==request.household||response.viewer!==request.viewer||
  request.events.length>=40||request.household!=="home-demo"||!validLabInvite(response.invite,request))return null;
 const invite=response.invite,event={id:"e"+(request.events.length+1),type,household:request.household,actor:request.viewer};
 if(type==="invite_issue"){
   if(invite&&["ISSUED","REQUESTED"].includes(invite.status)||response.audience?.find(p=>p.person==="pending")?.status==="ACTIVE")return null;
   event.member="pending";
 }else if(type==="invite_advance_time"){
   if(!invite||!["ISSUED","REQUESTED"].includes(invite.status))return null;
 }else if(["invite_accept","invite_admit","invite_revoke"].includes(type)){
   if(!invite)return null;
   if(type==="invite_accept"){if(invite.status!=="ISSUED")return null;event.actor=invite.target;}
   if(type==="invite_admit"&&invite.status!=="REQUESTED")return null;
   if(type==="invite_revoke"&&!["ISSUED","REQUESTED"].includes(invite.status))return null;
   event.invite_id=invite.id;
 }else return null;
 return {...request,events:[...request.events,event]};
}
export function validLabReceipt(response,request,accountId){
 const live=response?.live_actions,receipt=response?.read_receipt;
 return Boolean(accountId&&response?.source===HOUSEHOLD_LAB_SOURCE&&String(response.viewer_account_id)===String(accountId)&&
  response.household===request.household&&response.viewer===request.viewer&&response.period===request.period&&
  receipt?.household===request.household&&receipt.viewer===request.viewer&&receipt.event_count===request.events.length&&
  receipt.mode==="SIMULATED_READ_ONLY"&&response.audience_revision===receipt.revision&&Array.isArray(response.audience)&&
  Array.isArray(response.members)&&validLabInvite(response.invite,request)&&response.whitney?.source==="FICTIONAL_RECORDED_SCHEDULES"&&response.whitney?.recipient==="SYDNEY_REVIEW_ONLY"&&response.whitney?.balance_status==="NOT_VERIFIED"&&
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
