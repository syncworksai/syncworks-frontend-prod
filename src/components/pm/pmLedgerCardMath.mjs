// Posted rent balance by effective month, with corrected history (reversal pair neutralized).
// Non-rent charges/payments and housing assistance are excluded.
export function correctedRentCarry(entries, months) {
 const byId=new Map((entries||[]).map(row=>[String(row.id),row]));
 const cancelled=new Set();
 for(const row of entries||[]){
   const id=/^REVERSAL-(\d+)$/.exec(String(row.reference||""))?.[1];
   if(id&&byId.has(id)){cancelled.add(id);cancelled.add(String(row.id));}
 }
 const changeByMonth=new Map();
 for(const row of entries||[]){
   if(cancelled.has(String(row.id)))continue;
   const category=String(row.category||"").toUpperCase();
   if(!["RENT","RENT_TENANT"].includes(category)||row.payment_method==="HOUSING_AUTHORITY")continue;
   const month=String(row.entry_date||"").slice(0,7);
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))continue;
   const amount=Math.round(Number(row.amount||0)*100);
   if(!Number.isSafeInteger(amount))continue;
   const debit=["CHARGE","ADJUSTMENT"].includes(row.entry_type);
   changeByMonth.set(month,(changeByMonth.get(month)||0)+(debit?amount:-amount));
 }
 const ordered=[...new Set([...(months||[]),...changeByMonth.keys()])].sort();
 let running=0;const carry={};
 for(const month of ordered){running+=changeByMonth.get(month)||0;carry[month]=running/100;}
 return carry;
}
