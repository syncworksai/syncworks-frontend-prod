import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {loadTenantLedger,matchesLedgerSearch} from "../src/components/pm/pmLedgerHistory.mjs";
import {compareReceiptMonth,assistanceAfterAbatement,temporaryRentAdjustmentIds,rentReceiptPayer} from "../src/components/pm/pmReceiptReviewMath.mjs";

const read = path => readFileSync(path,"utf8");

test("PM bank setup requires login and is accessible in settings and PM navigation", () => {
  const app = read("src/App.jsx");
  assert.match(app, /path="\/pm\/payment-setup" element=\{<ProtectedRoute><PMCollectionSetup/);
  assert.match(read("src/pages/PmSettings.jsx"), /Payment & Bank Setup/);
  assert.match(read("src/components/pm/PMShell.jsx"), /\/pm\/payment-setup/);
});

test("bank connect only opens Stripe hosted onboarding and no raw bank credentials are collected", () => {
  const page = read("src/pages/PMCollectionSetup.jsx");
  assert.match(page, /\/connect\/express\/start\//);
  assert.match(page, /\/connect\/express\/status\//);
  assert.match(page, /return_to:"\/pm\/payment-setup"/);
  assert.match(page, /https:\/\/connect\.stripe\.com\//);
  assert.doesNotMatch(page, /routing_number|account_number|bank_password/);
});

test("external and manual processor options are explicit and tenant rent charging is not claimed live", () => {
  const page = read("src/pages/PMCollectionSetup.jsx");
  assert.match(page, /STRIPE_CONNECT/);
  assert.match(page, /EXTERNAL/);
  assert.match(page, /MANUAL/);
  assert.match(page, /Online tenant rent collection is currently/);
  assert.match(page, /collection is currently/);
});

test("saved five-stage migration appears in both Business and PM, with founder oversight", () => {
  const shared = readFileSync("src/components/payments/PaymentMigrationChecklist.jsx", "utf8");
  const business = readFileSync("src/pages/sbo/SboFinance.jsx", "utf8");
  const pm = readFileSync("src/pages/PMCollectionSetup.jsx", "utf8");
  const founder = readFileSync("src/pages/platform/GodModeProspects.jsx", "utf8");
  assert.match(shared, /\/payment-migration\/plan\//);
  assert.match(shared, /\/payment-migration\/review-test\//);
  assert.match(shared, /request_switch:true/);
  assert.match(shared, /founderView/);
  assert.match(shared, /Request switch review/);
  assert.match(shared, /NOT automatically switched/);
  assert.match(shared, /customer_charged/);
  assert.match(shared, /failed_or_refunded_handled/);
  for (const source of [business, pm, founder]) assert.match(source, /PaymentMigrationChecklist/);
});


test("monthly review keeps posted and provisional evidence separate and applies partial abatement only to assistance",()=>{
  assert.deepEqual(compareReceiptMonth(704,704),{received:704,unmatched:0});
  assert.deepEqual(compareReceiptMonth(0,2706),{received:2706,unmatched:2706});
  assert.deepEqual(compareReceiptMonth(1000,null),{received:1000,unmatched:0});
  assert.deepEqual(compareReceiptMonth(500,1000),{received:1000,unmatched:500});
  assert.deepEqual(compareReceiptMonth(0,2706,2706),{received:2706,unmatched:2706});
  assert.equal(assistanceAfterAbatement(377,97),280);
  assert.equal(assistanceAfterAbatement(377,377),0);
  assert.equal(rentReceiptPayer({entry_type:"PAYMENT",category:"RENT",payment_method:"CASH"}),"TENANT");
  assert.equal(rentReceiptPayer({entry_type:"PAYMENT",category:"RENT",payment_method:"HOUSING_AUTHORITY"}),"HOUSING");
  assert.equal(rentReceiptPayer({entry_type:"PAYMENT",category:"UTILITY",payment_method:"CASH"}),null);
  assert.equal(rentReceiptPayer({entry_type:"PAYMENT",category:"LATE_FEE",payment_method:"CASH"}),null);
  const tagged={id:10,entry_date:"2026-03-01",category:"RENT_TENANT",entry_type:"CREDIT",reference:"OWNER-REPORTED-RENT-ADJUSTMENT-2026-03"};
  assert.deepEqual([...temporaryRentAdjustmentIds([tagged,{id:11,entry_type:"CHARGE",reference:"REVERSAL-10"}])],["10","11"]);
  const page=read("src/pages/PMRentCorrection.jsx");
  assert.match(page,/Add month/); assert.match(page,/scheduleReady/);
  assert.doesNotMatch(page,/const ownerSchedule/);
  assert.match(read("src/components/pm/PMTenantReview.jsx"),/posted_by_month/);
});


test("complete selected-tenant ledger follows numeric pages, exposes historical entries and fails closed on incomplete/foreign data",async()=>{
 const calls=[];const pages=[{count:3,results:[{id:3,tenant:7},{id:2,tenant:7}],next:"https://untrusted.example/"},{count:3,results:[{id:1,tenant:7,entry_date:"2026-03-01"}],next:null}];
 const headers={"X-PM-Workspace-ID":"5"};
 const api={get:async(path,opts)=>{calls.push([path,opts]);return {data:pages[opts.params.page-1]};}};
 const rows=await loadTenantLedger(api,headers,"7");
 assert.deepEqual(rows.map(r=>r.id),[3,2,1]); assert(matchesLedgerSearch(rows[2],"#1")); assert(!matchesLedgerSearch(rows[0],"#1"));
 assert.deepEqual(calls.map(([path,opt])=>[path,opt.params.tenant,opt.params.page,opt.headers]),[["/pm-hub/ledger/","7",1,headers],["/pm-hub/ledger/","7",2,headers]]);
 await assert.rejects(loadTenantLedger({get:async()=>({data:{count:2,results:[{id:1,tenant:8}],next:null}})},headers,"7"),/could not be verified/);
 await assert.rejects(loadTenantLedger({get:async()=>({data:{count:2,results:[{id:1,tenant:7}],next:null}})},headers,"7"),/incomplete/);
 const page=read("src/pages/PMPayments.jsx");assert.match(page,/Ledger history pagination/);assert.match(page,/Waive fee/);assert.match(page,/Search ledger history/);
});
