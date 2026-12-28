// Approved display catalog. This is not a Stripe activation or entitlement grant.
export const APPROVED_MODULES=Object.freeze([
 {key:"SYDNEY",name:"Sydney Premium",cents:1999,detail:"Conversational assistance and approved automation."},
 {key:"SBO",name:"Small Business",cents:1999,detail:"Business operations and scheduling."},
 {key:"PM",name:"Property Management",cents:4999,detail:"Portfolio management, up to 100 units."},
 {key:"SALESOS",name:"Sales OS",cents:999,detail:"Sales and follow-up workflows."},
 {key:"FINANCE",name:"Finance",cents:999,detail:"Read-only financial management."},
 {key:"FITNESS",name:"SYNCFIT Premium",cents:999,detail:"Premium workout coaching."},
 {key:"LEADS",name:"Leads Only",cents:2999,detail:"Business lead marketplace access."},
 {key:"GROWTH",name:"Growth OS",cents:4995,detail:"Standalone; $29.95/month with SBO, subject to eligibility."},
]);
export const modulePrice=(key)=>{const row=APPROVED_MODULES.find(m=>m.key===key);return row?`$${(row.cents/100).toFixed(2)} / month`:"Unavailable";};
export const CHECKOUT_RELEASED=false;

export function toggleEstimateModule(keys,key){
 const allowed=new Set(APPROVED_MODULES.map(row=>row.key));
 const selected=[...new Set((Array.isArray(keys)?keys:[]).filter(value=>allowed.has(value)))];
 if(!allowed.has(key))return selected;
 if(selected.includes(key))return selected.filter(value=>value!==key);
 const base=key==="SBO"||key==="LEADS";
 return [...selected.filter(value=>!base||(value!=="SBO"&&value!=="LEADS")),key];
}
export function estimatePlanModules(keys){
 // A display estimate, never a billing quote or eligibility grant.
 const selected=[];
 for(const key of Array.isArray(keys)?keys:[]){
  if(!selected.includes(key)&&APPROVED_MODULES.some(row=>row.key===key)){
   if(key==="SBO"||key==="LEADS"){
    const prior=selected.findIndex(value=>value==="SBO"||value==="LEADS");
    if(prior>=0)selected.splice(prior,1);
   }
   selected.push(key);
  }
 }
 const rows=APPROVED_MODULES.filter(row=>selected.includes(row.key));
 const totalCents=rows.reduce((sum,row)=>sum+row.cents,0);
 // Growth's discounted rate requires verified SBO eligibility; do not apply
 // merely because someone selected SBO in an unpaid planning estimate.
 const possibleBundle=selected.includes("SBO")&&selected.includes("GROWTH");
 return {rows,totalCents,possibleBundle};
}
export const estimateMoney=(cents)=>`$${(cents/100).toFixed(2)}`;
