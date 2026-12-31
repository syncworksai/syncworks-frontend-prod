import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {build} from "esbuild";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium needed for Sydney daily brief fixture.");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-sydney-daily-brief-"));
try{
 const entry=`
 import React,{useState} from "react";
 import {createRoot} from "react-dom/client";
 import SydneyQuickChat from ${JSON.stringify(path.resolve("src/components/customer/SydneyQuickChat.jsx"))};
 const cfg=window.__FIXTURE__,events=[],wait=()=>new Promise(r=>setTimeout(r,40)),check=(ok,msg)=>{if(!ok)throw Error(msg)};
 window.__fixtureToken="fixture-session";
 let recognition=null,started=0,aborted=0;
 class FakeRecognition {start(){recognition=this;started++;}abort(){aborted++;}}
 // No real browser mic or speech backend can be reached in this fixture.
 Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:cfg.voiceMode==="unsupported"?undefined:FakeRecognition});
 Object.defineProperty(window,"webkitSpeechRecognition",{configurable:true,value:undefined});
 window.__fixtureApi={get:async(url)=>{events.push({type:"read",url});return {data:{user_id:cfg.wrongOwner?"other":"fixture",access:true,provider_ready:cfg.old===true,chat_ready:cfg.old===true,quick_tasks_ready:true,quick_brief_ready:!cfg.old,history_available:false}};},post:async(url,data)=>{events.push({type:"post",url,data});return {data:{user_id:cfg.badReceipt?"another":"fixture",reply_kind:data.message.includes("tasks today")?"QUICK_TASKS":"QUICK_BRIEF",message:cfg.badReceipt?"Other owner PRIVATE fixture":"Your daily brief fixture: Morning appointment and due task."}};}};
 function App(){const[draft,setDraft]=useState(cfg.old?"Give me my daily brief":""),[receipt,setReceipt]=useState(null),[closed,setClosed]=useState(false);return closed?null:<SydneyQuickChat owner="fixture" session="fixture-session" draft={draft} setDraft={setDraft} receipt={receipt} setReceipt={setReceipt} onDismiss={()=>setClosed(true)} onExpand={()=>{}}/>;}
 createRoot(document.getElementById("root")).render(<App/>);
 const find=(text)=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()===text||b.getAttribute("aria-label")===text);
 const tap=async(label)=>{const b=find(label);check(!!b&&!b.disabled,"Missing or disabled "+label);b.click();await wait();};
 const posts=()=>events.filter(e=>e.type==="post");
 window.runBrief=async()=>{
  for(let i=0;i<60&&!document.querySelector("dialog[open]");i++)await wait();
  for(let i=0;i<60&&document.querySelector("dialog")?.innerText.includes("Opening your conversation");i++)await wait();
  check(posts().length===0,"Unrequested POST on mount");
  if(cfg.wrongOwner){check(!find("Give me my daily brief")&&!document.querySelector("textarea")&&find("Call Sydney")?.disabled,"Other owner status exposed composer or voice shortcut");return {passed:true,wrongOwner:true,posts:0};}
  if(cfg.voiceMode){
   const call=find("Call Sydney"),header=call.closest("header"),bounds=call.getBoundingClientRect(),hr=header.getBoundingClientRect();
   check(bounds.width>=44&&bounds.height>=44&&bounds.left>=hr.left&&bounds.right<=hr.right,"Call target clipped or too small");
   check(started===0,"Voice was started on mount");await tap("Call Sydney");
   check(started===0&&posts().length===0&&document.querySelector("#sw-sydney-call-options")?.innerText.includes("Live call is not connected yet"),"Call shortcut implied a paid/live call or activated mic");
   if(cfg.voiceMode==="unsupported"){check(!find("Dictate a draft")&&document.querySelector("#sw-sydney-call-options").innerText.includes("does not support"),"Unsupported device attempted dictation");return {passed:true,started,posts:0};}
   check(document.querySelector("#sw-sydney-call-options").innerText.includes("browser may process microphone audio online"),"Disclosure missing");
   await tap("Dictate a draft");check(started===1&&recognition.continuous===false&&find("Send message to Sydney").disabled&&document.querySelector("textarea").disabled,"Dictation did not restrict recording/send");
   const late=recognition.onresult;
   if(cfg.voiceMode==="cancel"){await tap("Cancel dictation");late({results:[{isFinal:true,0:{transcript:"Private late fixture"}}]});await wait();check(!document.querySelector("textarea").value&&aborted===1&&posts().length===0,"Cancelled result changed draft or attempted a send");}
   else if(cfg.voiceMode==="close"){await tap("Close Sydney");late({results:[{isFinal:true,0:{transcript:"Private late fixture"}}]});await wait();check(aborted===1&&!document.querySelector("dialog[open]")&&posts().length===0,"Close did not stop mic or a late result was sent");}
   else if(cfg.voiceMode==="switch"){window.__fixtureToken="other-session";window.dispatchEvent(new Event("storage"));await wait();late({results:[{isFinal:true,0:{transcript:"Private late fixture"}}]});check(aborted===1&&!document.querySelector("dialog[open]")&&posts().length===0,"Account change did not stop voice");}
   else if(cfg.voiceMode==="error"){recognition.onerror();await wait();check(!document.querySelector("textarea").value&&aborted===1&&posts().length===0&&document.querySelector("#sw-sydney-call-options").innerText.includes("permission was declined"),"Dictation error lost draft or activated send");}
   else {late({results:[{isFinal:true,0:{transcript:"What are my tasks today?"}}]});await wait();check(aborted===1&&document.querySelector("textarea").value==="What are my tasks today?"&&posts().length===0,"Transcript did not stay an unsent draft");check(!find("Send message to Sydney").disabled,"Existing free task answer was lost");await tap("Call Sydney");check(!document.querySelector("#sw-sydney-call-options")&&document.querySelector("textarea").value==="What are my tasks today?","Close voice options lost draft");}
   return {passed:true,voiceMode:cfg.voiceMode,started,aborted,posts:posts().length};
  }
  if(cfg.old){check(!find("Give me my daily brief")&&find("Send message to Sydney")?.disabled,"Server without brief readiness allowed sending");check(document.querySelector("dialog")?.innerText.includes("will not be sent to AI"),"Missing old-server safe notice");return {passed:true,old:true,posts:0};}
  await tap("Give me my daily brief");
  check(posts().length===0,"Selecting prompt triggered send");
  check(document.querySelector("textarea")?.value==="Give me my daily brief","Prompt not populated");
  await tap("Send message to Sydney");
  check(posts().length===1&&posts()[0].url==="/sync-ai/assistant/quick-chat/"&&posts()[0].data.message==="Give me my daily brief"&&typeof posts()[0].data.time_zone==="string"&&!Object.hasOwn(posts()[0].data,"request_id"),"Brief was not dispatched as one read-only task-style request");
  if(cfg.badReceipt){check(!document.querySelector("dialog")?.innerText.includes("Other owner PRIVATE fixture")&&document.querySelector("textarea")?.value==="Give me my daily brief","Wrong owner response displayed or draft lost");return {passed:true,badReceipt:true,posts:1};}
  check(document.querySelector("dialog")?.innerText.includes("Morning appointment and due task")&&document.querySelector("dialog")?.innerText.includes("Daily brief (no AI credits)"),"Verified daily brief was not shown directly");
  await tap("What are my tasks today?");
  await tap("Send message to Sydney");
  check(posts().length===2&&posts()[1].data.message==="What are my tasks today?"&&!Object.hasOwn(posts()[1].data,"request_id"),"Existing no-credit task prompt broken");
  await tap("Close Sydney");
  check(!document.querySelector("dialog[open]"),"Close did not dismiss");
  return {passed:true,posts:2};
 };
 `;
 const out=await build({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"sydney-quick-daily-brief-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),minify:true,define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"fixture-api",setup(b){b.onResolve({filter:/^\.\.\/\.\.\/api\/client$/},args=>({path:args.path,namespace:"fixture-api"}));b.onLoad({filter:/.*/,namespace:"fixture-api"},()=>({contents:'export const getToken=()=>window.__fixtureToken;export default {get:(...a)=>window.__fixtureApi.get(...a),post:(...a)=>window.__fixtureApi.post(...a)};',loader:"js"}));}}]});
 const js=out.outputFiles.find(f=>f.path.endsWith(".js"))?.text,css=out.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
 assert.ok(js,"Actual React fixture bundling failed");
 const fixture="<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'\"><style>"+css+"</style></head><body><div id='root'></div><script>window.__FIXTURE__=__CONFIG__;<"+"/script><script>"+js.replace(/<\/script/gi,"<\\/script")+"<"+"/script></body></html>";
 const cases=[{w:390,h:844},{w:1280,h:800},{w:390,h:844,old:true},{w:390,h:844,badReceipt:true},{w:390,h:844,wrongOwner:true},{w:320,h:568,voiceMode:"draft"},{w:390,h:844,voiceMode:"cancel"},{w:430,h:932,voiceMode:"close"},{w:390,h:844,voiceMode:"switch"},{w:375,h:667,voiceMode:"error"},{w:390,h:844,voiceMode:"unsupported"}];
 const page="<html><body><pre id='result'></pre><script>const fixture="+JSON.stringify(fixture).replace(/<\/script/gi,"<\\/script")+",cases="+JSON.stringify(cases)+"; (async()=>{const results=[];for(const cfg of cases){const f=document.createElement('iframe');f.style.cssText='width:'+cfg.w+'px;height:'+cfg.h+'px;border:0';await new Promise(resolve=>{f.onload=resolve;f.srcdoc=fixture.replace('__CONFIG__',JSON.stringify(cfg));document.body.append(f)});try{for(let i=0;i<40&&!f.contentWindow.runBrief;i++)await new Promise(r=>setTimeout(r,30));results.push({...await f.contentWindow.runBrief(),w:cfg.w,h:cfg.h});}catch(e){results.push({w:cfg.w,h:cfg.h,passed:false,error:String(e)});}f.remove();}document.getElementById('result').textContent=JSON.stringify(results);})();<"+"/script></body></html>";
 const file=path.join(dir,"index.html");fs.writeFileSync(file,page);
 const browser=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=30000","--dump-dom","file://"+file],{encoding:"utf8",timeout:90000,maxBuffer:20*1024*1024});
 assert.equal(browser.status,0,browser.stderr?.slice(-2000));
 const encoded=browser.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"No Sydney daily brief fixture receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Actual Sydney daily brief synthetic receipts",JSON.stringify(results));
 assert.ok(results.length===cases.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
