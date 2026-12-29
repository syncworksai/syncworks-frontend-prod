import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {build} from "esbuild";

const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium required for Household Finance invite UI verification; no browser install.");
const route=fs.readFileSync("src/pages/CustomerFinanceBase.jsx","utf8");
assert.match(route,/<HouseholdFinanceInviteEntry auth=\{auth\}\/>/);
const labRoute=fs.readFileSync("src/pages/PrivateShowcase.jsx","utf8");
assert.match(labRoute,/tab"\)==="household-finance-lab"\)return <HouseholdFinanceReviewLab\/>/);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-household-invite-"));
try{
 const entry=`
 import React from "react";
 import {createRoot} from "react-dom/client";
 import {MemoryRouter,Routes,Route} from "react-router-dom";
 import HouseholdFinanceInviteEntry from ${JSON.stringify(path.resolve("src/pages/HouseholdFinanceInviteEntry.jsx"))};
 import HouseholdFinanceReviewLab from ${JSON.stringify(path.resolve("src/pages/HouseholdFinanceReviewLab.jsx"))};
 import {useAuth} from ${JSON.stringify(path.resolve("src/auth/AuthContext"))};
 const fixture=window.__FIXTURE__||{};
 const caller={isAuthed:!fixture.outsider,user:{email:fixture.outsider?"outsider@example.test":"jacoblord7@outlook.com",id:42}};
 window.__API_EVENTS__=[];
 const q=selector=>document.querySelector(selector),wait=()=>new Promise(resolve=>setTimeout(resolve,35));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const has=text=>Array.from(document.querySelectorAll("button")).some(el=>el.textContent.trim()===text);
 const btn=text=>Array.from(document.querySelectorAll("button")).find(el=>el.textContent.trim()===text);
 const awaitUI=async(fn,msg)=>{for(let i=0;i<70;i++){if(fn())return;await wait();}throw Error(msg)};
 const act=async(text,next)=>{const b=btn(text);check(b&&!b.disabled,"Cannot click "+text);b.click();await awaitUI(next,"Expected next state after "+text);};
 createRoot(q("#root")).render(<MemoryRouter initialEntries={["/customer/finance?panel=household"]}><Routes>
   <Route path="/customer/finance" element={<main><h1>Household</h1><HouseholdFinanceInviteEntry auth={caller}/></main>}/>
   <Route path="/private" element={<HouseholdFinanceReviewLab/>}/>
 </Routes></MemoryRouter>);
 window.runInviteFixture=async()=>{
  await awaitUI(()=>q("h1"),"Finance entry did not mount");
  if(fixture.outsider){check(!has("Preview household invite link"),"Nonfounder saw invite lab shortcut");check(window.__API_EVENTS__.length===0,"Outsider called endpoint");return {passed:true,outsider:true};}
  await act("Preview household invite link",()=>has("Create demo invitation"));
  check(q("[data-household-finance-lab]"),"Real preview component not mounted");
  check(q('input[readonly]').value.includes("/private?tab=household-finance-lab&view=invite"),"Expected copy-only lab link");
  check(!q('input[readonly]').value.includes("/social/invite/"),"Live invite link leaked");
  check(document.scrollingElement.scrollHeight<=innerHeight+1,"Outer page scrolls");
  check(document.documentElement.scrollWidth<=innerWidth+1,"Horizontal clipping");
  const panel=q("[data-household-finance-lab]");
  check(panel.getBoundingClientRect().top>=0&&panel.getBoundingClientRect().bottom<=innerHeight+1,"Lab outside viewport");
  await act("Create demo invitation",()=>has("Simulate Taylor sign-in & request join"));
  await act("Revoke demo invitation",()=>has("Create demo invitation")&&document.body.innerText.includes("Revoked ·"));
  await act("Create demo invitation",()=>has("Simulate expiration (25h)"));
  await act("Simulate expiration (25h)",()=>has("Create demo invitation")&&document.body.innerText.includes("Expired ·"));
  await act("Create demo invitation",()=>has("Simulate Taylor sign-in & request join"));
  await act("Simulate Taylor sign-in & request join",()=>has("Approve fictional join request"));
  await act("Approve fictional join request",()=>has("Review consent & plan (no finance shared yet)"));
  await act("Review consent & plan (no finance shared yet)",()=>has("Confirm selected choices for current audience (demo)"));
  check(document.body.innerText.includes("Private – no shared data"),"Member was not visibly private");
  check(window.__API_EVENTS__.every(e=>e.path==="/household/finance-review-lab/"&&e.token==="synthetic-auth"),"Non-lab endpoint or stale token used");
  check(window.__API_EVENTS__.some(e=>e.last?.type==="invite_accept"&&e.last.actor==="pending"),"Fictional invite accept not target-bound");
  check(window.__API_EVENTS__.some(e=>e.last?.type==="invite_admit"&&e.last.actor==="alex"),"Fictional approval not owner-bound");
  const back=q('a[aria-label="Back to Household Finance"]');
  back.click();await awaitUI(()=>has("Preview household invite link"),"Back to Finance failed");
  return {passed:true,width:innerWidth,height:innerHeight,requests:window.__API_EVENTS__.length};
 };
 `;
 // Only test the React route, layout, commands and access-receipt consumer here.
 // The backend separately validates full invitation/consent rules without mocks.
 const apiStub=`
 export const getToken=()=>"synthetic-auth";
 const initial={household:"home-demo",viewer:"alex",period:"daily",events:[]};
 const scopes={summary:false,balances:false,bills:false,income:false,transactions:false,budgets:false,debt_plan:false,with_ai:false};
 function reply(path,req,options){
   if(path!=="/household/finance-review-lab/"||options?.expectedAuthToken!==getToken())throw Error("Unexpected provider or endpoint");
   let revision=1,invite=null,targetActive=false,audit=[],hours=0;
   for(const event of req.events){
     const t=event.type;
     if(t==="invite_issue")invite={id:event.id,target:event.member,status:"ISSUED",hours_remaining:24,simulated:true,shareable_token:false};
     if(t==="invite_revoke")invite.status="REVOKED";
     if(t==="invite_advance_time"){invite.status="EXPIRED";invite.hours_remaining=0;hours+=25;}
     if(t==="invite_accept")invite.status="REQUESTED";
     if(t==="invite_admit"){invite.status="USED";targetActive=true;revision++;}
     audit.push({id:event.id,actor:event.actor,action:t,revision});
   }
   window.__API_EVENTS__.push({path,token:options?.expectedAuthToken,last:req.events.at(-1)||null});
   const audience=[{person:"alex",name:"Alex",status:"ACTIVE"},{person:"sam",name:"Sam",status:"ACTIVE"},{person:"pending",name:"Taylor",status:targetActive?"ACTIVE":"INVITED"}];
   const members=audience.filter(x=>x.status==="ACTIVE").map(x=>({person:x.person,name:x.name,is_self:x.person==="alex",visibility:x.person==="alex"?"OWN_PRIVATE_VIEW":"PRIVATE",details:{}}));
   return {data:{...req,source:"SYNTHETIC_HOUSEHOLD_FINANCE_LAB",viewer_account_id:42,audience_revision:revision,invite,audience,members,
     own_consent_current:false,own_preferences:scopes,whitney:{source:"FICTIONAL_RECORDED_SCHEDULES",recipient:"SYDNEY_REVIEW_ONLY",balance_status:"NOT_VERIFIED",delivery:"NOT_SENT_NO_ACTION",members:[],draft_reminders:[]},
     read_receipt:{household:req.household,viewer:req.viewer,revision,event_count:req.events.length,mode:"SIMULATED_READ_ONLY"},
     live_actions:{records_written:false,money_moved:false,messages_sent:false,provider_called:false},audit}};
 }
 export default {get:(path,options)=>Promise.resolve(reply(path,initial,options)),post:(path,body,options)=>Promise.resolve(reply(path,body,options))};
 `;
 const authStub='export const useAuth=()=>({isAuthed:true,user:{email:"jacoblord7@outlook.com",id:42}});';
 const out=await build({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"household-invite-browser-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"test-only-household-api",setup(b){b.onResolve({filter:/(auth\/AuthContext|api\/client)$/},args=>({path:args.path.includes("AuthContext")?"auth":"api",namespace:"test-household"}));b.onLoad({filter:/./,namespace:"test-household"},args=>({contents:args.path==="auth"?authStub:apiStub,loader:"js"}));}}]});
 const js=out.outputFiles.find(f=>f.path.endsWith(".js"))?.text,css=out.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
 assert.ok(js,"Actual React household fixture bundle unavailable");
 const globalCss="*{box-sizing:border-box}html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}button{font:inherit;cursor:pointer}svg{display:inline-block;width:20px;height:20px}button,input,select{max-width:100%}";
 const fixture="<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>"+globalCss+css+"</style></head><body><div id='root'></div><script>window.__FIXTURE__=__CONFIG__;<"+"/script><script>"+js.replace(/<\/script/gi,"<\\/script")+"<"+"/script></body></html>";
 const configs=[{w:390,h:844},{w:320,h:568},{w:1280,h:800},{w:390,h:844,outsider:true}];
 const html="<html><body><pre id='result'></pre><script>const fixture="+JSON.stringify(fixture).replace(/<\/script/gi,"<\\/script")+",cases="+JSON.stringify(configs)+"; (async()=>{const results=[];for(const cfg of cases){const f=document.createElement('iframe');f.style.cssText='width:'+cfg.w+'px;height:'+cfg.h+'px;border:0';await new Promise(resolve=>{f.onload=resolve;f.srcdoc=fixture.replace('__CONFIG__',JSON.stringify(cfg));document.body.append(f)});try{for(let i=0;i<30&&!f.contentWindow.runInviteFixture;i++) await new Promise(r=>setTimeout(r,30));results.push(await f.contentWindow.runInviteFixture());}catch(e){results.push({w:cfg.w,h:cfg.h,passed:false,error:String(e)});}f.remove();}document.getElementById('result').textContent=JSON.stringify(results);})();<"+"/script></body></html>";
 const file=path.join(dir,"index.html");fs.writeFileSync(file,html);
 const browser=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=20000","--dump-dom","file://"+file],{encoding:"utf8",timeout:90000,maxBuffer:20*1024*1024});
 assert.equal(browser.status,0,browser.stderr?.slice(-2000));
 const encoded=browser.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"No household invite viewport receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Household Finance invite route/component receipts",JSON.stringify(results));
 assert.ok(results.length===configs.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
