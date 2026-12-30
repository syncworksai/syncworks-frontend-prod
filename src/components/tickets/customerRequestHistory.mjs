import {customerLifecycle} from "./customerRequestLifecycle.mjs";
const TERMINAL=new Set(["COMPLETED","PAID","CLOSED","CANCELLED","VOID","ARCHIVED"]);
function paidReceipt(ticket){return typeof ticket?.paid_at==="string"&&Number.isFinite(Date.parse(ticket.paid_at));}
const PAYMENT=new Set(["INVOICED","PAYMENT_DUE","OVERDUE","READY_FOR_PAYMENT"]);
const SCHEDULED=new Set(["ASSIGNED","ACCEPTED","SCHEDULED","EN_ROUTE","ARRIVED","ON_SITE"]);
export function archivedReceipt(ticket){
 return ticket?.is_archived===true||(typeof ticket?.archived_at==="string"&&Number.isFinite(Date.parse(ticket.archived_at)));
}
export function customerRequestGroups(ticket){
 const s=String(ticket?.status||"").toUpperCase(),history=archivedReceipt(ticket)||TERMINAL.has(s)||paidReceipt(ticket),attention=customerLifecycle(ticket)?.attention===true;
 if(history)return attention?["HISTORY","ATTENTION"]:["HISTORY"];
 if(attention)return ["ATTENTION"];
 if(PAYMENT.has(s))return ["PAYMENT"];
 if(SCHEDULED.has(s))return ["SCHEDULED"];
 return ["ACTIVE"];
}
export function customerArchiveLabel(ticket){
 const s=String(ticket?.status||"").toUpperCase();
 const label={COMPLETED:"Completed",PAID:"Paid",CLOSED:"Closed",CANCELLED:"Cancelled",VOID:"Cancelled",ARCHIVED:"Archived"}[s]||(paidReceipt(ticket)?"Payment recorded":null);
 return archivedReceipt(ticket)?label&&label!=="Archived"?label+" · Archived":"Archived":label;
}
export function providerArchiveAction(ticket){
 if(!Number.isSafeInteger(Number(ticket?.id))||Number(ticket.id)<=0)return null;
 return archivedReceipt(ticket)?ticket?.provider_can_unarchive===true?"unarchive":null:ticket?.provider_can_archive===true?"archive":null;
}
