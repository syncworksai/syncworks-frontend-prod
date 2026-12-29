import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildTaskViews, localTaskDay, taskDate, taskDateLabel, TASK_VIEWS } from "../src/pages/taskViews.mjs";
import { taskFromEvent, createPersonalTask, updatePersonalTask } from "../src/api/personalTaskRecords.js";

const today="2026-12-23";
const task=(id,metadata={},flags={})=>({id,title:id,raw:{metadata},...flags});
const ids=rows=>rows.map(x=>x.id);
const source=readFileSync(new URL("../src/pages/CustomerTasks.jsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../src/pages/CustomerTasksMobileV34.css",import.meta.url),"utf8");

test("five views retain every active, completed and archived record exactly once in canonical buckets",()=>{
  const rows=[
    task("overdue",{due_date:"2026-12-22"}),
    task("today",{due_date:today}),
    task("future",{due_date:"2026-12-24"}),
    task("undated",{task_unscheduled:true},{raw:{metadata:{task_unscheduled:true},start_at:"2026-12-23T12:00:00"}}),
    task("completed",{due_date:today},{done:true}),
    task("archive-done",{due_date:today},{done:true,archived:true}),
    task("archive-open",{due_date:today},{archived:true}),
  ];
  const original=structuredClone(rows);
  const views=buildTaskViews(rows,today);
  assert.deepEqual(ids(views.today),["overdue","today"]);
  assert.deepEqual(ids(views.upcoming),["future"]);
  assert.deepEqual(ids(views.active),["overdue","today","future","undated"]);
  assert.deepEqual(ids(views.completed),["completed"]);
  assert.deepEqual(ids(views.archive),["archive-done","archive-open"]);
  assert.deepEqual(rows,original);
  assert.equal(new Set([...views.active,...views.completed,...views.archive]).size,rows.length);
});
test("date-only input is not shifted by UTC and invalid dates stay in Open",()=>{
  assert.equal(localTaskDay("2026-12-23"),today);
  assert.equal(localTaskDay("2026-02-30"),"");
  assert.equal(localTaskDay("invalid"),"");
  const record=task("bad",{due_date:"2026-02-30"});
  const views=buildTaskViews([record],today);
  assert.deepEqual(ids(views.active),["bad"]);
  assert.deepEqual(views.today,[]);
  assert.deepEqual(views.upcoming,[]);
});
test("unscheduled event placeholders do not make a task due today",()=>{
  const record=taskFromEvent({id:4,title:"Undated task",status:"ACTIVE",start_at:"2026-12-23T16:00:00",metadata:{entity_type:"TASK",task_status:"OPEN",task_unscheduled:true}});
  assert.equal(taskDate(record).day,"");
  assert.equal(taskDateLabel(record,today),"No date set");
  assert.deepEqual(ids(buildTaskViews([record],today).active),["remote:4"]);
});
test("explicit scheduled task uses its real calendar date, explicit due date takes precedence",()=>{
  const base={id:"planned",title:"Planned",raw:{metadata:{task_unscheduled:false},start_at:"2026-12-24T12:00:00"}};
  assert.equal(taskDate(base).kind,"Scheduled");
  assert.deepEqual(ids(buildTaskViews([base],today).upcoming),["planned"]);
  const due={...base,raw:{...base.raw,metadata:{task_unscheduled:false,due_date:"2026-12-22"}}};
  assert.equal(taskDate(due).kind,"Due");
  assert.match(taskDateLabel(due,today),/^Overdue /);
  assert.deepEqual(ids(buildTaskViews([due],today).today),["planned"]);
});
test("no implied date from a legacy calendar start unless scheduling is explicit",()=>{
  const item={id:"legacy",title:"Legacy",raw:{metadata:{},start_at:"2026-12-23T12:00:00"}};
  assert.equal(taskDate(item).day,"");
  assert.equal(taskDate({...item,raw:{...item.raw,metadata:{fixed:true,task_unscheduled:true}}}).day,"");
});
test("the actual record adapter preserves metadata across completion, archive and restore views",async()=>{
  let saved;
  const api={post:async(path,body)=>{assert.equal(path,"/personal-calendar/events/");saved={...structuredClone(body),id:12,status:"ACTIVE"};return {data:structuredClone(saved)};},
    patch:async(path,body)=>{assert.equal(path,"/personal-calendar/events/12/");saved={...saved,...structuredClone(body)};return {data:structuredClone(saved)};}};
  let row=await createPersonalTask(api,{title:"Synthetic task",priority:"HIGH"});
  saved.metadata.planning_area="Finance";
  saved.metadata.due_date=today;
  row=taskFromEvent(saved);
  assert.deepEqual(ids(buildTaskViews([row],today).today),["remote:12"]);
  row=await updatePersonalTask(api,row,{done:true,archived:false});
  assert.deepEqual(ids(buildTaskViews([row],today).completed),["remote:12"]);
  row=await updatePersonalTask(api,row,{archived:true,done:true});
  assert.deepEqual(ids(buildTaskViews([row],today).archive),["remote:12"]);
  row=await updatePersonalTask(api,row,{archived:false,done:false});
  assert.deepEqual(ids(buildTaskViews([row],today).today),["remote:12"]);
  assert.equal(row.raw.metadata.planning_area,"Finance");
  assert.equal(row.raw.metadata.task_priority,"HIGH");
  assert.equal(row.remoteId,12);
});
test("all required tabs, filters, pagination and details use the existing Tasks route and callbacks",()=>{
  assert.deepEqual(TASK_VIEWS.map(view=>view.id),["today","upcoming","active","completed","archive"]);
  assert.match(source,/TASK_VIEWS\.map/);
  assert.match(source,/buildTaskViews\(allTasks,today\)/);
  assert.match(source,/aria-label="Search tasks"/);
  assert.match(source,/aria-label="Filter tasks by priority"/);
  assert.match(source,/aria-label="Filter tasks by category"/);
  assert.match(source,/aria-label="Previous page"/);
  assert.match(source,/aria-label="Next page"/);
  assert.match(source,/dialog\.showModal\(\)/);
  assert.match(source,/onClose=\{onClose\}/);
  assert.match(source,/toggle=\{toggle\} beginEdit=\{beginEdit\} archiveTask=\{archiveTask\} restoreTask=\{restoreTask\} remove=\{confirmRemove\}/);
  assert.match(source,/nav\(\x60\/sync\?return=\$\{encodeURIComponent\("\/customer\/tasks"\)\}/);
});
test("archive deletion is explicit and local-service code unchanged in the page contract",()=>{
  assert.match(source,/!item\?\.archived\|\|!window\.confirm\(/);
  assert.match(source,/await createPersonalTask\(api,/);
  assert.match(source,/await updatePersonalTask\(api,remote,changes\)/);
  assert.match(source,/await api\.delete\(\x60\/personal-calendar\/events\/\$\{task\.remoteId\}\//);
  assert.match(source,/localStorage\.setItem\(key, JSON\.stringify\(tasks\)\)/);
});
test("CSS keeps Tasks scoped, uses inherited Classic/glass tokens and reserves space at the actual shell",()=>{
  assert.match(css,/--task-surface: var\(--cl-work, var\(--sw-lobby-glass/);
  assert.match(css,/\.sw-todo-anchored\s*\{[^}]*max-width: 1100px/s);
  assert.match(css,/\.sw-todo-shell-main \{ padding-bottom: calc\(108px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(css,/body:has\(\.sw-todo-anchored\) nav\.sw-role-mobile-nav/);
  assert.match(css,/grid-template-columns: repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(css,/\.sw-todo-compact-button,\.sw-todo-button,\.sw-todo-action,\.sw-todo-overflow,\.sw-todo-check,\.sw-todo-filter-clear \{ min-height: 44px; \}/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});

import {isCustomerPhoneViewport} from "../src/components/customer/customerMobileLayout.mjs";
import {usesUniversalWorkspaceStyle} from "../src/components/shell/routePolicy.mjs";
import {isDesktopOfficeView} from "../src/components/customer/desktopHomeView.mjs";

const readDesktopPersonal=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const desktopPersonalCss=readDesktopPersonal("src/styles/DesktopPersonalPages.css");
test("desktop Personal palette uses the existing route, viewport and appearance gate; independent screens do not inherit it",()=>{
  assert.match(source,/import "\.\.\/styles\/DesktopPersonalPages\.css"/);
  assert.match(readDesktopPersonal("src/main.jsx"),/desktopApp=isWork&&!phoneMode&&!desktopOffice/);
  assert.match(readDesktopPersonal("src/main.jsx"),/swDesktopWorkspace=appearance==="light"\?"light":"glass"/);
  for(const [w,h] of [[768,1024],[1024,768],[1366,768],[1920,1080]]) assert.equal(isCustomerPhoneViewport(w,h,false,false),false);
  for(const [w,h] of [[390,844],[428,926],[767,1024]]) assert.equal(isCustomerPhoneViewport(w,h,true,true),true);
  assert.equal(isCustomerPhoneViewport(820,1180,false,true),true);
  for(const path of ["/customer/tasks","/customer/tickets","/customer/new-request","/calendar","/customer/inbox","/inbox","/profile","/customer/settings","/settings","/learn","/support","/customer/finance","/customer/projects","/customer/appointments","/customer/invoices","/connect","/connect/sports","/connect/softball","/customer/discover","/customer/weather","/customer/traffic","/customer/rolodex","/customer/my-qr","/customer/plans","/customer/store","/sync","/sync/history","/customer/day-trading-futures"]) {
    assert.equal(usesUniversalWorkspaceStyle(path),true,path);
    assert.equal(isDesktopOfficeView(path,"?view=office"),false,path);
  }
  assert.equal(isDesktopOfficeView("/customer","?view=office"),true);
  for(const path of ["/customer/health","/customer/games","/customer/games/table","/connect/groups/1/sports/games/2","/customer/forge","/platform","/register"]) assert.equal(usesUniversalWorkspaceStyle(path),false,path);
  assert.match(desktopPersonalCss,/@media\(min-width:768px\)/);
  assert.match(desktopPersonalCss,/@media\(min-width:1024px\)/);
  assert.match(desktopPersonalCss,/body\[data-sw-desktop-workspace="glass"\]/);
  assert.doesNotMatch(desktopPersonalCss,/body\s*\{|html\s*\{|display:\s*none|visibility:\s*hidden|filter:\s*grayscale/);
  assert.doesNotMatch(desktopPersonalCss,/\.sw-desktop-home|\.sw-business-shell-photo|\.sw-cal-event--|\.sg-result|\.sw-property-portal|\.sw-sbo-/);
});
test("desktop Personal route selectors point to real page roots and preserve semantic status and independent controls",()=>{
  const roots=[
    ["src/pages/CustomerTasks.jsx","sw-todo-workspace"],
    ["src/pages/CustomerTickets.jsx","data-simple-requests-page"],
    ["src/pages/CustomerNewRequest.jsx","sw-new-request-page"],
    ["src/pages/CalendarPageV3.jsx","sw-calendar-page"],
    ["src/components/CalendarConnectionsDrawer.jsx","data-personal-calendar-connections"],
    ["src/pages/InboxPage.jsx","data-sw-inbox-scope"],
    ["src/pages/IdentitySettings.jsx","data-identity-theme"],
    ["src/pages/CustomerSettings.jsx","data-simple-customer-settings"],
    ["src/pages/SettingsHub.jsx","data-simple-settings-hub"],
    ["src/pages/LearningCenter.jsx","data-personal-desktop-help"],
    ["src/pages/Support.jsx","data-classic-utility"],
    ["src/pages/CustomerFinanceBase.jsx","sw-finance-page"],
    ["src/pages/CustomerHealth.jsx","data-classic-health-theme"],
    ["src/pages/SportsHub.jsx","data-simple-sports-hub"],
    ["src/pages/Connect.jsx","data-simple-connect"],
    ["src/pages/SoftballGroups.jsx","sg-page"],
    ["src/pages/CustomerProjects.jsx","data-projects-scope"],
    ["src/pages/CustomerAppointments.jsx","data-simple-customer-transactions"],
    ["src/pages/CustomerInvoices.jsx","data-simple-customer-transactions"],
    ["src/pages/CustomerBusinessCards.jsx","sw-rolodex-page"],
    ["src/pages/CustomerGamesHome.jsx","data-simple-games-hub"],
    ["src/pages/CustomerGamesLibrary.jsx","games-library"],
    ["src/pages/DayTradingFutures.jsx","data-personal-desktop-trading"],
    ["src/pages/SyncAssistant.jsx","sw-sync-home"]
  ];
  for(const [path,marker] of roots) {
    assert.ok(readDesktopPersonal(path).includes(marker),path+" missing real DOM root");
    assert.ok(desktopPersonalCss.includes(marker),path+" missing desktop target");
  }
  assert.match(readDesktopPersonal("src/pages/InboxPage.jsx"),/data-sw-inbox-scope=\{scope\}/);
  assert.match(desktopPersonalCss,/\.sw-inbox-shell\[data-sw-inbox-scope="PERSONAL"\]/);
  assert.doesNotMatch(desktopPersonalCss,/data-sw-inbox-scope="BUSINESS"/);
  assert.match(readDesktopPersonal("src/pages/CustomerProjects.jsx"),/data-projects-scope=\{businessScope\?"BUSINESS":"PERSONAL"\}/);
  assert.match(desktopPersonalCss,/\.sw-projects-root\[data-projects-scope="PERSONAL"\]/);
  assert.match(desktopPersonalCss,/:not\(\[data-classic-health-theme="light"\]\):not\(\[data-syncfit-mobile-canvas="true"\]\)/);
  assert.match(desktopPersonalCss,/data-workspace-panel="apps"/);
  assert.match(desktopPersonalCss,/--cal-image:none!important/);
  assert.match(desktopPersonalCss,/--nr-photo:none!important/);
  assert.match(desktopPersonalCss,/color-scheme:dark/);
  for(const color of ["emerald","green","rose","red","amber","yellow","orange"]) assert.ok(desktopPersonalCss.includes(':not([class*="bg-'+color+'-"])'),color);
  assert.match(desktopPersonalCss,/:focus-visible\{outline:2px solid #dfc18d/);
  assert.match(desktopPersonalCss,/overflow-y:auto;overscroll-behavior:contain/);
});

const specialtyCss=readDesktopPersonal("src/styles/DesktopSpecialtyPages.css");
test("desktop Specialty palette has guarded real route roots, independent screens, and no layout or behavior changes",()=>{
 assert.match(source,/import "\.\.\/styles\/DesktopSpecialtyPages\.css"/);
 assert.match(specialtyCss,/@media \(min-width:768px\)/);
 for(const [w,h,touch,coarse] of [[390,844,true,true],[428,926,true,true],[767,1024,false,false],[820,1180,false,true]]) assert.equal(isCustomerPhoneViewport(w,h,touch,coarse),true);
 for(const path of ["/sync/assist","/sync/assist/employees","/sync/assist/assignments","/sync/assist/employee/1","/sync/assist/communications","/sync/assist/growth","/sync/assist/daily","/sync/assist/chief","/sync/assist/email","/sync/voice","/customer/executive-closet","/connect/groups/1/sports","/connect/sports/commissioner"]) assert.equal(usesUniversalWorkspaceStyle(path),true,path);
 for(const path of ["/connect/groups/1/sports/games/2","/customer/forge","/customer/games"]) assert.equal(usesUniversalWorkspaceStyle(path),false,path);
 for(const [file,marker] of [
 ["SyncAssistPilot","assist-work"],["AIEmployeeMarketplace","sw-ai-team-manager"],["AIAssignments","sw-assist-assignments"],["SyncAssistEmployeeDashboard","assistant-employee"],["SyncAssistCommunications","sw-comms-page"],["SyncAssistGrowth","assistant-growth"],["SyncAssistDaily","sw-daily-page"],["SyncAssistChiefOfStaff","sw-chief-page"],["SyncAssistEmail","sw-mail-page"],["SyncVoiceDemo","sync-voice"],["SportsTeamDashboard","sports-team"],["SportsTeamManagerDashboard","sports-manager"],["SportsPlayerDashboard","sports-player"],["SportsCommissionerDashboard","sports-commissioner"],["SoftballGameDayAdvanced","sports-gamebook"],["CustomerForge","forge3-workspace"],["CustomerExecutiveCloset","data-room-theme"]]){
   assert.ok(readDesktopPersonal("src/pages/"+file+".jsx").includes(marker),file);
   assert.ok(specialtyCss.includes(marker),marker);
 }
 assert.match(specialtyCss,/body\[data-sw-desktop-workspace="glass"\]/);
 assert.match(specialtyCss,/:not\(\[data-assist-theme="light"\]\)/);
 assert.match(specialtyCss,/:not\(\.sw-chief-light\)/);
 assert.match(specialtyCss,/:not\(\[data-phone-menu="true"\]\):not\(\[data-menu-theme="light"\]\)/);
 assert.match(specialtyCss,/\[data-room-scene="executive"\]\[data-room-theme="dark"\]/);
 assert.match(specialtyCss,/\[data-desktop-specialty="sports-gamebook"\] \[data-desktop-scorebook-panel="true"\]/);
 assert.match(readDesktopPersonal("src/pages/SoftballGameDayAdvanced.jsx"),/data-desktop-scorebook-panel="true"/);
 for(const color of ["green","emerald","rose","red","amber","yellow"]) assert.ok(specialtyCss.includes(':not([class*="border-'+color+'-"])'),color);
 assert.doesNotMatch(specialtyCss,/display\s*:\s*none|visibility\s*:\s*hidden|\.closet-room-(?:architecture|floor|light|cabinetry)|\.forge3-(?:orb|listen-room)|canvas\s*\{|\.sw-health|\.sw-business/);
});
