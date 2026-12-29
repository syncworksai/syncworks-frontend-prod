// Only render receipts from the requested role and current account/business.
export function verifiedInboxThread(row,scope,owner,business,id){
 if(!row||row.scope!==scope||!row.id||row.source_type!=="TICKET")return false;
 if(id!=null&&String(row.id)!==String(id))return false;
 return scope==="PERSONAL"?Boolean(owner&&String(row.customer?.id)===String(owner)):scope==="BUSINESS"&&Boolean(business&&String(row.business?.id)===String(business));
}
export function verifiedInboxList(data,scope,owner,business){
 if(data?.scope!==scope||!Array.isArray(data.results)||!data.results.every(row=>verifiedInboxThread(row,scope,owner,business)))throw new Error("Inbox receipt did not match account scope.");
 return data.results;
}
export function inboxReadError(error){
 if([401,403,404].includes(error?.response?.status))return "Inbox access could not be verified for this account or workspace.";
 if(error?.name==="HomeReadTimeout"||error?.code==="ECONNABORTED"||error?.code==="ERR_NETWORK")return "Messages took too long to load. Check your connection and retry.";
 return "Inbox conversations could not be verified. Try again.";
}
