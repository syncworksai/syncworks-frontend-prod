import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {pmMobileInsets} from "../src/components/pm/pmViewportMath.mjs";
import {correctedRentCarry,monthlyAuditGroups} from "../src/components/pm/pmLedgerCardMath.mjs";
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


test("monthly cards are the daily ledger and use corrected effective-date rent carry without double counting",()=>{
 const rows=[{id:1,category:"RENT_TENANT",entry_type:"CHARGE",amount:1000,entry_date:"2026-03-01"},
 {id:2,category:"RENT_TENANT",entry_type:"CREDIT",amount:200,entry_date:"2026-03-01",reference:"OWNER-REPORTED-RENT-ADJUSTMENT-2026-03"},
 {id:3,category:"RENT_TENANT",entry_type:"CHARGE",amount:200,entry_date:"2026-12-24",reference:"REVERSAL-2"},
 {id:4,category:"RENT_TENANT",entry_type:"PAYMENT",amount:200,entry_date:"2026-03-01",reference:"CORRECTION-2-20261224"},
 {id:5,category:"LATE_FEE",entry_type:"CHARGE",amount:50,entry_date:"2026-04-02"},
 {id:6,category:"RENT",entry_type:"PAYMENT",payment_method:"HOUSING_AUTHORITY",amount:280,entry_date:"2026-12-24"}];
 const result=correctedRentCarry(rows,["2026-03","2026-04","2026-12"]);assert.deepEqual(result,{"2026-03":800,"2026-04":800,"2026-12":800});
 const groups=monthlyAuditGroups([...rows,{id:7,category:"LATE_FEE",entry_type:"CREDIT",amount:50,entry_date:"2026-12-24",reference:"LATE-WAIVE-5"}]);
 assert.deepEqual(groups["2026-03"].map(row=>row.id),[1,2,3,4]);
 assert.deepEqual(groups["2026-04"].map(row=>row.id),[5,7]);
 assert.deepEqual(groups["2026-12"].map(row=>row.id),[6]);
 assert.equal(groups["2026-03"].find(row=>row.id===3).entry_date,"2026-12-24");
 const card=read("src/components/pm/PMMonthlyLedger.jsx");assert.match(card,/All transactions for/);assert.match(card,/onCorrectEntry/);assert.match(card,/onReverseEntry/);assert.match(card,/Waive fee/);assert.match(card,/Gross assistance/);
 const property=read("src/pages/PMPropertyDetail.jsx");assert.match(property,/SharedMonthlyLedger/);assert.doesNotMatch(property,/<PMTenantReview /);
 const page=read("src/pages/PMPayments.jsx");assert.match(card,/Open optional audit/);assert.match(page,/onAdvanced=/);assert.match(page,/selectedTenant && ledgerComplete \? <PMMonthlyLedger/);
});

test("PM mobile landing links to monthly cards before optional bank setup and preserves scoped tenant selection",()=>{
 const dashboard=read("src/pages/PropertyManagerDashboard.jsx");
 for(const label of ["Properties","Rent & Ledger","Residents & Leases","Operations","Schedule","Settings & Inbox"])assert.ok(dashboard.includes(label));
 assert.match(dashboard,/pm-simple-grid/);assert.match(dashboard,/Property records and tools can still be opened independently/);
 assert.match(dashboard,/payments\?property=/);
 const page=read("src/pages/PMPayments.jsx");
 assert.match(page,/records.some\(row=>String\(row.id\)===String\(tenant\)\)/);
 assert.match(page,/if\(scoped.length===1\)\{selectTenant\(scoped\[0\].id\);return;\}/);
 assert.ok(page.indexOf("<PMMonthlyLedger")<page.indexOf("Payment & bank setup (optional)"));
 assert.doesNotMatch(page,/Missing November rent/);
 assert.match(page,/a.balance==null\?"Unavailable"/);
 const shell=read("src/components/pm/PMShell.jsx");
 assert.match(shell,/data-syncworks-global-header/);
 assert.match(read("src/components/navigation/RoleAwareMobileNav.jsx"),/brands\/syncworks-metallic-s-desktop\.webp/);
 const dock=read("src/components/sync/BusinessAssistantDock.jsx");assert.match(dock,/visibleAgents=agents.slice\(0,1\)/);assert.match(dock,/expanded&&/);
 const css=read("src/components/pm/PMThemeRefinements.css");assert.match(css,/pm-header-overlap/);assert.match(css,/pm-simple-grid/);
});

