import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { classifySyncWorksRoute as category, usesUniversalWorkspaceStyle } from "../src/components/shell/routePolicy.mjs";

test("special experiences retain their independent design", () => {
  for (const path of ["/customer/games", "/customer/games/table/123", "/customer/card-club", "/customer/forge", "/customer/health"]) {
    assert.notEqual(category(path), "workspace", path);
    assert.equal(usesUniversalWorkspaceStyle(path), false, path);
  }
});
test("all ordinary workspaces use one shell, including direct PM routes", () => {
  for (const path of ["/customer", "/customer/new-request", "/customer/finance", "/calendar", "/tickets", "/sbo/dispatch", "/pm", "/pm/properties", "/sync/assist", "/settings"]) {
    assert.equal(category(path), "workspace", path);
  }
});
test("platform and public entry points remain isolated", () => {
  for (const path of ["/platform", "/god-mode", "/login", "/register", "/onboarding/business"]) {
    assert.notEqual(category(path), "workspace", path);
  }
});
test("single application integration point covers direct routes", () => {
  const entry = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
  assert.match(entry, /<UniversalWorkspaceShell>/);
  assert.match(entry, /<UniversalWorkspaceShell>\{routedContent\}<\/UniversalWorkspaceShell>/);
  assert.match(entry, /<UniversalWorkspaceShell>\{pmContent\}<\/UniversalWorkspaceShell>/);
});


