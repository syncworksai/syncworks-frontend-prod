import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const home=readFileSync("src/components/customer/ImmersiveWorkspaceHome.jsx","utf8");
const widget=readFileSync("src/components/customer/CustomerScheduleWidget.jsx","utf8");
const css=readFileSync("src/components/customer/CustomerScheduleWidget.css","utf8");
const cta=readFileSync("src/components/customer/AutomationDiscoverCTA.jsx","utf8");
const theme=readFileSync("src/components/customer/AutomationDiscoverCTA.css","utf8");

test("Customer welcome includes live calendar preview rather than a disconnected demo",()=>{
 assert.match(home,/<CustomerScheduleWidget\s*\/>/);
 assert.match(widget,/fetchPersonalCalendarEvents/);
 assert.match(widget,/sw:calendar-updated/);
});
test("Day Week Month List and bounded month grid are accessible",()=>{
 for(const view of ['"day"','"week"','"month"','"list"'])assert.ok(widget.includes(view));
 assert.match(widget,/length:42/);
 assert.match(widget,/role="grid"/);
 assert.match(css,/overflow-y:auto/);
 assert.match(css,/height:100dvh/);
});
test("Calendar create edit remove use existing authorized endpoints and verify server writes",()=>{
 assert.match(widget,/api\.post\("\/personal-calendar\/events\/",payload\)/);
 assert.match(widget,/api\.patch\(\x60\/personal-calendar\/events\/\$\{editing\.id\}\/\x60,payload\)/);
 assert.match(widget,/api\.post\(\x60\/personal-calendar\/events\/\$\{editing\.id\}\/cancel\/\x60\)/);
 assert.match(widget,/await api\.get\(\x60\/personal-calendar\/events\/\$\{id\}\/\x60\)/);
 assert.match(widget,/window\.confirm/);
});
test("AI banner is theme-aware and does not hardcode blue-purple background",()=>{
 assert.match(cta,/sw-automation-discover/);
 assert.doesNotMatch(cta,/from-\[#082b45\]/);
 assert.match(theme,/--sw-lobby-glass/);
 assert.match(theme,/--sw-workspace-accent/);
 assert.match(theme,/data-workspace-theme="light"/);
});

test("Sydney uses authenticated records for ordinary read-only date questions",()=>{
 const source=readFileSync("src/components/customer/OfficeAgentDockV27.jsx","utf8");
 const rule=source.match(/const calendarRead=(.+);/);
 assert.ok(rule);
 // Execute only the checked-in boolean predicate, not the surrounding component.
 const matches=new Function("normalized","return ("+rule[1]+");");
 for(const q of ["What's on my calendar tomorrow","Sydney, check my SyncWorks calendar for the next seven days using the existing internal calendar, not an external calendar provider","Show me today's appointments","Can you check my schedule tomorrow"])assert.equal(matches(q),true,q);
 for(const q of ["Move my appointment tomorrow","Can you reschedule my calendar tomorrow","Show my calendar tomorrow and delete my appointment","What did Sarah complete today","Have Christy organize my bills tomorrow"])assert.equal(matches(q),false,q);
 const block=source.slice(source.indexOf('if(id==="executive-female"&&calendarRead)'),source.indexOf("// Only strip Sydney"));
 assert.match(block,/await getWorkspaceRecords\(\)/);
 assert.match(block,/!\["TASK","PROJECT"\]\.includes\(itemType\(e\)\)/);
 assert.match(block,/start\.setDate\(start\.getDate\(\)\+1\)/);
 assert.match(block,/Date\.parse\(a\.start_at\)-Date\.parse\(b\.start_at\)/);
 assert.match(block,/I couldn't load your internal calendar/);
 assert.doesNotMatch(block,/api\.(post|patch|delete|put)\(/);
});

test("calendar concurrent reads isolate accounts, reject malformed pages and invalidate after edits",async()=>{
 const source=readFileSync("src/api/personalCalendarAgenda.js","utf8").replace(/^import .*;$/m,"").replace("export async function","async function");
 let token="account-a",business="",calls=0,resolve,handler;
 const listeners={};
 const api={defaults:{baseURL:"https://api.example.test/api/v1"},get:async(...args)=>{calls++;return handler(...args);}};
 const fakeWindow={location:{origin:"https://app.example.test"},addEventListener:(name,fn)=>{listeners[name]=fn;}};
 const read=new Function("api","getToken","getActiveBusinessId","window",source+"\nreturn fetchPersonalCalendarEvents;")(api,()=>token,()=>business,fakeWindow);
 handler=(path,options)=>{assert.equal(options?.params?.page_size,200);return new Promise(r=>{resolve=r;});};
 const one=read(),two=read();assert.equal(calls,1);
 resolve({data:[{id:1,status:"ACTIVE"}]});
 const [a,b]=await Promise.all([one,two]);assert.deepEqual(a,b);assert.notEqual(a,b);
 const stale=read();token="account-b";resolve({data:[{id:1}]});await assert.rejects(stale,/context changed/);
 const outdated=read();listeners["sw:calendar-updated"]();resolve({data:[{id:2}]});await assert.rejects(outdated,/context changed/);
 handler=async()=>({data:[{id:3}]});assert.equal((await read())[0].id,3);
 handler=async()=>({data:{unexpected:[]}});await assert.rejects(read(),/unexpected response/);
 handler=async()=>({data:{results:[],next:"https://foreign.example.test/api/v1/personal-calendar/events/"}});await assert.rejects(read(),/pagination destination/);
 let page=0;handler=async()=>++page===1?{data:{results:[{id:4}],next:"https://api.example.test/api/v1/personal-calendar/events/?page=2"}}:{data:{results:[{id:5}],next:null}};
 assert.deepEqual((await read()).map(e=>e.id),[4,5]);
});

test("full calendar uses the same feed and does not persist unscoped account events",()=>{
 const full=readFileSync("src/pages/CalendarPageV3.jsx","utf8");
 assert.match(full,/phoneMode \? await fetchPersonalCalendarEvents\(\{maxDurationMs:12000\}\) : await fetchPersonalCalendarEvents\(\)/);
 assert.doesNotMatch(full,/syncworks_calendar_last_good_v3/);
 assert.doesNotMatch(full,/attempt < 3/);
 assert.match(full,/key=\{String\(user.id\)\}/);
 assert.match(full,/sequence !== loadSequence.current \|\| token !== getToken\(\)/);
 assert.match(full,/sw:calendar-updated/);
});

test("Sydney direct task lookup distinguishes task titles from calendar records",async()=>{
 const source=readFileSync("src/components/customer/OfficeAgentDockV27.jsx","utf8");
 const begin=source.indexOf("const taskQuery=");
 const end=source.indexOf("// Read-only calendar questions",begin);
 assert.ok(begin>0&&end>begin);
 const block=source.slice(begin,end);
 assert.match(block,/itemType\(e\)==="TASK"/);
 assert.doesNotMatch(block,/api\.(post|patch|put|delete)\(/);
 const run=new Function("normalized","getWorkspaceRecords","itemType","setChatHistory","saveConversationTurn","speakText","question","timeZone","id","autoSpeak","return (async()=>{"+block+"})()");
 const records=[{id:294,title:"call tenant",metadata:{entity_type:"EVENT"}},{id:301,title:"call tenant",metadata:{entity_type:"TASK",task_status:"OPEN",task_priority:"HIGH",task_deadline:"2026-12-06T15:00:00Z"}},{id:302,title:"workout",metadata:{entity_type:"TASK",task_status:"OPEN",task_priority:"LOW"}},{id:303,title:"finished",metadata:{entity_type:"TASK",task_status:"DONE"}},{id:304,title:"archived",metadata:{entity_type:"TASK",task_status:"ARCHIVED"}}];
 const ask=async(q,rows=records)=>{let history={};await run(q,async()=>rows,e=>e.metadata.entity_type,fn=>{history=fn(history)},()=>{},()=>{},q,"America/Chicago","executive-female",false);return history["executive-female"]?.[0]?.text||""};
 const found=await ask("can you find my call tenant task and confirm its status");
 assert.match(found,/task #301/);assert.doesNotMatch(found,/#294/);assert.match(found,/HIGH/);
 const inventory=await ask("list my open tasks");
 assert.match(inventory,/2 recorded open tasks/);assert.ok(inventory.indexOf("#301")<inventory.indexOf("#302"));assert.doesNotMatch(inventory,/#303/);
 const explicit=await ask("List all my open tasks in priority order, including their due dates and task IDs");
 assert.match(explicit,/2 recorded open tasks/);assert.doesNotMatch(explicit,/#303|#304/);assert.match(explicit,/no saved deadline/);
 assert.match(await ask("list all my tasks"),/4 recorded matching tasks/);
 assert.match(await ask("show my archived tasks"),/#304/);
 assert.match(await ask("show my completed tasks"),/#303/);
 assert.equal(await ask("delete my call tenant task"),"");
 assert.equal(await ask("show my calendar tomorrow"),"");
 const many=Array.from({length:43},(_,i)=>({id:i+1,title:"task "+i,metadata:{entity_type:"TASK"}}));
 assert.match(await ask("list my open tasks",many),/3 additional matching tasks/);
});

test("pilot dock coalesces reads and rejects stale account context",async()=>{
 const source=readFileSync("src/api/pilotDockReads.js","utf8").replace(/^import .*;$/m,"").replaceAll("export ","");
 let token="a",business="",calls=0,resolve;
 const listeners={};
 const api={get:()=>{calls++;return new Promise(r=>{resolve=r;});}};
 const {readPilotDock:read,invalidatePilotDock:invalidate}=new Function("api","getToken","getActiveBusinessId","window",source+"\nreturn {readPilotDock,invalidatePilotDock};")(api,()=>token,()=>business,{addEventListener:(n,f)=>{listeners[n]=f;}});
 const a=read("team"),b=read("team");
 assert.equal(calls,1);resolve({data:{employees:[{id:1}]}});
 const [x,y]=await Promise.all([a,b]);assert.deepEqual(x,y);assert.notEqual(x.data,y.data);
 await read("team");assert.equal(calls,1);
 invalidate();const stale=read("team");token="b";resolve({data:{employees:[{id:2}]}});await assert.rejects(stale,/context changed/);
 const fresh=read("team");resolve({data:{employees:[]}});assert.deepEqual(await fresh,{data:{employees:[]}});
 const pending=read("assignments");listeners["syncworks:tasks-changed"]();resolve({data:{assignments:[]}});await assert.rejects(pending,/context changed/);
});
test("floating employee dock defaults to Sydney with on-demand roster",()=>{
 const source=readFileSync("src/components/customer/OfficeAgentDockV27.jsx","utf8");
 assert.match(source,/aria-label="Expand AI employees"/);
 assert.match(source,/teamOpen\|\| selected|teamOpen \|\| selected/);
 assert.match(source,/readPilotDock\("assignments"\)/);
 assert.match(source,/document\.hidden/);
 assert.match(source,/shown\.filter\(person=>person\.id==="executive-female"/);
});

test("Tasks compact workspace retains canonical CRUD and adds filtering",()=>{
 const source=readFileSync("src/pages/CustomerTasks.jsx","utf8");
 assert.match(source,/aria-label="Search tasks"/);
 assert.match(source,/aria-label="Filter tasks by priority"/);
 assert.match(source,/sort\(compareTasks\)/);
 assert.match(source,/aria-expanded=\{actionsOpen\}/);
 assert.doesNotMatch(source,/className="sw-todo-summary/);
 assert.match(source,/fetchPersonalCalendarEvents\(\)/);
 const records=readFileSync("src/api/personalTaskRecords.js","utf8");
 assert.match(source,/await createPersonalTask\(api/);
 assert.match(source,/await updatePersonalTask\(api/);
 assert.match(records,/api\.post\("\/personal-calendar\/events\//);
 assert.match(records,/api\.patch\(`\/personal-calendar\/events\//);
 assert.match(source,/recurrence==="DAILY"/);
});

test("phone calendar preserves single actions and measured safe-area layout",()=>{
 const full=readFileSync("src/pages/CalendarPageV3.jsx","utf8");
 const ui=readFileSync("src/components/calendar/CalendarImmersiveCockpit.jsx","utf8");
 const style=readFileSync("src/pages/CalendarSimpleMobile.css","utf8");
 assert.match(full,/data-calendar-mobile=\{phoneMode \? "true" : undefined\}/);
 assert.match(full,/useCustomerPhoneMode\(\)/);
 assert.match(full,/--sw-cal-mobile-top/);
 assert.match(full,/--sw-cal-mobile-bottom/);
 assert.match(full,/onRetry=\{\(\) => loadEvents\(\)\}/);
 assert.match(ui,/aria-label="Add event"/);
 assert.match(ui,/aria-label="Scheduling assistant"/);
 assert.match(ui,/aria-label="Calendar connections"/);
 assert.match(ui,/className="sw-cal-mobile-retry" onClick=\{onRetry\}/);
 assert.match(ui,/Previously loaded items; refresh to verify/);
 for(const control of ["Calendar view","Calendar filters","Previous period","Next period","To-do list","Refresh Calendar","Show hours"])assert.ok(ui.includes(control),control);
 assert.match(style,/\[data-calendar-mobile="true"\] \.sw-cal-bottom-actions \.sw-cal-duplicate-action\{display:none!important\}/);
 assert.match(style,/\.sw-cal-cockpit:not\(\[data-theme="light"\]\)/);
 assert.match(style,/background:#000!important/);
 assert.match(style,/overflow-y:auto!important/);
});
