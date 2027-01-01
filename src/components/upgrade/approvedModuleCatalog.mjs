// Approved display catalog. This is not a Stripe activation or entitlement grant.
export const APPROVED_MODULES=Object.freeze([
 {key:"SYDNEY",name:"Sydney Premium",cents:1999,detail:"Conversational assistance and approved automation."},
 {key:"SBO",name:"CRM + 1%",cents:4995,introCents:1995,introMonths:12,feeBps:100,feeCapCents:5000,detail:"CRM, scheduling and business operations. Plus 1% of the pre-tax service subtotal, capped at $50 per transaction."},
 {key:"SBO_FLAT",name:"CRM Flat",cents:9995,feeBps:0,detail:"Full CRM at a flat monthly rate, without the 1% platform fee."},
 {key:"PM",name:"Property Management",cents:4999,detail:"Portfolio management, up to 100 units."},
 {key:"SALESOS",name:"Sales OS",cents:999,detail:"Sales and follow-up workflows."},
 {key:"FINANCE",name:"Finance",cents:999,detail:"Read-only financial management."},
 {key:"FITNESS",name:"SYNCFIT Premium",cents:999,detail:"Premium workout coaching."},
 {key:"LEADS",name:"Leads Only",cents:2995,introCents:1995,introMonths:12,feeBps:0,detail:"Business lead marketplace access."},
 {key:"GROWTH",name:"Growth OS",cents:4995,detail:"Standalone; $29.95/month with SBO, subject to eligibility."},
]);
export const modulePrice=(key)=>{const row=APPROVED_MODULES.find(m=>m.key===key);return row?`$${(row.cents/100).toFixed(2)} / month`:"Unavailable";};
export const CHECKOUT_RELEASED=false;
export const BUSINESS_PLAN_KEYS=Object.freeze(["LEADS","SBO","SBO_FLAT"]);
export const isBusinessPlan=key=>BUSINESS_PLAN_KEYS.includes(key);
export const businessIntroText=key=>{
 const row=APPROVED_MODULES.find(m=>m.key===key);
 return row?.introCents ? `Planned new-subscriber offer: $${(row.introCents/100).toFixed(2)}/month for the first ${row.introMonths} months, then ${modulePrice(key)}.${row.feeBps ? " The 1% platform fee applies during and after the offer." : ""} Eligibility and checkout pending verification.` : "";
};
export const BUSINESS_FEE_TEXT="CRM only: 1% of the pre-tax service subtotal (maximum $50 per transaction), including cash/check and other external payments; billed to the business monthly when enabled. Flat CRM and Leads Only have no 1% platform fee. Processing fees are separate. Payment collection is not enabled.";


export function toggleEstimateModule(keys,key){
 const allowed=new Set(APPROVED_MODULES.map(row=>row.key));
 const selected=[...new Set((Array.isArray(keys)?keys:[]).filter(value=>allowed.has(value)))];
 if(!allowed.has(key))return selected;
 if(selected.includes(key))return selected.filter(value=>value!==key);
 const base=isBusinessPlan(key);
 return [...selected.filter(value=>!base||(!isBusinessPlan(value))),key];
}
export function estimatePlanModules(keys){
 // A display estimate, never a billing quote or eligibility grant.
 const selected=[];
 for(const key of Array.isArray(keys)?keys:[]){
  if(!selected.includes(key)&&APPROVED_MODULES.some(row=>row.key===key)){
   if(isBusinessPlan(key)){
    const prior=selected.findIndex(value=>isBusinessPlan(value));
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