test("PM legacy mobile rules must not suppress the v3 command center", () => {
  const css = readFileSync(new URL("../src/components/pm/PMMobileWorkspace.css", import.meta.url), "utf8");
  const cockpit = readFileSync(new URL("../src/pages/PropertyManagerDashboard.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(css, /\.pm-dashboard-main\[data-pm-mobile-view="overview"\]\s*>\s*:not/);
  assert.match(cockpit, /<section className="pm-v3-cockpit"/);
  assert.match(cockpit, /<div className="pm-v3-legacy"/);
  const design = readFileSync(new URL("../src/components/pm/PMCustomerParityV3.css", import.meta.url), "utf8");
  assert.match(design, /\.pm-v3-legacy\s*\{display:none!important\}/);
});

test("PM Tenant Center has anchored mobile tabs and edit action", () => {
  const jsx = readFileSync(new URL("../src/pages/PMTenants.jsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/components/pm/PMTenantHubV4.css", import.meta.url), "utf8");
  assert.match(jsx, /className="pm-tenant-actions"/);
  assert.match(jsx, /className="pm-wizard-footer"/);
  assert.match(jsx, /\["Resident","Property","Lease","Review"\]/);
  assert.match(jsx, /data-pm-panel="directory"/);
  assert.match(jsx, /data-pm-panel="create"/);
  assert.match(jsx, /data-pm-panel="owners"/);
  assert.match(css, /\[data-pm-panel\]\[data-pm-active="true"\]/);
  assert.match(css, /overflow-y:auto!important/);
  const editor = readFileSync(new URL("../src/components/pm/PMTenantEditOverlay.jsx", import.meta.url), "utf8");
  assert.match(editor, /sw:pm-edit-tenant/);
});

test("Messages is reachable from Personal and mobile inbox has two views", () => {
  const launcher = readFileSync(new URL("../src/components/customer/CustomerWorkspace.jsx", import.meta.url), "utf8");
  assert.match(launcher, /\["Messages","\/customer\/inbox",Inbox\]/);
  const inbox = readFileSync(new URL("../src/pages/InboxPage.jsx", import.meta.url), "utf8");
  assert.match(inbox, /data-sw-inbox-view=/);
  assert.match(inbox, /setMobileConversationOpen\(true\)/);
  assert.match(inbox, /sw-inbox-conversation/);
  const css = readFileSync(new URL("../src/pages/InboxMobileShell.css", import.meta.url), "utf8");
  assert.match(css, /data-sw-inbox-view="list"/);
  assert.match(css, /data-sw-inbox-view="conversation"/);
  assert.match(css, /overflow-y:auto/);
});


test("Messages share one source navigation and bounded mobile presentation", () => {
  const inbox = readFileSync(new URL("../src/pages/InboxPage.jsx", import.meta.url), "utf8");
  const pm = readFileSync(new URL("../src/pages/PMMessages.jsx", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../src/components/messages/MessageSourceTabs.jsx", import.meta.url), "utf8");
  const inboxCss = readFileSync(new URL("../src/pages/InboxMobileShell.css", import.meta.url), "utf8");
  const pmCss = readFileSync(new URL("../src/pages/PMMessagesMobile.css", import.meta.url), "utf8");
  for (const page of [inbox, pm]) assert.match(page, /<MessageSourceTabs/);
  for (const label of ["Tickets", "Email", "Property", "Business"]) assert.ok(nav.includes(label));
  for (const css of [inboxCss, pmCss]) {
    assert.match(css, /inset:108px 0 103px 0!important/);
    assert.match(css, /overflow:hidden!important/);
  }
  assert.match(inbox, /timeout: 15000/);
  assert.match(pm, /Promise.allSettled/);
  assert.match(pm, /sw-pm-action-drawer/);
  const email = readFileSync(new URL("../src/components/sync/SyncUnifiedInboxCard.jsx", import.meta.url), "utf8");
  assert.match(email, /inboxPanel/);
  assert.match(email, /sw-email-list-entries/);
});

test("PM Messages uses anchored panels without blocking thread loading on related record requests", () => {
  const page = readFileSync(new URL("../src/pages/PMMessages.jsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/pages/PMMessagesMobile.css", import.meta.url), "utf8");
  assert.match(page, /data-sw-pm-messages="true"/);
  assert.match(page, /<MessageSourceTabs/);
  assert.match(page, /sw-pm-views/);
  assert.match(page, /Promise.allSettled/);
  assert.match(page, /sw-pm-action-drawer/);
  assert.match(css, /data-sw-pm-chat="list"/);
  assert.match(css, /data-sw-pm-chat="open"/);
  assert.match(css, /overflow-y:auto/);
});


test("PM Messages has only one mobile header and Business Inbox remains reachable for employee users", () => {
  const shell = readFileSync(new URL("../src/components/pm/PMShell.jsx", import.meta.url), "utf8");
  const sources = readFileSync(new URL("../src/components/messages/MessageSourceTabs.jsx", import.meta.url), "utf8");
  const inbox = readFileSync(new URL("../src/pages/InboxPage.jsx", import.meta.url), "utf8");
  assert.match(shell, /const isMessagesView = pathname === "\/pm\/settings" && view === "messages"/);
  assert.match(shell, /\{!viewport.phone && !isMessagesView && pathname!=="\/pm" && pathname!=="\/pm\/payments" \? <section/);
  assert.match(shell, /\{viewport.desktop && <header className="pm-theme-topbar/);
  const dashboard = readFileSync(new URL("../src/pages/PropertyManagerDashboard.jsx", import.meta.url), "utf8");
  assert.match(dashboard, /aria-label="Open Property Management navigation"/);
  assert.match(dashboard, /sw:pm-menu-open/);
  assert.match(shell, /sw:pm-menu-open/);
  assert.match(sources, /"SBO" \? "\/sbo\/inbox" : "\/employee\/inbox"/);
  assert.match(inbox, /sw-inbox-business-selector/);
  assert.match(inbox, /<BusinessPicker compact \/>/);
});


test("New Request marketplace search declares its prefill argument", () => {
  const panel = readFileSync(new URL("../src/components/requests/new-request/MarketplaceSearchPanel.jsx", import.meta.url), "utf8");
  const parent = readFileSync(new URL("../src/components/requests/new-request/UniversalTicketCreator.jsx", import.meta.url), "utf8");
  assert.match(panel, /initialSearchQuery\s*=\s*""/);
  assert.match(panel, /useState\(\(\) => String\(initialSearchQuery \|\| ""\)\)/);
  assert.match(parent, /initialSearchQuery=\{initialSearchQuery\}/);
});


test("Rolodex connects backend business cards, official QR and new requests", () => {
  const fs = readFileSync(new URL("../src/pages/CustomerBusinessCards.jsx", import.meta.url), "utf8");
  const request = readFileSync(new URL("../src/components/requests/new-request/UniversalTicketCreator.jsx", import.meta.url), "utf8");
  const business = readFileSync(new URL("../src/components/business/BusinessDigitalCardPreview.jsx", import.meta.url), "utf8");
  const settings = readFileSync(new URL("../src/pages/SboSettings.jsx", import.meta.url), "utf8");
  const launcher = readFileSync(new URL("../src/components/customer/CustomerWorkspace.jsx", import.meta.url), "utf8");
  assert.match(fs, /me\/favorites\/businesses/);
  assert.match(fs, /me\/business-cards\/resolve/);
  assert.match(fs, /Save to Rolodex/);
  assert.match(request, /accountSavedProviders/);
  assert.match(request, /me\/favorites\/businesses/);
  assert.match(business, /customer\/rolodex\?code=/);
  assert.match(business, /businessCardCode/);
  assert.match(settings, /businessCardCode=\{business\?\.business_card_code/);
  assert.match(launcher, /"Rolodex","\/customer\/rolodex"/);
  assert.match(launcher, /"My QR","\/customer\/my-qr"/);
});
test("pilot Wallet never accepts identity document uploads client-side", () => {
  const wallet = readFileSync(new URL("../src/pages/SecureWalletPilot.jsx", import.meta.url), "utf8");
  assert.match(wallet, /jacoblord7@outlook.com/);
  assert.match(wallet, /STORAGE DISABLED/);
  assert.doesNotMatch(wallet, /type="file"|FormData\(|api.post\(/);
});

test("workspace drawer tracks visual viewport without double-counting keyboard",async()=>{
 const {drawerViewport}=await import("../src/components/shell/mobileDrawerViewport.mjs");
 assert.deepEqual(drawerViewport(844,{offsetTop:0,height:844}),{top:0,bottom:0});
 assert.deepEqual(drawerViewport(844,{offsetTop:0,height:500}),{top:0,bottom:344});
 assert.deepEqual(drawerViewport(844,{offsetTop:72,height:420}),{top:72,bottom:352});
 assert.deepEqual(drawerViewport(667,{offsetTop:0,height:667}),{top:0,bottom:0});
 assert.deepEqual(drawerViewport(667,{offsetTop:-30,height:800}),{top:0,bottom:0});
 assert.deepEqual(drawerViewport(667,undefined),{top:0,bottom:0});
});
test("actual Projects, appointment and Appearance entries use bounded modal flow",()=>{
 const file=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const app=file("src/App.jsx"), projects=file("src/pages/CustomerProjects.jsx"), appointments=file("src/pages/CustomerAppointments.jsx"), appearance=file("src/components/customer/WorkspaceAppearanceDialog.jsx"), drawer=file("src/components/shell/WorkspaceDrawer.jsx"), css=file("src/components/shell/WorkspaceDrawer.css"), office=file("src/components/customer/OfficeDrawersV21.css"), hook=file("src/components/shell/useMobileDrawerViewport.js");
 assert.match(app,/path="\/customer\/projects"/);
 assert.match(app,/path="\/customer\/appointments"/);
 assert.match(projects,/<WorkspaceDrawer label=\{creating/);
 assert.match(projects,/onDismiss=\{\(\)=>\{setCreating\(false\);setSelected\(null\);\}\}/);
 assert.match(projects,/onSubmit=\{create\}/);
 assert.match(projects,/onSubmit=\{newTask\}/);
 assert.match(appointments,/<WorkspaceDrawer data-customer-reschedule="true" variant="sheet"/);
 assert.match(appointments,/respond\(reschedule, "RESCHEDULE", \{ reschedule_note: rescheduleNote \}\)/);
 assert.match(appearance,/useMobileDrawerViewport\(dialogRef\)/);
 assert.match(drawer,/modal\.showModal\(\)/);
 assert.match(drawer,/onCancel=\{event=>\{event\.preventDefault\(\);onDismiss\(\)/);
 for(const event of ["resize","scroll"])assert.ok(hook.includes('viewport?.addEventListener("'+event+'"'));
 assert.match(css,/max-width:899px/);
 assert.match(css,/var\(--sw-drawer-view-bottom,0px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/not\(\[data-menu-theme=light\]\)/);
 assert.match(office,/not\(\[data-office-drawer-theme=light\]\)/);
});

test("PM Communications and Business Home open the same native phone drawer while retaining existing actions",()=>{
 const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const pm=file("src/pages/PMMessages.jsx"), business=file("src/components/sbo/SboCompactOffice.jsx"), responsive=file("src/components/shell/ResponsiveWorkspaceDrawer.jsx");
 assert.match(pm,/<WorkspaceDrawer variant="sheet" label="Property message actions"/);
 assert.match(pm,/<WorkspaceDrawer variant="sheet" label=\{title\} onDismiss=\{onClose\}/);
 for(const operation of ["createOccupancy","createCase","sendEmail"])assert.ok(pm.includes("onSubmit={"+operation+"}"));
 assert.match(pm,/navigate\("\/sbo\/inbox"\)/);
 assert.match(pm,/navigate\("\/settings\?tab=CONNECTIONS"\)/);
 assert.match(business,/<ResponsiveWorkspaceDrawer motionEnabled=\{motionEnabled\} label=\{panel/);
 assert.match(business,/desktopProps=\{\{className:"sw-sbo-panel-shade/);
 assert.match(business,/!phoneDrawer&&popoverPosition\?/);
 assert.match(business,/<SubcontractorQuickInvite activeBusinessId=\{activeBusinessId\}/);
 assert.match(responsive,/window\.matchMedia\("\(max-width:767px\)"\)/);
 assert.match(responsive,/phone\?<WorkspaceDrawer \{\.\.\.drawerProps\} variant=\{variant\}/);
 assert.match(responsive,/<div \{\.\.\.desktopProps\}>\{children\(false\)\}/);
});

test("global navigation and office launcher use measured phone chrome while preserving routes and keyboard flow",()=>{
 const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const menu=file("src/components/navigation/GlobalModeBar.jsx"), launcher=file("src/components/customer/CustomerWorkspace.jsx"), hook=file("src/components/shell/useAnchoredPhoneDrawer.js"), css=file("src/components/navigation/GlobalModeBarMotion.css"), office=file("src/components/customer/MobileWorkspaceMotion.css");
 assert.match(menu,/useAnchoredPhoneDrawer\(menuRef,open&&phoneMode,"nav\.sw-role-mobile-nav,nav\[data-simple-customer-nav=true\]"\)/);
 assert.match(launcher,/useAnchoredPhoneDrawer\(mobileCatalogRef,phoneMode&&Boolean\(panel\)&&!mobileAppPanel\)/);
 assert.match(launcher,/usePhoneDrawerFocus\(mobileCatalogRef,phoneMode&&Boolean\(panel\),".sw-office-theme-drawer",true\)/);
 assert.match(launcher,/mobileAppsBounds\(window\.innerHeight/);
 assert.match(hook,/nav\.sw-role-mobile-nav/);
 assert.match(hook,/header\?\.getBoundingClientRect\(\)/);
 assert.match(hook,/event\.key!=="Tab"/);
 assert.match(hook,/event\.preventDefault\(\)/);
 assert.match(css,/data-phone-drawer-bounds=true/);
 assert.match(css,/bottom:var\(--sw-phone-drawer-bottom\)!important/);
 assert.match(office,/not\(\[data-simple-apps=true\]\)/);
 assert.match(office,/sw-motion-native-panel-enter/);
 for(const route of ["/customer","/leads","/pm","/sbo"])assert.ok(menu.includes(route));
});

test("PM ledger, property details, and tenant profile use shared phone drawer without changing record operations",()=>{
 const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const ledger=file("src/pages/PMPayments.jsx"), property=file("src/components/pm/PMPropertyDetailsDrawer.jsx"), tenant=file("src/components/pm/PMTenantEditOverlay.jsx"), responsive=file("src/components/shell/ResponsiveWorkspaceDrawer.jsx");
 assert.match(ledger,/<ResponsiveWorkspaceDrawer variant="side" label=\{title\}/);
 assert.match(ledger,/drawerProps=\{\{"data-pm-ledger-drawer":"true"\}\}/);
 for(const label of ["Waive late fee","Record external payment evidence","Record Payment","Correct Ledger Entry (audited)","Lease & Billing Rules"])assert.ok(ledger.includes(label));
 assert.match(property,/<ResponsiveWorkspaceDrawer variant="side" label="Property Details and Inventory"/);
 assert.match(property,/onClick=\{\(\)=>|onClick=\{\(\) =>/);
 assert.match(tenant,/<ResponsiveWorkspaceDrawer variant="side" label="Edit Tenant"/);
 assert.match(tenant,/correct-profile/);assert.match(tenant,/send-invite/);
 assert.match(tenant,/onClick=\{\(\) => save\(false\)\}/);
 assert.match(tenant,/onClick=\{\(\) => save\(true\)\}/);
 assert.match(responsive,/variant="sheet",drawerProps=\{\}/);
});

import {inboxViewportBounds,inboxInstanceKey,currentInboxReceipt,threadDraft,setThreadDraft,clearSentThreadDraft} from "../src/pages/inboxViewport.mjs";
test("Inbox phone composer follows measured chrome and refuses stale conversation receipt after changing scope",()=>{
 const rect=(top,bottom)=>({top,bottom,height:bottom-top,width:390});
 assert.deepEqual(inboxViewportBounds(844,rect(0,115),[rect(754,844)],null),{top:115,bottom:90});
 assert.deepEqual(inboxViewportBounds(667,rect(0,109),[rect(583,667)],{offsetTop:0,height:420}),{top:109,bottom:247});
 assert.notEqual(inboxInstanceKey(1,"BUSINESS",2),inboxInstanceKey(1,"BUSINESS",3));assert.notEqual(inboxInstanceKey(1,"PERSONAL",2),inboxInstanceKey(2,"PERSONAL",2));
 assert.equal(currentInboxReceipt(true,4,4,22,22),true);
 assert.equal(currentInboxReceipt(true,3,4,22,22),false);
 assert.equal(currentInboxReceipt(true,4,4,22,23),false);
 assert.equal(currentInboxReceipt(false,4,4,22,22),false);
 const page=readFileSync(new URL("../src/pages/InboxPage.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("../src/pages/InboxMobileShell.css",import.meta.url),"utf8");
 assert.match(page,/key=\{inboxInstanceKey\(user\?\.id,scope,activeBusinessId\)\}/);
 assert.match(page,/setMessages\(\[\]\);setDraft\(threadDraft\(drafts.current,id\)\);setSelectedId\(id\)/);
 assert.match(page,/currentInboxReceipt\(activeRef.current,version,messageVersion.current,threadId,selectionRef.current\)/);
 assert.match(page,/api.post\(\x60\/ticket-conversations\/\$\{selectedId\}\/messages\/\?scope=\$\{scope\}\x60/);
 assert.match(css,/inset:var\(--sw-inbox-top,108px\) 0 var\(--sw-inbox-bottom,84px\) 0!important/);
});
test("Calendar connections and notification settings retain-existing-consent-actions in bounded mobile details",()=>{
 const calendar=readFileSync(new URL("../src/components/CalendarConnectionsDrawer.jsx",import.meta.url),"utf8"),notices=readFileSync(new URL("../src/components/NotificationsBell.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("../src/components/MobileNotifications.css",import.meta.url),"utf8");
 assert.match(calendar,/ResponsiveWorkspaceDrawer label="Calendars and email"/);
 assert.match(readFileSync(new URL("../src/pages/CalendarPageV3.jsx",import.meta.url),"utf8"),/<CalendarConnectionsDrawer open=\{drawerOpen\}/);
 assert.match(calendar,/startCalendarOAuth\(provider, returnTo\)/);
 assert.match(calendar,/window.confirm\(\x60Disconnect/);
 assert.match(calendar,/onPatch=\{patch\} onSync=\{syncNow\} onDelete=\{remove\}/);
 assert.match(notices,/data-notification-settings-open/);
 assert.match(notices,/window.visualViewport\?\.addEventListener\("resize",onResize\)/);
 assert.match(notices,/patchNotificationSettings\(patch\)/);
 assert.match(notices,/markAllNotificationsRead\(\)/);
 assert.match(css,/data-notification-settings-open=true\].*sw-notification-list-scroll\{display:none!important\}/);
});

test("Inbox unsent drafts are ephemeral per thread and cannot carry to another account",()=>{
 const first=new Map(),second=new Map();
 setThreadDraft(first,11,"Draft for first");setThreadDraft(first,22,"Draft for second");
 assert.equal(threadDraft(first,11),"Draft for first");assert.equal(threadDraft(first,22),"Draft for second");
 assert.equal(threadDraft(second,11),"");
 assert.equal(clearSentThreadDraft(first,11,"Old text"),false);assert.equal(threadDraft(first,11),"Draft for first");
 assert.equal(clearSentThreadDraft(first,11,"Draft for first"),true);assert.equal(threadDraft(first,11),"");assert.equal(threadDraft(first,22),"Draft for second");
 const page=readFileSync(new URL("../src/pages/InboxPage.jsx",import.meta.url),"utf8");
 assert.match(page,/drafts=useRef\(new Map\(\)\)/);
 assert.match(page,/setThreadDraft\(drafts.current,selectionRef.current,value\)/);
 assert.match(page,/clearSentThreadDraft\(drafts.current,targetId,sentDraft\)/);
});

test("Marketplace directory and assistant diagnostics share native phone drawers without changing request authority",()=>{
 const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const directory=file("src/components/requests/MarketplaceDirectoryDrawer.jsx"),dirCss=file("src/components/requests/MarketplaceDirectoryDrawer.css"),diagnostics=file("src/components/sync/SyncConnectionDiagnostics.jsx"),diagCss=file("src/components/sync/SyncConnectionPhone.css");
 assert.match(file("src/App.jsx"),/path="\/customer\/marketplace" element=\{<ProtectedRoute><CustomerMarketplaceAvailability/);
 assert.match(file("src/App.jsx"),/path="\/sync" element=\{<ProtectedRoute><SyncAssistant/);
 assert.match(file("src/pages/CustomerMarketplaceAvailability.jsx"),/<MarketplaceDirectoryDrawer onClose=/);
 assert.match(file("src/pages/SyncAssistant.jsx"),/<SyncConnectionDiagnostics \/>/);
 assert.match(directory,/ResponsiveWorkspaceDrawer label="Browse external businesses"/);
 assert.match(directory,/\[consent,setConsent\]=useState\(false\)/);
 assert.match(directory,/if\(consent&&p===1\)/);
 assert.match(directory,/if\(seq.current!==id\)return;/);
 assert.match(directory,/api.get\("\/marketplace\/directory\//);
 assert.match(directory,/api.post\("\/marketplace\/demand\//);
 assert.match(dirCss,/data-directory-flow\] \.sw-directory-content\{display:block;overflow-y:auto/);
 assert.match(diagnostics,/ResponsiveWorkspaceDrawer label="SYNC AI connection diagnostics"/);
 assert.match(diagnostics,/api.get\(SYNC_OHIO \+ test.path/);
 assert.ok(!diagnostics.includes("api.post("));
 assert.match(diagCss,/data-sync-diagnostics-flow\] :is\(header,footer\)\{flex-shrink:0/);
});

import {financeAccess,financeAccountId,financeSessionKey,bankLinkVerified,verifiedLiability,financeConnectionCurrent} from "../src/pages/financeEntrySafety.mjs";
test("Finance entry fails closed without verified identity and module access, preserves entitled users and founder",()=>{
 const user={id:101};
 assert.equal(financeAccess({isAuthed:false,user,moduleAccess:{finance:true}}),false);
 assert.equal(financeAccess({isAuthed:true,user:{},isPlatformAdmin:true}),false);
 assert.equal(financeAccess({isAuthed:true,user,moduleAccess:{finance:false}}),false);
 assert.equal(financeAccess({isAuthed:true,user,moduleAccess:{finance:"false"}}),false);
 for(const key of ["finance","money","customer_finance","customerFinance"])assert.equal(financeAccess({isAuthed:true,user,moduleAccess:{[key]:true}}),true);
 assert.equal(financeAccess({isAuthed:true,user,isPlatformAdmin:true}),true);
 assert.equal(financeAccountId(""),null);
 assert.notEqual(financeSessionKey(101,true),financeSessionKey(202,true));
 assert.notEqual(financeSessionKey(101,true),financeSessionKey(101,false));
 assert.equal(verifiedLiability(false,[{id:1}],{id:1}),null);
 assert.equal(verifiedLiability(true,[{id:2}],{id:1}),null);
 assert.deepEqual(verifiedLiability(true,[{id:1,name:"Current"}],{id:1,name:"Stale"}),{id:1,name:"Current"});
 for(const status of [null,undefined,{}, {configured:false},{configured:"true"}])assert.equal(bankLinkVerified(status),false);
 assert.equal(bankLinkVerified({configured:true}),false);
 const sandbox={configured:true,provider:"PLAID",environment:"sandbox",sandbox_only:true,read_only:true};
 assert.equal(bankLinkVerified(sandbox),true);
 assert.equal(bankLinkVerified({...sandbox,environment:"production"}),false);
 assert.equal(bankLinkVerified({...sandbox,read_only:false}),false);
 assert.equal(financeConnectionCurrent(true,"synthetic-a","synthetic-a"),true);
 assert.equal(financeConnectionCurrent(true,"synthetic-a","synthetic-b"),false);
 assert.equal(financeConnectionCurrent(false,"synthetic-a","synthetic-a"),false);
 assert.equal(financeConnectionCurrent(true,null,null),false);
});
test("Actual Finance path uses canonical Plans and no unconditional outer debt or bank actions",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const base=read("src/pages/CustomerFinanceBase.jsx"),entry=read("src/pages/CustomerFinanceRealtime.jsx"),app=read("src/App.jsx");
 assert.match(app,/path="\/customer\/finance"/);
 assert.match(read("src/pages/CustomerFinance.jsx"),/CustomerFinanceRealtime/);
 assert.match(base,/modulePrice\("FINANCE"\)/);
 assert.match(base,/onPlans=\{\(\)=>nav\("\/customer\/plans"\)\}/);
 assert.doesNotMatch(base,/buy\.stripe\.com|\$2\.99/);
 assert.match(entry,/FinanceSession key=\{financeSessionKey\(accountId,access\)\}/);
 assert.match(entry,/if\(!access\|\|!activeRef.current\)return/);
 assert.match(entry,/if\(!access\)return <CustomerFinanceBase\/>/);
 assert.match(entry,/verifiedLiability\(access,liabilities,paymentLiability\)/);
 assert.match(base,/if \(!bankLinkVerified\(plaidStatus\)\)/);
 assert.match(base,/plaidHandler.current\?\.destroy\?\.\(\)/);
 assert.match(base,/if \(!stillCurrent\(\)\) return;/);
 assert.match(base,/financeConnectionCurrent\(activeRef.current,initiatingToken,getToken\(\)\)/);
});

test("Finance connection actions expose owner status and recent activity without initiating money movement",()=>{
 const base=readFileSync(new URL("../src/pages/CustomerFinanceBase.jsx",import.meta.url),"utf8");
 assert.match(base,/FinanceFormDrawer label="Bank connections"/);
 assert.match(base,/FinanceFormDrawer label="Recent transactions"/);
 assert.match(base,/setTransactionsLoaded\(txResult.status === "fulfilled"\)/);
 assert.match(base,/existingId \? .*reconnect-token/);
 assert.match(base,/if\(existingId\) await api.post\(.*\/sync\//);
 assert.match(base,/else await api.post\(.*plaid\/exchange/);
 assert.match(base,/if\(!stillCurrent\(\)\)return/);
 assert.match(base,/flushSync\(\(\)=>setConnectionsOpen\(false\)\)/);
 assert.match(base,/action==="disconnect"&&!window.confirm/);
 assert.match(base,/action==="disconnect"\?\{confirmed:true\}:\{\}/);
 assert.match(base,/disabled=\{syncing\|\|!bankLinkVerified\(plaidStatus\)\}/);
 assert.match(base,/Transaction history unavailable; no results verified/);
 assert.match(base,/SyncWorks never initiates payments or withdrawals/);
});

import {verifiedInboxList,verifiedInboxThread,inboxReadError} from "../src/pages/inboxRead.mjs";
test("inbox receipts match the requested account, source, business and thread before rendering",()=>{
 const personal={id:19,scope:"PERSONAL",source_type:"TICKET",customer:{id:1},business:{id:7}};
 const business={...personal,scope:"BUSINESS"};
 assert.deepEqual(verifiedInboxList({scope:"PERSONAL",results:[personal]},"PERSONAL",1,7),[personal]);
 assert.deepEqual(verifiedInboxList({scope:"PERSONAL",results:[]},"PERSONAL",1,7),[]);
 assert.throws(()=>verifiedInboxList({scope:"PERSONAL",results:[personal]},"PERSONAL",2,7),/scope/);
 assert.throws(()=>verifiedInboxList({scope:"PERSONAL",results:[business]},"PERSONAL",1,7),/scope/);
 assert.throws(()=>verifiedInboxList({scope:"PERSONAL",wrong:[]},"PERSONAL",1,7),/scope/);
 assert.equal(verifiedInboxThread(business,"BUSINESS",1,7,19),true);
 assert.equal(verifiedInboxThread(business,"BUSINESS",1,8,19),false);
 assert.equal(verifiedInboxThread(business,"BUSINESS",1,7,20),false);
 assert.match(inboxReadError({name:"HomeReadTimeout"}),/too long/);
});
test("all inbox loading paths keep bounded account-specific reads and no automatic read on opening list",()=>{
 const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const inbox=file("src/pages/InboxPage.jsx"),email=file("src/components/sync/SyncUnifiedInboxCard.jsx"),pm=file("src/pages/PMMessages.jsx");
 assert.doesNotMatch(inbox,/chooseThread\(next\[0\]/);
 for(const page of [inbox,email,pm]){assert.match(page,/boundedHomeRead/);assert.match(page,/expectedAuthToken:token/);assert.match(page,/getToken\(\)===token|token===getToken\(\)/);}
 assert.match(inbox,/verifiedInboxList\(response\?\.data,scope,owner,activeBusinessId\)/);
 assert.match(inbox,/error&&!listVerified/);
 assert.match(email,/Email not verified/);
 assert.match(pm,/messagesVerified/);
 assert.match(pm,/recordsState!=="ready"/);
});

test("mobile PM Messages uses explicit black/champagne palette and all categories without stripped horizontal controls",()=>{
 const page=readFileSync(new URL("../src/pages/PMMessages.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/pages/PMMessagesMobile.css",import.meta.url),"utf8");
 assert.match(page,/const categories = \["ALL", "TENANT", "INVESTOR", "MAINTENANCE", "INTERNAL", "COLLECTIONS"\]/);
 assert.match(page,/aria-label="Filter property conversations" value=\{category\}/);
 assert.match(page,/sw-pm-category-desktop/);
 assert.match(css,/\.sw-pm-category-desktop\{display:none!important\}/);
 assert.match(css,/--sw-unified-panel:#191611!important/);
 assert.match(css,/--sw-classic-selected:#2b2318!important/);
 assert.match(css,/\.sw-pm-message-filters\{display:grid;grid-template-columns/);
 assert.match(page,/read\("\/pm-hub\/workspaces\/current\/",\{\},7000\)/);
 assert.match(page,/read\("\/pm-hub\/messages\/", \{ headers, params, timeout: 15000 \},8000\)/);
 assert.match(page,/"X-PM-Workspace-ID": String\(ws.id\)/);
 assert.match(page,/expectedAuthToken:token/);
 assert.match(page,/role="status" className="sw-pm-message-state/);
});
