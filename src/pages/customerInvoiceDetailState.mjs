import {canOpenVerifiedCheckout} from "../components/tickets/invoiceReviewState.mjs";
// Only a response for the latest requested invoice may populate the detail.
export function invoiceDetailResult(requestedId,result,sequence,currentSequence){
 if(sequence!==currentSequence)return "STALE";
 return Number.isSafeInteger(Number(requestedId))&&Number(requestedId)>0&&Number(result?.id)===Number(requestedId)?"MATCH":"MISMATCH";
}
// Preserve the server's checkout permission; never infer it from balance.
export function canOpenInvoiceCheckout(invoice,busy,loading){
 return canOpenVerifiedCheckout(invoice,busy,loading);
}
