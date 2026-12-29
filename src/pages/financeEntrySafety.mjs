// Shared personal-Finance entry boundary; no billing grant or provider action.
export function financeAccountId(id){
 const value=typeof id==="string"||typeof id==="number"?String(id):"";
 return /^[1-9][0-9]*$/.test(value)?value:null;
}
export function financeAccess(auth){
 if(auth?.isAuthed!==true||!financeAccountId(auth.user?.id))return false;
 if(auth.isPlatformAdmin===true||auth.isGod===true)return true;
 const m=auth.moduleAccess;
 return Boolean(m?.finance===true||m?.money===true||m?.customer_finance===true||m?.customerFinance===true);
}
export function financeSessionKey(accountId,access){return JSON.stringify([financeAccountId(accountId),access===true]);}
export function bankLinkVerified(status){return status?.configured===true&&status?.provider==="PLAID"&&status?.environment==="sandbox"&&status?.sandbox_only===true&&status?.read_only===true;}
export function bankLinkReceipt(receipt,reconnect=false){return typeof receipt?.link_token==="string"&&receipt.link_token.startsWith("link-sandbox-")&&(reconnect===true||receipt.environment==="sandbox"&&receipt.read_only===true&&typeof receipt.consent_intent==="string"&&receipt.consent_intent.length>0);}
export function verifiedLiability(access,rows,selected){
 if(access!==true||!selected||!Array.isArray(rows))return null;
 return rows.find(row=>String(row.id)===String(selected.id))||null;
}

// Token is compared only in memory, never copied into a record or log.
// A previous external widget may complete before React receives an identity event.
export function financeConnectionCurrent(active,initiatingToken,currentToken){return active===true&&typeof initiatingToken==="string"&&initiatingToken.length>0&&initiatingToken===currentToken;}