test("PM phone chrome, current Request mark, and persistent month navigation have one implementation",()=>{
 const shell=read("src/components/pm/PMShell.jsx");
 assert.match(shell,/viewport\.desktop && <header className="pm-theme-topbar/);
 assert.match(shell, /data-pm-phone=/);
 assert.match(shell,/--pm-mobile-bottom/);
 assert.match(shell,/visibleRect\("nav\.sw-role-mobile-nav"\)/);
 const css=read("src/components/pm/PMThemeRefinements.css");
 assert.match(css,/position:fixed!important;inset:var\(--pm-mobile-top/);
 assert.match(css,/\.pm-month-toolbar\{position:sticky;top:0/);
 assert.match(css,/\.pm-month-ledger article\{background:#19232e!important/);
 const nav=read("src/components/navigation/RoleAwareMobileNav.jsx");
 assert.doesNotMatch(nav,/syncworks-icon-192\.png/);
 assert.match(nav,/sw-role-mobile-nav-center-orb[\s\S]*?brands\/syncworks-metallic-s-desktop\.webp/);
 const monthly=read("src/components/pm/PMMonthlyLedger.jsx");
 assert.match(monthly,/Jump to rent month/);
 assert.match(monthly,/Month charges cleared/);
 assert.doesNotMatch(monthly,/Paid in full/);
 const dashboard=read("src/pages/PropertyManagerDashboard.jsx");
 assert.match(dashboard,/window\.matchMedia\("\(max-width:767px\)"\)\.matches&&!summaryRequested&&!loading\)load\(\)/);
 assert.doesNotMatch(dashboard,/useEffect\(\(\) => \{ load\(\); \}, \[\]\)/);
});

test("measured PM viewport reserves actual header once and only visible docks",()=>{
 assert.deepEqual(pmMobileInsets(844,115,[730,670]),{top:115,bottom:180});
 assert.deepEqual(pmMobileInsets(844,115,[]),{top:115,bottom:0});
 assert.deepEqual(pmMobileInsets(390,57,[312,290,0,400]),{top:57,bottom:106});
});

test("phone owner ledger shows one selected month, with scoped optional tools and independent balance reads",()=>{
 const card=read("src/components/pm/PMMonthlyLedger.jsx"),page=read("src/pages/PMPayments.jsx"),css=read("src/components/pm/PMSimpleMobile.css");
 assert.match(card,/window\.innerWidth<768\?1:4/);
 assert.match(card,/focusedMonth\|\|currentMonth\(\)/);
 assert.match(card,/pm-month-phone-actions/);
 assert.match(card,/onApprovedCharge\(r\.month\)/);
 assert.match(page,/!workspace\?\.id \|\| !ledgerComplete/);
 assert.match(page,/allocations\/.*headers:h.*setAllocation\(data\)/);
 assert.match(page,/\[filterTenant, workspace\?\.id, ledgerComplete, entries\]/);
 assert.match(css,/pm-rent-tools\[data-tools-open="true"\]/);
 assert.match(css,/pm-month-dialog\{top:var\(--pm-ledger-top/);
 const statement=read("src/pages/TenantStatementPage.jsx"),statementCss=read("src/pages/TenantStatement.css");
 assert.match(statement,/data-statement-owner=\{owner\?"true":"false"\}/);
 assert.match(statement,/pmMobileInsets\(window\.innerHeight/);
 assert.match(statement,/<Printable data=\{data\} months=\{months\}/);
 assert.match(statementCss,/\[data-statement-owner="true"\] :is\(.sw-statement-desktop-totals/);
});
