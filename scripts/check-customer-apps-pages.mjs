import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeSydneyReply} from "../src/components/customer/sydneyQuickChatPresentation.mjs";
import {quickTaskIntent} from "../src/components/customer/sydneyQuickTaskIntent.mjs";
import {mergeHomeSnapshotSlices,readHomeSnapshotSlices,HOME_SNAPSHOT_LAST_KNOWN_MS} from "../src/api/homeSnapshotCache.mjs";
import {isCustomerPhoneViewport,APPROVED_PERSONAL_DOCK,homeGreeting,SIMPLE_CUSTOMER_TABS,simpleCustomerTabs,matchesMobileApp,quickUpdateLabel,todayCalendarSnapshot,verifiedSydneyAccess,simpleCustomerModule,mobileAppsBounds,mobileAppTone} from "../src/components/customer/customerMobileLayout.mjs";
const ui=readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8");
const css=readFileSync("src/components/customer/CustomerAppsPaged.css","utf8");
test("Apps panel uses pages rather than unbounded list or document scrolling",()=>{
 assert.match(ui,/const appsPerPage=narrowApps\?6:9/);
 assert.match(ui,/apps\.slice\(currentAppsPage\*appsPerPage/);
 assert.match(ui,/Page \{currentAppsPage\+1\} of \{appsPages\}/);
 assert.match(ui,/setAppsPage\(0\)/);
 assert.match(css,/overflow:hidden!important/);
 assert.match(css,/grid-template-rows:repeat\(3/);
});
test("Apps inherits shared photographic glass styling without changing legacy",()=>{
 assert.match(ui,/data-workspace-panel=\{panel\}/);
 assert.match(css,/:not\(\[data-office-drawer-theme="legacy"\]\)/);
 assert.match(css,/background-image:linear-gradient\(135deg,color-mix/);
 assert.match(css,/var\(--office-drawer-photo\)!important/);
 assert.match(css,/backdrop-filter:blur\(20px\) saturate\(125%\)/);
 assert.doesNotMatch(css,/background:#0b0e14!important/);
 const shared=readFileSync("src/components/customer/OfficeDrawersV21.css","utf8");
 assert.match(shared,/data-office-drawer-theme="modern"/);
 assert.match(shared,/modern-dark\.webp/);
 assert.match(shared,/--office-drawer-tile:rgba/);
});
test("Complete Apps catalog includes SYNCFIT and retains private gates",()=>{
 assert.match(ui,/OFFICE_CATEGORIES\.flatMap\(category => category\.items\)/);
 assert.match(ui,/new Map\(/);
 assert.match(ui,/panel === "apps" \? completeApps/);
 assert.match(ui,/\["SYNCFIT", "\/customer\/health", Heart\]/);
 assert.match(ui,/dayTradingEnabled \|\| name !== "Day Trade"/);
 assert.match(ui,/forgeEnabled && \(panel === "apps" \|\| panel === "personal"\)/);
});
test("Other workspace views and dedicated games routes are preserved",()=>{
 assert.match(ui,/panel==="apps"\?apps\.slice/);
 assert.match(ui,/visibleApps=panel==="apps"/);
 assert.match(ui,/\["Games","\/customer\/games"/);
 assert.match(ui,/\["The Forge", "\/customer\/forge"/);
});

test("phone Home retains desktop route, compact controls, and truthful rules-based snapshots",()=>{
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 const mobile=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 const nav=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");
 const app=readFileSync("src/App.jsx","utf8");
 const style=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8");
 for(const [width,height,ua,coarse] of [[320,568,true,true],[390,844,true,true],[430,932,true,true],[820,1180,false,true]])assert.equal(isCustomerPhoneViewport(width,height,ua,coarse),true);
 assert.equal(isCustomerPhoneViewport(1363,936,false,false),false);
 assert.equal(isCustomerPhoneViewport(1024,768,false,false),false);
 assert.deepEqual(SIMPLE_CUSTOMER_TABS,["home","concierge","apps"]);
 assert.match(app,/path="\/customer" element=\{<ProtectedRoute><CustomerDashboard/);
 assert.match(responsive,/if \(!phoneMode\) \{[\s\S]*?<CustomerDashboard workspaceTheme=/);
 assert.match(responsive,/data-customer-mobile-home="true"/);
 assert.match(responsive,/victoriaPrompt:text/);
 assert.doesNotMatch(mobile,/sw-simple-need|sw-simple-ask|sw-simple-app-search|sw-simple-more/);
 for(const route of ["/customer/tasks","/calendar","/customer/tickets","/connect"])assert.ok(mobile.includes(route));
 assert.ok(HOME_CARD_CHOICES.some(row=>row.route==="/customer/health"));assert.ok(HOME_CARD_CHOICES.some(row=>row.route==="/customer/finance"));
 assert.doesNotMatch(mobile,/label:"Sydney",detail:"Talk to Sydney"/);
 assert.doesNotMatch(mobile,/aria-label="Settings"/);
 const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");
 assert.ok(header.includes('const showHomeAttentionSlot=phoneMode&&/^\\/customer\\/?$/.test(location.pathname)'));
 assert.ok(header.indexOf('data-home-attention-slot="true"')<header.indexOf('aria-label="Open SyncWorks app navigation" aria-expanded'));
 assert.match(header,/phoneMode\?"\/customer\/settings":"\/settings"/);
 assert.match(mobile,/createPortal\(attentionButton,headerAttentionSlot\)/);
 assert.match(mobile,/!headerAttentionSlot&&attentionButton/);
 assert.equal((mobile.match(/aria-label="Review alerts and updates"/g)||[]).length,1);
 assert.match(style,/\.sw-home-attention-slot:empty\{display:none\}/);
 assert.match(mobile,/sydneyLauncherVisible&&<div className="sw-simple-sydney-footer"/);
 assert.match(mobile,/if\(!sydneyLauncherVisible\|\|!owner\|\|!session/);assert.match(mobile,/onClick=\{openSydneyQuick\}/);
 assert.match(style,/\.sw-simple-mobile-home>\.sw-simple-home-content\{flex:1 1 auto;min-height:0/);
 assert.match(style,/\.sw-simple-sydney-footer\{display:flex;flex:none/);
 assert.match(ui,/\["Sydney plans","\/upgrade\?product=assistant"/);
 assert.match(nav,/if\(id==="brief"\)/);assert.match(mobile,/sw:home-brief-open/);
 assert.match(mobile,/aria-label="Quick Updates"/);
 assert.match(nav,/navigate\("\/customer\?concierge=1"\)/);
 assert.match(nav,/sw-simple-concierge-mark" src="\/brands\/syncworks-metallic-s-desktop\.webp"/);
 assert.match(style,/grid-auto-rows:minmax\(6rem,1fr\)/);
 assert.match(style,/\.sw-simple-calendar-snapshot/);
 assert.match(mobile,/todayCalendarSnapshot\(calendarEvents,now,snapshotStatus\.calendar\)/);
 assert.match(mobile,/Today.s calendar/);
 assert.match(responsive,/calendarEvents=\{\["ready","stale"\]\.includes\(snapshotStatus.calendar\)\?calendarEvents:\[\]\}/);
 assert.match(style,/min-height:6rem/);
 assert.match(style,/--simple-glass:linear-gradient/);
 assert.match(style,/background:var\(--simple-glass\)!important/);
 assert.match(style,/white-space:normal;overflow-wrap:anywhere/);
 assert.match(ui,/\["Office","\/customer\?workspace=office"/);
 assert.match(ui,/sw:mobile-ai-team-open/);
 assert.match(nav,/simpleNav\s*\?/);
 assert.match(nav,/data-simple-customer-nav="true"/);
 assert.match(nav,/unreadProof\?\.owner===owner&&unreadProof\?\.scope==="PERSONAL"/);
 assert.match(responsive,/snapshotProof\.owner===snapshotOwner/);
 assert.match(nav,/!simpleHome && !personalPilot/);
 assert.match(style,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(style,/inset:var\(--sw-simple-top/);
 assert.match(style,/overflow:auto/);
 assert.equal(quickUpdateLabel("ready",0,"task","tasks"),"0 tasks");
 assert.equal(quickUpdateLabel("loading",0,"task","tasks"),"Loading…");
 assert.equal(quickUpdateLabel("unavailable",0,"task","tasks"),"Open to check");
 assert.equal(quickUpdateLabel("partial",5,"request","requests"),"5+ requests");
});
test("phone Apps replaces pagination only on phone and searches authorized existing routes",()=>{
 assert.match(ui,/mobileAppPanel=phoneMode&&panel==="apps"/);
 assert.match(ui,/displayedApps=mobileAppPanel\?filteredMobileApps\.slice/);
 assert.match(ui,/\["SYNCSPORTS","\/connect\/sports",Trophy\]/);
 assert.match(ui,/privateExecutivePilot\?\[\["Executive Closet","\/customer\/executive-closet",ShoppingBag\]\]/);
 assert.match(ui,/data-simple-apps=/);
 assert.match(css,/grid-auto-rows:minmax\(56px,1fr\)/);
 assert.match(css,/overflow-y:auto!important/);
 assert.equal(matchesMobileApp("Property","/pm","property management"),true);
 assert.equal(matchesMobileApp("SYNCFIT","/customer/health","gym"),true);
 assert.equal(matchesMobileApp("Sydney","/sync?return=%2Fcustomer","assistant"),true);
 assert.equal(matchesMobileApp("Messages","/customer/inbox","inbox"),true);
 assert.equal(matchesMobileApp("Calendar","/calendar","softball"),false);
});

test("today snapshot uses only verified current-account local-day appointments and next three without inventing data",()=>{
 const now=new Date(2026,11,25,9,0), iso=(h,day=25)=>new Date(2026,11,day,h,0).toISOString();
 const row=(id,h,extra={})=>({id,title:id,start_at:iso(h),end_at:iso(h+1),status:"ACTIVE",...extra});
 const rows=[row("later",13),row("past",7),row("ongoing",8,{end_at:iso(10)}),row("tomorrow",10,{start_at:iso(10,26)}),row("done-task",10,{metadata:{entity_type:"TASK"}}),row("project",10,{metadata:{entity_type:"PROJECT"}}),row("cancelled",10,{status:"CANCELED"}),row("invalid",10,{start_at:"not a date"}),row("next",10),row("third",11),row("all-day",0,{all_day:true})];
 assert.deepEqual(todayCalendarSnapshot(rows,now,"ready").events.map(e=>e.id),["all-day","ongoing","next"]);
 assert.equal(todayCalendarSnapshot([rows[1]],now,"ready").state,"finished");
 assert.equal(todayCalendarSnapshot([],now,"ready").state,"empty");
 assert.deepEqual(todayCalendarSnapshot(rows,now,"loading"),{state:"loading",events:[]});
 assert.deepEqual(todayCalendarSnapshot(rows,now,"unavailable"),{state:"unavailable",events:[]});
});

test("Sydney bubble denies unverified, loading, migrated and other-account access",()=>{
 const hook=readFileSync("src/components/customer/useSydneyLauncherAccess.js","utf8");
 assert.match(hook,/\/sync-ai\/assistant\/launcher-access\//);
 assert.match(hook,/getToken\(\)===token/);
 assert.match(hook,/current!==generation\.current/);
 assert.match(hook,/controller\.current\?\.abort\(\)/);
 assert.doesNotMatch(hook,/user\?\.email|founderPilot|hasEntitlement\(/);
 assert.equal(verifiedSydneyAccess({user_id:42,access:true},"42",true,true),true);
 for(const [response,owner,token,authed] of [[{}, "42",true,true],[{user_id:42,access:false},"42",true,true],[{user_id:7,access:true},"42",true,true],[{user_id:42,access:true},"42",false,true],[{user_id:42,access:true},"42",true,false],[{user_id:42,access:"true"},"42",true,true]])assert.equal(verifiedSydneyAccess(response,owner,token,authed),false);
});
test("dark mobile Home paints shell and chrome black without leaking to desktop or light theme",()=>{
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 const style=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8");
 const marker='[data-customer-mobile-home="true"]:not([data-workspace-theme="light"])';
 const black=style.slice(style.indexOf("/* True-black mobile Customer Home chrome."));
 for(const selector of ['html:has('+marker+')','body:has('+marker+') #root','body:has('+marker+') [data-syncworks-global-header="true"]','body:has('+marker+') nav[data-simple-customer-nav="true"]','body:has('+marker+') .sw-global-menu-layer'])assert.ok(black.includes(selector),selector);
 assert.match(black,/background:#000!important/);
 assert.match(black,/--simple-line:var\(--sw-classic-edge\)/);
 assert.match(black,/button\[aria-current="page"\]/);
 assert.match(responsive,/if \(!phoneMode \|\| workspaceAppearance\.theme === "light"\) return undefined/);
 assert.match(responsive,/themeColor\.setAttribute\("content","#000000"\)/);
 assert.match(responsive,/themeColor\.setAttribute\("content",previous\)/);
});

test("mobile Home mount is read-only with private, bounded and account-matched reads",async()=>{
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 const client=readFileSync("src/api/client.js","utf8");
 const requests=readFileSync("src/pages/CustomerTickets.jsx","utf8");
 const calendar=readFileSync("src/api/personalCalendarAgenda.js","utf8");
 const body=responsive.slice(responsive.indexOf("async function loadMobileSnapshot"),responsive.indexOf("const load=()=>simpleHome"));
 assert.doesNotMatch(body,/api\.(post|patch|put|delete)\(/);
 assert.match(responsive,/if \(!desktopOffice \|\| String\(user\?\.email/);
 assert.match(body,/params:\{scope:"customer"\}/);
 assert.match(body,/fetchHomeSnapshot\(snapshotOwner,options\)/);
 assert.match(body,/getToken\(\)===token/);
 assert.match(body,/boundedHomeRead/);
 assert.match(client,/customerTicketListScope\(config\)/);
 assert.match(client,/path === "\/sync-ai\/assistant\/launcher-access\/"/);
 assert.match(requests,/params:\{scope:"customer"\}/);
 assert.match(requests,/ticketOwner===owner&&isAuthed/);
 assert.match(calendar,/deadline=maxDurationMs>0/);
 assert.match(calendar,/maxDurationMs=0/);
 assert.match(calendar,/options\.timeout=Math\.max\(1,remaining\)/);
 const {boundedHomeRead,validHomeList}=await import("../src/components/customer/mobileHomeReads.mjs");
 let calls=0;
 const recovered=await boundedHomeRead(async()=>{calls++;if(calls===1)throw Object.assign(new Error("network"),{code:"ERR_NETWORK"});return ["ok"]},{attemptMs:50});
 assert.equal(calls,2);assert.deepEqual(recovered,["ok"]);
 calls=0;await assert.rejects(boundedHomeRead(async()=>{calls++;throw {response:{status:403}}},{attemptMs:50}));assert.equal(calls,1);
 calls=0;await assert.rejects(boundedHomeRead(()=>{calls++;return new Promise(()=>{});},{attemptMs:5}),/took too long/);assert.equal(calls,2);
 assert.throws(()=>validHomeList({unrelated:[]}),/Unexpected list response/);
 assert.deepEqual(validHomeList({results:[]}),[]);
});

test("simple three-button navigation expands only to explicit personal phone routes",()=>{
 const nav=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");
 const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");
 const shell=readFileSync("src/components/navigation/SimpleCustomerModuleShell.css","utf8");
 for(const [path,kind] of [["/calendar","calendar"],["/customer/tasks","tasks"],["/customer/inbox","inbox"],["/inbox","inbox"],["/customer/tickets","requests"],["/customer/settings","settings"],["/settings","settings-hub"],["/profile","identity"]])assert.equal(simpleCustomerModule(path,"CUSTOMER"),kind,path);
 for(const path of ["/pm","/pm/calendar","/sbo","/tenant","/investor","/customer/health","/customer/games/softball","/customer/forge","/tickets/123","/connect/groups/123/sports/games/456","/customer/tasks/other"])assert.equal(simpleCustomerModule(path,"CUSTOMER"),"",path);
 for(const mode of ["PM","SBO","EMPLOYEE","PLATFORM"])for(const path of ["/settings","/profile","/inbox","/calendar"])assert.equal(simpleCustomerModule(path,mode),"");
 assert.match(nav,/const moduleSurface=phoneMode\?\(simpleCustomerModule\(pathname,navMode\)/);assert.match(nav,/validatedReturn\(location.search,availableModes\)==="\/customer\/tickets"/);
 assert.match(nav,/APPROVED_PERSONAL_DOCK\.map/);
 assert.match(nav,/data-simple-customer-surface=\{moduleSurface\|\|undefined\}/);
 assert.match(nav,/--sw-module-top/);
 assert.match(nav,/--sw-module-bottom/);
 assert.match(nav,/four saved classic shortcuts remain available/);
 assert.match(header,/Open Home to verify assistant access/);
 assert.match(header,/View existing employee plans and access/);
 assert.match(header,/simpleModule&&/);
 assert.match(shell,/nav\[data-simple-customer-surface\]:not\(\[data-sync-theme="light"\]\)/);
 assert.match(shell,/background:#000!important/);
 assert.match(shell,/overflow-y:auto/);
 const requests=readFileSync("src/pages/CustomerTickets.jsx","utf8");
 assert.match(requests,/data-simple-requests-page=\{!embedded \? "true" : undefined\}/);
});

test("mobile Home retains compact local clock and Weather without requesting GPS or provider data",async()=>{
 const mobile=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 const style=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8");
 const api=readFileSync("src/api/liveContext.js","utf8");
 assert.match(mobile,/now\.toLocaleDateString/);
 assert.match(mobile,/now\.toLocaleTimeString/);
 assert.match(mobile,/dateTime=\{now\.toISOString\(\)\}/);
 assert.match(mobile,/className="sw-simple-weather"[^>]*onClick=\{\(\)=>showPanel\("weather"\)\}/);assert.match(mobile,/Set Home location/);
 assert.match(readFileSync("src/components/customer/homeWeatherGlance.mjs","utf8"),/Number\.isFinite\(weather\?\.current\?\.temp_f\)/);
 assert.match(responsive,/readCurrentWeatherSnapshot\(\)/);
 assert.doesNotMatch(responsive,/getBrowserCurrentLocation|getLiveWeather\(/);
 assert.match(responsive,/weatherProof\.owner===snapshotOwner/);
 assert.match(style,/\.sw-simple-home-actions\{display:flex/);
 assert.match(api,/scope&&scope===getToken\(\)/);
 const {weatherDisplaySnapshot,readWeatherDisplaySnapshot,homeWeatherDisplayAllowed,WEATHER_SNAPSHOT_MAX_AGE_MS}=await import("../src/api/currentWeatherSnapshot.mjs");
 assert.equal(weatherDisplaySnapshot({current:{temp_f:null}}),null);
 assert.equal(weatherDisplaySnapshot({current:{temp_f:""}}),null);
 const weather=weatherDisplaySnapshot({current:{temp_f:0,description:"Cold"},location:{latitude:99},alerts:[{event:"Test",latitude:99}]},1000);
 assert.equal(weather.current.temp_f,0);assert.equal(weather.location,undefined);assert.equal(weather.alerts[0].latitude,undefined);
 const entry={scope:"user-a",weather};
 assert.equal(readWeatherDisplaySnapshot(entry,"user-a",2000).current.temp_f,0);
 assert.equal(readWeatherDisplaySnapshot(entry,"user-b",2000),null);
 assert.equal(readWeatherDisplaySnapshot(entry,"user-a",1001+WEATHER_SNAPSHOT_MAX_AGE_MS),null);
 assert.equal(homeWeatherDisplayAllowed({profiles:{finance_profile:{sync_assistant:{live:{weather_enabled:false}}}}}),false);
 assert.equal(homeWeatherDisplayAllowed({user:{identity:{use_current_for_weather:false}}}),false);
});

test("phone Apps anchors below actual header and above nav, true-black catalog and short viewport fallback",()=>{
 assert.match(ui,/mobileAppsBounds\(window\.innerHeight,headerRect\?\.height\?headerRect\.bottom:null,navRect\?\.height\?navRect\.top:null/);
 assert.match(ui,/window\.visualViewport\?\.addEventListener\("resize",schedule\)/);
 assert.match(ui,/ref=\{mobileCatalogRef\}/); // Shared ref; the Apps-only measuring effect remains guarded.
 assert.match(ui,/if\(!mobileAppPanel\)return;/);
 assert.match(ui,/activeCategory && !mobileAppPanel && <button/);
 assert.match(ui,/data-mobile-app-tone=\{mobileAppPanel\?mobileAppTone\(path\):undefined\}/);
 assert.match(ui,/aria-label="Search all apps"/);
 assert.match(ui,/MOBILE_APP_GROUPS\.map/);
 assert.match(ui,/Switch dashboards/);
 assert.match(css,/inset:var\(--sw-apps-top,115px\) 0 var\(--sw-apps-bottom,78px\)!important/);
 assert.match(css,/height:100%!important;max-height:100%!important;min-height:0!important/);
 assert.match(css,/--app-catalog-panel:#020202/);
 assert.match(css,/grid-auto-rows:minmax\(56px,1fr\)/);
 assert.match(css,/\[data-apps-short="true"\] \.sw-office-theme-drawer\{overflow-y:auto!important/);
 assert.deepEqual(mobileAppsBounds(844,115,761,0,844),{top:115,bottom:89,short:false});
 assert.deepEqual(mobileAppsBounds(568,115,490,0,568),{top:115,bottom:84,short:false});
 assert.deepEqual(mobileAppsBounds(844,115,761,0,350),{top:115,bottom:494,short:true});
 assert.equal(mobileAppTone("/customer/tasks"),"mint");
 assert.equal(mobileAppTone("/calendar"),"sky");
 assert.equal(mobileAppTone("/customer/inbox"),"violet");
 assert.equal(mobileAppTone("/pm"),"amber");
 const nav=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");
 assert.match(nav,/simpleHome&&simpleAppsOpen&&id!=="apps".*sw:workspace-close/);
 assert.match(ui,/window\.addEventListener\("sw:workspace-close",dismiss\)/);
});

test("Finance and Projects adopt only the customer phone shell; debt action and existing panels remain reachable",()=>{
 assert.equal(simpleCustomerModule("/customer/finance","CUSTOMER"),"finance");
 assert.equal(simpleCustomerModule("/customer/projects","CUSTOMER"),"projects");
 assert.equal(simpleCustomerModule("/customer/finance","PM"),"");
 assert.equal(simpleCustomerModule("/customer/projects","SBO"),"");
 assert.equal(simpleCustomerModule("/customer/health","CUSTOMER"),"");
 const finance=readFileSync("src/pages/CustomerFinanceBase.jsx","utf8");
 const payment=readFileSync("src/pages/CustomerFinanceRealtime.jsx","utf8");
 const fcss=readFileSync("src/pages/FinanceOneScreenV36.css","utf8");
 const projects=readFileSync("src/pages/CustomerProjects.jsx","utf8");
 const pcss=readFileSync("src/pages/CustomerProjects.css","utf8");
 assert.match(finance,/if \(!hasFinanceAccess\) return/);
 assert.match(finance,/mobilePaymentAction \? <div className="sw-finance-mobile-payment">/);
 assert.match(payment,/sw-finance-payment-inline[^>]*onClick=\{\(\) => setPickerOpen\(true\)\}/);
 assert.match(payment,/sw-finance-payment-floating/);
 assert.match(fcss,/\.sw-finance-mobile-payment\{display:none\}/);
 assert.match(fcss,/nav\[data-simple-customer-surface="finance"\].*sw-finance-payment-floating\{display:none!important\}/);
 assert.match(fcss,/inset:var\(--sw-module-top,115px\) 0 var\(--sw-module-bottom,80px\) 0!important/);
 assert.match(projects,/projectsRecordsForScope\(await getWorkspaceRecords\(\),scope\)/);
 assert.match(projects,/onClick=\{\(\)=>setCreating\(true\)\}/);
 assert.match(projects,/onClick=\{\(\)=>setSelected\(project\)\}/);
 assert.match(pcss,/nav\[data-simple-customer-surface="projects"\].*\.sw-projects-actions\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(pcss,/overflow-y:auto!important;overflow-x:hidden;overscroll-behavior:contain/);
});

test("Social and Sports hub use the simple phone launcher without changing game, roster or workout routes",()=>{
 assert.equal(simpleCustomerModule("/connect","CUSTOMER"),"social");
 assert.equal(simpleCustomerModule("/connect/sports","CUSTOMER"),"sports-hub");
 for(const route of ["/connect/softball","/connect/groups/12","/connect/groups/12/sports","/connect/groups/12/sports/games/6","/customer/health","/customer/games/softball"])assert.equal(simpleCustomerModule(route,"CUSTOMER"),"");
 assert.equal(simpleCustomerModule("/connect","SBO"),"");
 const social=readFileSync("src/pages/Connect.jsx","utf8");
 const bridge=readFileSync("src/pages/ConnectSportsBridge.jsx","utf8");
 const sports=readFileSync("src/pages/SportsHub.jsx","utf8");
 const style=readFileSync("src/pages/PersonalSocialMobile.css","utf8");
 const health=readFileSync("src/components/customer-health/HealthMobileHome.jsx","utf8");
 const healthStyle=readFileSync("src/components/customer-health/syncfit.css","utf8");
 assert.match(social,/TABS\.map\(t=>/);
 assert.match(social,/sw-social-sports-link[^>]*onClick=\{\(\)=>nav\("\/connect\/sports"\)\}/);
 assert.match(bridge,/sw-connect-floating-sports/);
 assert.match(style,/\.sw-social-phone-heading,\.sw-social-sports-link\{display:none\}/);
 assert.match(style,/\.sw-connect-floating-sports\{display:none!important\}/);
 assert.match(style,/nav\[data-simple-customer-surface="social"\]/);
 assert.match(style,/inset:var\(--sw-module-top,115px\) 0 var\(--sw-module-bottom,80px\) 0/);
 assert.match(sports,/if \(softball\) return <SoftballGroups/);
 assert.match(sports,/<SportsLeagueManager sportsTeams=\{sportsTeams\}/);
 assert.match(health,/data-simple-health-lobby=\{phoneMode\?"true":undefined\}/);
 assert.match(health,/onClick=\{openTodayMission\}/);
 assert.match(healthStyle,/\.syncfit-lobby-page \[data-simple-health-lobby="true"\]/);
 assert.match(healthStyle,/\.syncfit-lobby-page:has\(\[data-simple-health-lobby="true"\]\) > main/);
});

test("Marketplace and Games catalog use exact phone shells without changing booking, payment or game routes",()=>{
 assert.equal(simpleCustomerModule("/customer/marketplace","CUSTOMER"),"marketplace");
 assert.equal(simpleCustomerModule("/customer/games","CUSTOMER"),"games-catalog");
 for(const route of ["/tickets","/pm","/customer/games/softball","/customer/games/table","/customer/games/clubs/room","/customer/games/manual","/customer/games/library","/sync"])assert.equal(simpleCustomerModule(route,"CUSTOMER"),"");
 assert.equal(simpleCustomerModule("/customer/marketplace","PM"),"");
 const marketplace=readFileSync("src/pages/CustomerMarketplaceAvailability.jsx","utf8");
 const marketcss=readFileSync("src/pages/CustomerMarketplaceAvailability.css","utf8");
 const games=readFileSync("src/pages/CustomerGamesHome.jsx","utf8");
 const gamecss=readFileSync("src/pages/CardConsoleTheme.css","utf8");
 assert.match(marketplace,/data-simple-marketplace="true"/);
 assert.match(marketplace,/onClick=\{searchAvailability\}/);
 assert.match(marketplace,/onClick=\{\(\) => book\(business, slot\)\}/);
 assert.match(marketplace,/onClick=\{requestMatch\}/);
 assert.match(marketplace,/setDirectoryOpen\(true\)/);
 assert.match(marketcss,/nav\[data-simple-customer-surface="marketplace"\]/);
 assert.match(marketcss,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(games,/data-simple-games-hub="true"/);
 assert.match(games,/nav\("\/customer\/games\/softball"\)/);
 assert.match(games,/CARD_GAME_CATEGORIES\.map/);
 assert.match(games,/All chips are virtual\. SyncWorks holds no game funds\./);
 assert.match(gamecss,/nav\[data-simple-customer-surface="games-catalog"\]/);
 assert.match(gamecss,/inset:var\(--sw-module-top,115px\) 0 var\(--sw-module-bottom,80px\) 0/);
});

test("Core customer service and invoice phone routes are exact role-specific and preserve real actions",()=>{
 for(const [path,surface] of [["/customer/new-request","new-request"],["/customer/appointments","appointments"],["/customer/rolodex","rolodex"],["/customer/business-cards","rolodex"],["/customer/invoices","invoices"]]){assert.equal(simpleCustomerModule(path,"CUSTOMER"),surface);assert.equal(simpleCustomerModule(path,"SBO"),"");assert.equal(simpleCustomerModule(path,"PM"),"");}
 const css=readFileSync("src/components/navigation/SimpleCustomerModuleShell.css","utf8"),req=readFileSync("src/pages/CustomerNewRequest.jsx","utf8"),appointments=readFileSync("src/pages/CustomerAppointments.jsx","utf8"),invoices=readFileSync("src/pages/CustomerInvoices.jsx","utf8");
 assert.match(css,/sw-new-request-page:not\(\.sw-concierge-embedded-request\)/);assert.match(css,/data-simple-customer-transactions/);assert.match(req,/onCreated=\{handleCreated\}/);assert.match(appointments,/respondToCustomerAppointment/);assert.match(invoices,/startInvoiceCheckout/);assert.match(invoices,/summary.outstanding==null/);
});

test("Home glance shows only fresh authorized forecast and explicit verified task deadlines",async()=>{
 const {weatherDisplaySnapshot,readWeatherDisplaySnapshot,weatherGlanceRain,WEATHER_SNAPSHOT_MAX_AGE_MS}=await import("../src/api/currentWeatherSnapshot.mjs");const {homeTaskGlance}=await import("../src/components/customer/customerMobileLayout.mjs");
 const now=Date.UTC(2026,5,1,12),s=weatherDisplaySnapshot({current:{temp_f:62,description:"Cloudy"},minute_forecast:{available:true,next_precipitation:{timestamp:now/1000+600}},location:{latitude:30,longitude:-85}},now);
 assert.equal(weatherGlanceRain(s,now),"Rain in ~10 min");assert.equal(weatherGlanceRain(s,now+WEATHER_SNAPSHOT_MAX_AGE_MS+1),"");assert.equal(s.location,undefined);assert.equal(readWeatherDisplaySnapshot({scope:"a",weather:s},"b",now),null);
 assert.equal(weatherGlanceRain(weatherDisplaySnapshot({current:{temp_f:70},hourly:[{timestamp:now/1000+1800,precip_probability:25}]},now),now),"Rain 25% next hour");
 assert.equal(weatherGlanceRain(weatherDisplaySnapshot({current:{temp_f:70},hourly:[{timestamp:now/1000+1800,precip_probability:0}]},now),now),"");
 const rows=[{status:"ACTIVE",metadata:{entity_type:"TASK",task_status:"OPEN",task_deadline:new Date(now-60000).toISOString(),task_priority:"URGENT"}},{status:"ACTIVE",metadata:{entity_type:"TASK",task_status:"OPEN",task_unscheduled:true},start_at:new Date(now-300000).toISOString()},{status:"ACTIVE",metadata:{entity_type:"TASK",task_status:"DONE",task_deadline:new Date(now-60000).toISOString()}}];
 assert.deepEqual(homeTaskGlance(rows,new Date(now),"ready"),{verified:true,urgent:1,overdue:1});assert.equal(homeTaskGlance(rows,new Date(now),"unavailable").verified,false);
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");assert.doesNotMatch(responsive,/getBrowserCurrentLocation|getLiveWeather\(/);
});

test("Free Home forecast shows NWS forecast not current observations, with honest unavailable state",async()=>{
 const {normalizeFreeHomeForecast,freeForecastLabel}=await import("../src/api/freeHomeForecast.mjs");
 const now=Date.UTC(2026,5,1,12),raw={available:true,source:"NWS",kind:"FORECAST",location_type:"SAVED_HOME_COARSE",fetched_at:new Date(now-60000).toISOString(),forecast:{name:"Today",description:"Partly cloudy",temp_f:0,precipitation_probability:0,start:new Date(now-3600000).toISOString(),end:new Date(now+3600000).toISOString()}};
 const result=normalizeFreeHomeForecast(raw,now);assert.equal(result.available,true);assert.equal(result.forecast.temp_f,0);assert.equal(result.forecast.precipitation_probability,0);assert.equal(freeForecastLabel(result,now).source,"NWS forecast");assert.equal(freeForecastLabel(result,now).rain,"0% precip");assert.equal(freeForecastLabel(result,now+7200000),null);
 assert.equal(normalizeFreeHomeForecast({...raw,source:"UNKNOWN"},now).available,false);assert.equal(normalizeFreeHomeForecast({available:false,reason:"SAVED_HOME_REQUIRED"},now).reason,"SAVED_HOME_REQUIRED");
 assert.equal(normalizeFreeHomeForecast({...raw,forecast:{...raw.forecast,precipitation_probability:null}},now).forecast.precipitation_probability,null);
 const source=readFileSync("src/api/homeForecast.js","utf8"),home=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8"),mobile=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 assert.match(source,/api.get\("\/identity\/home-forecast\/",\{timeout:12000,expectedAuthToken:scope\}\)/);assert.match(source,/entry\?\.scope===scope/);assert.match(source,/scope!==getToken\(\)/);assert.match(source,/inFlight\?\.scope===scope/);assert.doesNotMatch(source,/localStorage|navigator\.geolocation|getLiveWeather/);
 assert.doesNotMatch(home,/getBrowserCurrentLocation|getLiveWeather\(/);assert.match(home,/cacheOnly=window.setInterval/);assert.match(mobile,/homeWeatherGlance\(weatherState,weather,now.getTime\(\)\)/);const glance=readFileSync("src/components/customer/homeWeatherGlance.mjs","utf8");assert.match(glance,/source:weather\?\.locationCity\?forecast.locationLabel:"City unverified"/);assert.match(glance,/Set Home in Profile/);
});

test("Identity phone settings retain all seven categories and use honest trust/photo fallback",()=>{const page=readFileSync("src/pages/IdentitySettings.jsx","utf8");assert.match(page,/data-identity-mobile/);assert.match(page,/sw-identity-category-grid/);assert.match(page,/onError=\{\(\)=>setPhotoFailed\(true\)\}/);assert.match(page,/compact=\{phone\}/);assert.match(page,/location_required|Your location book/);});

test("Business settings phone overview preserves all twelve destinations and uses grouped sheets",()=>{const page=readFileSync("src/pages/SboSettingsHub.jsx","utf8");assert.match(page,/const GROUPS=/);assert.match(page,/data-sbo-settings-phone="true"/);assert.match(page,/role="dialog" aria-modal="true"/);assert.match(page,/nav\(item.route\)/);assert.match(page,/window.visualViewport/);assert.match(page,/getBoundingClientRect/);const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");const bell=readFileSync("src/components/NotificationsBell.jsx","utf8");assert.match(header,/showBusinessPhoneNotifications/);assert.match(bell,/data-business-phone-notification-panel/);assert.match(bell,/sync-assistant:open-alerts/);});

test("Personal mobile settings groups and workspace menu retain distinct business destination",()=>{const p=readFileSync("src/pages/CustomerSettings.jsx","utf8");assert.match(p,/Account & profile/);assert.match(p,/Privacy & support/);assert.match(p,/Businesses/);assert.match(p,/onboarding\/business/);assert.match(p,/onboarding\/property-management/);const g=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");assert.match(g,/phoneMode\?"\/customer\/settings":"\/settings"/);assert.match(g,/Business Settings/);const n=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");assert.match(n,/data-role-theme/);const l=readFileSync("src/components/sync/SyncAssistantLauncher.jsx","utf8");assert.ok(l.includes("phoneMode&&"));});

test("Phone removes redundant Appearance entry while preserving existing display preferences",()=>{const g=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");assert.match(g,/\{!phoneMode&&<button[^>]*[\s\S]*?requestWorkspaceAppearance\(\);\}\}>Appearance<\/button>\}/);const page=readFileSync("src/pages/CustomerSettings.jsx","utf8");assert.match(page,/Navigation & preferences/);assert.match(page,/\["appearance","Appearance","Themes and motion"/);assert.match(page,/WorkspaceAppearancePanel settings=\{workspaceAppearance\}/);const w=readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8");assert.doesNotMatch(w,/\["Appearance","\/customer\?workspace=appearance"/);});

test("Five personal sticky buttons preserve fixed actions and validate two optional distinct choices",()=>{assert.deepEqual(simpleCustomerTabs(null),["home","schedule","concierge","inbox","apps"]);assert.deepEqual(simpleCustomerTabs(["tasks","requests"]),["home","tasks","concierge","requests","apps"]);assert.deepEqual(simpleCustomerTabs(["inbox","inbox"]),["home","schedule","concierge","inbox","apps"]);assert.deepEqual(simpleCustomerTabs(["home","apps"]),["home","schedule","concierge","inbox","apps"]);const n=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");assert.match(n,/sw_mobile_simple_context_v1/);assert.match(n,/sw_mobile_nav_v3/);const g=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");assert.match(g,/showPersonalSettingsNotifications/);assert.match(g,/MenuGlyph/);});

test("Classic mobile uses shared translucent gold tokens inside scoped dark route markers",()=>{const token=readFileSync("src/styles/ClassicMobileGlass.css","utf8");assert.match(token,/--sw-classic-gold:#dfc18d/);assert.match(token,/--sw-classic-glass:linear-gradient/);assert.match(token,/rgba\(231,203,154,\.085\)/);for(const path of ["src/components/customer/CustomerSimpleMobile.css","src/components/customer/CustomerAppsPaged.css","src/components/navigation/SimpleCustomerModuleShell.css","src/pages/CalendarSimpleMobile.css","src/components/pm/PMSimpleMobile.css","src/components/dashboard/DashboardShell.css","src/pages/SboSettingsMobile.css"]){const css=readFileSync(path,"utf8");assert.match(css,/var\(--sw-classic-glass\)/,path);assert.match(css,/light/,path);}});

test("Home uses existing account-scoped Sydney portrait behind unchanged access gate and native tile badges",()=>{const m=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");assert.match(m,/getAvatarPhotoForUser\(chiefPortrait,user\)/);assert.match(m,/getAvatarFallbackPhotoForUser\(chiefPortrait,user\)/);assert.match(m,/sydneyLauncherVisible&&<div className="sw-simple-sydney-footer"/);assert.match(m,/if\(!sydneyLauncherVisible\|\|!owner\|\|!session/);assert.match(m,/onClick=\{openSydneyQuick\}/);assert.match(m,/className="sw-simple-sydney-portrait"/);assert.match(m,/className="sw-simple-app-icon"/);assert.doesNotMatch(m,/<Sparkles size=\{25\} aria-hidden="true"\/><span>Sydney/);});

test("Sydney portrait is a single full-bleed circle and free Daily Brief stays locally derived",()=>{const home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");const css=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8");const parent=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");assert.match(home,/title="Sydney" onClick=\{openSydneyQuick\}/);assert.doesNotMatch(home,/<span>Sydney<\/span>/);assert.match(css,/\.sw-simple-sydney-portrait\{display:block;width:100%;height:100%/);assert.match(home,/const briefOpen=\(\)=>showPanel\("brief"\)/);assert.match(parent,/Brief is rules-based: do not call AI/);});

test("Mobile Identity profile has measured safe chrome and neutral readiness without changing verified-email status",()=>{const page=readFileSync("src/pages/IdentitySettings.jsx","utf8");const css=readFileSync("src/pages/IdentitySettingsMobile.css","utf8");assert.match(page,/identityHost/);assert.match(page,/sw-identity-readiness-fill/);assert.match(page,/email_verified/);assert.match(page,/\{!phone&&<ModeBar/);assert.match(css,/--identity-safe-top/);assert.match(css,/sw-identity-readiness-fill\{background:linear-gradient/);const g=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");assert.match(g,/customer\\\/settings\|profile/);});

import {phoneAlertSurface} from "../src/components/navigation/phoneAlertSurface.mjs";
test("Unified phone billing and portal alerts preserve role/source boundaries",()=>{for(const path of ["/customer/invoices","/customer/finance","/sbo/invoices","/sbo/settings/billing-automation","/pm","/settings","/profile","/sync/assist/email","/platform"])assert.deepEqual(phoneAlertSurface(path),{header:true,sync:true},path);for(const path of ["/tenant","/investor","/pm/payments","/pm/properties","/connect/sports"])assert.deepEqual(phoneAlertSurface(path),{header:true,sync:false},path);for(const path of ["/customer","/customer/health","/tenant/accept","/platform/nonexistent"])assert.deepEqual(phoneAlertSurface(path),{header:false,sync:false},path);const css=readFileSync("src/styles/ClassicMobileFinancialPolish.css","utf8");assert.match(css,/data-phone-menu=true/);assert.match(css,/not\(\[data-menu-theme=light\]\)/);assert.match(css,/sw-invoice-new-drawer/);assert.match(css,/sw-property-portal/);});

test("Specialty phone polish targets scoped neutral chrome, not scoring or chart graphics",()=>{const css=readFileSync("src/styles/ClassicMobileSpecialtyPolish.css","utf8");assert.match(css,/data-phone-menu=true/);assert.match(css,/not\(\[data-menu-theme=light\]\)/);assert.match(css,/sw-sync-main-console/);assert.match(css,/data-classic-specialty\^="sports"/);assert.match(css,/sw-health-drawer-panel/);assert.match(css,/data-classic-health-theme\]:not\(\[data-classic-health-theme=light\]\)/);assert.doesNotMatch(css,/\.sw-health-ring|canvas\{|\.spray-chart|\.scorekeeper/);});

test("Shared mobile header and neutral controls use Classic palette without changing other button tones",()=>{const css=readFileSync("src/styles/ClassicMobileCommonChrome.css","utf8");assert.match(css,/data-phone-menu=true/);assert.match(css,/not\(\[data-menu-theme=light\]\)/);assert.match(css,/button\[data-sw-button-tone=cyan\]/);assert.match(css,/button\[data-sw-button-tone=indigo\]/);assert.doesNotMatch(css,/button\[data-sw-button-tone=(rose|emerald)\]/);const b=readFileSync("src/components/ui/Button.jsx","utf8");assert.match(b,/data-sw-button-tone=\{tone\}/);for(const p of ["/support","/upgrade","/customer/favorites","/customer/discover"])assert.deepEqual(phoneAlertSurface(p),{header:true,sync:true});});

import {MOBILE_APP_GROUPS,mobileAppGroupForPath,mobileBusinessChoices,mobileSelectedBusiness} from "../src/components/customer/customerMobileLayout.mjs";
test("Mobile App folders distinguish Property and require an authorized business selection",()=>{assert.deepEqual(MOBILE_APP_GROUPS,["All","Personal","Business","Property","Other"]);assert.equal(mobileAppGroupForPath("/pm/payments"),"Property");assert.equal(mobileAppGroupForPath("/sbo/invoices"),"Business");assert.equal(mobileAppGroupForPath("/calendar"),"Personal");assert.equal(mobileAppGroupForPath("/connect/sports"),"Other");const choices=mobileBusinessChoices([{business_id:5,id:99,business_name:"Example"},{business:{id:6,name:"Second"}}]);assert.deepEqual(choices.map(x=>x.id),["5","6"]);assert.equal(mobileSelectedBusiness(choices,"","99"),"");assert.equal(mobileSelectedBusiness(choices,"5","6"),"5");assert.equal(mobileSelectedBusiness(choices,"99","6"),"6");assert.match(ui,/propertyProof\.owner===owner&&propertyProof\.status==="ready"/);assert.match(ui,/setActiveBusinessId\?\.\(businessId\)/);assert.match(ui,/sw-app-folder-grid/);});

import {businessCanvasBounds} from "../src/components/sbo/businessMobileViewport.mjs";
test("Business canvas uses actual safe header and dock and distinct scoped business alert source",()=>{assert.deepEqual(businessCanvasBounds(844,115,760,844),{top:115,bottom:88,short:false});assert.deepEqual(businessCanvasBounds(568,115,490,350),{top:115,bottom:222,short:true});const office=readFileSync("src/components/sbo/SboCompactOffice.jsx","utf8");const invoice=readFileSync("src/pages/sbo/SboInvoices.jsx","utf8");assert.match(office,/measureBusinessCanvas\(\)/);assert.match(invoice,/measureBusinessCanvas\(\)/);const bell=readFileSync("src/components/sbo/BusinessAlertsBell.jsx","utf8");assert.match(bell,/sw:business-alerts-open/);assert.match(bell,/owner,business:String\(activeBusinessId/);assert.match(bell,/!phoneMode&&<button/);const general=readFileSync("src/components/NotificationsBell.jsx","utf8");assert.match(general,/verifiedBusinessAlerts/);assert.match(general,/Business alerts/);});

import {mobileDockMode,mobileDockItems,mobileDockPreference} from "../src/components/navigation/mobileDockPolicy.mjs";
import {contextualRouteMode as routeModeForDock} from "../src/components/navigation/routeOwnership.mjs";
test("legacy Projects shortcut redirect cannot produce an undefined mobile dock",()=>{
  const access={CUSTOMER:true,SALES:true,SBO:true,PM:true};
  const legacy=routeModeForDock("/sales","", "SALES", access);
  assert.equal(legacy,"SALES");
  assert.equal(mobileDockMode(legacy),null);
  assert.deepEqual(mobileDockPreference(legacy,null),[]);
  assert.deepEqual(mobileDockItems(legacy,undefined).map(x=>x),[]);
  const real=routeModeForDock("/customer/projects","", "SALES", access);
  assert.equal(mobileDockMode(real),"CUSTOMER");
  assert.deepEqual(mobileDockItems(real,undefined),["home","workspace","apps","appearance"]);
  assert.deepEqual(mobileDockItems(real,["home","requests","inbox","more"]),["home","requests","inbox","more"]);
  for(const bad of [undefined,null,"","PLATFORM","SALES","TENANT","__proto__","constructor"]) assert.deepEqual(mobileDockItems(bad,undefined),[]);
  assert.deepEqual(mobileDockPreference("PM","malformed JSON"),["home","schedule","inbox","more"]);
  assert.equal(mobileAppGroupForPath("/customer/projects"),"Business");
  const nav=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8");
  assert.match(nav,/mobileDockMode\(contextualRouteMode\(pathname,location.search,mode,availableModes\)\)/);
  assert.match(nav,/mobileDockItems\(navMode,items\)\)\.map/);
  const menu=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");
  assert.match(menu,/!phoneMode\|\|!\["SALES","EMPLOYEE"\]\.includes\(key\)/);
  const workspace=readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8");
  assert.match(workspace,/\["Personal Projects","\/customer\/projects\?scope=personal",BriefcaseBusiness\]/);
  assert.match(workspace,/path !== "\/customer\/projects\?scope=business" \|\| forgeEnabled/);
});

import {projectsFounderAccess,projectViewScope,projectTypeAllowed,projectsRecordsForScope} from "../src/components/customer/projectsScope.mjs";
test("one Projects page separates personal/home records from private founder business tracker",()=>{
 const regular={id:100,email:"someone@example.test"},founder={id:101,email:"JACOBLORD7@OUTLOOK.COM"};
 assert.equal(projectViewScope(regular,"business"),"personal");
 assert.equal(projectViewScope(founder,"personal"),"personal");
 assert.equal(projectViewScope(founder,null),"business");
 assert.equal(projectsFounderAccess(regular),false);
 const rows=[{id:1,metadata:{entity_type:"PROJECT",project_type:"HOME"}},{id:2,metadata:{entity_type:"PROJECT",project_type:"PERSONAL"}},{id:3,metadata:{entity_type:"PROJECT",project_type:"BUSINESS"}},{id:4,metadata:{entity_type:"PROJECT"}},{id:5,metadata:{entity_type:"TASK",project_id:"1"}},{id:6,metadata:{entity_type:"TASK",project_id:"4"}},{id:7,metadata:{entity_type:"TASK",project_id:"999"}},{id:8,metadata:{entity_type:"TASK"}}];
 assert.deepEqual(projectsRecordsForScope(rows,"personal").map(x=>x.id),[1,2,5]);
 assert.deepEqual(projectsRecordsForScope(rows,"business").map(x=>x.id),[3,4,6]);
 assert.equal(projectTypeAllowed("personal","BUSINESS"),false);
 assert.equal(projectTypeAllowed("personal","HOME"),true);
 assert.equal(mobileAppGroupForPath("/customer/projects?scope=personal"),"Personal");
 assert.equal(mobileAppGroupForPath("/customer/projects?scope=business"),"Business");
 const projects=readFileSync("src/pages/CustomerProjects.jsx","utf8");
 assert.match(projects,/key=\{JSON\.stringify\(\[user\.id,scope\]\)\}/);
 assert.match(projects,/if\(!businessScope\|\|busy\|\|loading\|\|error\)return/);
 assert.match(projects,/businessScope&&<><button type="button" onClick=\{\(\)=>seedLaunch/);
});

test("Full Business Home mobile controls stay close to current scoped KPIs with compact equal cards",()=>{
 const office=readFileSync("src/components/sbo/SboCompactOffice.jsx","utf8");
 const css=readFileSync("src/components/sbo/SboCompactOffice.css","utf8");
 const action=office.slice(office.indexOf('aria-label="Business quick actions"'),office.indexOf('aria-label="Team at a glance"'));
 assert.equal((action.match(/<button type="button"/g)||[]).length,6);
 for(const destination of ["/sbo/tech-board","/sbo/invoices","/sbo/leads","/sbo/customers","/sbo/growth"])assert.ok(action.includes(destination));
 assert.match(action,/openPanel\("schedule",event\)/);
 assert.match(office,/mobileOpsReady&&staff.length>0\?/);
 assert.match(office,/String\(ops\?\.business_id\|\|""\)===String\(activeBusinessId\)/);
 assert.match(office,/mobileKpiReady&&kpiRows.some/);
 assert.match(office,/mobileKpiReady&&kpiRows.length>0/);
 assert.match(office,/No schedulable technicians returned/);
 assert.match(office,/sw-sbo-topbar-actions/);
 assert.match(office,/Assign to AI/);assert.match(office,/Message latest ticket/);
 assert.match(css,/\.sw-sbo-action-grid \{[\s\S]*?margin-top:0!important;[\s\S]*?repeat\(3,minmax\(54px,1fr\)\)/);
 assert.match(css,/sw-sbo-topbar-actions \{flex-wrap:nowrap!important/);
 assert.match(css,/sw-sbo-mobile-locked:has\(\.sw-sbo-compact\) nav\.sw-role-mobile-nav\[data-role-theme\] \{[\s\S]*?bottom:0!important/);
 assert.match(css,/safe-area-inset-bottom,0px/);
 assert.match(css,/\.sw-role-mobile-nav-grid \.icon i \{[\s\S]*?background:var\(--sw-classic-gold/);
 assert.match(css,/\.sw-sbo-mobile-team \{ display:none; \}/);
 // A narrow 375px phone and 390px safe-area cases retain the real anchored body.
 assert.deepEqual(businessCanvasBounds(667,110,604,667),{top:110,bottom:67,short:false});
 assert.deepEqual(businessCanvasBounds(844,130,752,844),{top:130,bottom:96,short:false});
});
import {APPROVED_MODULES,modulePrice,CHECKOUT_RELEASED} from "../src/components/upgrade/approvedModuleCatalog.mjs";
test("commercial module display uses approved monthly prices and unreleased checkout is disabled",()=>{
 assert.equal(modulePrice("FINANCE"),"$9.99 / month");assert.equal(modulePrice("FITNESS"),"$9.99 / month");assert.equal(modulePrice("SYDNEY"),"$19.99 / month");assert.equal(modulePrice("PM"),"$49.99 / month");assert.equal(modulePrice("GROWTH"),"$49.95 / month");assert.equal(CHECKOUT_RELEASED,false);
 assert.equal(new Set(APPROVED_MODULES.map(row=>row.key)).size,9);
 assert.equal(modulePrice("LEADS"),"$29.95 / month");assert.equal(modulePrice("SBO"),"$49.95 / month");assert.equal(modulePrice("SBO_FLAT"),"$99.95 / month");
 const plans=readFileSync("src/pages/CustomerPlans.jsx","utf8"),upgrade=readFileSync("src/pages/Upgrade.jsx","utf8");assert.doesNotMatch(plans,/\$12\.99|\$22\.99|\$34\.99/);assert.doesNotMatch(upgrade,/\$0\.99|\$2\.99/);assert.match(upgrade,/if\(!CHECKOUT_RELEASED\)/);
});

test("assistant setup shows only free and approved Sydney Premium with no legacy checkout action",()=>{
 const s=readFileSync("src/pages/SyncAssistantSetup.jsx","utf8");assert.match(s,/modulePrice\("SYDNEY"\)/);assert.match(s,/Full testing access is active/);assert.match(s,/disabled className=.*Checkout pending verification/);assert.doesNotMatch(s,/startJarvisCheckout|startSyncAssistantLiveCheckout|choosePlan\(|\$1\/month|data\?\.plans/);
 const plans=readFileSync("src/pages/CustomerPlans.jsx","utf8");assert.match(plans,/nav\("\/upgrade"\)/);const brief=readFileSync("src/components/sync/SyncAssistantMorningBrief.jsx","utf8");assert.doesNotMatch(brief,/\$1\/month/);
});

test("personal Settings exposes one canonical Plans destination and retains current subscription details",()=>{
 const s=readFileSync("src/pages/CustomerSettings.jsx","utf8");
 assert.match(s,/\["Billing & subscriptions",CreditCard,\["plans","subscriptions","payments","businesspayments","registryFees"\]\]/);
 assert.match(s,/plans:\["Plans & subscriptions","\/customer\/plans\?return=%2Fcustomer%2Fsettings"\]/);
 assert.match(s,/destinations\[id\]\?nav\(destinations\[id\]\[1\]\):setPanel\(id\)/);
 assert.match(s,/Current subscription/);assert.match(s,/SubscriptionManagementPanel/);assert.match(readFileSync("src/components/finance/SubscriptionManagementPanel.jsx","utf8"),/billing\/subscription\/status/);
 assert.doesNotMatch(s,/View plans and subscription options/);
});

test("Plans phone uses anchored compact eight-card catalog, exact personal dock and native drawer without checkout",()=>{
 const s=readFileSync("src/pages/CustomerPlans.jsx","utf8"),css=readFileSync("src/pages/CustomerPlansMobile.css","utf8");
 assert.equal(simpleCustomerModule("/customer/plans","CUSTOMER"),"plans");
 assert.equal(simpleCustomerModule("/customer/plans","PM"),"");
 assert.match(s,/if\(phone\)return <MobilePlans/);assert.match(s,/mobileAppsBounds\(window.innerHeight/);assert.match(s,/data-mobile-plans="true"/);
 assert.match(s,/APPROVED_MODULES.map\(item=>/);assert.match(s,/dialog.showModal\(\)/);assert.match(s,/disabled type="button">Checkout pending verification/);
 assert.match(css,/inset:var\(--plans-top/);assert.match(css,/repeat\(2,minmax\(0,1fr\)\)/);assert.match(css,/overflow-y:auto/);assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(css,/cyan|#22d3ee|#0ea5e9/i);
});

import {invoiceDetailResult,canOpenInvoiceCheckout} from "../src/pages/customerInvoiceDetailState.mjs";
test("customer invoice details fail closed for stale and mismatched responses and keep checkout authority server-owned",()=>{
 const invoice={id:22,can_pay:true,balance_due:"75.00"};
 assert.equal(invoiceDetailResult(22,invoice,4,4),"MATCH");
 assert.equal(invoiceDetailResult(22,invoice,3,4),"STALE");
 assert.equal(invoiceDetailResult(23,invoice,4,4),"MISMATCH");
 assert.equal(invoiceDetailResult(22,null,4,4),"MISMATCH");
 assert.equal(canOpenInvoiceCheckout(invoice,false,false),true);
 for(const item of [{...invoice,can_pay:false},{...invoice,can_pay:undefined},{...invoice,can_pay:"true"},null])assert.equal(canOpenInvoiceCheckout(item,false,false),false);
 assert.equal(canOpenInvoiceCheckout(invoice,true,false),false);
 assert.equal(canOpenInvoiceCheckout(invoice,false,true),false);
 const screen=readFileSync("src/pages/CustomerInvoices.jsx","utf8");
 assert.match(screen,/invoiceDetailResult\(id,result,sequence,detailSequence.current\)/);
 assert.match(screen,/\+\+detailSequence.current;setDetailId\(null\)/);
 assert.match(screen,/canOpenInvoiceCheckout\(selected,busy,detailLoading\)/);
 assert.match(screen,/startInvoiceCheckout\(selected.id\)/);
 assert.match(screen,/data-customer-invoice-flow/);
 assert.match(screen,/desktopProps=\{\{className:"sw-customer-invoice-inline"\}\}/);
 assert.match(screen,/getCustomerInvoiceDetail\(id\)/);
});
test("finance and payment entry points share native phone flow, retain all account operations and cash-fee desktop read-only table",()=>{
 const base=readFileSync("src/pages/CustomerFinanceBase.jsx","utf8"),picker=readFileSync("src/pages/CustomerFinanceRealtime.jsx","utf8"),payment=readFileSync("src/components/finance/DebtPaymentDrawer.jsx","utf8"),drawer=readFileSync("src/components/finance/FinanceFormDrawer.jsx","utf8"),css=readFileSync("src/components/finance/FinanceFormDrawer.css","utf8"),cash=readFileSync("src/pages/CashFeeInvoices.jsx","utf8");
 for(const label of ["Add finance record","Edit debt","Edit financial record","Match accounts","Import debt list"])assert.ok(base.includes('<FinanceFormDrawer label="'+label+'"'));
 assert.match(base,/ResponsiveWorkspaceDrawer label="Financial details"/);
 for(const handler of ["saveManual","saveDebtEdit","saveGenericEdit","linkExistingAccount","importDebtList"])assert.ok(base.includes("onClick={"+handler+"}"));
 assert.match(picker,/FinanceFormDrawer label="Choose a debt payment account"/);
 assert.match(payment,/FinanceFormDrawer label="Record debt payment"/);
 assert.match(payment,/api.post\(\x60\$\{FINANCE_API\}\/debt-payments\/\x60/);
 assert.match(payment,/This records a payment in SyncWorks; it does not send money to the lender/);
 assert.match(drawer,/ResponsiveWorkspaceDrawer label=\{label\}/);
 assert.match(drawer,/desktopProps=\{\{className:desktopOuter\}\}/);
 assert.match(css,/overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain/);
 assert.match(css,/font-size:16px/);
 assert.match(cash,/data-cash-fee-mobile-cards/);
 assert.match(cash,/hidden md:block mt-4 overflow-auto/);
 assert.match(cash,/\/cash-fee-invoices\/\$\{q\}/);
 assert.match(cash,/Read-only access \(works even while locked\)/);
});

import {leaveSettingsDialog,identityViewportBounds} from "../src/pages/settingsNavigationFlow.mjs";
test("Settings Businesses closes native top layer before all three navigations and workspace switch",()=>{
 for(const action of ["manage","business","pm","switch"]){
  const calls=[],dialog={open:true,close(){this.open=false;calls.push("close")}};
  leaveSettingsDialog(dialog,()=>calls.push("clear"),()=>{assert.equal(dialog.open,false);calls.push(action)});
  assert.deepEqual(calls,["close","clear",action]);
 }
 const s=readFileSync("src/pages/CustomerSettings.jsx","utf8");
 assert.match(s,/target\?goFromDrawer\(target\[1\]\):setPanel\(id\)/);
 assert.match(s,/onClick=\{switchWorkspace\}/);
 assert.match(s,/\["workspaceList","Connected workspaces"/);
 assert.match(s,/REGISTRY_SECTIONS\[panel\]/);
 assert.match(s,/businessAdd:\["Add a Business","\/onboarding\/business"/);
 assert.match(s,/pmAdd:\["Add a PM Company","\/onboarding\/property-management"/);
 assert.match(s,/const switchWorkspace=\(\)=>closeSettingsDrawer/);
 assert.match(s,/leaveSettingsDialog\(dialogRef.current/);
});
test("Profile visibility bounds use real visible phone chrome and keyboard without scroll-jumping",()=>{
 const rect=(top,bottom,width=390)=>({top,bottom,height:bottom-top,width});
 assert.deepEqual(identityViewportBounds(667,rect(0,109),[rect(0,0,0),rect(588,667)]),{top:109,bottom:90});
 assert.deepEqual(identityViewportBounds(844,rect(0,115),[rect(0,0,0),rect(754,844)]),{top:115,bottom:96});
 assert.deepEqual(identityViewportBounds(844,rect(0,300),[rect(0,0,0),rect(754,844)],510),{top:115,bottom:340});
 const s=readFileSync("src/pages/IdentitySettings.jsx","utf8"),css=readFileSync("src/pages/IdentitySettingsMobile.css","utf8");
 assert.match(s,/focus\(\{preventScroll:true\}\)/);assert.doesNotMatch(s,/detailRef.current\?\.scrollIntoView/);
 assert.match(s,/role="switch" aria-checked=\{!!checked\}/);
 assert.match(css,/min-height:0;overflow-y:auto;overscroll-behavior:contain/);
 for(const key of ["show_photo_services","show_photo_social","show_photo_groups","show_city_public"])assert.ok(s.includes("saveProfile({ "+key+": value })"));
});

test("compact mobile Home shortcuts and Requests preserve existing scoped entry points",()=>{const home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8"),workspace=readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8"),requests=readFileSync("src/pages/CustomerTickets.jsx","utf8"),css=readFileSync("src/pages/CustomerRequestsMobile.css","utf8");const tiles=home.slice(home.indexOf("const quickUpdates="),home.indexOf("  return (",home.indexOf("const quickUpdates=")));assert.deepEqual([...tiles.matchAll(/label:"([^"]+)"/g)].map(row=>row[1]),["Requests","Business","Workout","Nutrition","Finance","Social"]);assert.match(home,/businessChoices\.length===1\)selectBusiness/);assert.match(workspace,/MOBILE_APP_GROUPS.includes\(event\?\.detail\?\.group\)/);assert.match(requests,/if\(phone&&!embedded\)return/);assert.match(requests,/aria-label="Filter requests"/);assert.match(requests,/aria-label="Refresh requests"/);assert.match(requests,/ticketVerified/);assert.match(requests,/encodeURIComponent\("\/customer\/tickets"\)/);assert.match(css,/position:fixed;inset:var\(--requests-top/);assert.match(css,/overflow:auto/);});

import {HOME_CARD_CHOICES,validateHomeCards,readHomeCards,writeHomeCards} from "../src/components/customer/homeCardPreferences.mjs";
import {verifiedMobileRoleLinks,portalWorkspaceStatus} from "../src/components/navigation/verifiedMobileRoleLinks.mjs";
test("Two customizable Home cards are account-scoped, distinct and canonical",()=>{const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};assert.deepEqual(readHomeCards("one",storage),["fitness","finance"]);assert.equal(writeHomeCards("one",storage,["sports","projects"]),true);assert.deepEqual(readHomeCards("one",storage),["sports","projects"]);assert.deepEqual(readHomeCards("two",storage),["fitness","finance"]);assert.equal(writeHomeCards("one",storage,["sports","sports"]),false);assert.equal(writeHomeCards("one",storage,["/pm","finance"]),false);assert.deepEqual(validateHomeCards(["invalid","fitness"]),["fitness","finance"]);assert.equal(writeHomeCards(null,storage,["sports","finance"]),false);assert.equal(HOME_CARD_CHOICES.some(row=>row.route==="/pm"),false);const h=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");assert.doesNotMatch(h,/cardSelection.map/);const s=readFileSync("src/pages/CustomerSettings.jsx","utf8");assert.doesNotMatch(s,/phone&&<HomeCardSettings/);});
test("Phone switcher only lists verified tenant and active employee memberships",()=>{assert.deepEqual(verifiedMobileRoleLinks(null,null),{tenant:false,employees:[]});assert.deepEqual(verifiedMobileRoleLinks({account:{tenant_id:4}},[{business:9,is_active:true},{business:7,is_active:false},{business:9,is_active:true},{business:8}]),{tenant:true,employees:["9"]});const g=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");assert.match(g,/portalStatus.tenant/);assert.match(g,/visibleRoleLinks.employees/);assert.match(g,/getToken\(\)===token/);assert.match(g,/expectedAuthToken:token/);assert.match(g,/setActiveBusinessId\?\.\(id\);setMode\("EMPLOYEE"\)/);assert.match(g,/filter\(item=>!phoneMode\|\|!\["\/tenant","\/investor\/properties"\].includes\(item.to\)\)/);});

test("Home attention uses one native dialog with bounded pages and separate completion/archive actions",()=>{const h=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8"),css=readFileSync("src/components/customer/MobileAttentionTopV35.css","utf8");assert.match(h,/attentionDialog.current\?\.close\(\);setActivePanel\(null\)/);assert.match(h,/dialog.showModal\(\)/);assert.match(h,/listItems.slice\(pageIndex\*3,pageIndex\*3\+3\)/);assert.match(h,/finishTask\(item\)/);assert.match(h,/archiveAttention\(item\)/);assert.match(h,/restoreAttention\(item.id\)/);assert.match(h,/Archive all reminders/);assert.match(h,/requestAnimationFrame\(\(\)=>window.dispatchEvent\(new Event\("sync-assistant:open-alerts"\)\)\)/);assert.match(css,/\.sw-home-attention-dialog\[data-attention-theme=light\]/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/\.sw-home-attention-body\{min-height:0;overflow:auto/);});

import {inspectReceiptStatement,compareReceipt,receiptCents,receiptDay} from "../src/components/finance/financialReceiptPreview.mjs";
test("Financial Connections local CSV review never guesses dates, duplicate IDs or settled receipts",()=>{
 const csv='\uFEFFAccount statement,\r\nTransaction ID,Datetime,Amount (total),Status,Note\r\n"ABC","2026-12-11 10:00:00",+$510.00,Complete,"contains, comma"\r\nDEF,12/17/2026,-$18.25,Pending,\r\nDUP,2026-12-18,10,Complete,\r\ndup,2026-12-18,10,Complete,\r\nBAD,2026-02-30,10,Complete,';
 const rows=inspectReceiptStatement(csv,"VENMO");
 assert.equal(rows.length,5);
 assert.equal(rows[0].amountCents,51000);
 assert.equal(rows[1].amountCents,-1825);
 assert.equal(rows[2].duplicate,true);assert.equal(rows[3].duplicate,true);
 assert.equal(rows[4].valid,false);
 assert.equal(compareReceipt(rows,{date:"2026-12-11",amount:"510",reference:"ABC"}).state,"CANDIDATE");
 assert.equal(compareReceipt(rows,{date:"2026-12-11",amount:"509",reference:"ABC"}).state,"DIFFERENT");
 assert.equal(compareReceipt(rows,{date:"2026-12-18",amount:"10",reference:"dup"}).state,"AMBIGUOUS");
 assert.equal(compareReceipt(rows,{date:"2026-12-17",amount:"-18.25",reference:"DEF"}).state,"STATUS_REVIEW");
 assert.equal(compareReceipt(rows,{date:"2026-12-18",amount:"10",reference:"nope"}).state,"NOT_FOUND");
 assert.equal(receiptCents("($1,024.50)"),-102450);assert.equal(receiptCents("1,2.00"),null);assert.equal(receiptDay("2026-02-30"),null);
 assert.throws(()=>inspectReceiptStatement("Date,Amount\n2026-12-01,1","CASH_APP"),/unique/);
 assert.throws(()=>inspectReceiptStatement('Date,Amount,Transaction ID\n"unclosed',"CASH_APP"),/Unclosed/);
 const settings=readFileSync("src/pages/CustomerSettings.jsx","utf8"),panel=readFileSync("src/components/finance/FinancialConnectionsPanel.jsx","utf8"),finance=readFileSync("src/pages/CustomerFinanceBase.jsx","utf8");
 assert.match(settings,/Financial Connections/);assert.match(settings,/FinancialConnectionsPanel key=\{financialAccount/);
 assert.match(panel,/await file\.text\(\)/);assert.match(panel,/getToken\(\)!==token/);assert.match(panel,/Existing ledger duplicates have not been checked/);
 assert.doesNotMatch(panel,/api\.post\(|localStorage|sessionStorage|fetch\(|FormData/);
 assert.match(panel,/No automatic import, payment or connection activation/);
 assert.match(finance,/hasFinanceAccess&&connectionEntry/);
});

test("Home today task count uses Tasks due-date views and truthful partial/stale states",async()=>{
 const {homeTodayTaskCount}=await import("../src/components/customer/customerMobileLayout.mjs");
 const now=new Date(2026,11,28,12);
 const rows=[{status:"ACTIVE",metadata:{entity_type:"TASK",task_status:"OPEN",task_deadline:"2026-12-27"}},{status:"ACTIVE",metadata:{entity_type:"TASK",task_status:"OPEN",task_deadline:"2026-12-28"}},{status:"ACTIVE",metadata:{entity_type:"TASK",task_deadline:"2026-12-29"}},{status:"ACTIVE",metadata:{entity_type:"TASK",task_unscheduled:true}},{status:"ACTIVE",metadata:{entity_type:"TASK",task_status:"DONE",task_deadline:"2026-12-28"}}];
 assert.equal(homeTodayTaskCount(rows,[],now,"ready"),"2 to do today");
 assert.equal(homeTodayTaskCount(rows,[{deadline:"2026-12-28"}],now,"ready"),"3 to do today");
 assert.equal(homeTodayTaskCount(rows,[],now,"partial"),"2+ to do today");
 assert.equal(homeTodayTaskCount(rows,[],now,"stale"),"2 to do today · last check");
 assert.equal(homeTodayTaskCount([],[],now,"unavailable"),"Open to check");
 const api=readFileSync("src/api/homeSnapshot.js","utf8");
 assert.match(api,/token===token|cached.token===token/);assert.match(api,/generation!==gen/);assert.match(api,/cached.day===day/);
 assert.match(readFileSync("src/api/homeSnapshotCache.mjs","utf8"),/5\*60\*1000/);assert.doesNotMatch(api,/localStorage|api.post/);
});

test("desktop customer cockpit keeps office optional and never duplicates the mobile Home",()=>{
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 const desktop=readFileSync("src/pages/CustomerDashboard.jsx","utf8");
 const desktopBranch=responsive.slice(responsive.indexOf("  if (!phoneMode) {"),responsive.indexOf("  return (\n    <div className=\"sw-workspace-root sw-customer-mobile-viewport"));
 assert.equal(isCustomerPhoneViewport(1890,962),false);
 assert.equal(isCustomerPhoneViewport(1440,900),false);
 assert.equal(isCustomerPhoneViewport(390,844,true,true),true);
 assert.match(desktopBranch,/<CustomerDashboard workspaceTheme/);
 assert.match(desktopBranch,/if\(!desktopOffice\)return[\s\S]*?<DesktopCustomerHome/);
 assert.match(responsive,/if\(!simpleHome\)return;\s*void loadMobileSnapshot/);
 assert.doesNotMatch(desktopBranch,/<MobileCustomerCommandCenter/);
 assert.doesNotMatch(desktop,/<MobileCustomerCommandCenter/);
 assert.match(desktop,/<ImmersiveWorkspaceHome/);
 assert.match(desktop,/<DesktopActionAlerts/);
 assert.match(desktop,/<OfficeAgentDock/);
 assert.doesNotMatch(responsive,/loadDesktopSnapshot|fetchPersonalCalendarEvents/);
 assert.equal((responsive.match(/<MobileCustomerCommandCenter/g)||[]).length,1);
});

test("Phone Home and Apps clear glass has thin neutral edges, no inner icon rings and retains focus",async()=>{
 const home=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8"),apps=readFileSync("src/components/customer/CustomerAppsPaged.css","utf8"),component=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 assert.match(home,/\[data-customer-mobile-home="true"\]:not\(\[data-workspace-theme="light"\]\) \.sw-simple-mobile-home \.sw-simple-update-grid>button\{\s*border-color:rgba\(255,255,255,\.12\)!important/);
 assert.match(home,/\.sw-simple-app-icon\{\s*border:0;background:transparent!important;box-shadow:none!important/);
 assert.match(home,/:focus-visible\{outline:2px solid var\(--simple-accent\)/);
 assert.match(apps,/\[data-simple-apps="true"\]\[data-motion-layout="phone"\]:not\(\[data-office-drawer-theme="light"\]\) :is\(\.sw-workspace-app-grid button,\.sw-app-folder-grid>button\)/);
 assert.match(apps,/\.sw-app-folder-icon\{\s*border:0;background:transparent!important/);
 assert.match(apps,/:focus-visible\{\s*outline:2px solid var\(--app-catalog-active\)/);
 const {nextHomeAppointment}=await import("../src/components/customer/customerMobileLayout.mjs");
 const now=new Date(2026,11,28,12),tomorrow=new Date(2026,11,29,9).toISOString(),later=new Date(2026,11,30,9).toISOString();
 const data=[{id:1,start_at:tomorrow,metadata:{entity_type:"TASK"}},{id:2,start_at:later,status:"ACTIVE"},{id:3,start_at:tomorrow,status:"CANCELLED"},{id:4,start_at:tomorrow,status:"ACTIVE"}];
 assert.equal(nextHomeAppointment(data,now,"ready").id,4);
 assert.equal(nextHomeAppointment(data,now,"unavailable"),null);
 assert.equal(nextHomeAppointment([],now,"ready"),null);
 assert.match(component,/className="sw-simple-next-event"/);
});

test("Settings registry phone routes open one actionable drawer and use canonical display prices",async()=>{
 const {registryPhonePanel,registryPanelFromSearch,REGISTRY_SECTIONS}=await import("../src/pages/settingsRegistryNavigation.mjs");
 assert.equal(registryPhonePanel("?tab=CONNECTIONS&registry=1"),"connections");
 assert.equal(registryPhonePanel("?tab=CONNECTIONS&section=workspaces"),"workspaceList");
 assert.equal(registryPhonePanel("?tab=FEES"),"registryFees");
 assert.equal(registryPhonePanel("?tab=ACCESS"),"registryAccess");
 assert.equal(registryPhonePanel("?tab=unknown"),"registryAll");
 assert.equal(registryPanelFromSearch("?registryPanel=workspaceList"),"workspaceList");
 assert.equal(registryPanelFromSearch("?registryPanel=__proto__"),null);
 assert.equal(REGISTRY_SECTIONS.connections,"services");
 const hub=readFileSync("src/pages/SettingsHub.jsx","utf8"),settings=readFileSync("src/pages/CustomerSettings.jsx","utf8"),css=readFileSync("src/pages/PersonalSettingsGroups.css","utf8");
 assert.match(settings,/SettingsHub embeddedSection=\{REGISTRY_SECTIONS\[panel\]\} onNavigate=\{goFromDrawer\}/);
 assert.match(settings,/goFromDrawer=\(route\)=>closeSettingsDrawer\(\(\)=>nav\(route\)\)/);
 assert.doesNotMatch(settings,/>Manage connections<\/Button>/);
 assert.match(settings,/aria-label="Back to category"/);
 assert.match(settings,/aria-label="Close settings drawer"/);
 assert.match(hub,/if\(phone&&!embeddedSection\)return <Navigate replace/);
 assert.match(hub,/title="Finance"[^\n]+price=\{modulePrice\("FINANCE"\)\}/);
 assert.doesNotMatch(hub,/\$0\.99|\$2\.99/);
 assert.match(hub,/name="Growth OS" price=\{modulePrice\("GROWTH"\)\}/);
 assert.match(hub,/if\(embeddedSection\)return <div data-embedded-registry="true"/);
 assert.match(hub,/!registry \? "Not verified"/);
 assert.match(hub,/provider availability is checked inside Finance/);
 assert.match(hub,/nav\(tenantConnected \? "\/tenant" : "\/tenant\/accept"\)/);
 assert.match(settings,/nav\("\/customer\/settings",\{replace:true\}\)/);
 assert.match(css,/dialog\[data-personal-settings-phone=true\] \.sw-registry-action/);
 assert.match(css,/sw-settings-drawer-control:not\(:focus-visible\)/);
});

test("Mobile checkout estimate uses canonical selections without promo or checkout activation",async()=>{
 const {toggleEstimateModule,estimatePlanModules,estimateMoney,CHECKOUT_RELEASED}=await import("../src/components/upgrade/approvedModuleCatalog.mjs");
 assert.deepEqual(toggleEstimateModule(["LEADS","FITNESS"],"SBO"),["FITNESS","SBO"]);
 assert.deepEqual(toggleEstimateModule(["SBO","FITNESS"],"LEADS"),["FITNESS","LEADS"]);
 assert.deepEqual(toggleEstimateModule(["SBO"],"SBO"),[]);
 assert.deepEqual(toggleEstimateModule([],"FAKE"),[]);
 assert.equal(estimatePlanModules(["SBO","LEADS"]).totalCents,2995);
 assert.equal(estimatePlanModules(["SBO","SBO","FITNESS","FINANCE"]).totalCents,6993);
 assert.equal(estimatePlanModules(["SBO","GROWTH"]).totalCents,9990);
 assert.equal(estimatePlanModules(["SBO","GROWTH"]).possibleBundle,true);
 assert.equal(estimatePlanModules(["LEADS","GROWTH"]).possibleBundle,false);
 assert.equal(estimateMoney(6993),"$69.93");
 assert.deepEqual(toggleEstimateModule(["LEADS","SBO","GROWTH"],"SBO_FLAT"),["GROWTH","SBO_FLAT"]);
 assert.equal(estimatePlanModules(["LEADS","SBO","SBO_FLAT"]).totalCents,9995);
 assert.equal(estimatePlanModules(["SBO_FLAT","GROWTH"]).totalCents,14990);
 assert.equal(estimatePlanModules(["SBO_FLAT","GROWTH"]).possibleBundle,true);
 assert.equal(CHECKOUT_RELEASED,false);
 const p=readFileSync("src/pages/CustomerPlans.jsx","utf8");
 assert.match(p,/location.state\?\.businessPlanReview/);
 assert.match(p,/toggleEstimateModule\(current,key\)/);
 assert.match(p,/disabled type="button">Checkout pending verification/);
 assert.match(p,/Promotion code unavailable until billing verification" type="text" disabled/);
 assert.doesNotMatch(p,/api\.(post|get)|upgrade-to-sbo-promo|billing\/preview/);
 assert.match(p,/Not applied to this estimate/);
});

test("Compact phone weather retains truthful forecast period source freshness and stale states",async()=>{
 const {normalizeFreeHomeForecast}=await import("../src/api/freeHomeForecast.mjs"),{weatherDisplaySnapshot,WEATHER_SNAPSHOT_MAX_AGE_MS}=await import("../src/api/currentWeatherSnapshot.mjs");
 const {homeWeatherGlance}=await import("../src/components/customer/homeWeatherGlance.mjs");
 const now=Date.UTC(2026,11,28,19),base={available:true,kind:"FORECAST",source:"NWS",location_type:"SAVED_HOME_CITY",fetched_at:new Date(now-11*60000).toISOString(),forecast:{name:"This Afternoon",description:"Sunny",temp_f:54,precipitation_probability:0,start:new Date(now-3600000).toISOString(),end:new Date(now+3600000).toISOString()}};
 const forecast=normalizeFreeHomeForecast({...base,location_city:"Montgomery"},now),card=homeWeatherGlance("forecast",forecast,now);
 assert.equal(card.kind,"forecast");assert.equal(card.temperature,"54°");assert.equal(card.condition,"Sunny");assert.equal(card.period,"Afternoon");assert.equal(card.precip,"0% precip");assert.equal(card.source,"Montgomery");assert.equal(card.freshness,"11m");assert.equal(card.icon,"sun");assert.match(card.label,/NWS forecast for Montgomery: This Afternoon, 54 degrees Fahrenheit/);assert.match(card.label,/fetched 11m ago/);
 const withMoisture={...base,location_city:"Montgomery",hourly_moisture:{fetched_at:new Date(now-60000).toISOString(),start:new Date(now-300000).toISOString(),end:new Date(now+3300000).toISOString(),humidity_percent:0,dew_point_f:-5}};
 const moistureForecast=normalizeFreeHomeForecast(withMoisture,now);
 const moistureCard=homeWeatherGlance("forecast",moistureForecast,now);assert.deepEqual(moistureCard.moisture,{humidity:"0%",dewPoint:"-5°"});assert.match(moistureCard.label,/hourly forecast: humidity 0%, dew point -5 degrees Fahrenheit/);
 assert.equal(homeWeatherGlance("forecast",moistureForecast,now+3300000).moisture,null);
 const partial={...withMoisture,hourly_moisture:{...withMoisture.hourly_moisture,humidity_percent:101,dew_point_f:0}};
 assert.deepEqual(homeWeatherGlance("forecast",normalizeFreeHomeForecast(partial,now),now).moisture,{humidity:"",dewPoint:"0°"});
 for(const patch of [{start:new Date(now+300000).toISOString()},{end:new Date(now).toISOString()},{humidity_percent:"50",dew_point_f:null},{fetched_at:new Date(now-3*3600000).toISOString()}])assert.equal(homeWeatherGlance("forecast",normalizeFreeHomeForecast({...withMoisture,hourly_moisture:{...withMoisture.hourly_moisture,...patch}},now),now).moisture,null);
 assert.equal(card.moisture,null);
 const longCity="Very Long City Name With Many Words";const longCard=homeWeatherGlance("forecast",normalizeFreeHomeForecast({...base,location_city:longCity},now),now);assert.equal(longCard.source,longCity);assert.ok(longCard.label.includes(longCity));
 assert.equal(homeWeatherGlance("forecast",normalizeFreeHomeForecast({...base,location_city:"123 Main St"},now),now).source,"City unverified");
 const cold=normalizeFreeHomeForecast({...base,location_type:"SAVED_PROFILE_CITY",forecast:{...base.forecast,temp_f:-15,description:"Partly Cloudy With Patchy Freezing Fog",precipitation_probability:null}},now);
 const coldCard=homeWeatherGlance("forecast",cold,now);assert.equal(coldCard.temperature,"-15°");assert.equal(coldCard.condition,"Partly Cloudy With Patchy Freezing Fog");assert.equal(coldCard.precip,"Precip. unavailable");assert.equal(coldCard.source,"City unverified");
 assert.equal(homeWeatherGlance("forecast",forecast,now+7200000).kind,"expired");assert.equal(homeWeatherGlance("forecast",forecast,now+7200000).temperature,undefined);
 const missing=normalizeFreeHomeForecast({...base,forecast:{...base.forecast,temp_f:null}},now);assert.equal(homeWeatherGlance("forecast",missing,now).temperature,"—");
 const recent=weatherDisplaySnapshot({current:{temp_f:0,description:"Cloudy"}},now);
 const current=homeWeatherGlance("ready",recent,now);assert.equal(current.temperature,"0°");assert.equal(current.period,"Recent conditions");assert.equal(current.kind,"recent");assert.equal(current.source,"Last checked");
 assert.equal(homeWeatherGlance("ready",recent,now+WEATHER_SNAPSHOT_MAX_AGE_MS+1).temperature,undefined);
 for(const kind of ["disabled","location_required","us_only","loading","unavailable"]){const unavailable=homeWeatherGlance(kind,null,now);assert.equal(unavailable.kind,kind);assert.equal(unavailable.temperature,undefined);assert.ok(unavailable.condition);}
 const css=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8"),mobile=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 assert.match(css,/\.sw-simple-mobile-home \.sw-simple-weather\{[^}]*width:clamp\(126px,40vw,170px\);height:56px;min-height:56px/);
 assert.match(css,/\.sw-simple-weather\[data-weather-moisture=true\]\{[^}]*height:68px;min-height:68px/);
 assert.match(mobile,/weatherCard\.moisture\|\|weatherCard\.wind\)&&<span className="sw-weather-moisture"/);
 assert.match(mobile,/Humidity \{weatherCard.moisture.humidity\}/);
 assert.match(css,/\.sw-weather-condition\{[^}]*-webkit-line-clamp:2/);
 assert.match(css,/\.sw-weather-sub>span[^}]*text-overflow:ellipsis/);
 assert.match(css,/\.sw-simple-weather:focus-visible/);
 assert.match(mobile,/Open 7-day forecast\. \$\{weatherCard.label\}/);
 // Verify the CSS contract leaves room for the greeting/clock at representative
 // phone widths. This is a sizing regression check, not a screenshot assertion.
 for(const width of [320,390,430]){const cardWidth=Math.min(170,Math.max(126,width*.4));const remaining=width-(width<=360?16:20)-8-cardWidth;assert.ok(cardWidth>=126&&cardWidth<=170);assert.ok(remaining>=168);}
});

test("Help center uses actual role-aware routes and deterministic suggestions without paid AI",async()=>{
 const {HELP_GUIDES,searchHelp,safeHelpReturn,guideLinkAllowed,supportWorkspace}=await import("../src/components/help/helpGuides.mjs");
 for(const key of ["personal.start","personal.request","personal.calendar","business.setup","business.ticket","business.performance","payments.invoice","communication.sms","sync.daily"])assert.ok(HELP_GUIDES.some(row=>row.key===key),key);
 assert.equal(searchHelp("how do I unsubscribe?")[0].key,"plans.manage");
 assert.equal(searchHelp("zzunknown").length,0);
 assert.equal(safeHelpReturn("//evil.example","SBO"),"/sbo");
 assert.equal(safeHelpReturn("/customer/tasks","PM"),"/customer/tasks");
 assert.equal(guideLinkAllowed(HELP_GUIDES.find(row=>row.key==="business.ticket"),{}),false);
 assert.equal(guideLinkAllowed(HELP_GUIDES.find(row=>row.key==="business.ticket"),{business:true}),true);
 assert.equal(guideLinkAllowed(HELP_GUIDES.find(row=>row.key==="property.management"),{}),false);
 const rows=[{business_id:2,business:{id:2,name:"Synthetic",owner:7}}];
 assert.equal(supportWorkspace(rows,2,7).owner,true);
 assert.equal(supportWorkspace(rows,2,9).owner,false);
 assert.equal(supportWorkspace(rows,3,7),null);
 assert.equal(supportWorkspace([{business_id:2,business:{id:3}}],2,7),null);
 const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),help=readFileSync("src/components/help/MobileHelpCenter.jsx","utf8"),support=readFileSync("src/pages/Support.jsx","utf8"),mobile=readFileSync("src/components/help/MobileSupport.jsx","utf8");
 assert.match(header,/to="\/learn" state=\{\{returnTo:location.pathname\+location.search\}\}/);
 assert.match(header,/\/support\?view=quick&return=/);assert.match(header,/icon=\{Headset\}/);
 assert.match(help,/Instant built-in guide suggestions, not live chat or paid AI/);
 assert.match(help,/ResponsiveWorkspaceDrawer/);
 assert.doesNotMatch(help,/api\.(post|get)|sync-ai\//);
 assert.match(support,/include_business: false/);
 assert.match(support,/api.get\("\/me\/businesses\/",\{timeout:5000,expectedAuthToken:token\}/);
 assert.match(support,/api.post\("\/support\/requests\/", payload,\{expectedAuthToken:token\}\)/);
 assert.match(mobile,/Review ticket/);assert.match(mobile,/Send ticket/);
 assert.match(mobile,/checked=\{form.include_business\}/);
});
test("Unsubscribe review is read-only and honest about missing module and next bill confirmation",async()=>{
 const {registryPanelFromSearch}=await import("../src/pages/settingsRegistryNavigation.mjs");
 assert.equal(registryPanelFromSearch("?registryPanel=subscriptions"),"subscriptions");
 const settings=readFileSync("src/pages/CustomerSettings.jsx","utf8"),panel=readFileSync("src/components/finance/SubscriptionManagementPanel.jsx","utf8");
 assert.match(settings,/SubscriptionManagementPanel key=\{financialAccount\|\|"unverified"\}/);
 assert.match(panel,/api.get\("\/billing\/subscription\/status\/",\{params,expectedAuthToken:token/);
 assert.match(panel,/scope:safeScope/);
 assert.match(panel,/status_source/);
 assert.match(panel,/Invoice amount<\/span><b>Not verified/);
 assert.match(panel,/Invoice date<\/span><b>Not verified/);
 assert.match(panel,/No cancellation has been requested/);
 assert.match(panel,/<button type="button" disabled>Confirm cancellation unavailable/);
 assert.doesNotMatch(panel,/api.post|stripe.Subscription.modify|subscription\/cancel\//);
 assert.match(panel,/\/support\?view=new&topic=billing/);
});

test("Quick Support opens in native phone drawer with no paid AI, duplicate back, or guessed email",async()=>{
 const mobile=readFileSync("src/components/help/MobileSupport.jsx","utf8"),support=readFileSync("src/pages/Support.jsx","utf8"),css=readFileSync("src/components/help/HelpCenterPhone.css","utf8");
 const {simpleCustomerModule}=await import("../src/components/customer/customerMobileLayout.mjs");const {parentRouteFor}=await import("../src/components/navigation/routeOwnership.mjs");
 assert.equal(simpleCustomerModule("/support","CUSTOMER"),"support");assert.equal(parentRouteFor("/support","?view=quick&return=%2Fsbo","CUSTOMER",{CUSTOMER:true,SBO:true}),"/sbo");
 assert.match(mobile,/initialView==="quick"/);assert.match(mobile,/label="Quick Support"/);assert.match(mobile,/aria-label="Close Quick Support"/);assert.match(mobile,/searchHelp\(question\)/);assert.match(mobile,/Email support is not configured/);assert.match(mobile,/My tickets/);assert.doesNotMatch(mobile,/mailto:|api\.(post|get)|aria-label="Back"/);assert.match(support,/timeout:7000/);assert.match(css,/\.sw-quick-support-bubble/);
});

test("Owner workspace visibility preserves full membership and requires explicit reviewed hide",()=>{
 const panel=readFileSync("src/components/help/WorkspaceVisibilityPanel.jsx","utf8"),auth=readFileSync("src/auth/AuthContext.jsx","utf8"),header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),settings=readFileSync("src/pages/CustomerSettings.jsx","utf8");
 assert.match(settings,/Manage test workspaces/);assert.match(panel,/String\(row.business\?\.owner\)===owner/);assert.match(panel,/confirm_name:name,confirm_test_workspace:attest/);assert.match(panel,/name!==review.name/);assert.match(panel,/Restore to my workspace list/);assert.match(panel,/does not stop billing or Marketplace activity/);assert.doesNotMatch(panel,/api.delete|business\.is_active/);assert.match(auth,/setMyBusinesses\(list\)/);assert.match(auth,/const visible=list.filter\(row=>row\?\.workspace_hidden!==true\)/);assert.match(header,/member\?\.workspace_hidden!==true/);
});

test("Phone main Dashboards shows role-verified owner and tenant, no duplicate Quick links or theme footer",()=>{
 const fulfilled=data=>({status:"fulfilled",value:{data}}),missingTenant={status:"rejected",reason:{response:{status:404,data:{detail:"No connected tenant account was found."}}}};
 assert.deepEqual(portalWorkspaceStatus(fulfilled({tenant:{id:4}}),fulfilled({portfolios:[{grant_id:8,properties:[]}]})),{tenant:"connected",owner:"connected"});
 assert.deepEqual(portalWorkspaceStatus(missingTenant,fulfilled({portfolios:[]})),{tenant:"unlinked",owner:"unlinked"});
 assert.deepEqual(portalWorkspaceStatus({status:"rejected",reason:{}},fulfilled({unexpected:[]})),{tenant:"unavailable",owner:"unavailable"});
 assert.deepEqual(verifiedMobileRoleLinks(null,[{business:1,is_active:true,role:"OWNER"},{business:2,is_active:true,role:"TECHNICIAN"}]),{tenant:false,employees:["2"]});
 const nav=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");assert.match(nav,/to="\/investor\/properties"/);assert.match(nav,/to="\/tenant"/);assert.match(nav,/Connect by invite/);assert.match(nav,/Open portal · verify access/);assert.match(nav,/employees.filter\(id=>!ownedWorkspaceIds.has\(id\)\)/);assert.match(nav,/!phoneMode&&<footer className="sw-global-menu-foot"/);
});

test("Sydney Home bubble opens native account-scoped text drawer with verified metering gate and no auto calls",()=>{
 const home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8"),drawer=readFileSync("src/components/customer/SydneyQuickChat.jsx","utf8"),full=readFileSync("src/pages/SyncAssistant.jsx","utf8"),css=readFileSync("src/components/customer/SydneyQuickChat.css","utf8");
 assert.match(home,/onClick=\{openSydneyQuick\}/);assert.match(home,/owner!==quickOwnerRef.current\|\|session!==getToken\(\)/);assert.match(home,/quickCurrent\?\.open&&<SydneyQuickChat/);assert.match(drawer,/WorkspaceDrawer label="Sydney conversation" variant="sheet"/);assert.match(drawer,/api.get\("\/sync-ai\/assistant\/quick-chat\/"/);assert.match(drawer,/data.history_available===true/);assert.match(drawer,/data.chat_ready===true/);assert.match(drawer,/status\?\.chat_ready===true/);assert.match(drawer,/if\(\(!ready&&!quick\)\|\|busy/);assert.match(drawer,/Messaging is paused until usage limits are verified/);assert.doesNotMatch(drawer,/localStorage|synthesizeSyncSpeech|sendSyncAiMessage|geolocation/);assert.match(full,/HISTORY_KEY\+":"\+account/);assert.doesNotMatch(full,/loadJson\(HISTORY_KEY|saveJson\(HISTORY_KEY/);assert.match(css,/height:min\(58dvh,440px\)/);
});

test("Missing verified city triggers bounded focus refresh only and no fabricated name",()=>{const src=readFileSync("src/api/homeForecast.js","utf8"),glance=readFileSync("src/components/customer/homeWeatherGlance.mjs","utf8");assert.match(src,/cityRetryScope!==scope/);assert.match(src,/Date.now\(\)-entry.checkedAt>=60000/);assert.doesNotMatch(src,/setInterval|geolocation/);assert.match(glance,/City unverified/);});

test("Sydney chat bubbles collapse long saved replies without editing any text or inventing task counts",()=>{
 const short="Hi Jacob. How can I help?";assert.deepEqual(describeSydneyReply(short),{text:short,collapsed:false,label:""});
 const tasks="Tasks:\nTask #14: Review workout\nTask #14: Review workout\nTask #15: Book appointment";assert.deepEqual(describeSydneyReply(tasks),{text:tasks,collapsed:true,label:"Task list · 3 listed items"});
 const realStyle="A — OPEN · NORMAL · no saved deadline · task #10\nB — OPEN · NORMAL · no saved deadline · task #11\nB — OPEN · NORMAL · no saved deadline · task #12";assert.equal(describeSydneyReply(realStyle).label,"Task list · 3 listed items");assert.equal(describeSydneyReply(realStyle).text,realStyle);
 const long="x".repeat(400);assert.deepEqual(describeSydneyReply(long),{text:long,collapsed:true,label:"Long reply · See more"});
 const list="1. First\n2. Second\n3. Third";assert.equal(describeSydneyReply(list).collapsed,false);
 const drawer=readFileSync("src/components/customer/SydneyQuickChat.jsx","utf8"),style=readFileSync("src/components/customer/SydneyQuickChat.css","utf8");assert.match(drawer,/sw-sydney-outgoing/);assert.match(drawer,/sw-sydney-incoming/);assert.match(drawer,/<details><summary>/);assert.match(drawer,/scrollTop=body.scrollHeight/);assert.match(style,/overflow-y:auto/);assert.match(drawer,/Draft only · AI chat paused/);
});

test("Sydney opens immediately, aborts read on close, and gates all history/composer behind per-open access",()=>{
 const home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8"),drawer=readFileSync("src/components/customer/SydneyQuickChat.jsx","utf8"),style=readFileSync("src/components/customer/SydneyQuickChat.css","utf8"),hook=readFileSync("src/components/customer/useSydneyLauncherAccess.js","utf8");
 assert.match(home,/function openSydneyQuick\(\)/);assert.doesNotMatch(home,/await verifySydneyAccess/);assert.match(home,/sydneyLauncherVisible\|\|!owner/);
 assert.match(drawer,/if\(requestRef.current\)return/);assert.match(drawer,/requestRef.current\?\.abort\(\)/);assert.match(drawer,/verified&&history.length/);assert.match(drawer,/verified&&<form/);assert.match(drawer,/checking\?<div className="sw-sydney-opening"/);assert.match(style,/prefers-reduced-motion:reduce/);assert.match(hook,/if\(verifiedToken.current!==token\)/);
 assert.equal(quickTaskIntent("What’s today’s tasks?"),true);assert.equal(quickTaskIntent("What are my tasks today?"),true);assert.equal(quickTaskIntent("What’s today’s tasks? Also delete them."),false);assert.equal(quickTaskIntent("send my tasks to other person"),false);assert.match(drawer,/r.data\?\.reply_kind!=="QUICK_TASKS"/);
});
test("Home partial refresh retains only complete scoped slices until bounded last-known expiry",()=>{
 const base=mergeHomeSnapshotSlices(null,{events:[{id:1}],tasks:[{id:2}],events_complete:true,tasks_complete:true},1000);
 const partial=mergeHomeSnapshotSlices(base,{events:[],tasks:[{id:3}],events_complete:false,tasks_complete:true},2000);
 const value=readHomeSnapshotSlices(partial,2000);assert.deepEqual(value.events,[{id:1}]);assert.equal(value.events_stale,true);assert.deepEqual(value.tasks,[{id:3}]);assert.equal(value.tasks_stale,false);assert.equal(value.freshComplete,false);
 const expired=readHomeSnapshotSlices(partial,1000+HOME_SNAPSHOT_LAST_KNOWN_MS);assert.deepEqual(expired.events,[]);assert.equal(expired.events_complete,false);assert.equal(expired.tasks_complete,true);
 const source=readFileSync("src/api/homeSnapshot.js","utf8"),page=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");assert.match(source,/cached.token===token&&cached.owner===String\(owner\)&&cached.day===day/);assert.match(source,/expectedAuthToken:token/);assert.match(page,/snapshotProof.session===snapshotSession/);assert.match(page,/attemptMs:7000,retry:true/);
});

test("Sydney full and compact chat share canonical personal endpoint and retain an ambiguous request receipt",()=>{
 const api=readFileSync("src/api/syncAi.js","utf8"),full=readFileSync("src/pages/SyncAssistant.jsx","utf8"),drawer=readFileSync("src/components/customer/SydneyQuickChat.jsx","utf8"),home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 assert.match(api,/getPersonalSydneyStatus/);assert.match(api,/if\(normalizedWorkspace==="personal"\)/);assert.match(api,/api.post\("\/sync-ai\/assistant\/quick-chat\/"/);assert.match(api,/request_id:requestId/);assert.match(api,/expectedAuthToken:token/);
 assert.match(full,/workspace==="personal"\?await getPersonalSydneyStatus\(\)/);assert.match(full,/prior\?\.session===session&&prior\?\.message===message/);assert.match(full,/result.request_id!==requestId/);assert.match(full,/workspace!=="personal"&&\(settings.autoSpeakResponses/);
 assert.match(drawer,/receipt\?\.message===message/);assert.match(drawer,/r.data\?\.request_id!==requestId/);assert.match(home,/receipt:current\?\.owner===owner/);assert.match(drawer,/recent_text_turns/);assert.match(drawer,/no automatic top-ups/);assert.match(full,/status.personalUsage\?\.warning===true/);assert.doesNotMatch(api,/navigator\?\.geolocation|navigator\.geolocation|local-intelligence/);assert.match(full,/Nearby places · Pending/);assert.match(full,/chatting never requests GPS/);
});

test("Beginner guide PDF uses only role-appropriate public Help content and has valid byte offsets",async()=>{
 const {buildQuickStartPdf,printableHelpGuides,quickStartFilename}=await import("../src/components/help/quickStartPdf.mjs");
 const decode=new TextDecoder();
 assert.ok(printableHelpGuides("All",{}).some(g=>g.key==="account.start"));
 assert.ok(printableHelpGuides("Personal",{}).some(g=>g.key==="finance.personal"));
 assert.ok(!printableHelpGuides("All",{}).some(g=>["business.ticket","property.management"].includes(g.key)));
 assert.ok(printableHelpGuides("All",{business:true,property:true}).some(g=>g.key==="property.management"));
 const publicPdf=decode.decode(buildQuickStartPdf("All",{})),founderPdf=decode.decode(buildQuickStartPdf("All",{business:true,property:true}));
 assert.match(publicPdf,/^%PDF-1\.4/);assert.match(publicPdf,/SyncWorks \| Quick Start/);assert.match(publicPdf,/Create your first account/);assert.match(publicPdf,/https:\/\/syncworksapp\.com\/get-started/);
 assert.doesNotMatch(publicPdf,/Manage rentals and tenant records|Run a job from a request|\/private\?|jacoblord7|God Mode|API_KEY/);
 assert.match(founderPdf,/Manage rentals and tenant records/);assert.match(founderPdf,/Run a job from a request/);assert.doesNotMatch(founderPdf,/\/private\?|jacoblord7|God Mode|API_KEY/);
 const match=publicPdf.match(/startxref\n(\d+)\n%%EOF\n$/);assert.ok(match);assert.equal(publicPdf.slice(Number(match[1]),Number(match[1])+4),"xref");
 const listing=publicPdf.slice(Number(match[1])).split("\n");const count=Number(listing[1].split(" ")[1]);for(let i=1;i<count;i++){const offset=Number(listing[i+2].slice(0,10));assert.ok(publicPdf.slice(offset).startsWith(i+" 0 obj\n"))}
 for(const stream of publicPdf.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g))assert.equal(stream[2].length,Number(stream[1]));
 assert.equal(quickStartFilename("Business"),"SyncWorks-Quick-Start-business.pdf");
 const button=readFileSync("src/components/help/DownloadGuideButton.jsx","utf8"),phone=readFileSync("src/components/help/MobileHelpCenter.jsx","utf8"),desktop=readFileSync("src/pages/LearningCenter.jsx","utf8");
 assert.match(button,/type:"application\/pdf"/);assert.match(button,/anchor.download=quickStartFilename/);assert.match(button,/URL.revokeObjectURL/);assert.doesNotMatch(button,/api\.post|fetch\(/);assert.match(phone,/<DownloadGuideButton compact/);assert.match(desktop,/<DownloadGuideButton audience/);
});

test("Property app folder clearly distinguishes dashboard from property records",()=>{
 const ui=readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8");
 assert.match(ui,/\["Portfolio Dashboard",\s*"\/pm",\s*LayoutGrid\]/);
 assert.match(ui,/\["Properties","\/pm\/properties",Building2\]/);
 assert.doesNotMatch(ui,/\["Property",\s*"\/pm",\s*Building2\]/);
 assert.match(ui,/propertyProof\.owner===owner&&propertyProof\.status==="ready"/);
 assert.equal(mobileAppGroupForPath("/pm"),"Property");
 assert.equal(mobileAppGroupForPath("/pm/properties"),"Property");
 assert.equal(matchesMobileApp("Portfolio Dashboard","/pm","property management"),true);
});


test("desktop app Home opt in office routing, verified reads and neutral shell remain isolated",async()=>{
 const {isDesktopOfficeView}=await import("../src/components/customer/desktopHomeView.mjs");
 for(const [path,search,expected] of [["/customer","",false],["/customer","?concierge=1",false],["/customer","?workspace=apps",false],["/customer","?view=immersive",true],["/customer/","?view=office",true],["/private","?view=office",false],["/customer/health","?view=immersive",false]])assert.equal(isDesktopOfficeView(path,search),expected);
 const responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8"),desktop=readFileSync("src/components/customer/DesktopCustomerHome.jsx","utf8"),legacy=readFileSync("src/pages/CustomerDashboard.jsx","utf8"),local=readFileSync("src/components/customer/AroundYouPanel.jsx","utf8"),main=readFileSync("src/main.jsx","utf8"),css=readFileSync("src/styles/DesktopWorkspaceGlass.css","utf8"),homeCss=readFileSync("src/components/customer/DesktopCustomerHome.css","utf8"),lab=readFileSync("src/pages/OnboardingLab.css","utf8");
 assert.match(responsive,/const desktopOffice=!phoneMode&&isDesktopOfficeView/);
 assert.match(responsive,/setSnapshotProof\(\{owner:snapshotOwner,session:token,calendar:previous/);
 assert.match(responsive,/if \(!desktopOffice \|\| String\(user\?\.email/);
 assert.match(responsive,/snapshotSession===getToken\(\)&&result/);
 assert.doesNotMatch(desktop+legacy,/getBrowserCurrentLocation|getLiveWeather\(|api\.post/);
 assert.match(legacy,/<AroundYouPanel autoLocate=\{false\}/);
 assert.match(local,/if\(autoLocate\)requestLocation\(\)/);
 for(const route of ["/customer/tasks","/customer/tickets","/calendar","/customer/inbox","/connect","/customer?concierge=1"])assert.ok(desktop.includes(route));
 assert.match(desktop,/useSydneyLauncherAccess\(\)/);assert.match(desktop,/homeWeatherGlance\(weatherState,weather/);assert.match(desktop,/desktopTodayRows\(calendarEvents/);
 assert.match(main,/const desktopApp=isWork&&!phoneMode&&!desktopOffice/);
 assert.match(css,/body\[data-sw-desktop-workspace=glass\]/);assert.match(css,/@media\(min-width:768px\)/);assert.doesNotMatch(css,/filter:invert|\.text-emerald|\.bg-green/);
 assert.match(homeCss,/height:calc\(100dvh - 57px\)/);assert.match(homeCss,/data-desktop-home-theme=light/);assert.match(homeCss,/@media\(max-width:940px\)/);
 assert.match(lab,/\.sw-onboard-lab:not\(\.sw-blank-frame\)/);
 const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),launcher=readFileSync("src/components/sync/SyncAssistantLauncher.jsx","utf8");
 assert.match(header,/showDesktopSyncAlertSlot=!phoneMode&&!desktopOffice/);assert.match(launcher,/createPortal\(syncAlertButton,headerSlot\)/);assert.match(launcher,/!headerSlot&&syncAlertButton/);assert.equal((launcher.match(/data-floating-sync-alert=/g)||[]).length,1);
});

test("desktop command home respects proven membership, absent metrics, and dated records",async()=>{
 const {desktopBusinessRows,desktopBusinessKpis,desktopPmSummary,desktopTodayRows,desktopWeekRows,desktopToolMatches}=await import("../src/components/customer/desktopHomeReferenceModel.mjs");
 assert.equal(desktopBusinessRows({error:true}),null);
 assert.deepEqual(desktopBusinessRows([{business:{id:7,name:"Synthetic Co"}},{business:{id:8,name:"Hidden"},workspace_hidden:true},{business:{id:9,name:"Inactive"},is_active:false}]),[{id:"7",name:"Synthetic Co"}]);
 const row={day:"2026-12-28",tickets_open_count:0,tickets_completed_count:2,paid_invoice_count:1,gmv_paid_cents:500};
 assert.equal(desktopBusinessKpis([row],"8","7"),null);
 assert.deepEqual(desktopBusinessKpis([row],"7","7"),{open:0,completed:2,paidInvoices:1,collectedCents:500});
 assert.equal(desktopBusinessKpis([{day:"2026-12-28"}],"7","7").open,null);
 assert.equal(desktopPmSummary({workspace:{id:8}},"7"),null);
 assert.equal(desktopPmSummary({workspace:{id:7}},"7").collected,null);
 const now=new Date(2026,11,28,10),today=new Date(2026,11,28,14).toISOString(),tomorrow=new Date(2026,11,29,14).toISOString();
 const events=[{id:1,status:"ACTIVE",start_at:today,title:"today"},{id:2,status:"ACTIVE",start_at:tomorrow,title:"later"},{id:3,status:"CANCELLED",start_at:tomorrow,title:"cancelled"}];
 const tasks=[{id:4,status:"ACTIVE",title:"dated",metadata:{entity_type:"TASK",task_deadline:tomorrow}},{id:5,status:"ACTIVE",title:"done",metadata:{entity_type:"TASK",task_status:"DONE",task_deadline:tomorrow}}];
 assert.equal(desktopTodayRows(events,now,"ready").length,1);
 assert.deepEqual(desktopWeekRows(events,tasks,now,{calendar:"ready",tasks:"ready"}).map(x=>x.title),["dated","later"]);
 assert.deepEqual(desktopWeekRows(events,tasks,now,{calendar:"unavailable",tasks:"partial"}),[]);
 assert.deepEqual(desktopToolMatches("property").map(r=>r[1]),["/pm"]);
 assert.deepEqual(desktopToolMatches("god mode"),[]);
 const hook=readFileSync("src/components/customer/useDesktopWorkspaceSummary.js","utf8"),header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),mobile=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8"),css=readFileSync("src/components/customer/DesktopCustomerHome.css","utf8");
 assert.match(hook,/expectedAuthToken:session/);assert.match(hook,/proof.owner===owner&&proof.session===session/);assert.match(hook,/X-PM-Workspace-ID/);assert.match(hook,/X-Business-Id/);assert.doesNotMatch(hook,/api.post|api.put|api.patch|api.delete|setActiveBusinessId/);
 assert.match(header,/data-metallic-brand="true" src="\/brands\/syncworks-metallic-s-desktop.webp"/);assert.match(header,/!phoneMode&&!desktopOffice&&location.pathname==="\/customer"&&<DesktopToolSearch/);
 assert.match(mobile,/id==="concierge"\)navigate\("\/customer\?concierge=1"\)/);assert.match(mobile,/id==="concierge"\?<img className="sw-simple-concierge-mark" src="\/brands\/syncworks-metallic-s-desktop.webp"/);
 assert.match(css,/@media\(max-width:1250px\)/);assert.match(css,/@media\(max-width:940px\)/);
 const logo=readFileSync("public/brands/syncworks-metallic-s-desktop.webp");
 assert.equal(logo.toString("ascii",0,4),"RIFF");assert.equal(logo.toString("ascii",8,12),"WEBP");
 const {createHash}=await import("node:crypto");assert.equal(createHash("sha256").update(logo).digest("hex"),"f976b96c186acd9db91519ed50adbed10cd0a2d691283a38ec0d9a5e331eb1e3");
});

test("desktop Home anchors normal viewport, deduplicates pinned shortcuts and expands verified details",async()=>{
 const {desktopExtraPinnedIds,desktopWeekRows}=await import("../src/components/customer/desktopHomeReferenceModel.mjs");
 assert.deepEqual(desktopExtraPinnedIds(["fitness","finance"]),[]);
 assert.deepEqual(desktopExtraPinnedIds(["contacts","weather","contacts"]),["contacts","weather"]);
 const now=new Date(2026,11,28,10),tomorrow=new Date(2026,11,29,14).toISOString();
 const rows=Array.from({length:9},(_,id)=>({id,title:"Synthetic task "+id,status:"ACTIVE",metadata:{entity_type:"TASK",task_deadline:tomorrow}}));
 assert.equal(desktopWeekRows([],rows,now,{calendar:"ready",tasks:"ready"}).length,9);
 const home=readFileSync("src/components/customer/DesktopCustomerHome.jsx","utf8"),css=readFileSync("src/components/customer/DesktopCustomerHome.css","utf8"),responsive=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 assert.match(home,/desktopExtraPinnedIds\(cards\)/);assert.match(home,/quickPreview\.map/);assert.match(home,/today\.slice\(0,2\)/);assert.match(home,/week\.slice\(0,2\)/);assert.match(home,/detail==="week"[\s\S]*?week\.map/);
 assert.match(home,/<WorkspaceDrawer label=/);assert.match(home,/detailOpener\.current=event\?\.currentTarget\|\|document\.activeElement/);assert.match(home,/detailOpener\.current\.focus\(\)/);assert.match(home,/label="More tools"/);assert.match(home,/Full brief & alerts/);
 assert.match(css,/sw-desktop-app-root\[data-desktop-home=true\]/);assert.match(css,/sw-desktop-home-sidebar,\.sw-desktop-home-main,\.sw-desktop-home-side\{min-height:0;overflow:visible/);assert.match(css,/\.sw-desktop-home-detail-body\{min-height:0;overflow-y:auto/);
 assert.match(css,/@media\(min-width:941px\) and \(max-height:760px\)/);assert.match(responsive,/if\(!desktopOffice\)return[\s\S]*?<DesktopCustomerHome/);
});

test("desktop Home displays only verified workspaces and positive optional access, never converts unknown to absence",async()=>{
 const {desktopHomeVisibility}=await import("../src/components/customer/desktopHomeReferenceModel.mjs");
 const fresh=desktopHomeVisibility({businessStatus:"none",businesses:[],pmStatus:"none",pm:null});
 assert.deepEqual(fresh,{business:false,property:false,pending:false,unknown:false,finance:false,fitness:false,growth:false,trading:false});
 const unknown=desktopHomeVisibility({businessStatus:"unavailable",businesses:[{id:"stale"}],pmStatus:"loading",pm:{id:"stale"}},{finance:false,fitness:"true",growth:true});
 assert.deepEqual(unknown,{business:false,property:false,pending:true,unknown:true,finance:false,fitness:false,growth:false,trading:false});
 const member=desktopHomeVisibility({businessStatus:"ready",businesses:[{id:"business"}],pmStatus:"none"},{finance:true,fitness:true,growth:true,trading:true});
 assert.deepEqual(member,{business:true,property:false,pending:false,unknown:false,finance:true,fitness:true,growth:true,trading:true});
 assert.equal(desktopHomeVisibility({businessStatus:"ready",businesses:[],pmStatus:"ready",pm:null}).unknown,true);
 const both=desktopHomeVisibility({businessStatus:"ready",businesses:[{id:"business"}],pmStatus:"ready",pm:{id:"portfolio"}});
 assert.equal(both.business,true);assert.equal(both.property,true);
 const home=readFileSync("src/components/customer/DesktopCustomerHome.jsx","utf8"),header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),share=readFileSync("src/components/navigation/DesktopPublicShare.jsx","utf8"),css=readFileSync("src/components/customer/DesktopCustomerHome.css","utf8");
 assert.match(home,/visibility.business&&<section/);assert.match(home,/visibility.property&&<section/);assert.match(home,/hasEntitlement\?\.\("finance"\)===true/);
 assert.doesNotMatch(home,/Business workspace unavailable\.|Property workspace unavailable\./);
 assert.match(home,/portrait=sydneyVisible\?"\/brands\/sydney-desktop-portrait\.webp":null/);
 assert.match(home,/sydneyVisible&&currentChat\?\.open/);assert.match(css,/\.sw-desktop-home-sidebar-brand span\{color:var\(--desktop-home-accent\)/);
 assert.doesNotMatch(header,/\{phoneMode&&<span[^>]+>SYNCWORKS<\/span>\}/);
 assert.match(header,/aria-label="Open SyncWorks home"/);
 assert.match(header,/!phoneMode&&!desktopOffice&&<div className="sw-desktop-header-actions"/);assert.match(header,/<DesktopPublicShare\/>/);assert.match(header,/<Link to="\/support"[^>]+aria-label="SyncWorks support"/);
 assert.match(share,/PUBLIC_SYNCWORKS_SHARE_URL="https:\/\/syncworksapp\.com\/get-started"/);assert.match(share,/navigator.clipboard.writeText\(PUBLIC_SYNCWORKS_SHARE_URL\)/);assert.match(share,/url:PUBLIC_SYNCWORKS_SHARE_URL/);assert.doesNotMatch(share,/window.location|location.href|getToken|localStorage|api.post|fetch\(/);
 const portrait=readFileSync("public/brands/sydney-desktop-portrait.webp");assert.equal(portrait.toString("ascii",0,4),"RIFF");assert.equal(portrait.toString("ascii",8,12),"WEBP");
 const {createHash}=await import("node:crypto");assert.equal(createHash("sha256").update(portrait).digest("hex"),"99528663e0d1468e5143f98263a3dd3135500454fbd8b2f4fa3a75540938a18f");
});

test("approved phone Home uses fixed five navigation actions and six quick tiles",()=>{
 const mobile=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8"),nav=readFileSync("src/components/navigation/RoleAwareMobileNav.jsx","utf8"),header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");
 assert.deepEqual(APPROVED_PERSONAL_DOCK,["home","brief","concierge","tasks","apps"]);
 assert.equal(homeGreeting(new Date(2026,11,29,8)),"Good morning");assert.equal(homeGreeting(new Date(2026,11,29,14)),"Good afternoon");assert.equal(homeGreeting(new Date(2026,11,29,20)),"Good evening");
 const tiles=mobile.slice(mobile.indexOf("const quickUpdates=["),mobile.indexOf("const listItems="));
 assert.deepEqual([...tiles.matchAll(/label:"([^"]+)"/g)].map(match=>match[1]),["Requests","Business","Workout","Nutrition","Finance","Social"]);
 assert.match(mobile,/businessChoices\.length===1\)selectBusiness/);
 assert.match(mobile,/businessChoices\.some\(row=>row\.id===String\(id\)\)/);
 assert.match(mobile,/workspace_hidden!==true/);
 assert.doesNotMatch(tiles,/area:"apps"/);
 assert.match(mobile,/sydneyFreeVerified&&freeGuide\?\.owner===cardsOwner&&freeGuide\?\.session===quickSession/);
 assert.match(mobile,/sydneyLauncherVisible&&quickCurrent\?\.open/);
 assert.match(header,/to="\/customer\/inbox" aria-label="Inbox"/);
 assert.match(header,/aria-label="Support" title="Support"/);
 assert.match(nav,/APPROVED_PERSONAL_DOCK\.map/);
});
test("wind label accepts only validated same-period mph forecast",async()=>{
 const {normalizeFreeHomeForecast,freeForecastLabel}=await import("../src/api/freeHomeForecast.mjs");
 const now=Date.now(),raw={available:true,source:"NWS",kind:"FORECAST",location_type:"SAVED_HOME_CITY",fetched_at:new Date(now).toISOString(),forecast:{start:new Date(now-1000).toISOString(),end:new Date(now+3600000).toISOString(),description:"Cloudy"}};
 for(const [wind,expected] of [["0 mph","0 mph"],["5–10 mph","5–10 mph"],["10–5 mph",""],["151 mph",""],["5 knots",""],[null,""]]){
  const normalized=normalizeFreeHomeForecast({...raw,forecast:{...raw.forecast,wind_mph:wind}},now);
  assert.equal(freeForecastLabel(normalized,now).wind,expected);
 }
});
test("Seven-day forecast reuses verified saved-city periods and never invents absent values",async()=>{
 const {normalizeFreeHomeForecast,sevenDayForecastRows}=await import("../src/api/freeHomeForecast.mjs");
 const now=Date.parse("2026-12-30T03:00:00Z");
 const first={start:"2026-12-29T18:00:00-06:00",end:"2026-12-30T06:00:00-06:00",temp_f:25,description:"Clear",is_daytime:false,precipitation_probability:0,wind_mph:"5 mph"};
 const day={start:"2026-12-30T06:00:00-06:00",end:"2026-12-30T18:00:00-06:00",temp_f:0,description:"Sunny",is_daytime:true,precipitation_probability:0,wind_mph:"5–10 mph"};
 const night={start:"2026-12-30T18:00:00-06:00",end:"2026-12-31T06:00:00-06:00",temp_f:-5,is_daytime:false,description:"Clear",precipitation_probability:25};
 const uncertain={start:"2026-12-31T06:00:00-06:00",end:"2026-12-31T18:00:00-06:00",temp_f:30,is_daytime:"true",description:"Cloudy",wind_mph:"15 knots"};
 const input={available:true,source:"NWS",kind:"FORECAST",location_type:"SAVED_HOME_CITY",location_city:"Montgomery",fetched_at:new Date(now).toISOString(),forecast:first,forecast_periods:[first,day,night,uncertain]};
 const normalized=normalizeFreeHomeForecast(input,now),rows=sevenDayForecastRows(normalized,now);
 assert.equal(rows.length,7);assert.equal(rows[0].key,"2026-12-29");assert.equal(rows[0].high,null);assert.equal(rows[0].low,25);assert.equal(rows[0].rain,0);
 assert.equal(rows[1].high,0);assert.equal(rows[1].low,-5);assert.equal(rows[1].rain,25);assert.equal(rows[1].wind,"5–10 mph");
 assert.equal(rows[2].high,null);assert.equal(rows[2].low,null);assert.equal(rows[2].wind,"");
 assert.equal(rows[3].available,false);assert.equal(rows[3].condition,"");assert.equal(rows[3].rain,null);
 assert.deepEqual(sevenDayForecastRows(normalizeFreeHomeForecast({...input,forecast_periods:undefined},now),now),[]);
 assert.deepEqual(sevenDayForecastRows(normalized,now+3*3600000),[]);
 assert.deepEqual(sevenDayForecastRows(normalizeFreeHomeForecast({...input,source:"unknown"},now),now),[]);
 const mobile=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 const section=mobile.slice(mobile.indexOf('activePanel==="weather"?<div className="sw-home-seven-day"'),mobile.indexOf(':activePanel==="businesses"?<div className="sw-home-business-list"'));
 assert.match(section,/Seven-day forecast/);assert.match(section,/Forecast unavailable/);assert.doesNotMatch(section,/api\.|getLiveWeather|geolocation|fetch\(/);
});
test("Phone Home header actions have no visual frames and preserve centered 44px targets and original routes",()=>{
 const styles=readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8");
 const scoped=styles.slice(styles.indexOf("/* Phone Home only: unframed top actions."));
 assert.match(scoped,/body:has\(\[data-customer-mobile-home=true\]\) \[data-syncworks-global-header=true\]\[data-phone-menu=true\]/);
 assert.match(scoped,/\.sw-home-top-action,\.sw-home-attention-slot \.sw-home-header-attention,button\[aria-label="Open SyncWorks app navigation"\]/);
 assert.match(scoped,/place-items:center!important/);
 assert.match(scoped,/width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important/);
 assert.match(scoped,/padding:0!important;.*border:0!important;background:transparent!important;box-shadow:none!important;outline:none!important/);
 assert.match(scoped,/>svg\{[\s\S]*?margin:0!important;flex:none!important;transform:none!important/);
 assert.match(scoped,/:focus-visible\{[\s\S]*?outline:2px solid currentColor!important/);
 assert.match(scoped,/\.sw-simple-badge\{[\s\S]*?background:#b42945/);
 const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 assert.match(header,/to="\/customer\/inbox" aria-label="Inbox"/);
 assert.match(header,/to="\/support\?view=quick&return=%2Fcustomer"[\s\S]*?aria-label="Support"/);
 assert.match(header,/onClick=\{\(\) => setOpen\(\(value\) => !value\)\}[\s\S]*?aria-label="Open SyncWorks app navigation"[\s\S]*?<MenuIcon open=\{open\}/);
 assert.match(home,/onClick=\{\(\)=>showPanel\("updates"\)\} aria-label="Review alerts and updates"[\s\S]*?className="sw-simple-badge"/);
});
test("business plans are mutually exclusive and commercial policy remains display only",async()=>{const {BUSINESS_FEE_DISCLOSURE,BUSINESS_PLAN_REPLACEMENT,BUSINESS_TIER_CODES}=await import("../src/components/upgrade/approvedModuleCatalog.mjs");assert.match(BUSINESS_FEE_DISCLOSURE,/business-paid 1%/);assert.match(BUSINESS_FEE_DISCLOSURE,/maximum \$50 per transaction/);assert.match(BUSINESS_FEE_DISCLOSURE,/No confirmed minimum/);assert.match(BUSINESS_FEE_DISCLOSURE,/cash, check, external POS, Venmo and Cash App/);assert.match(BUSINESS_PLAN_REPLACEMENT,/no duplicate workspace or dual plan charge/);assert.equal(BUSINESS_TIER_CODES.SBO_FLAT,"FULL_BUSINESS_FLAT");const finance=readFileSync("src/pages/sbo/SboFinance.jsx","utf8");assert.doesNotMatch(finance,/billing\/subscription\/subscribe|\$19\.99/);assert.match(finance,/Checkout pending verification/);});

test("monthly fee review keeps invoices, payment method and overdue restrictions held",async()=>{const {MONTHLY_PLATFORM_FEE_REVIEW,OVERDUE_PLATFORM_FEE_REVIEW}=await import("../src/components/upgrade/approvedModuleCatalog.mjs");assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/One Stripe-hosted monthly invoice/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/separate line items/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/prior month.s verified eligible Metered platform fee/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/no repeated outstanding balance/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/bot add-ons only if separately approved/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/Flat Full Business has no variable platform fee/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/February \$49\.95 base \+ \$50\.00 verified January fee = \$99\.95/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/autopay requires separate, explicit consent/);assert.match(MONTHLY_PLATFORM_FEE_REVIEW,/No automatic charge/);assert.match(OVERDUE_PLATFORM_FEE_REVIEW,/90 days overdue/);assert.match(OVERDUE_PLATFORM_FEE_REVIEW,/History and export, active jobs, billing\/payment, support and appeal/);const finance=readFileSync("src/pages/sbo/SboFinance.jsx","utf8");assert.match(finance,/no verified monthly amount or payment status/);assert.doesNotMatch(finance,/billing\/setup-card\//);assert.match(finance,/type="button" disabled[^>]*>One Stripe-hosted monthly invoice \/ payment link pending verification/);assert.match(finance,/type="button" disabled[^>]*>Optional Stripe payment method \/ autopay setup held/);});

test("commercial fee basis excludes tax and itself; unverified tax/pass-through stays held",async()=>{const {BUSINESS_FEE_DISCLOSURE}=await import("../src/components/upgrade/approvedModuleCatalog.mjs");assert.match(BUSINESS_FEE_DISCLOSURE,/pre-tax service subtotal/);assert.match(BUSINESS_FEE_DISCLOSURE,/exclude taxes and the platform fee itself/);assert.match(BUSINESS_FEE_DISCLOSURE,/business is liable/);assert.match(BUSINESS_FEE_DISCLOSURE,/itemized only where lawful and verified/);assert.match(BUSINESS_FEE_DISCLOSURE,/no markup labeled SyncWorks/);assert.match(BUSINESS_FEE_DISCLOSURE,/\$100 service \+ \$10 illustrative tax \+ \$1 itemized platform fee means the platform fee is \$1/);assert.match(BUSINESS_FEE_DISCLOSURE,/location, category, registration, exemptions, effective date and provenance/);assert.match(BUSINESS_FEE_DISCLOSURE,/unknown tax determination stays held/);});
