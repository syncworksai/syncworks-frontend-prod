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

import postcss from "postcss";
test("PM desktop glass presentation is role-scoped, screen-only, and leaves mobile and print alone",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const css=read("src/components/pm/PMDesktopWorkspace.css"),tree=postcss.parse(css);
 const rules=tree.nodes.filter(node=>node.type!=="comment");
 assert.equal(rules.length,1);assert.equal(rules[0].type,"atrule");assert.equal(rules[0].name,"media");assert.equal(rules[0].params,"screen and (min-width:768px)");
 rules[0].walkRules(rule=>{
  assert.ok(rule.selectors.every(selector=>selector.startsWith('body[data-sw-desktop-workspace="glass"] ')),rule.selector);
  assert.ok(rule.selectors.every(selector=>/data-pm-command-shell|data-property-portal|data-tenant-statement|data-classic-portal-settings|data-pm-invite-screen/.test(selector)),rule.selector);
 });
 rules[0].walkDecls(decl=>{assert.notEqual(decl.prop,"filter");assert.notEqual(decl.prop,"display");assert.notEqual(decl.prop,"visibility");assert.ok(!(decl.prop.startsWith("overflow")&&decl.value==="hidden"));});
 assert.match(read("src/components/pm/PMShell.jsx"),/import "\.\/PMDesktopWorkspace\.css"/);
 assert.match(read("src/components/pm/PMShell.jsx"),/viewport\.phone\?"\/brands\/syncworks new logo\.jpg":"\/brands\/syncworks-metallic-s-desktop\.webp"/);
 for(const [path,root] of [["TenantDashboard.jsx",'data-property-portal="tenant"'],["InvestorDashboard.jsx",'data-property-portal="investor"'],["PMInvestorPortfolio.jsx",'data-property-portal="owner"'],["TenantSettings.jsx",'data-classic-portal-settings="tenant"'],["InvestorSettings.jsx",'data-classic-portal-settings="investor"'],["TenantStatementPage.jsx",'data-tenant-statement'],["TenantAcceptInvite.jsx",'data-pm-invite-screen="tenant"'],["InvestorAcceptInvite.jsx",'data-pm-invite-screen="investor"']]){
  assert.ok(read("src/pages/"+path).includes(root),path);assert.ok(css.includes(root),root);
 }
 assert.match(read("src/main.jsx"),/<PMShell>\{routedContent\}<PMTenantEditOverlay \/><\/PMShell>/);
 const ownerShell=read("src/components/pm/PMShell.jsx");
 assert.match(ownerShell,/data-pm-phone=\{viewport.phone\?"true":undefined\}/);
 assert.match(read("src/pages/TenantStatement.css"),/@media print/);
});
test("desktop PM accounting and directory keep semantic status classes and a reachable scrolling area",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const css=read("src/components/pm/PMDesktopWorkspace.css"),tree=postcss.parse(css);
 const has=(part,prop,value)=>{let found=false;tree.walkRules(rule=>{if(rule.selector.includes(part))rule.walkDecls(prop,decl=>{if(decl.value===value)found=true;})});return found;};
 assert.ok(has('.pm-command-content','overflow','auto'));
 assert.ok(has('.pm-v3-pane','overflow','auto'));
 assert.ok(has('.pm-tenant-cockpit [data-pm-panel="directory"]','overflow','visible'));
 assert.ok(has('.pm-work-order-page>section:last-of-type article p','max-height','none'));
 assert.ok(has('.pm-rent-main :is(.pm-rent-title','background','#11100f'));
 for(const [token,color] of [["border-rose-400/55","#a85c68"],["border-emerald-400/45","#52896f"],["border-amber-400/30","#a9844d"]])assert.ok(has(`article[class~="${token}"]`,"border-color",color),token);
 const page=read("src/pages/PMPayments.jsx"),monthly=read("src/components/pm/PMMonthlyLedger.jsx"),owner=read("src/pages/PMInvestorPortfolio.jsx");
 assert.match(page,/Tenant balance · posted/);assert.match(page,/MHA balance · posted/);assert.match(page,/text-rose-200/);assert.match(page,/text-fuchsia-200/);
 for(const color of ["amber","emerald","rose","fuchsia"]){assert.ok(monthly.includes("text-"+color+"-200"),color);assert.ok(css.includes(':not([class*="border-'+color+'"])'),color);}
 assert.match(owner,/s.status==="PAID"\?"text-xs font-bold text-emerald-300":"text-xs font-bold text-amber-200"/);
 assert.match(read("src/pages/PropertyManagerCalendar.jsx"),/pm-calendar-day/);
 assert.match(read("src/pages/PmSettings.jsx"),/data-pm-settings-page="true"/);
});

test("linked resident detail views use one native reading panel without changing scoped writes",()=>{
 const tenant=readFileSync("src/pages/TenantDashboard.jsx","utf8"),owner=readFileSync("src/components/pm/PMTenantPilotPreview.jsx","utf8"),css=readFileSync("src/pages/PropertyPortalPhone.css","utf8");
 assert.match(tenant,/WorkspaceDrawer label=\{READ_PANEL_TITLES\[view\]\}/);
 assert.match(tenant,/if\(!phone\)return <>{children}<\/>/);
 assert.match(tenant,/if\(phone\)changeView\("rent"\);setMessageOpen\(true\)/);
 assert.match(css,/tenant-reading-body\{overflow:auto;min-height:0/);
 assert.match(owner,/receipt\?\.scopeKey===scopeKey/);
});

test("PM inbox read context suppresses only stale SBO header for verified list GET and HEAD",async()=>{
 const {isVerifiedPmInboxRead:read}=await import("../src/api/pmPortfolioRequestScope.mjs");
 for(const path of ["/pm-hub/messages/","/pm-hub/occupancies"]){
  for(const method of ["get","head"])assert.equal(read(path,method,{"X-PM-Workspace-ID":"8"},"session","session"),true);
  for(const method of ["post","put","patch","delete","options"])assert.equal(read(path,method,{"X-PM-Workspace-ID":"8"},"session","session"),false);
  for(const headers of [{},{"X-PM-Workspace-ID":"0"},{"X-PM-Workspace-ID":"invalid"}])assert.equal(read(path,"get",headers,"session","session"),false);
  assert.equal(read(path,"get",{"X-PM-Workspace-ID":"8"},"stale","session"),false);
 }
 for(const path of ["/pm-hub/messages/1/reply/","/pm-hub/messages/1/email/","/pm-hub/occupancies/1/move-out/","/sbo/dashboard/","/pm-hub/billing/tenants/1/"])assert.equal(read(path,"get",{"X-PM-Workspace-ID":"8"},"session","session"),false);
 const api=readFileSync(new URL("../src/api/client.js",import.meta.url),"utf8");
 assert.match(api,/isVerifiedPmInboxRead\(normalizedPath\(config\),methodOf\(config\),config.headers,config.expectedAuthToken,token\)/);
 assert.match(api,/config\.headers\.delete\("X-Business-Id"\)/);
});
