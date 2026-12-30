import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const page=readFileSync("src/pages/sbo/SboInvoices.jsx","utf8");
const api=readFileSync("src/api/invoices.js","utf8");

test("draft editing is backend-authorized and only offered for drafts",()=>{
  assert.match(api,/api\.patch\(\x60\/sync-ai\/business\/invoices\/\$\{invoiceId\}\/\x60/);
  assert.match(page,/invoice\.derived_state==="DRAFT"&&/);
  assert.match(page,/Quick edit/);
});
test("email button creates an editable mailto draft rather than claiming delivery",()=>{
  assert.match(page,/mailto:/);
  assert.match(page,/encodeURIComponent\(message\)/);
  assert.match(page,/email draft|Email draft/i);
  assert.match(page,/customer\/invoices\?invoice_id=/);
});
test("cash, checks and Venmo are external and manual card claims are forbidden",()=>{
  assert.match(page,/value="CASH"/);
  assert.match(page,/value="CHECK"/);
  assert.match(page,/value="VENMO"/);
  assert.doesNotMatch(page,/<option value="SYNC_CARD">/);
});
test("reminder configuration is opt-in with at least two days past due",()=>{
  assert.match(page,/auto_reminders_enabled:true/);
  assert.match(page,/days<2/);
  assert.match(page,/reminder_on_due_date:false/);
});
test("refund UI labels review and never claims money moved",()=>{
  assert.match(page,/request-refund/);
  assert.match(page,/No funds were returned/);
  assert.match(page,/card_last4/);
  assert.doesNotMatch(page,/card_number|card_cvc/);
});

test("Business invoice details and new draft use native phone drawers without changing invoice actions",()=>{
 const source=readFileSync(new URL("../src/pages/sbo/SboInvoices.jsx",import.meta.url),"utf8");
 const draft=readFileSync(new URL("../src/pages/sbo/SboNewInvoiceDrawer.jsx",import.meta.url),"utf8");
 assert.match(source,/<ResponsiveWorkspaceDrawer variant="side" label=\{\x60Invoice/);
 assert.match(source,/onAction=\{runAction\} onEdit=\{saveDraft\} onSendDraft=\{openEmailDraft\}/);
 assert.match(source,/<AttachmentPanel ticketId=\{selected.ticket\} canUpload=\{canManage\}/);
 assert.match(draft,/<ResponsiveWorkspaceDrawer variant="side" label="Create invoice draft"/);
 assert.match(draft,/onCreate\(Number\(ticketId\)\)/);
 assert.match(draft,/Nothing is stored in SyncWorks, billed or sent/);
 assert.match(draft,/No email is sent until you explicitly send it/);
});

import {canOpenVerifiedCheckout,canIssueReviewedInvoice,canReviewInvoiceTax,merchantReviewPayload} from "../src/components/tickets/invoiceReviewState.mjs";
test("customer invoice payment respects explicit server permission and REVIEW_ONLY",()=>{
 const invoice={id:14,can_pay:true,balance_due:"100.00",status:"SENT"};
 assert.equal(canOpenVerifiedCheckout(invoice),true);
 for(const v of [{...invoice,can_pay:false},{...invoice,can_pay:undefined},{...invoice,payment_action_status:"REVIEW_ONLY"},{...invoice,status:"PAID"},{...invoice,derived_state:"REVIEW_ONLY"},{...invoice,balance_due:null}])assert.equal(canOpenVerifiedCheckout(v),false);
 const ticketPanel=readFileSync("src/components/tickets/CustomerInvoicePanel.jsx","utf8");
 assert.match(ticketPanel,/canOpenVerifiedCheckout/);
 assert.match(ticketPanel,/Payment review only/);
 assert.doesNotMatch(ticketPanel,/Boolean\(inv\?\.id\) && !\[/);
});
test("merchant tax review is explicit, exact, unpaid draft only, and separate from issue",()=>{
 const draft={id:14,status:"DRAFT",amount_paid:"0.00",tax_review_status:"REVIEW_REQUIRED"};
 assert.equal(canReviewInvoiceTax(draft),true);
 assert.equal(canIssueReviewedInvoice(draft),false);
 assert.equal(canIssueReviewedInvoice({...draft,tax_review_status:"BUSINESS_REVIEWED"}),true);
 assert.equal(canIssueReviewedInvoice({...draft,tax_review_status:undefined}),false);
 assert.deepEqual(merchantReviewPayload(draft,"TAXABLE","10.00","verified basis",true),{confirmed:true,treatment:"TAXABLE",tax:"10.00",reference:"verified basis"});
 assert.deepEqual(merchantReviewPayload(draft,"EXEMPT","0","verified exemption",true),{confirmed:true,treatment:"EXEMPT",tax:"0.00",reference:"verified exemption"});
 for(const args of [["TAXABLE","0","basis",true],["NON_TAXABLE","1","basis",true],["TAXABLE","1.001","basis",true],["TAXABLE","1","",true],["TAXABLE","1","basis",false],["UNKNOWN","1","basis",true]])assert.equal(merchantReviewPayload(draft,...args),null);
 assert.equal(merchantReviewPayload({...draft,status:"SENT"},"TAXABLE","1","basis",true),null);
 assert.equal(merchantReviewPayload({...draft,amount_paid:"1"},"TAXABLE","1","basis",true),null);
 assert.match(page,/onAction\("review-tax",payload\)/);
 assert.match(page,/Issue held · tax review required/);
 assert.match(page,/action==="record-payment"/);
 assert.match(page,/No invoice issued and no payment collected/);
 const form=readFileSync("src/components/tickets/MerchantTaxReview.jsx","utf8");
 assert.match(form,/Confirm merchant tax review/);
 assert.match(form,/SyncWorks does not determine the tax rate/);
 assert.doesNotMatch(form,/api\.post|checkout|payment method/);
 const legacy=readFileSync("src/components/tickets/InvoicePanel.jsx","utf8");
 assert.match(legacy,/canIssueReviewedInvoice\(invoice\?\.raw\)/);
 assert.doesNotMatch(legacy,/Invoice is now ready for payment|invoiceTotal \* feeRate/);
 assert.match(legacy,/Recorded platform fee · legacy \/ review only/);
 assert.match(page,/Recorded platform fee · legacy \/ review only/);
});
