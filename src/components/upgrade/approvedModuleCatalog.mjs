// Approved display catalog. This is not a Stripe activation or entitlement grant.
export const APPROVED_MODULES=Object.freeze([
 {key:"SYDNEY",name:"Sydney Premium",cents:1999,detail:"Conversational assistance and approved automation."},
 {key:"SBO",name:"Full Business · Metered",cents:4995,detail:"CRM and Leads together; business-paid 1% fee of eligible actually collected pre-tax service subtotal, capped at $50 per transaction."},
 {key:"SBO_FLAT",name:"Full Business · Flat",cents:9995,detail:"CRM and Leads together, no additional 1% platform transaction fee."},
 {key:"PM",name:"Property Management",cents:4999,detail:"Portfolio management, up to 100 units."},
 {key:"SALESOS",name:"Sales OS",cents:999,detail:"Sales and follow-up workflows."},
 {key:"FINANCE",name:"Finance",cents:999,detail:"Read-only financial management."},
 {key:"FITNESS",name:"SYNCFIT Premium",cents:999,detail:"Premium workout coaching."},
 {key:"LEADS",name:"Leads Only",cents:2995,detail:"Eligible business lead marketplace access; service and payment arranged directly with the independent provider."},
 {key:"GROWTH",name:"Growth OS",cents:4995,detail:"Standalone; $29.95/month with SBO, subject to eligibility."},
]);
export const modulePrice=(key)=>{const row=APPROVED_MODULES.find(m=>m.key===key);return row?`$${(row.cents/100).toFixed(2)} / month`:"Unavailable";};
export const CHECKOUT_RELEASED=false;
export const BUSINESS_PLAN_KEYS=Object.freeze(["LEADS","SBO","SBO_FLAT"]);
export const BUSINESS_TIER_CODES=Object.freeze({LEADS:"LEADS_ONLY",SBO:"CRM_LEADS_METERED",SBO_FLAT:"FULL_BUSINESS_FLAT"});
export const BUSINESS_FEE_DISCLOSURE="Metered Full Business: business-paid 1% of the eligible actually collected pre-tax service subtotal (exclude taxes and the platform fee itself) for SyncWorks-recorded transactions, including cash, check, external POS, Venmo and Cash App; maximum $50 per transaction. No confirmed minimum. The business is liable; optional customer pass-through is itemized only where lawful and verified, with no markup labeled SyncWorks. Example only: $100 service + $10 illustrative tax + $1 itemized platform fee means the platform fee is $1. Tax must be separately itemized and verified for location, category, registration, exemptions, effective date and provenance; unknown tax determination stays held. Flat Full Business has no additional 1% platform fee. Processor and external POS fees are separate. One Stripe-hosted monthly invoice combines the current base plan and prior-month verified usage as separate line items; no duplicate outstanding balances. Optional bot add-ons require separate approval. Eligibility, proration, downgrade and commercial checkout are pending verification.";
export const MONTHLY_PLATFORM_FEE_REVIEW="One Stripe-hosted monthly invoice: current month's base plan and the prior month's verified eligible Metered platform fee are separate line items. Optional bot add-ons only if separately approved. Previously invoiced unpaid amounts stay on their original invoice; no repeated outstanding balance. Recorded transaction settlement can accrue eligible fees; actual SyncWorks collections require a verified provider receipt. Immediate Stripe fee treatment remains held to prevent double collection. Flat Full Business has no variable platform fee. Example only: January $49.95 base; February $49.95 base + $50.00 verified January fee = $99.95. Optional payment method setup is Stripe-hosted; autopay requires separate, explicit consent. No automatic charge, invoice or payment setup is enabled by this review.";
export const OVERDUE_PLATFORM_FEE_REVIEW="Unpaid fees would receive warnings. After 90 days overdue, a verified review may restrict new business functions; no restriction is activated here. History and export, active jobs, billing/payment, support and appeal remain available.";
export const BUSINESS_PLAN_REPLACEMENT="One business workspace, one business plan. An upgrade replaces the existing plan; no duplicate workspace or dual plan charge. No billing or entitlement changes during review.";

export function toggleEstimateModule(keys,key){
 const allowed=new Set(APPROVED_MODULES.map(row=>row.key));
 const selected=[...new Set((Array.isArray(keys)?keys:[]).filter(value=>allowed.has(value)))];
 if(!allowed.has(key))return selected;
 if(selected.includes(key))return selected.filter(value=>value!==key);
 const base=BUSINESS_PLAN_KEYS.includes(key);
 return [...selected.filter(value=>!base||!BUSINESS_PLAN_KEYS.includes(value)),key];
}
export function estimatePlanModules(keys){
 // A display estimate, never a billing quote or eligibility grant.
 const selected=[];
 for(const key of Array.isArray(keys)?keys:[]){
  if(!selected.includes(key)&&APPROVED_MODULES.some(row=>row.key===key)){
   if(BUSINESS_PLAN_KEYS.includes(key)){
    const prior=selected.findIndex(value=>BUSINESS_PLAN_KEYS.includes(value));
    if(prior>=0)selected.splice(prior,1);
   }
   selected.push(key);
  }
 }
 const rows=APPROVED_MODULES.filter(row=>selected.includes(row.key));
 const totalCents=rows.reduce((sum,row)=>sum+row.cents,0);
 // Growth's discounted rate requires verified SBO eligibility; do not apply
 // merely because someone selected SBO in an unpaid planning estimate.
 const possibleBundle=(selected.includes("SBO")||selected.includes("SBO_FLAT"))&&selected.includes("GROWTH");
 return {rows,totalCents,possibleBundle};
}
export const estimateMoney=(cents)=>`$${(cents/100).toFixed(2)}`;
