// A valid personal detail receipt must match the current authenticated customer
// and requested ticket. Do not accept a provider/admin workflow as personal data.
export function verifiedTicketReceipt(row,id,owner,personal){
  if(!row||Array.isArray(row)||String(row.id)!==String(id)||typeof row.status!=="string"||!row.status.trim())return false;
  if(!personal)return true;
  const permissions=row.workflow?.permissions;
  return Boolean(owner&&String(row.customer?.id??row.customer)===String(owner)&&permissions?.is_customer===true&&permissions?.is_business_actor===false&&permissions?.can_manage===false&&permissions?.can_field_work===false);
}
export function ticketReadError(error){
 const status=error?.response?.status;
 if(status===401)return "Your session could not be verified. Reconnect and try again.";
 if(status===403||status===404)return "This request was not found or is not available to your account.";
 if(error?.name==="HomeReadTimeout"||error?.code==="ECONNABORTED"||error?.code==="ERR_NETWORK")return "This request took too long to load. Check your connection and retry.";
 return "Request data could not be verified. Try again.";
}
// There is no generic updated_at field on the current Ticket model.
// Report the latest actually recorded lifecycle time, not the client clock.
export function latestRecordedTicketEvent(ticket){
 const fields=["created_at","assigned_at","accepted_at","scheduled_at","en_route_at","on_site_at","started_at","awaiting_approval_at","completed_at","invoiced_at","paid_at","closed_at","cancelled_at","archived_at"];
 return fields.map(field=>ticket?.[field]).filter(v=>typeof v==="string"&&Number.isFinite(Date.parse(v))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]??null;
}

// Quote/work-note panels are deliberately available only for known direct
// provider tickets. An accepted Marketplace ticket retains its Marketplace
// origin; do not navigate to an unsupported blank tab after starting work.
export function providerDirectWorkAvailable(ticket){
 return ticket?.is_marketplace===false;
}
export function providerStartTab(ticket){
 return providerDirectWorkAvailable(ticket)?"work":"overview";
}
