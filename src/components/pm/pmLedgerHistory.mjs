// Loads a selected tenant's authorized complete ledger. Never follow a remote next URL.
export async function loadTenantLedger(api,headers,tenant,{maxPages=200}={}) {
  if(!tenant)return [];
  const rows=[],seen=new Set(); let expected=null;
  for(let page=1;page<=maxPages;page++){
    const response=await api.get("/pm-hub/ledger/",{headers,params:{tenant,page}});
    const data=response.data;
    const batch=Array.isArray(data)?data:data?.results;
    if(!Array.isArray(batch))throw new Error("Ledger returned invalid data.");
    if(!Array.isArray(data)) {
      const count=Number(data.count);
      if(!Number.isSafeInteger(count)||count<0||(expected!==null&&expected!==count))
        throw new Error("Ledger changed while loading. Refresh before accounting corrections.");
      expected=count;
    }
    for(const row of batch){
      if(String(row.tenant)!==String(tenant)||row.id==null||seen.has(String(row.id)))
        throw new Error("Ledger history could not be verified. Refresh before corrections.");
      rows.push(row);seen.add(String(row.id));
    }
    if(Array.isArray(data)||!data.next) {
      if(expected!==null&&rows.length!==expected)
        throw new Error("Ledger history is incomplete. Refresh before corrections.");
      return rows;
    }
    if(!batch.length)throw new Error("Ledger history is incomplete.");
  }
  throw new Error("Ledger exceeds this safe history load limit. No partial history is shown.");
}
export function matchesLedgerSearch(row,query) {
  const q=String(query||"").trim().toLowerCase();
  if(!q)return true;
  if(/^#\d+$/.test(q))return String(row.id)===q.slice(1);
  return [row.id,row.entry_date,row.category,row.entry_type,row.reference,row.memo,row.amount].some(value=>String(value??"").toLowerCase().includes(q));
}
