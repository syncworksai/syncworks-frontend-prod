import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pmSimplePhoneRoute,pmDirectMobileDockRoute} from "../src/components/pm/pmViewportMath.mjs";
import { matchesPMProperty } from "../src/utils/pmPropertySearch.js";

const roxana = {id:1, name:"Roxana", address:"3380 Roxana Road", city:"Montgomery",state:"AL",zip:"36109"};
const chastain = {id:2, name:"Chastain", address:"9073 Chastain Park Dr", city:"Montgomery",state:"AL",zip:"36117"};
test("partial house number and name match in any order", () => {
  assert.equal(matchesPMProperty(roxana, "338 roxana"), true);
  assert.equal(matchesPMProperty(roxana, "roxana 338"), true);
  assert.equal(matchesPMProperty(chastain, "907 chastain"), true);
  assert.equal(matchesPMProperty(chastain, "chastain park 907"), true);
});
test("matches city, ZIP and case-insensitive multiword address", () => {
  assert.equal(matchesPMProperty(roxana, "MONT 36109"), true);
  assert.equal(matchesPMProperty(chastain, "chastain dr"), true);
  assert.equal(matchesPMProperty(roxana, "907 chastain"), false);
});
test("blank search shows all properties; unmatched location does not match", () => {
  assert.equal(matchesPMProperty(roxana, ""), true);
  assert.equal(matchesPMProperty(roxana, "   "), true);
  assert.equal(matchesPMProperty(roxana, "3380 Chicago"), false);
});

test("PM true-black phone shell is bounded to owner Home, inventory and standalone ledger",()=>{
 const shell=readFileSync("src/components/pm/PMShell.jsx","utf8");
 const pay=readFileSync("src/pages/PMPayments.jsx","utf8");
 const css=readFileSync("src/components/pm/PMSimpleMobile.css","utf8");
 assert.match(shell,/data-pm-simple-surface=\{viewport.phone&&pmSimplePhoneRoute\(pathname\)\?"true":undefined\}/);
 assert.match(pay,/data-pm-ledger-page="true"/);
 assert.match(pay,/data-pm-ledger-drawer="true"/);
 assert.match(pay,/pmMobileInsets\(window.innerHeight,header\?\.bottom\?\?115,docks.map\(rect=>rect.top\)\)/);
 assert.match(css,/@media\(max-width:767px\)/);
 assert.match(css,/data-pm-nav="true"/);
 assert.match(css,/data-menu-theme="light"/);
 assert.match(css,/background:#000!important/);
 assert.match(css,/overflow-y:auto/);
 assert.match(css,/\.pm-month-ledger article\{background:#0b0b0b!important/);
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
 for(const path of ["/pm","/pm/properties","/pm/properties/29","/pm/tenants","/pm/work-orders"])assert.equal(pmSimplePhoneRoute(path),true,path);
 for(const path of ["/pm/properties/new","/pm/settings","/pm/calendar","/pm/properties/29/other","/tenant","/investor","/sbo"])assert.equal(pmSimplePhoneRoute(path),false,path);
 for(const path of ["/pm/properties","/pm/payments","/pm/tenants","/pm/work-orders"])assert.equal(pmDirectMobileDockRoute(path),true,path);
 for(const path of ["/pm","/pm/properties/29","/pm/leasing","/pm/projects","/tenant","/sbo"])assert.equal(pmDirectMobileDockRoute(path),false,path);
 assert.match(entry,/pmDirectMobileDockRoute\(pathname\)\?<PMDirectMobileNav\/>:null/);
 assert.match(nav,/createPortal\(<RoleAwareMobileNav passive\/>/);
 assert.match(nav,/if\(passive\)return;/);
 assert.match(detail,/aria-label="Choose property section"/);
 assert.equal((detail.match(/item !== "tenantpreview" \|\| isRoxanaPilotProperty\(property\)/g)||[]).length,2);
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
 assert.doesNotMatch(page,/ROXANA_RENT_REVIEW_EVENT|setPropertyId\("1"\)|"\/events\/"/);
 assert.match(page,/X-PM-Workspace-ID/);
 assert.match(page,/scopedCalendarEvents\(list, properties, workspaceId\)/);
});
