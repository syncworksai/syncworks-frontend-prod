import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPmPortfolioScopedRequest as scoped } from "../src/api/pmPortfolioRequestScope.mjs";

test("PM portfolio reads ignore unrelated business context, preserving PM workspace authorization", () => {
  for (const route of ["workspaces/current", "dashboard/command-center", "properties/search", "tenants", "ledger", "tenant-invitations", "property-owners"]) {
    assert.equal(scoped("/pm-hub/" + route + "/", "get"), true, route);
  }
  assert.equal(scoped("/pm-hub/tenants/", "post"), true);
  assert.equal(scoped("/pm-hub/leases/", "post"), true);
  assert.equal(scoped("/pm-hub/document-packets/", "post"), true);
  assert.equal(scoped("/pm-hub/ledger/", "post"), false);
  assert.equal(scoped("/pm-hub/lead-addons/checkout/", "post"), false);
  assert.equal(scoped("/sbo/dashboard/", "get"), false);
  assert.equal(scoped("/pm-hub/tenants/123/send-invite/", "post"), true);
  assert.equal(scoped("/pm-hub/tenants/123/send-invite/", "delete"), false);
});
test("resident account, invitation, communications and document requests are user scoped", () => {
  for (const route of ["billing/my-account", "tenant-portal/communications", "tenant-invitations/accept", "document-requests/my", "conversations/mine", "conversations/123/requester-reply", "onboarding/applications/my"]) {
    assert.equal(scoped("/pm-hub/" + route + "/", "post"), true, route);
  }
  assert.equal(scoped("/pm-hub/billing/my-account/another/", "get"), false);
  assert.equal(scoped("/pm-hub/billing/tenants/123/", "get"), false);
});
test("dashboard scopes current and legacy reads to the same resolved portfolio", () => {
  const code = readFileSync(new URL("../src/pages/PropertyManagerDashboard.jsx", import.meta.url), "utf8");
  assert.ok(code.includes('api.get("/pm-hub/workspaces/current/")'));
  assert.ok(code.includes('api.get("/pm-hub/dashboard/command-center/", { headers, timeout: 30000 })'));
  assert.ok(code.includes('loadLegacyCommandCenter(workspace)'));
  assert.ok(code.includes('caught?.response?.status !== 404'));
});

test("tenant and investor portal forms retain scoped handlers and native phone drawer protections",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const tenant=read("src/pages/TenantDashboard.jsx"),investor=read("src/pages/PMInvestorPortfolio.jsx"),manager=read("src/pages/PMInvestorManagement.jsx"),flow=read("src/components/pm/PortalPhoneFlow.jsx"),css=read("src/components/pm/PortalPhoneFlow.css");
 assert.match(tenant,/ResponsiveWorkspaceDrawer label="Message Property Management"/);
 assert.match(tenant,/ResponsiveWorkspaceDrawer label="New Maintenance Request"/);
 assert.ok(tenant.includes("sendTenantPortalMessage({...messageForm,tenant_id:tenantId})"));assert.ok(tenant.includes("sendTenantMaintenanceRequest({...maintenanceForm,tenant_id:tenantId,occupancy_id:scopedPortal.occupancy.id})"));
 assert.match(investor,/portfolios.length\?<PortalInlinePanel title="Send a document"/);
 assert.match(investor,/portfolios.length\?<PortalInlinePanel title="Message property management"/);
 assert.match(investor,/onSubmit=\{submitFile\}/);assert.match(investor,/onSubmit=\{message\}/);
 assert.match(investor,/setUpload\(prev=>\(\{\.\.\.prev,file:null\}\)\)/);
 assert.match(manager,/useMobileDrawerViewport\(dialog\)/);
 assert.match(manager,/ownedIds.includes\(d.property\)&&d.category!=="IDENTITY_TAX"/);
 assert.match(manager,/statement.status==="PAID"/);assert.match(manager,/required className=\{input\} value=\{statement.reference\}/);
 assert.match(manager,/X-PM-Workspace-ID/);
 assert.match(flow,/if\(!phone\)return <>{children}<\/>/);
 assert.match(flow,/WorkspaceDrawer label=\{title\}/);
 assert.match(css,/--sw-drawer-view-bottom/);assert.match(css,/overscroll-behavior:contain/);
});

