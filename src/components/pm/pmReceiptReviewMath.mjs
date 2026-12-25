// A month is a provisional comparison, not proof that the transaction cleared.
// Do not sum independent representations of the same month's receipts.
export function compareReceiptMonth(posted, reported, temporaryCredit=0) {
  const p=Number(posted ?? 0), r=Number(reported ?? 0);
  const c=Number(temporaryCredit??0);
  const received=Math.max(p,r,c);
  return {received, unmatched:Math.max(0,received-p)};
}
export function assistanceAfterAbatement(gross,abated) {
  return Math.max(0,Number(gross??0)-Number(abated??0));
}

export function temporaryRentAdjustmentIds(entries) {
  const credits=(entries||[]).filter(row=>row.entry_type==="CREDIT"&&["RENT","RENT_TENANT"].includes(row.category)&&
    row.payment_method!=="HOUSING_AUTHORITY"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(String(row.entry_date??"").slice(0,7))&&
    row.reference==="OWNER-REPORTED-RENT-ADJUSTMENT-"+String(row.entry_date).slice(0,7));
  const ids=new Set(credits.map(row=>String(row.id)));
  const reversals=new Set(credits.map(row=>"REVERSAL-"+String(row.id)));
  for(const row of entries||[])if(row.entry_type==="CHARGE"&&reversals.has(row.reference))ids.add(String(row.id));
  return ids;
}

export function rentReceiptPayer(row){
  if(row.entry_type!=="PAYMENT")return null;
  const category=String(row.category||"").toUpperCase().replaceAll(" ","_");
  if(category==="RENT_HOUSING"||(category==="RENT"&&row.payment_method==="HOUSING_AUTHORITY"))return "HOUSING";
  if(["RENT","RENT_TENANT"].includes(category)&&row.payment_method!=="HOUSING_AUTHORITY")return "TENANT";
  return null;
}
