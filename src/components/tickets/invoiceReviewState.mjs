// Backend is authoritative: no checkout or issue inferred from balance or status alone.
export function invoicePaymentHeld(invoice){
 return String(invoice?.payment_action_status||"").toUpperCase()==="REVIEW_ONLY"||String(invoice?.status||"").toUpperCase()==="REVIEW_ONLY"||String(invoice?.derived_state||"").toUpperCase()==="REVIEW_ONLY";
}
export function canOpenVerifiedCheckout(invoice,busy=false,loading=false){
 return Number.isSafeInteger(Number(invoice?.id))&&Number(invoice.id)>0&&invoice.can_pay===true&&!invoicePaymentHeld(invoice)&&invoice.balance_due!=null&&String(invoice.balance_due).trim()!==""&&Number.isFinite(Number(invoice.balance_due))&&Number(invoice.balance_due)>0&&!["DRAFT","PAID","VOID","CANCELLED"].includes(String(invoice.derived_state||invoice.status||"").toUpperCase())&&!busy&&!loading;
}
export function canReviewInvoiceTax(invoice){
 return Number.isSafeInteger(Number(invoice?.id))&&Number(invoice.id)>0&&String(invoice.status||"").toUpperCase()==="DRAFT"&&invoice.amount_paid!=null&&String(invoice.amount_paid).trim()!==""&&Number(invoice.amount_paid)===0&&invoice.tax_review_status==="REVIEW_REQUIRED";
}
export function canIssueReviewedInvoice(invoice){
 return Number.isSafeInteger(Number(invoice?.id))&&Number(invoice.id)>0&&String(invoice.status||"").toUpperCase()==="DRAFT"&&invoice.amount_paid!=null&&String(invoice.amount_paid).trim()!==""&&Number(invoice.amount_paid)===0&&invoice.tax_review_status==="BUSINESS_REVIEWED";
}
export const TAX_TREATMENTS=["TAXABLE","NON_TAXABLE","EXEMPT","ZERO_RATE"];
export function merchantReviewPayload(invoice,treatment,tax,reference,confirmed){
 if(!canReviewInvoiceTax(invoice)||confirmed!==true||!TAX_TREATMENTS.includes(treatment)||typeof tax!=="string"||!/^\d{1,8}(?:\.\d{1,2})?$/.test(tax.trim())||typeof reference!=="string"||!reference.trim()||reference.trim().length>255)return null;
 const amount=Number(tax.trim());
 if(!Number.isFinite(amount)||amount>99999999.99||(treatment==="TAXABLE"?amount<=0:amount!==0))return null;
 return {confirmed:true,treatment,tax:amount.toFixed(2),reference:reference.trim()};
}