test("Tenant settings compact phone panels keep verified-account preferences and explicit invitation actions",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("src/pages/TenantSettings.jsx"),css=read("src/pages/TenantSettingsPhone.css");
 assert.match(page,/useAnchoredPhoneDrawer\(layoutRef,phone\)/);
 assert.match(page,/WorkspaceDrawer label=\{title\} variant="side" data-tenant-settings-panel=\{section\}/);
 for(const panel of ["profile","invite","notifications"])assert.ok(page.includes('section="'+panel+'"'));
 assert.match(page,/writeTenantSettings\(deviceStorage\(\), accountId, form\)/);
 assert.match(page,/await acceptTenantInvitation\(code\)/);
 assert.match(page,/onClick=\{save\} disabled=\{loading \|\| saving \|\| busyCode\}/);
 assert.match(page,/TenantSettingsEditor key=\{accountId\} accountId=\{accountId\}/);
 assert.match(css,/inset:var\(--sw-phone-drawer-top,108px\) 0 var\(--sw-phone-drawer-bottom,84px\) 0/);
 assert.match(css,/sw-tenant-settings-panel-body\{flex:1;min-height:0;overflow-y:auto/);
});

test("Owner settings phone drawers preserve verified-account preference scope and explicit invitation authority",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("src/pages/InvestorSettings.jsx"),css=read("src/pages/InvestorSettingsPhone.css");
 assert.match(read("src/App.jsx"),/path="\/investor\/settings" element=\{<ProtectedRoute><InvestorSettings/);
 assert.match(page,/useAnchoredPhoneDrawer\(layoutRef,phone\)/);
 assert.match(page,/WorkspaceDrawer label=\{title\} variant="side" data-investor-settings-panel=\{section\}/);
 assert.match(page,/if \(!phone\) return <div/);
 assert.match(page,/const dismiss=\(\)=>\{if\(!busy\)setPanel\(""\);\}/);
 for(const panel of ["profile","invite","notifications"])assert.ok(page.includes('section="'+panel+'"'));
 assert.match(page,/InvestorSettingsEditor key=\{accountId\} accountId=\{accountId\}/);
 assert.match(page,/writeInvestorSettings\(deviceStorage\(\), accountId, form\)/);
 assert.match(page,/await api.post\("\/pm-hub\/access\/investors\/accept\/", \{ code \}\)/);
 assert.match(page,/onClick=\{save\} disabled=\{loading \|\| saving \|\| busyCode\}/);
 assert.match(css,/inset:var\(--sw-phone-drawer-top,108px\) 0 var\(--sw-phone-drawer-bottom,84px\) 0/);
 assert.match(css,/sw-investor-settings-panel-body\{flex:1;min-height:0;overflow-y:auto/);
});

test("PM collection setup presentation remains scoped and preserves disabled collection and explicit setup contracts",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("src/pages/PMCollectionSetup.jsx"),css=read("src/pages/PMCollectionPhone.css"),migration=read("src/components/payments/PaymentMigrationChecklist.jsx");
 assert.match(read("src/App.jsx"),/path="\/pm\/payment-setup" element=\{<ProtectedRoute><PMCollectionSetup/);
 assert.match(page,/import "\.\/PMCollectionPhone.css"/);
 assert.match(page,/Online tenant rent collection is currently <strong>disabled<\/strong>/);
 assert.match(page,/api.patch\("\/pm-collection\/setup\//);
 assert.match(page,/api.post\("\/connect\/express\/start\//);
 assert.match(page,/policyAvailable\?\{processing_fee_payer:payer\}:\{\}/);
 assert.match(page,/disabled=\{!businessId\|\|saving\|\|loading\|\|method==="UNCONFIGURED"\}/);
 assert.match(page,/<PaymentMigrationChecklist businessId=\{businessId\} isPM/);
 assert.match(migration,/Collections are NOT automatically switched/);
 assert.match(css,/\[data-pm-route="\/pm\/payment-setup"\]/);
 assert.match(css,/min-height:44px!important/);
 assert.match(css,/position:sticky;top:0/);
});

import {statementId,statementMatches,statementPath,statementCsv} from "../src/pages/tenantStatementMath.mjs";
test("Tenant statement uses explicit assigned sign-in path and complete safe CSV",()=>{
 assert.equal(statementPath(123),"/tenant/statement/123");
 for(const id of [null,"",0,"../other","123?token=secret","abc"])assert.equal(statementId(id),null);
 const data={tenant:{id:123,name:"=Synthetic",property_name:"Synthetic property",unit_label:"1"},management:{name:"Test"},statement_date:"2026-12-28",totals:{tenant_balance:"900.00"},reference_months:[{month:"2026-01",label:"Reference only"}],months:[],rows:[{id:1,date:"2026-02-01",type:"PAYMENT",amount:"100.00",statement_effect:"-100.00"}]};
 assert.equal(statementMatches(data,123),true);assert.equal(statementMatches(data,124),false);
 assert.match(statementCsv(data),/"'=Synthetic"/);assert.match(statementCsv(data),/"-100.00"/);
 assert.ok(statementCsv(data).includes("Reference only"));
 assert.equal(scoped("/pm-hub/billing/my-account/123/statement/","get"),true);
 assert.equal(scoped("/pm-hub/billing/tenants/123/statement/","get"),true);
 assert.equal(scoped("/pm-hub/billing/my-account/123/statement/","post"),false);
 assert.equal(scoped("/pm-hub/billing/tenants/123/statement/","post"),false);
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("src/pages/TenantStatementPage.jsx"),app=read("src/App.jsx"),pm=read("src/pages/PMPayments.jsx"),tenant=read("src/pages/TenantDashboard.jsx");
 assert.match(app,/path="\/tenant\/statement\/:tenantId" element=\{<ProtectedRoute>/);
 assert.match(app,/path="\/pm\/tenant-statement\/:tenantId" element=\{<ProtectedRoute>/);
 assert.match(page,/X-PM-Workspace-ID/);
 assert.match(page,/statementMatches\(result,tenantId\)/);
 assert.match(page,/getToken\(\)!==token/);
 assert.match(page,/window.print\(\)/);
 assert.match(page,/navigator.clipboard.writeText\(window.location.origin\+statementPath\(tenantId\)\)/);
 assert.match(pm,/Tenant statement · print \/ download \/ share/);
 assert.match(tenant,/View full tenant statement/);
});

import {monthlyBilledSummary} from "../src/components/pm/pmLedgerCardMath.mjs";
test("PM distinct additional charges include gross, net, fees and never receipts or escrow",()=>{
 const row=(id,category,entry_type,amount,reference="")=>({id,category,entry_type,amount,reference});
 const sum=monthlyBilledSummary([
 row(1,"RENT_TENANT","CHARGE",1000),row(2,"RENT_HOUSING","CHARGE",300),
 row(3,"LATE_FEE","CHARGE",50),row(4,"LATE_FEE","CREDIT",50,"LATE-WAIVE-3"),
 row(5,"UTILITY","CHARGE",75),row(6,"REPAIR","CHARGE",100),row(7,"REPAIR","CREDIT",100,"REVERSAL-6"),
 row(8,"RENT_TENANT","PAYMENT",500),row(9,"SECURITY_DEPOSIT","CHARGE",200),
 ]);
 assert.deepEqual(sum,{tenantGross:1225,housingGross:300,tenantNet:1075,housingNet:300,feesNet:0,otherNet:75});
 assert.equal(scoped("/pm-hub/billing/tenants/123/approved-charge/","get"),true);
 assert.equal(scoped("/pm-hub/billing/tenants/123/approved-charge/","post"),false);
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const card=read("src/components/pm/PMMonthlyLedger.jsx"),drawer=read("src/components/pm/PMApprovedCharge.jsx"),page=read("src/pages/PMPayments.jsx");
 assert.match(card,/\+ Add approved charge/);
 assert.match(card,/otherTenantOpen\+row\.otherHousingOpen|row\.otherTenantOpen \+ row\.otherHousingOpen/);
 assert.match(card,/recurringReadinessLabel\(billing,fetching,scheduleError\)/);
 assert.match(card,/PMMonthWorkOrders/);
 assert.match(page,/Drawer title="Add approved charge"/);
 assert.match(drawer,/confirmed:false/);
 assert.match(drawer,/api\.post\(path,/);
 assert.match(drawer,/disabled=\{!valid\|\|busy\}/);
});

import {upcomingLeaseMonth,recurringReadinessLabel} from "../src/components/pm/pmLedgerCardMath.mjs";
test("PM upcoming continuing lease is an unposted draft and recurring setup status fails closed",()=>{
 const today=new Date(2026,11,28);
 const lease={status:"ACTIVE",start_date:"2024-01-01",end_date:"2024-12-31",converts_to_month_to_month:true};
 assert.equal(upcomingLeaseMonth(lease,today),"2027-01");
 assert.equal(upcomingLeaseMonth({...lease,converts_to_month_to_month:false},today),"");
 assert.equal(upcomingLeaseMonth({...lease,status:"ENDED"},today),"");
 assert.equal(upcomingLeaseMonth({...lease,start_date:"2027-02-01"},today),"");
 assert.equal(recurringReadinessLabel({setup:{active:false}},false,false),"Automatic lease billing not activated");
 assert.match(recurringReadinessLabel({setup:{active:true},recurring_readiness:{state:"REVIEW_POSTED_MONTH"}},false,false),/automatic rebalancing blocked/);
 assert.match(recurringReadinessLabel({setup:{active:true},recurring_readiness:{state:"READY"}},false,false),/scheduler status not verified/);
 assert.match(recurringReadinessLabel({setup:{active:true}},false,false),/requires review/);
 const card=readFileSync(new URL("../src/components/pm/PMMonthlyLedger.jsx",import.meta.url),"utf8");
 assert.match(card,/Upcoming draft/);assert.match(card,/Expected lease month only/);
 assert.match(card,/Month charges open", r.futureDraft\?"Not posted"/);
 assert.match(card,/Verify the next MHA determination before billing/);
});
