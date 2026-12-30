import {customerLifecycle} from "./customerRequestLifecycle.mjs";
// The API's status and workflow phase are authoritative; a closed ticket
// does not prove that money changed hands. Only recorded timestamps prove
// earlier milestones, and unfamiliar states never invent a current milestone.
const STAGES = [
  { key: "REQUESTED", label: "Request received", description: "Your request is in SyncWorks.", fields: ["created_at"] },
  { key: "ASSIGNED", label: "Provider assigned", description: "A business or technician has been connected.", fields: ["assigned_at", "accepted_at"] },
  { key: "SCHEDULED", label: "Service scheduled", description: "Your appointment time has been set.", fields: ["scheduled_at", "scheduled_start"] },
  { key: "EN_ROUTE", label: "Provider en route", description: "Your provider is traveling to the service location.", fields: ["en_route_at"] },
  { key: "ON_SITE", label: "Provider arrived", description: "Your provider has reached the service location.", fields: ["on_site_at"] },
  { key: "IN_PROGRESS", label: "Work in progress", description: "The service is actively being completed.", fields: ["started_at"] },
  { key: "COMPLETED", label: "Service completed", description: "The provider marked the work complete.", fields: ["completed_at"] },
  { key: "INVOICED", label: "Invoice ready", description: "Review the final amount and payment options.", fields: ["invoiced_at"] },
  { key: "PAID", label: "Payment complete", description: "This request is paid and complete.", fields: ["paid_at"] },
];
const STATUS_STAGE = {
 NEW:"REQUESTED", ASSIGNED:"ASSIGNED", ACCEPTED:"ASSIGNED",
 SCHEDULED:"SCHEDULED", EN_ROUTE:"EN_ROUTE", ON_SITE:"ON_SITE", IN_PROGRESS:"IN_PROGRESS",
 AWAITING_APPROVAL:"COMPLETED", COMPLETED:"COMPLETED", INVOICED:"INVOICED", SENT:"INVOICED",
 READY_FOR_PAYMENT:"INVOICED", PAID:"PAID"
};
const STATUS_LABEL = {
 NEW:"Request received", ASSIGNED:"Provider assigned", ACCEPTED:"Request accepted",
 SCHEDULED:"Service scheduled", EN_ROUTE:"Provider en route", ON_SITE:"Provider arrived",
 IN_PROGRESS:"Work in progress", AWAITING_APPROVAL:"Awaiting approval", COMPLETED:"Service completed",
 INVOICED:"Invoice ready", SENT:"Invoice ready", READY_FOR_PAYMENT:"Payment ready", PAID:"Payment complete",
 NEEDS_QUOTE:"Quote needed", QUOTED:"Quote ready", QUOTE_REJECTED:"Quote revision needed", APPROVED:"Quote approved",
 CLOSED:"Request closed", CANCELLED:"Request cancelled", VOID:"Request cancelled"
};
export function customerTicketProgress(ticket){
 const status=String(ticket?.status||"").trim().toUpperCase();
 const terminal=["CLOSED","CANCELLED","VOID"].includes(status);
 const known=Object.hasOwn(STATUS_LABEL,status);
 const workflow=ticket?.workflow;
 const verifiedWorkflow=known&&String(workflow?.status||"").toUpperCase()===status&&typeof workflow?.phase_label==="string"&&workflow.phase_label.trim();
 const phase=terminal?STATUS_LABEL[status]:verifiedWorkflow?workflow.phase_label:STATUS_LABEL[status]||"Status not recognized";
 const target=known&&!terminal?(verifiedWorkflow&&workflow.phase==="PAYMENT"?"INVOICED":STATUS_STAGE[status]):null;
 const stages=STAGES.map(stage=>{
  const time=stage.fields.map(field=>ticket?.[field]).find(value=>typeof value==="string"&&Number.isFinite(Date.parse(value)))||"";
  return {...stage,time,state:stage.key===target?"current":time?"complete":"upcoming"};
 });
 const currentStage=stages.find(stage=>stage.state==="current");
 const description=terminal?status==="CLOSED"?"This request is closed. Payment status is shown separately.":"This service request is no longer active.":
  !known?"SyncWorks has not supplied a recognized status for this request.":
  currentStage&&phase===currentStage.label?currentStage.description:"Current request status reported by SyncWorks.";
 const lifecycle=customerLifecycle(ticket);
 if(lifecycle?.attention)return {status,phase:lifecycle.label,description:lifecycle.state==="needs_attention"?"Your decision is needed before this request moves forward.":"Review this request and its recorded history.",stages:stages.map(stage=>({...stage,state:stage.time?"complete":"upcoming"}))};
 return {status,phase,description,stages};
}
