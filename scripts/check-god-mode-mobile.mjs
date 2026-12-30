import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");

test("God Mode keeps desktop dashboard and uses founder cockpit on phones", () => {
  const dashboard = read("src/pages/PlatformDashboard.jsx");
  const mobile = read("src/components/platform/PlatformMobileDashboard.jsx");
  const css = read("src/components/platform/PlatformMobileDashboard.css");
  assert.match(dashboard, /<PlatformMobileDashboard activeTab=\{tab\}/);
  assert.match(dashboard, /hidden lg:block"><ModeBar|hidden lg:block">\s*<ModeBar/);
  assert.match(dashboard, /<GodModeCockpit onOpen=\{setTab\}/);
  assert.match(dashboard, /sw-god-detail-drawer/);
  assert.match(dashboard, /tab === "overview" \? <div className="hidden lg:block"><PlatformOverviewTab/);
  assert.match(dashboard, /tab === "pilot_readiness" \? <PilotReadinessPanel/);
  assert.match(dashboard, /tab === "__build_backlog"/);
  assert.match(mobile, /Founder command center/);
  assert.match(mobile, /Platform priorities/);
  assert.match(mobile, /aria-label="God Mode mobile navigation"/);
  assert.match(mobile, /role="dialog" aria-modal="true"/);
  assert.match(mobile, /onClick=\{\(\)=>go\("testers"\)\}/);
  assert.match(mobile, /onClick=\{\(\)=>go\("pilot_readiness"\)\}/);
  assert.match(mobile, /onClick=\{\(\)=>go\("billing"\)\}/);
  assert.match(mobile, /tabs\.map\(item=>/);
  assert.match(css, /safe-area-inset-bottom/);
});

test("Founder phone metrics use real APIs and do not pretend missing data is zero", () => {
  const mobile = read("src/components/platform/PlatformMobileDashboard.jsx");
  assert.match(mobile, /\/platform\/metrics\/summary\/\?days=30/);
  assert.match(mobile, /\/platform\/metrics\/alerts\//);
  assert.match(mobile, /\/platform\/prospects\/metrics\//);
  assert.match(mobile, /\/platform\/pilot-readiness\//);
  assert.match(mobile, /Promise\.allSettled\(requests\)/);
  assert.match(mobile, /"—"/);
  assert.match(mobile, /Alert monitoring is unavailable/);
  assert.doesNotMatch(mobile, /\$128,430|24,892|99\.98%/);
});

test("Global mobile dock does not overlap God Mode mobile dock", () => {
  const nav = read("src/components/navigation/RoleAwareMobileNav.jsx");
  assert.match(nav, /contextualRouteMode\(pathname,location.search,mode,availableModes\)/);
  const ownership=read("src/components/navigation/routeOwnership.mjs");assert.ok(ownership.includes("|platform)")&&ownership.includes('path==="/god-mode"'));
});

test("Founder root route renders the live cockpit rather than legacy operations", () => {
  const route = read("src/components/PlatformRoute.jsx");
  const dashboard = read("src/pages/PlatformDashboard.jsx");
  const scene = read("src/pages/GodModeScene.css");
  assert.match(route, /<GlobalModeBar \/>\{children\}/);
  assert.doesNotMatch(route, /GodModeCompanyOperations/);
  assert.match(dashboard, /<GodModeCockpit onOpen=\{setTab\}/);
  assert.match(scene, /godmodebackground\.png/);
});

test("God Mode is the single founder menu destination, preserving live user controls", () => {
  const menu = read("src/components/navigation/GlobalModeBar.jsx");
  const dashboard = read("src/pages/PlatformDashboard.jsx");
  const cockpit = read("src/components/platform/GodModeCockpit.jsx");
  const scene = read("src/pages/GodModeScene.css");
  assert.doesNotMatch(menu, /Legacy Admin Dashboard/);
  assert.match(menu, /PLATFORM: \{ label: "God Mode", to: "\/platform" \}/);
  assert.match(dashboard, /<GodModeLiveUsers \/>/);
  assert.match(dashboard, /<UsersManager \/>/);
  assert.match(cockpit, /sw-god-mobile-department-switch/);
  assert.match(cockpit, /Promise\.allSettled/);
  assert.match(scene, /sw-god-mobile-departments/);
  assert.match(scene, /height:100dvh/);
});

test("Founder rail uses Sydney without obstructive commerce button", () => {
  const cockpit=read("src/components/platform/GodModeCockpit.jsx");
  const commerce=read("src/components/platform/PlatformCommerceDock.jsx");
  const platform=read("src/pages/PlatformDashboard.jsx");
  const launcher=read("src/components/sync/SyncAssistantLauncher.jsx");
  assert.match(cockpit, /const openSydney = \(\) => onOpen\("operations_desk"\)/);
  assert.match(cockpit, /sw-god-victoria-dock/);
  assert.match(cockpit, /sw-god-mobile-victoria/);
  assert.match(cockpit, /syncworks:commerce-kpis-open/);
  assert.match(commerce, /addEventListener\("syncworks:commerce-kpis-open"/);
  assert.doesNotMatch(commerce, /fixed bottom-5 right-5/);
  assert.match(platform, /<PlatformCommerceDock \/>/);
  assert.match(launcher, /location\.pathname !== "\/platform"/);
});

test("Founder Operations Desk assigns support handoffs only through confirmed backlog creation", () => {
  const desk=read("src/components/platform/FounderOperationsDesk.jsx");
  const dashboard=read("src/pages/PlatformDashboard.jsx");
  const cockpit=read("src/components/platform/GodModeCockpit.jsx");
  assert.match(dashboard, /operations_desk/);
  assert.match(dashboard, /<FounderOperationsDesk onOpen=\{setTab\}/);
  assert.match(cockpit, /Assign Work/);
  assert.match(desk, /\/platform\/support\/requests\/\?status=OPEN/);
  assert.match(desk, /backlog_action:"create"/);
  assert.match(desk, /Confirm backlog handoff/);
  assert.match(desk, /sendSyncAiMessage/);
  assert.match(desk, /sw-god-opsdesk-chat-compose/);
  assert.doesNotMatch(desk, /backlog_action:"run"/);
});

test("Founder portrait opens Operations Desk with a Sydney briefing action", () => {
  const cockpit=read("src/components/platform/GodModeCockpit.jsx");
  const desk=read("src/components/platform/FounderOperationsDesk.jsx");
  assert.match(cockpit, /aria-label="Open Sydney Chief of Staff Operations Desk"/);
  assert.match(cockpit, /sw-god-mobile-victoria/);
  assert.match(desk, /Speak with Sydney/);
  assert.match(desk, /sendSyncAiMessage/);
});

import { godModePhoneBounds } from "../src/components/platform/godModePhoneBounds.mjs";
import { phoneAlertSurface } from "../src/components/navigation/phoneAlertSurface.mjs";

test("phone founder viewport honors measured chrome at synthetic 375 and 390 geometries",()=>{
  for(const [width,height,headerBottom,dockTop] of [[375,667,115,595],[390,844,115,747],[390,844,103,753]]){
    const b=godModePhoneBounds(height,headerBottom,dockTop);
    assert.equal(b.top,headerBottom,width);
    assert.equal(height-b.bottom,dockTop,width);
    assert.ok(height-b.bottom-b.top>0,width);
  }
  assert.deepEqual(godModePhoneBounds(844,undefined,undefined),{top:null,bottom:null});
  const scene=read("src/pages/GodModeScene.css"), dashboard=read("src/pages/PlatformDashboard.jsx");
  assert.match(dashboard,/getBoundingClientRect\(\)\.bottom/);
  assert.match(dashboard,/getBoundingClientRect\(\)\.top/);
  assert.match(dashboard,/ResizeObserver/);
  assert.match(scene,/position:fixed; inset:var\(--god-top\) 0 var\(--god-bottom\)/);
  assert.match(scene,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(scene,/sw-god-scene::before,\.sw-god-scene::after,\.sw-god-scene-ambient \{display:none!important;\}/);
});

test("founder phone routes use one safe header notification and keep pilot logo/action",()=>{
  for(const path of ["/platform","/platform/support","/platform/business-assist","/platform/business-tech-board"]){
    assert.deepEqual(phoneAlertSurface(path),{header:true,sync:true});
  }
  assert.deepEqual(phoneAlertSurface("/platform/nonexistent"),{header:false,sync:false});
  const header=read("src/components/navigation/GlobalModeBar.jsx"), mobile=read("src/components/platform/PlatformMobileDashboard.jsx");
  assert.match(header,/data-platform-mobile-chrome/);
  assert.match(mobile,/aria-label="Open Pilot Readiness"/);
  assert.match(mobile,/src="\/brands\/syncworks new logo.jpg"/);
});

test("founder Communications defaults to no selected targets, deduplicates and trusts exact server preview",async()=>{
 const {initialAudience,toggleTarget,composerPayload,audienceKey,directoryReceipt,previewReceipt}=await import("../src/components/platform/founderAudience.mjs");
 assert.deepEqual(initialAudience("?tab=broadcasts"),{audience:"USERS",selection:"SELECTED",ids:[]});
 assert.deepEqual(initialAudience("?audience=BUSINESSES&target=22"),{audience:"BUSINESSES",selection:"SELECTED",ids:[22]});
 assert.deepEqual(initialAudience("?audience=invalid&target=-1"),{audience:"USERS",selection:"SELECTED",ids:[]});
 assert.deepEqual(toggleTarget([1,2],2),[1]);
 assert.deepEqual(toggleTarget([1],2),[1,2]);
 const data=composerPayload("BUSINESSES","SELECTED",[22,11,22]," Hello "," Message ");
 assert.deepEqual(data.ids,[11,22]);
 assert.equal(data.purpose,"OPERATIONAL");
 assert.deepEqual(composerPayload("USERS","ALL",[11,22],"Hello","Message").ids,[]);
 const preview={sent:false,channel:"INTERNAL_INBOX",preview_token:"server-preview",recipient_count:1,target_count:3,excluded_count:1,duplicate_owner_count:1,recipient_sample:[{id:7,email:"owner@example.test"}],excluded_sample:[{id:4,reason:"Inactive"}]};
 assert.equal(previewReceipt(preview,audienceKey(data)).key,audienceKey(data));
 assert.equal(previewReceipt({...preview,recipient_count:2},audienceKey(data)),null);
 assert.equal(previewReceipt({...preview,sent:true},audienceKey(data)),null);
 assert.equal(directoryReceipt({audience:"USERS",page:1,total:3,count:2,results:[{id:1,eligible:true}]},"USERS",1).count,2);
 assert.equal(directoryReceipt({audience:"BUSINESSES",page:1,total:3,count:2,results:[]},"USERS",1),null);
});
test("actual GodMode user/business directories enter the explicit reviewed internal inbox composer",()=>{
 const page=read("src/pages/PlatformDashboard.jsx"), composer=read("src/components/platform/BroadcastsManager.jsx"), users=read("src/components/platform/UsersManager.jsx"), businesses=read("src/components/platform/BusinessesManager.jsx"), directory=read("src/components/platform/useFounderAudience.js"), route=read("src/components/PlatformRoute.jsx");
 assert.match(page,/tab === "broadcasts" \? <BroadcastsManager/);
 assert.match(users,/audience=USERS&target=/);
 assert.match(businesses,/audience=BUSINESSES&target=/);
 assert.doesNotMatch(businesses,/\/message-owner\//);
 assert.match(directory,/\/platform\/broadcasts\/audience\//);
 assert.match(directory,/controller\.abort\(\)/);
 assert.match(composer,/operation:"PREVIEW"/);
 assert.match(composer,/if\(!currentPreview\|\|!confirmed\|\|!currentPreview\.recipient_count\|\|busy\)return/);
 assert.match(composer,/operation:"SEND",confirm:true,preview_token:currentPreview\.preview_token/);
 assert.match(composer,/preview\?\.key===key/);
 assert.match(composer,/onClick=\{send\}/);
 assert.doesNotMatch(composer,/useEffect\(/);
 assert.match(route,/if \(!isGodMode\) return <Navigate/);
});

test("Business settings read actual review status and require explicit owner review request",()=>{
 const settings=read("src/pages/SboSettings.jsx"), status=read("src/components/business/BusinessVerificationStatus.jsx"), manager=read("src/components/platform/BusinessesManager.jsx"), directory=read("src/components/platform/FounderAudienceDirectory.jsx");
 assert.match(settings,/<BusinessVerificationStatus key=\{resolvedBusinessId\} businessId=\{resolvedBusinessId\}/);
 assert.match(status,/api\.get\(\x60\/identity\/businesses\/\$\{businessId\}\/trust\//);
 assert.match(status,/reply\?\.can_submit_review/);
 assert.match(status,/api\.patch\(\x60\/identity\/businesses\/\$\{businessId\}\/trust\/\x60,\{action:"SUBMIT"\}/);
 assert.match(status,/onClick=\{submit\}/);
 assert.match(status,/Manual review complete/);
 assert.match(manager,/!row\.manual_review_ready/);
 assert.match(directory,/business_email_review_method==="MANUAL_REVIEW"\?"Manually reviewed"/);
});

test("founder directories explicitly review a single outreach classification before enabling operational messages",()=>{
 const directory=read("src/components/platform/FounderAudienceDirectory.jsx"), businesses=read("src/components/platform/BusinessesManager.jsx"), composer=read("src/components/platform/BroadcastsManager.jsx");
 assert.ok(directory.includes('/platform/broadcasts/classification/"+audience+"/"+row.id'));
 assert.match(directory,/expected_classification:row.classification/);
 assert.match(directory,/expected_revision:row.classification_revision/);
 assert.match(directory,/confirm:true/);
 assert.match(directory,/!confirmed\|\|note.trim\(\).length<15/);
 assert.match(directory,/onSaved=\{directory.refresh\}/);
 assert.match(businesses,/ClassificationReview row=\{row\} audience="BUSINESSES"/);
 assert.match(composer,/Marketing is not enabled/);
});

test("desktop God Mode black/champagne is scoped to its founder route and preserves semantic status styling",()=>{
 const scene=read("src/pages/GodModeScene.css"),entry=read("src/pages/PlatformDirectEntry.jsx"),dashboard=read("src/pages/PlatformDashboard.jsx");
 const desktop=scene.slice(scene.indexOf("/* Desktop founder console matches"));
 assert.match(entry,/<PlatformRoute>[\s\S]*?data-sw-platform-root="true"/);
 assert.match(desktop,/@media\(min-width:1024px\)/);
 assert.match(desktop,/\[data-sw-platform-root=true\] \.sw-god-scene\{[^}]+background:#000!important/);
 assert.match(desktop,/sw-god-scene-ambient\{display:none!important\}/);
 assert.match(desktop,/sw-god-detail-drawer\{background:#090909!important/);
 assert.doesNotMatch(desktop,/sw-god-opsdesk-success|sw-god-opsdesk-error|bg-emerald-|bg-green-|bg-rose-|bg-red-|filter:invert/);
 assert.match(dashboard,/setTab\("overview"\)/);assert.match(dashboard,/aria-label="Close panel"/);assert.match(dashboard,/<BroadcastsManager/);
});

test("Founder commercial workspace review distinguishes proposed prices from verified collections",()=>{
 const panel=read("src/components/platform/FounderCommercialReview.jsx"),manager=read("src/components/platform/BusinessesManager.jsx");
 assert.match(manager,/FounderCommercialReview businessId=\{row.id\}/);
 assert.match(panel,/isPlatformAdmin!==true\|\|!isFounderPilot\(user\)/);
 assert.match(panel,/Verified current plan/);
 assert.match(panel,/Eligible platform fees accrued/);
 assert.match(panel,/Invoiced \/ outstanding platform fees/);
 assert.match(panel,/Actually collected by SyncWorks \(provider receipt\)/);
 assert.match(panel,/Projected next invoice/);
 assert.match(panel,/Projection as of/);
 assert.match(panel,/No verified timestamp/);
 assert.match(panel,/Refund \/ adjustment reconciliation/);
 assert.match(panel,/autopay consent/);
 assert.match(panel,/Missing figures are not zero/);
 assert.doesNotMatch(panel,/api\.(get|post|patch|delete)|customer_email|customer_phone|new Date\(/);
});
