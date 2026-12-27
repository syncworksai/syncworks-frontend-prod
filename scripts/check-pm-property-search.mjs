import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pmSimplePhoneRoute,pmDirectMobileDockRoute} from "../src/components/pm/pmViewportMath.mjs";
import { matchesPMProperty } from "../src/utils/pmPropertySearch.js";

const cedar = {id:1, name:"Cedar", address:"4820 Cedar Road", city:"Example City",state:"CA",zip:"12345"};
const birch = {id:2, name:"Birch", address:"6054 Birch Park Dr", city:"Example City",state:"CA",zip:"12346"};
test("partial house number and name match in any order", () => {
  assert.equal(matchesPMProperty(cedar, "482 cedar"), true);
  assert.equal(matchesPMProperty(cedar, "cedar 482"), true);
  assert.equal(matchesPMProperty(birch, "605 birch"), true);
  assert.equal(matchesPMProperty(birch, "birch park 605"), true);
});
test("matches city, ZIP and case-insensitive multiword address", () => {
  assert.equal(matchesPMProperty(cedar, "EXAMP 12345"), true);
  assert.equal(matchesPMProperty(birch, "birch dr"), true);
  assert.equal(matchesPMProperty(cedar, "605 birch"), false);
});
test("blank search shows all properties; unmatched location does not match", () => {
  assert.equal(matchesPMProperty(cedar, ""), true);
  assert.equal(matchesPMProperty(cedar, "   "), true);
  assert.equal(matchesPMProperty(cedar, "4820 Chicago"), false);
});

