import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {contextualRouteMode,explicitRouteOwner,parentRouteFor,validatedReturn,hasActiveBusinessMembership} from "../src/components/navigation/routeOwnership.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const app = read("src/App.jsx");
const main = read("src/main.jsx");
const mobileCss = read("src/mobile-production.css");

const appRoutes = [...app.matchAll(/<Route\s+path=["']([^"']+)["']/g)].map((match) => match[1]);
const directRoutes = [...main.matchAll(/["'](\/[^"']+)["']:\s*</g)].map((match) => match[1]);
const routes = new Set([...appRoutes, ...directRoutes]);

const exactTargets = [
  "/customer", "/customer/tickets", "/customer/inbox", "/customer/finance", "/customer/health",
  "/sbo", "/sbo/inbox", "/sbo/customers", "/sbo/finance", "/sbo/growth", "/sbo/settings",
  "/employee", "/employee/inbox", "/employee/settings",
  "/pm", "/pm/calendar", "/pm/settings", "/pm/properties", "/pm/tenants", "/pm/work-orders",
  "/tenant", "/tenant/settings", "/investor", "/investor/settings",
  "/calendar", "/inbox", "/settings", "/profile", "/upgrade", "/tickets", "/connect", "/connect/sports",
];
for (const target of exactTargets) {
  assert.ok(routes.has(target), `Navigation target ${target} is not registered in App/main routes`);
}

for (const pattern of [
  "/tickets/:id",
  "/connect/groups/:groupId",
  "/connect/groups/:groupId/sports",
  "/connect/groups/:groupId/sports/games/:gameId",
  "/connect/events/:eventId",
]) {
  assert.ok(routes.has(pattern), `Required nested navigation route ${pattern} is missing`);
}

const globalModeBar = read("src/components/navigation/GlobalModeBar.jsx");
const routeOwner = read("src/components/navigation/routeOwnership.mjs");
for (const token of [
  "parentRouteFor",
  "/connect/groups/",
  "/customer/business-cards",
  "/pm/properties",
  'aria-label="Back to previous SyncWorks section"',
]) {
  assert.ok((globalModeBar+routeOwner).includes(token), `Global protected navigation is missing ${token}`);
}

assert.ok(mobileCss.includes('body:has([data-syncworks-global-header="true"]) .sw-modebar'), "Legacy page ModeBars must be suppressed under the protected global header");

const drawerContracts = [
  ["src/components/CalendarConnectionsDrawer.jsx", "Close calendar connections"],
  ["src/components/sync/SyncAlertDrawer.jsx", "Close SYNC alerts"],
  ["src/components/platform/growth/GrowthConnectChannelsDrawer.jsx", "Close channel connections"],
  ["src/components/pm/PMPropertyDetailsDrawer.jsx", "Close property details"],
  ["src/components/pm/PMTenantEditOverlay.jsx", "Close tenant editor"],
  ["src/components/pm/Section8CaseModal.jsx", "Close Section 8 case"],
  ["src/components/BusinessCards/AddBusinessCardModal.jsx", "Close add business card"],
  ["src/components/BusinessCards/BarcodeScannerModal.jsx", "Close QR scanner"],
];
for (const [path, label] of drawerContracts) {
  const source = read(path);
  assert.ok(source.includes(`aria-label="${label}"`), `${path} needs a reliable small exit control`);
}

console.log(`Navigation contract passed: ${routes.size} routes checked with core links, parent navigation and drawer exits.`);

const access={CUSTOMER:true,PM:true,SBO:true,EMPLOYEE:true};
const returning=path=>"?return="+encodeURIComponent(path);
assert.equal(explicitRouteOwner("/customer"),"CUSTOMER");
assert.equal(contextualRouteMode("/customer","","PM",access),"CUSTOMER");
assert.equal(contextualRouteMode("/sync",returning("/customer"),"PM",access),"CUSTOMER");
assert.equal(parentRouteFor("/sync",returning("/customer"),"PM",access),"/customer");
assert.equal(parentRouteFor("/upgrade",returning("/customer/settings"),"PM",access),"/customer/settings");
assert.equal(parentRouteFor("/profile/legacy","","PM",access),"/profile");
assert.equal(parentRouteFor("/support","","PM",access),"/customer");
assert.equal(parentRouteFor("/sync/assist/employees","","PM",access),"/customer/settings");
assert.equal(parentRouteFor("/pm/properties/42","","PM",access),"/pm/properties");
assert.equal(parentRouteFor("/connect/groups/7/sports/games/8","","PM",access),"/connect/groups/7/sports");
assert.equal(contextualRouteMode("/connect/sports","","PM",access),"CUSTOMER");
assert.equal(contextualRouteMode("/tickets/10",returning("/customer/tickets"),"PM",access),"CUSTOMER");
assert.equal(parentRouteFor("/tickets/10",returning("/customer/tickets"),"PM",access),"/customer/tickets");
assert.equal(contextualRouteMode("/tickets/10",returning("/sbo"),"CUSTOMER",access),"CUSTOMER","Return URL may not elevate ticket presentation");
assert.equal(contextualRouteMode("/tickets/10","","SBO",access),"SBO");
assert.equal(contextualRouteMode("/tenant/properties","","PM",access),null);
assert.equal(validatedReturn(returning("/pm"),{CUSTOMER:true}),null);
for(const invalid of ["//evil.example","/\\evil.example","https://evil.example","/customer/../pm","/customer/%2f../pm","/customer?return=%2Fpm","/login","/platform","/customer#bad"])assert.equal(validatedReturn(returning(invalid),access),null);
assert.equal(validatedReturn(returning("/customer?workspace=apps"),access),"/customer?workspace=apps");
assert.ok(globalModeBar.includes('routeOwner==="CUSTOMER"&&mode!=="CUSTOMER"'),"Explicit personal entry reconciles stale workspace mode");
assert.ok(globalModeBar.includes('routeOwner==="SBO"&&mode!=="SBO"&&hasActiveBusinessMembership'), "Explicit business route reconciles stale personal mode only with verified membership");
const memberships=[{id:77,business_id:1,business:{id:1}},{business:{id:2},workspace_hidden:true}];
assert.equal(hasActiveBusinessMembership("1",memberships,{SBO:true}),true);
for(const id of ["2","77","999",""])assert.equal(hasActiveBusinessMembership(id,memberships,{SBO:true}),false);
assert.equal(hasActiveBusinessMembership("1",memberships,{SBO:false}),false);
assert.equal(hasActiveBusinessMembership("1",[],{SBO:true}),false);
for(const file of ["src/pages/CustomerNewRequest.jsx","src/pages/CustomerTickets.jsx"])assert.ok(read(file).includes('encodeURIComponent("/customer/tickets")'),"Customer ticket origin must be explicit");
assert.ok(read("src/pages/TicketDetail.jsx").includes("mode:storedMode"),"Ticket presentation derives from validated customer origin without elevating role");

assert.equal(parentRouteFor("/customer/plans","?return=%2Fcustomer%2Fsettings","CUSTOMER",access),"/customer/settings");
assert.equal(parentRouteFor("/customer/plans","?return=%2Fpm","CUSTOMER",access),"/customer");
