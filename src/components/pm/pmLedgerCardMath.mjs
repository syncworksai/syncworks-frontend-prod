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

// Group linked audit records with their original effective month, retaining the actual posted date in each row.
export function monthlyAuditGroups(entries) {
 const rows=entries||[];const byId=new Map(rows.map(row=>[String(row.id),row]));const groups={};
 for(const row of rows){
   const ref=/^(?:REVERSAL|LATE-WAIVE)-(\d+)$/.exec(String(row.reference||""))?.[1];
   const original=ref?byId.get(ref):null;
   const sameTenant=original&&String(original.tenant)===String(row.tenant);
   const month=String(sameTenant?original.entry_date:row.entry_date||"").slice(0,7);
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))continue;
   (groups[month]??=[]).push(row);
 }
 return groups;
}

// Additional tenant/agency charges and credits are not rent receipts. Use the
// original month's audit grouping for linked reversals/waivers, never payments.
export function monthlyBilledSummary(rows){
 let tenantGross=0,housingGross=0,tenantNet=0,housingNet=0,feesNet=0,otherNet=0;
 for(const row of rows||[]){
  const category=String(row.category||"").toUpperCase();
  if(category.replaceAll(" ","_")==="SECURITY_DEPOSIT"||row.entry_type==="PAYMENT")continue;
  const debit=["CHARGE","ADJUSTMENT"].includes(row.entry_type),credit=row.entry_type==="CREDIT";
  if(!debit&&!credit)continue;
  const cents=Math.round(Number(row.amount)*100);
  if(!Number.isSafeInteger(cents)||cents<0)continue;
  const effect=debit?cents:-cents;
  const housing=category==="RENT_HOUSING"||row.payment_method==="HOUSING_AUTHORITY";
  const reversal=/^REVERSAL-\d+$/.test(String(row.reference||""));
  if(housing){housingNet+=effect;if(debit&&!reversal)housingGross+=cents}
  else{tenantNet+=effect;if(debit&&!reversal)tenantGross+=cents}
  if(category==="LATE_FEE")feesNet+=effect;
  else if(!["RENT","RENT_TENANT","RENT_HOUSING"].includes(category))otherNet+=effect;
 }
 return {tenantGross:tenantGross/100,housingGross:housingGross/100,tenantNet:tenantNet/100,housingNet:housingNet/100,feesNet:feesNet/100,otherNet:otherNet/100};
}
