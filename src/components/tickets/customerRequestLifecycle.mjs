// Customer lifecycle is server-authored; old/missing receipts never enable mutations.
const STATES=new Set(["needs_attention","open","active","cancelled","completed","review_required"]);
const BLOCKED=["en_route_at","on_site_at","started_at","completed_at","invoiced_at","paid_at","cancelled_at","closed_at"];
export function customerLifecycle(ticket){
 const r=ticket?.customer_request_lifecycle,id=Number(ticket?.id);
 if(!Number.isSafeInteger(id)||id<=0||!r||!STATES.has(r.state)||typeof r.can_cancel!=="boolean"||typeof r.can_reroute!=="boolean"||typeof r.requires_review_for_changes!=="boolean"||!Array.isArray(r.events))return null;
 if(r.events.some(e=>!e||Number(e.ticket_number)!==id||typeof e.type!=="string"||typeof e.label!=="string"||!e.label.trim()||typeof e.at!=="string"||!Number.isFinite(Date.parse(e.at))))return null;
 const attention=r.state==="needs_attention"||r.state==="review_required";
 const prework=r.state==="needs_attention"&&!r.requires_review_for_changes&&["NEW","ASSIGNED","ACCEPTED","SCHEDULED"].includes(String(ticket.status||"").toUpperCase())&&!BLOCKED.some(field=>Boolean(ticket[field]));
 return {state:r.state,label:r.state==="needs_attention"?"Needs Attention":r.state==="review_required"?"Review Required":null,attention,requiresReviewForChanges:r.requires_review_for_changes,canCancel:prework&&r.can_cancel,canReroute:prework&&r.can_reroute,events:r.events.map(({type,at,label,business_name,ticket_number})=>({type,at,label,business_name:typeof business_name==="string"?business_name:"",ticket_number}))};
}
export function customerLifecycleAction(ticket,action,confirmed){
 const r=customerLifecycle(ticket);
 if(confirmed!==true||!r)return null;
 if(action==="cancel"&&r.canCancel)return "cancel";
 if(action==="reroute"&&r.canReroute)return "send-to-marketplace";
 return null;
}
export const PROVIDER_DECLINE_REASONS=["capacity","area","service","timing","scope","details","other"];
export function providerDeclineAllowed(ticket,reason,confirmed){
 return confirmed===true&&ticket?.provider_can_decline_assigned===true&&PROVIDER_DECLINE_REASONS.includes(reason)&&["NEW","ASSIGNED","ACCEPTED","SCHEDULED"].includes(String(ticket.status||"").toUpperCase())&&!BLOCKED.some(field=>Boolean(ticket[field]));
}
