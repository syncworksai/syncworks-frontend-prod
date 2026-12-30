import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {build} from "esbuild";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium required for Sydney consent fixture; no new browser installation.");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-sydney-brief-safety-"));
try {
 const entry=`
 import React from "react";
 import {createRoot} from "react-dom/client";
 import {MemoryRouter} from "react-router-dom";
 import OfficeAgentDock from ${JSON.stringify(path.resolve("src/components/customer/OfficeAgentDockV27.jsx"))};
 const actions=[],wait=()=>new Promise(r=>setTimeout(r,40)),check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const record=(kind,data={})=>actions.push({kind,...data});
 const brief={date:"2026-12-30",generated_at:"2026-12-30T14:00:00Z",sections:[],counts:{},executive_context:{weather:{available:false},calendar:{available:true,events:[]},money:{available:false}}};
 const plan={proposed:[{key:"fixture",title:"Review calendar",start_at:"2026-12-30T15:00:00Z",end_at:"2026-12-30T15:30:00Z"}],existing:[],skipped:[],tasks:[],workout_plan_recorded:true};
 window.__fixtureApi={
  get:async url=>{record("read",{url});return {data:url.includes("/chief/brief/")?brief:{}};},
  post:async(url,data)=>{record("post",{url,data});
   if(url.includes("/chief/execute/")&&data.command==="followup_evidence")return {data:{items:[]}};
   if(url.includes("/chief/schedule/")&&data.mode==="preview")return {data:plan};
   if(url.includes("/chief/schedule/")&&data.mode==="apply")return {data:{created_ids:[1]}};
   if(url.includes("/chief/daily-review/"))return {data:{created:0,tasks:[]}};
   if(url.includes("/voice/synthesize/"))return {data:new Blob(["audio fixture"],{type:"audio/mpeg"})};
   throw Error("Unexpected mock POST "+url);
  },
  patch:async url=>{record("patch",{url});throw Error("Unexpected PATCH");}
 };
 window.__fixtureWeather=async()=>{record("saved-forecast");const now=Date.now();return {available:true,source:"NWS",kind:"FORECAST",locationType:"SAVED_HOME_CITY",locationCity:"Fixture City",fetchedAt:now,forecastPeriods:[],forecast:{name:"Today",start:now-60000,end:now+3600000,temp_f:65,description:"Clear",precipitation_probability:0}};};
 Object.defineProperty(navigator,"geolocation",{value:{getCurrentPosition(){record("gps");throw Error("GPS forbidden in fixture")}},configurable:true});
 window.Audio=class {constructor(src){this.src=src;} play(){record("audio-play");return Promise.resolve()} pause(){record("audio-pause")}};
 createRoot(document.getElementById("root")).render(<MemoryRouter><OfficeAgentDock user={{id:"fixture",email:"jacoblord7@outlook.com"}} placement="launcher" openSignal={1} initialPanel="brief" onDismiss={()=>record("dismiss")}/></MemoryRouter>);
 const find=(text)=>Array.from(document.querySelectorAll("[role=dialog] button")).find(b=>b.textContent.trim()===text||b.getAttribute("aria-label")===text);
 const waitFor=async(text)=>{for(let i=0;i<80&&!find(text);i++)await wait();const b=find(text);check(!!b,"Missing "+text);return b;};
 const tap=async(text)=>{const b=await waitFor(text);check(!b.disabled,"Disabled "+text);b.click();await wait();};
 const count=(kind,url,mode)=>actions.filter(a=>a.kind===kind&&(!url||a.url?.includes(url))&&(!mode||a.data?.mode===mode)).length;
 const noAuto=()=>!count("gps")&&!count("post","/voice/synthesize/")&&!count("post","/chief/schedule/")&&!count("post","/chief/daily-review/")&&!count("patch");
 window.runSydneyFixture=async()=>{
  const listen=await waitFor("Listen · voice credits");
  for(let i=0;i<80&&listen.disabled;i++)await wait();
  check(!listen.disabled,"Brief did not load");
  await wait();
  check(noAuto()&&!count("saved-forecast"),"Mount triggered unapproved audio, location or writes");
  await tap("Refresh");
  check(noAuto()&&count("saved-forecast")===1,"Explicit refresh triggered an unexpected action or missed saved forecast");
  check(document.querySelector("[role=dialog]")?.innerText.includes("local forecast"),"Forecast not identified as forecast");
  await tap("Open full briefing");
  check(noAuto(),"Opening full brief triggered unapproved audio or record changes");
  await tap("Listen · voice credits");
  check(count("post","/voice/synthesize/")===1&&count("audio-play")===1,"Explicit Listen no longer works");
  await tap("Stop audio");
  await tap("Build my schedule");
  check(count("post","/chief/schedule/","preview")===1&&!count("post","/chief/schedule/","apply"),"Explicit plan must remain preview-only until save");
  await tap("Save 1 selected blocks");
  check(count("post","/chief/schedule/","apply")===1,"Existing selected-block save flow broken");
  await tap("Morning review & progress");
  check(!count("post","/chief/daily-review/"),"Opening review created records");
  await tap("Start daily review (may add tasks)");
  check(count("post","/chief/daily-review/")===1,"Explicit review action broken");
  await tap("Sydney settings");
  const checkbox=Array.from(document.querySelectorAll("label")).find(e=>e.textContent.includes("Speak replies automatically"))?.querySelector("input");
  check(checkbox&&!checkbox.checked,"Auto-speak must default off");
  check(!count("gps")&&!count("post","/chief/schedule/","auto")&&!count("patch"),"Unexpected GPS or automatic plan/record change");
  return {passed:true,scheduledPreview:1,explicitApply:1,explicitReview:1,explicitVoice:1,savedForecast:1,gps:0};
 };
 `;
 const mocks={
  "../../api/client":'const api={get:(...a)=>window.__fixtureApi.get(...a),post:(...a)=>window.__fixtureApi.post(...a),patch:(...a)=>window.__fixtureApi.patch(...a)};export default api;',
  "../../api/pilotDockReads":'export const readPilotDock=key=>Promise.resolve({data:key==="team"?{employees:[{id:"executive-female",role:"CHIEF_OF_STAFF"}]}:{assignments:[]}});export const invalidatePilotDock=()=>{};',
  "../../api/syncWorkspaceRecords":'export const getWorkspaceRecords=async()=>[];export const addVictoriaTask=()=>{throw Error("Unexpected record add")};export const markWorkspaceTask=()=>{throw Error("Unexpected record mutation")};export const itemType=row=>row.metadata?.entity_type;',
  "../../api/homeForecast":'export const getFreeHomeForecast=()=>window.__fixtureWeather();',
  "../sync/JarvisAvatar":'export const AVATARS=[{id:"executive-female",name:"Sydney",role:"Chief of Staff",photo:""}];export const getAvatarPhotoForUser=()=>"";',
  "../sync/pilotAgentRoster":'export const getPilotAgentsForUser=(user,avatars)=>avatars;'
 };
 const out=await build({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"sydney-brief-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),minify:true,define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"fictional-sydney-api",setup(b){b.onResolve({filter:/.*/},args=>Object.hasOwn(mocks,args.path)?{path:args.path,namespace:"fixture-mock"}:null);b.onLoad({filter:/.*/,namespace:"fixture-mock"},args=>({contents:mocks[args.path],loader:"js"}))}}]});
 const js=out.outputFiles.find(f=>f.path.endsWith(".js"))?.text,css=out.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
 assert.ok(js,"Actual React fixture bundling failed");
 const fixture="<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'\"><style>"+css+"</style></head><body><div id='root'></div><script>"+js.replace(/<\/script/gi,"<\\/script")+"<"+"/script></body></html>";
 const cases=[{w:390,h:844},{w:1280,h:800}];
 const page="<html><body><pre id='result'></pre><script>const fixture="+JSON.stringify(fixture).replace(/<\/script/gi,"<\\/script")+",cases="+JSON.stringify(cases)+"; (async()=>{const results=[];for(const cfg of cases){const f=document.createElement('iframe');f.style.cssText='width:'+cfg.w+'px;height:'+cfg.h+'px;border:0';await new Promise(resolve=>{f.onload=resolve;f.srcdoc=fixture;document.body.append(f)});try{for(let i=0;i<40&&!f.contentWindow.runSydneyFixture;i++)await new Promise(r=>setTimeout(r,30));results.push({...await f.contentWindow.runSydneyFixture(),w:cfg.w,h:cfg.h});}catch(e){results.push({w:cfg.w,h:cfg.h,passed:false,error:String(e)});}f.remove();}document.getElementById('result').textContent=JSON.stringify(results);})();<"+"/script></body></html>";
 const file=path.join(dir,"index.html");fs.writeFileSync(file,page);
 const browser=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=25000","--dump-dom","file://"+file],{encoding:"utf8",timeout:90000,maxBuffer:20*1024*1024});
 assert.equal(browser.status,0,browser.stderr?.slice(-2000));
 const encoded=browser.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"No Sydney consent fixture receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Actual Sydney legacy Brief synthetic receipts",JSON.stringify(results));
 assert.ok(results.length===cases.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