test("PM true-black phone shell is bounded to owner Home, inventory and standalone ledger",()=>{
 const shell=readFileSync("src/components/pm/PMShell.jsx","utf8");
 const pay=readFileSync("src/pages/PMPayments.jsx","utf8");
 const css=readFileSync("src/components/pm/PMSimpleMobile.css","utf8");
 assert.match(shell,/data-pm-simple-surface=\{viewport.phone&&pmSimplePhoneRoute\(pathname\)\?"true":undefined\}/);
 assert.match(pay,/data-pm-ledger-page="true"/);
 assert.match(pay,/drawerProps=\{\{"data-pm-ledger-drawer":"true"\}\}/);
 assert.match(pay,/pmMobileInsets\(window.innerHeight,header\?\.bottom\?\?115,docks.map\(rect=>rect.top\)\)/);
 assert.match(css,/@media\(max-width:767px\)/);
 assert.match(css,/data-pm-nav="true"/);
 assert.match(css,/data-menu-theme="light"/);
 assert.match(css,/background:#000!important/);
 assert.match(css,/overflow-y:auto/);
 assert.match(css,/\.pm-month-ledger article\{background:var\(--sw-classic-glass\)!important/);
 assert.doesNotMatch(css,/\.pm-month-ledger article\{[^}]*border-color/);
 assert.match(pay,/Record Payment/);
 assert.match(pay,/Lease & Billing Rules/);
 assert.match(pay,/Search ledger history/);
 assert.match(readFileSync("src/components/pm/PMMonthlyLedger.jsx","utf8"),/Waive fee/);
});

test("PM detail/operations phone shell preserves section gates, role dock and existing workflows",()=>{
 const shell=readFileSync("src/components/pm/PMShell.jsx","utf8");
 const detail=readFileSync("src/pages/PMPropertyDetail.jsx","utf8");
 const entry=readFileSync("src/main.jsx","utf8");
 const nav=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");
 const css=readFileSync("src/components/pm/PMDetailSimpleMobile.css","utf8");
 for(const path of ["/pm","/pm/properties","/pm/properties/29","/pm/tenants","/pm/work-orders","/pm/leasing","/pm/projects","/pm/investors","/pm/payment-setup","/pm/document-requests","/pm/rent-increases","/pm/team"])assert.equal(pmSimplePhoneRoute(path),true,path);
 for(const path of ["/pm/properties/new","/pm/settings","/pm/calendar","/pm/properties/29/other","/tenant","/investor","/sbo"])assert.equal(pmSimplePhoneRoute(path),false,path);
 for(const path of ["/pm/properties","/pm/payments","/pm/tenants","/pm/work-orders","/pm/leasing","/pm/projects"])assert.equal(pmDirectMobileDockRoute(path),true,path);
 for(const path of ["/pm","/pm/properties/29","/pm/investors","/tenant","/sbo"])assert.equal(pmDirectMobileDockRoute(path),false,path);
 assert.match(entry,/pmDirectMobileDockRoute\(pathname\)\?<PMDirectMobileNav\/>:null/);
 assert.match(nav,/createPortal\(<RoleAwareMobileNav passive\/>/);
 assert.match(nav,/if\(passive\)return;/);
 assert.match(detail,/aria-label="Choose property section"/);
 assert.equal((detail.match(/item !== "tenantpreview" \|\| previewTenants\.length > 0/g)||[]).length,2);
 assert.match(detail,/SharedMonthlyLedger/);
 assert.match(detail,/PMPropertyDetailsDrawer/);
 assert.match(css,/\.pm-property-mobile-section-picker\{display:none\}/);
 assert.match(css,/\.pm-property-tabs>\.pm-property-tab\{display:none!important\}/);
 assert.match(css,/\.pm-work-order-page>section:last-of-type article p\{max-height:none!important/);
 assert.match(readFileSync("src/pages/PMTenants.jsx","utf8"),/Save & Create Invite/);
 assert.match(readFileSync("src/pages/PMWorkOrders.jsx","utf8"),/Save & Publish to Marketplace/);
});

import {authorizedCalendarProperty,scopedCalendarEvents} from "../src/components/pm/pmCalendarScope.mjs";
test("PM calendar selects only active portfolio properties and forbids foreign or unscoped records",()=>{
 const own=[{id:22,name:"Example property"}];
 assert.equal(authorizedCalendarProperty(own,"1"),false);
 assert.equal(authorizedCalendarProperty(own,"22"),true);
 const events=[{id:"ok",property_id:22},{id:"foreign",property_id:1},{id:"foreign-workspace",property_id:22,workspace_id:99},{id:"own-workspace",workspace_id:4},{id:"unscoped"}];
 assert.deepEqual(scopedCalendarEvents(events,own,"4").map(e=>e.id),["ok","own-workspace"]);
 assert.deepEqual(scopedCalendarEvents(events,own,null),[]);
 const page=readFileSync(new URL("../src/pages/PropertyManagerCalendar.jsx",import.meta.url),"utf8");
 assert.doesNotMatch(page,/PilotMilestones|setPropertyId\("1"\)|"\/events\/"/);
 assert.match(page,/X-PM-Workspace-ID/);
 assert.match(page,/scopedCalendarEvents\(list, properties, workspaceId\)/);
});

import { authorizedResidentPreviewTenants } from "../src/components/pm/pmResidentPreviewScope.mjs";
test("Resident preview permits only explicit verified property links for the active owner workspace",()=>{
 const workspace={id:40}, property={id:49,workspace:40};
 const tenants=[{id:80,workspace:40},{id:81,workspace:40},{id:82,workspace:41},{id:83,workspace:40}];
 const summary={property:{id:49},tenants:[{id:80,link_status:"VERIFIED_RELATION"},{id:81,link_status:"REVIEW_NAME_MATCH"},{id:82,link_status:"VERIFIED_RELATION"}]};
 assert.deepEqual(authorizedResidentPreviewTenants(summary,property,workspace,tenants).map(t=>t.id),[80]);
 assert.deepEqual(authorizedResidentPreviewTenants(summary,property,{id:99},tenants),[]);
 assert.deepEqual(authorizedResidentPreviewTenants({property:{id:50},tenants:summary.tenants},property,workspace,tenants),[]);
 assert.deepEqual(authorizedResidentPreviewTenants(null,property,workspace,tenants),[]);
 assert.deepEqual(authorizedResidentPreviewTenants(summary,property,null,tenants),[]);
 const page=readFileSync("src/pages/PMPropertyDetail.jsx","utf8"), preview=readFileSync("src/components/pm/PMTenantPilotPreview.jsx","utf8");
 assert.match(page,/authorizedResidentPreviewTenants\(summary, property, workspace, tenants\)/);
 assert.match(page,/ResidentPreviewSelection/);
 assert.match(preview,/X-PM-Workspace-ID/);
 assert.match(preview,/authorizedResidentPreviewTenants\(summary,property,workspace,\[tenant\]\)/);
 assert.doesNotMatch(preview,/\/tenants\/\d+\/|property=\d+|tenant=\d+|api\.(post|patch|delete|put)\(/);
 assert.doesNotMatch(page,/PilotMilestones/);
 const rent=readFileSync("src/pages/PMRentIncrease.jsx","utf8");
 assert.doesNotMatch(rent,/PilotMilestones|property=1&month=/);
 assert.match(rent,/selectedProperty\.id/);
});

test("PM Home leads with verified portfolio metrics and ends with six compact links",()=>{
 const page=readFileSync("src/pages/PropertyManagerDashboard.jsx","utf8");const css=readFileSync("src/components/pm/PMSimpleMobile.css","utf8");
 assert.ok(page.indexOf('aria-label="Portfolio performance"')<page.indexOf('aria-label="Quick updates"'));
 assert.ok(page.indexOf('aria-label="Quick updates"')<page.indexOf('aria-label="Property management apps"'));
 assert.match(page,/!data\|\|loading\|\|value==null/);
 assert.match(page,/createPortal\(drawer,document.body\)/);
 assert.match(css,/margin-top:auto;gap:6px;grid-template-rows:repeat\(3/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/button\[title="SYNC Alerts"\]/);
});

test("PM settings and leasing have compact scoped phone forms",()=>{
 const settings=readFileSync("src/pages/PmSettings.jsx","utf8"),leasing=readFileSync("src/pages/PMLeasing.jsx","utf8"),css=readFileSync("src/components/pm/PMSettingsLeasingMobile.css","utf8");
 assert.match(settings,/data-pm-settings-page="true"/);assert.match(leasing,/data-pm-leasing-page="true"/);assert.match(css,/@media\(max-width:767px\)/);assert.match(css,/data-menu-theme="light"/);assert.match(settings,/saveWorkspace/);assert.match(leasing,/updateProspect/);assert.match(leasing,/Convert to Tenant/);
});

test("Owner projects and investor management use compact phone panels without changing portal scope",()=>{
 const project=readFileSync("src/pages/PMProjects.jsx","utf8"),owner=readFileSync("src/pages/PMInvestorManagement.jsx","utf8"),css=readFileSync("src/components/pm/PMDetailSimpleMobile.css","utf8");
 assert.match(project,/data-pm-owner-projects="true"/);assert.match(owner,/data-pm-owner-investors="true"/);assert.match(project,/Create Project/);assert.match(owner,/inviteOwner/);assert.match(owner,/saveStatement/);assert.match(owner,/Share property documents/);assert.match(css,/pm-owner-panel/);assert.equal(pmSimplePhoneRoute("/investor/properties"),false);assert.equal(pmSimplePhoneRoute("/tenant"),false);
});

test("Owner PM setup, document, review and team forms preserve data and access",()=>{
 for(const p of ["/pm/payment-setup","/pm/document-requests","/pm/rent-increases","/pm/team"])assert.equal(pmSimplePhoneRoute(p),true);
 for(const p of ["/tenant","/investor/properties","/pm/staff","/pm/handoff"])assert.equal(pmSimplePhoneRoute(p),false);
 const css=readFileSync("src/components/pm/PMDetailSimpleMobile.css","utf8");assert.match(css,/data-pm-owner-specialty="payment"/);assert.match(css,/data-menu-theme="light"/);
 for(const p of ["PMCollectionSetup","PMDocumentCoordination","PMRentIncrease","PMTeamOwner"])assert.match(readFileSync("src/pages/"+p+".jsx","utf8"),/data-pm-owner-specialty/);
 const payment=readFileSync("src/pages/PMCollectionSetup.jsx","utf8");assert.match(payment,/Transaction fee policy/);const rent=readFileSync("src/pages/PMRentIncrease.jsx","utf8");assert.match(rent,/Never change a rent charge without confirmation/);
});
