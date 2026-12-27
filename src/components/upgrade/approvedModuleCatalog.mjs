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
