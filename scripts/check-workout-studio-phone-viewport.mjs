import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {buildSync} from "esbuild";
// Actual React WorkoutStudioDrawer with synthetic props and no API/provider calls.
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium is required for workout studio viewport verification; no browser is installed or fetched by this test.");
const source=fs.readFileSync("src/pages/CustomerHealth.jsx","utf8");
assert.match(source,/handleDashboardOpen\(focus==="nutrition"\?"nutrition":"my-workouts"\)/);
assert.match(source,/"my-workouts": "workout"/);
assert.match(source,/<WorkoutStudioDrawer\s+phoneMode=\{phoneMode\}/);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-workout-phone-"));
try{
 const studio=path.resolve("src/components/customer-health/WorkoutStudioDrawer.jsx");
 const entry=`
 import React,{useState} from "react";
 import {createRoot} from "react-dom/client";
 import WorkoutStudioDrawer from ${JSON.stringify(studio)};
 const waits=()=>new Promise(resolve=>setTimeout(resolve,30));
 const events=[];
 const today=new Date(),tomorrow=new Date(today);tomorrow.setDate(tomorrow.getDate()+1);
 const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
 const saved=Array.from({length:29},(_,i)=>({id:"w"+(i+1),name:i===26||i===27?"Duplicate name workout":"Example workout "+(i+1),focus:"Strength",duration:"90",status:"Planned",exercises:Array.from({length:5},(_,j)=>({id:"e"+i+"-"+j,name:"Example exercise "+(j+1),sets:j===0?"4":"3",reps:"10",rest:"60 sec",weight:"20"}))}));
 const scheduled=[{...saved[0],id:"s1",workout_name:"Upcoming example one",ymd:ymd(tomorrow),time:"10:00",status:"Planned",plan_control:"locked"},{...saved[1],id:"s2",workout_name:"Upcoming example two",ymd:ymd(tomorrow),time:"11:30",status:"Planned",plan_control:"coach_assist"}];
 const config=window.__WORKOUT_FIXTURE__||{};
 function Harness(){const [workouts,setWorkouts]=useState(saved),[snapshot,setSnapshot]=useState({today_workout_id:"w1",week_plan:config.empty?[]:scheduled,readiness:"Good"}),[history,setHistory]=useState([]);return <WorkoutStudioDrawer open={true} phoneMode={!config.desktop} onClose={()=>events.push(["close"])} profile={{primary_goal:"General fitness"}} snapshot={snapshot} setSnapshot={setSnapshot} workouts={workouts} setWorkouts={setWorkouts} history={history} setHistory={setHistory} onStartWorkout={w=>events.push(["start",w.id])} onScheduleWorkout={(w,d)=>events.push(["schedule",w.id,d])} onStartScheduledWorkout={w=>events.push(["scheduledStart",w.id])} onRescheduleScheduledWorkout={(id,d)=>events.push(["reschedule",id,d])} onRemoveScheduledWorkout={id=>events.push(["removeScheduled",id])}/>;}
 createRoot(document.getElementById("root")).render(<Harness/>);
 const select=s=>document.querySelector(s);
 const button=(text,scope=document)=>Array.from(scope.querySelectorAll("button")).find(b=>b.textContent.trim()===text||b.getAttribute("aria-label")===text);
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const tap=async el=>{check(!!el,"Missing control");el.click();await waits();};
 const byText=(text,scope=document)=>{const el=button(text,scope);check(!!el,"Missing control: "+text);return el};
 const called=(kind,id)=>events.some(e=>e[0]===kind&&e[1]===id);
 const bounds=el=>el.getBoundingClientRect();
 window.runWorkoutFixture=async()=>{
  for(let i=0;i<30&&!select(".sw-health-drawer-panel");i++)await waits();
  if(config.desktop){
   check(!select("[data-workout-studio-phone]"),"Desktop changed into phone layout");
   check(document.body.innerText.includes("Upcoming Workouts"),"Desktop original upcoming section missing");
   check(document.body.innerText.includes("Start Workout Now"),"Desktop original saved workout controls missing");
   return {desktop:true,passed:true};
  }
  const panel=select(".sw-health-drawer-panel"),header=select(".sw-health-drawer-header"),toolbar=select(".sw-workout-phone-toolbar"),content=select(".sw-workout-phone-content"),footer=select(".sw-workout-phone-footer");
  check(!!panel&&!!toolbar&&!!content&&!!footer,"Actual phone drawer did not render");
  const W=innerWidth,H=innerHeight;
  const initial={width:W,height:H,rootScroll:document.scrollingElement.scrollHeight>H+1,bodyOverflow:getComputedStyle(document.body).overflow,contentScroll:content.scrollHeight>content.clientHeight,panelBottom:bounds(panel).bottom,headerBottom:bounds(header).bottom,footerBottom:bounds(footer).bottom,toolbarTop:bounds(toolbar).top,contentTop:bounds(content).top};
  check(!initial.rootScroll&&initial.bodyOverflow==="hidden","Page/root scroll not anchored");
  check(!initial.contentScroll&&initial.footerBottom<=H+1&&Math.abs(initial.panelBottom-H)<=1,"List overflow or footer outside viewport");
  check(bounds(toolbar).bottom<=bounds(content).top+1&&bounds(content).bottom<=bounds(footer).top+1,"Sticky toolbar/footer overlap list");
  check(document.documentElement.scrollWidth<=W+1,"Horizontally overflowing page");
  check(Number(select(".sw-workout-phone-list").dataset.filteredCount)===29,"All 29 saved records not represented");
  check(!document.body.innerText.includes("No upcoming workouts scheduled"),"Upcoming empty card still consumes saved view");
  check(document.body.innerText.match(/My Workouts/g)?.length===1,"Duplicate My Workouts heading");
  check(getComputedStyle(panel).backgroundColor==="rgb(3, 3, 3)","Panel is not true black");
  const titleY=bounds(header).top,footY=bounds(footer).top;
  const noOverflow=()=>{
   const list=select(".sw-workout-phone-content"),cards=Array.from(select(".sw-workout-phone-list")?.children||[]);
   check(list.scrollHeight<=list.clientHeight+1,"List has internal vertical overflow");
   check(cards.every(card=>bounds(card).top>=bounds(list).top&&bounds(card).bottom<=bounds(list).bottom+1),"Partial card clipped");
   check(bounds(header).top===titleY&&bounds(footer).top===footY,"Header/footer moved while paging");
  };
  noOverflow();
  const pageRows=[];
  while(true){
   noOverflow();pageRows.push(...Array.from(document.querySelectorAll(".sw-workout-phone-row-main"),b=>b.getAttribute("aria-label")));
   const next=byText("Next workout page");if(next.disabled)break;await tap(next);
  }
  check(pageRows.length===29,"Paging lost or duplicated saved records");
  check(pageRows[0]==="View Example workout 1"&&pageRows.at(-1)==="View Example workout 29","First/last workout not reachable");
  check(pageRows.filter(label=>label==="View Duplicate name workout").length===2,"Duplicate-named records merged or lost");
  while(!byText("Previous workout page").disabled)await tap(byText("Previous workout page"));
  noOverflow();
  const search=async value=>{
   const input=select(".sw-workout-phone-search input");
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,value);
   input.dispatchEvent(new Event("input",{bubbles:true}));await waits();
  };
  await search("Duplicate name");check(Number(select(".sw-workout-phone-list").dataset.filteredCount)===2,"Search did not preserve two matching names");
  check(select(".sw-workout-phone-list").children.length===2,"Search duplicate results not accessible");
  const starts=Array.from(document.querySelectorAll(".sw-workout-phone-row-start"));await tap(starts[0]);await tap(starts[1]);
  check(called("start","w27")&&called("start","w28"),"Distinct duplicate-named workouts lost their callbacks");
  await search("nonexistent workout");check(document.body.innerText.includes("No matching workouts"),"No-result state missing");
  await tap(byText("Clear workout search"));check(Number(select(".sw-workout-phone-list").dataset.filteredCount)===29,"Clear search did not restore all records");
  await tap(byText("Start Example workout 1"));check(called("start","w1"),"Direct Start did not use existing callback");
  await tap(byText("View Example workout 1"));check(select(".sw-workout-phone-detail"),"Selected details missing");
  await tap(byText("Add Today"));check(called("schedule","w1"),"Add Today callback missing");
  await tap(byText("Schedule"));check(select('input[aria-label="Workout date"]'),"Schedule fields missing");
  await tap(byText("Schedule Selected"));check(events.filter(e=>e[0]==="schedule").length===2,"Schedule selected callback missing");
  await tap(byText("Schedule"));await tap(byText("Schedule Tomorrow"));check(events.filter(e=>e[0]==="schedule").length===3,"Schedule tomorrow callback missing");
  await tap(byText("Duplicate"));
  await tap(byText("Back to saved workouts"));
  check(Number(select(".sw-workout-phone-list").dataset.filteredCount)===30,"Duplicate template not added");
  await tap(byText("View Example workout 1"));await tap(byText("Edit in Studio"));
  check(!!select("#workout-editor-w1")&&!select("#workout-editor-w2"),"Selected editor did not reuse exact workout");
  await tap(byText("Back to workouts"));check(!!select("[data-workout-studio-phone]"),"Return from editor missing");
  await tap(byText("Build New"));check(!!select(".sw-workout-studio-phone--editor input[value='New Workout']"),"Build New did not open real editor");
  await tap(byText("Back to workouts"));
  await tap(select(".sw-workout-phone-tabs button:nth-child(2)"));
  check(!select(".sw-workout-phone-row-main[aria-label='View Example workout 1']"),"Saved rows leaked into upcoming");
  if(config.empty){check(!!select(".sw-workout-phone-empty")&&document.body.innerText.includes("No upcoming workouts scheduled"),"Empty upcoming tab not shown");}
  else{
   check(select(".sw-workout-phone-list").children.length===2,"Upcoming sessions missing");
   await tap(byText("Start Upcoming example one"));check(called("scheduledStart","s1"),"Upcoming Start callback missing");
   await tap(byText("View Upcoming example one"));await tap(byText("Reschedule"));await tap(byText("Save Changes"));check(called("reschedule","s1"),"Reschedule callback missing");
   await tap(byText("Remove scheduled session"));await tap(byText("Confirm remove"));check(called("removeScheduled","s1"),"Scheduled remove callback missing");
  }
  await tap(select(".sw-workout-phone-tabs button:first-child"));
  await search("Example workout 2");await tap(byText("View Example workout 2"));await tap(byText("Delete workout"));await tap(byText("Confirm delete"));
  check(!select(".sw-workout-phone-row-main[aria-label='View Example workout 2']"),"Confirmed saved template delete did not reach setWorkouts");
  await tap(byText("Clear workout search"));check(Number(select(".sw-workout-phone-list").dataset.filteredCount)===30,"All other records not preserved after synthetic explicit delete");
  return {...initial,passed:true,events:events.map(e=>e[0]),pagesVerified:pageRows.length,duplicateTitlesVerified:2,lastReachable:true};
 };
 `;
 const out=buildSync({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"workout-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),minify:true,define:{"process.env.NODE_ENV":'"production"'}});
 const js=out.outputFiles.find(f=>f.path.endsWith(".js"))?.text,css=out.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
 assert.ok(js,"React fixture bundling failed");
 const globalCss=fs.readFileSync("src/components/customer-health/syncfit.css","utf8");
 const baseCss="*{box-sizing:border-box}html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}button{font:inherit;cursor:pointer}svg{display:inline-block;flex:none;width:20px;height:20px}button,input,select{max-width:100%}";
 const fixture="<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>"+baseCss+globalCss+css+"</style></head><body><div id='root'></div><script>window.__WORKOUT_FIXTURE__=__CONFIG__;<"+"/script><script>"+js.replace(/<\/script/gi,"<\\/script")+"<"+"/script></body></html>";
 const configs=[{w:390,h:844,empty:true},{w:430,h:932},{w:375,h:667},{w:320,h:568},{w:1280,h:800,desktop:true}];
 const page="<html><body><pre id='result'></pre><script>const fixture="+JSON.stringify(fixture).replace(/<\/script/gi,"<\\/script")+",cases="+JSON.stringify(configs)+"; (async()=>{const results=[];for(const cfg of cases){const f=document.createElement('iframe');f.style.cssText='width:'+cfg.w+'px;height:'+cfg.h+'px;border:0';await new Promise(resolve=>{f.onload=resolve;f.srcdoc=fixture.replace('__CONFIG__',JSON.stringify(cfg));document.body.append(f)});try{for(let i=0;i<30&&!f.contentWindow.runWorkoutFixture;i++) await new Promise(r=>setTimeout(r,30));results.push(await f.contentWindow.runWorkoutFixture());}catch(e){results.push({w:cfg.w,h:cfg.h,passed:false,error:String(e)});}f.remove();}document.getElementById('result').textContent=JSON.stringify(results);})();<"+"/script></body></html>";
 const file=path.join(dir,"index.html");fs.writeFileSync(file,page);
 const browser=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=20000","--dump-dom","file://"+file],{encoding:"utf8",timeout:90000,maxBuffer:20*1024*1024});
 assert.equal(browser.status,0,browser.stderr?.slice(-2000));
 const encoded=browser.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"No synthetic viewport receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Workout Studio actual React viewport/callback receipts",JSON.stringify(results));
 assert.ok(results.length===configs.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
