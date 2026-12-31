import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import {spawn,spawnSync} from "node:child_process";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(x=>spawnSync(x,["--version"],{stdio:"ignore"}).status===0);
assert.ok(chrome,"Existing runner Chromium required");
const root=path.resolve("dist"),index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const founderEmail=fs.readFileSync("src/components/customer/projectsScope.mjs","utf8").match(/==="([^"]+@[^"]+)"/)?.[1];assert.ok(founderEmail);
const user={id:99201,email:founderEmail,username:"synthetic-command",first_name:"Synthetic",last_name:"Founder",entitlements:{},customer_settings:{},is_platform_admin:false};
const outsider={...user,id:99202,email:"outside-fixture@example.invalid"};
const records=[{id:101,title:"Review the synthetic pilot checklist",status:"ACTIVE",source:"MANUAL",metadata:{entity_type:"TASK",task_status:"OPEN",task_category:"SyncWorks pilot"}},{id:102,title:"Synthetic finance call",status:"ACTIVE",source:"MANUAL",metadata:{entity_type:"TASK",task_status:"DONE",task_category:"Finance"}},{id:103,title:"Synthetic launch project",status:"ACTIVE",source:"MANUAL",metadata:{entity_type:"PROJECT",project_type:"BUSINESS",project_status:"ACTIVE",planning_category:"SyncWorks pilot"}},{id:104,title:"Private calendar fixture",status:"ACTIVE",metadata:{}},{id:105,title:"Synthetic debt words without saved category",status:"ACTIVE",metadata:{entity_type:"TASK"}},{id:106,title:"Synthetic linked fitness task",status:"ACTIVE",metadata:{entity_type:"TASK",action_url:"/customer/health"}},{id:107,title:"Synthetic saved job category",status:"ACTIVE",metadata:{entity_type:"TASK",planning_category:"job_search"}},{id:108,title:"Synthetic conflicting saved categories",status:"ACTIVE",metadata:{entity_type:"TASK",task_category:"Finance",planning_area:"Health"}}];
let reads=0,writes=0,outsiderCalendarReads=0;const posted=[];
const bootstrap=`<script>const nativeSafe=new URLSearchParams(location.search).get("nativeSafe");if(nativeSafe!==null)document.documentElement.style.setProperty("--cc-native-safe-top",nativeSafe+"px");localStorage.setItem("sw_token",new URLSearchParams(location.search).has("outsider")?"synthetic-outsider-only":"synthetic-founder-only");localStorage.setItem("sw_workspace_appearance_v1",JSON.stringify({theme:"classic",motion:false}));const nativeOpen=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u,...rest){const t=new URL(u,location.href);if(t.pathname.includes("/api/v1/"))u=t.pathname+t.search;return nativeOpen.call(this,m,u,...rest)};const nativeFetch=window.fetch.bind(window);window.fetch=(input,init)=>{const u=new URL(input instanceof Request?input.url:input,location.href);return nativeFetch(u.pathname.includes("/api/v1/")?u.pathname+u.search:input,init)}</script>`;
const configs=[{w:390,h:844,nativeSafe:0},{w:375,h:667,nativeSafe:0},{w:430,h:932,nativeSafe:52},{w:1024,h:768},{w:1280,h:720},{w:1440,h:900},{w:1872,h:1017}];
const harness=`<!doctype html><html><head><meta charset="utf-8"></head><body><pre id="receipt"></pre><script>
 const configs=${JSON.stringify(configs)},wait=(ms=80)=>new Promise(r=>setTimeout(r,ms)),res=[];
 async function until(fn,label){for(let i=0;i<120;i++){if(fn())return;await wait()}throw Error("Timeout "+label)}
 function check(v,label){if(!v)throw Error(label)}
 async function run(cfg){const f=document.createElement("iframe");f.style.cssText="border:0;width:"+cfg.w+"px;height:"+cfg.h+"px";document.body.append(f);f.src="/customer/command-center"+(cfg.nativeSafe===undefined?"":"?nativeSafe="+cfg.nativeSafe);
 const d=()=>f.contentDocument,q=s=>d().querySelector(s),button=text=>Array.from(d().querySelectorAll(".cc-center button")).find(b=>b.textContent.trim()===text);
 async function tap(text){const b=button(text);check(b&&!b.disabled,"Unavailable button "+text);b.click();await wait()}
 try{
 await until(()=>q("[data-command-center]")&&q(".cc-message")?.textContent.includes("synced"),"founder account records");await until(()=>{const a=q(".cc-center")?.getBoundingClientRect(),h=q("[data-syncworks-global-header]")?.getBoundingClientRect();return a&&(!h||a.top>=h.bottom-1)},"settled header bounds");await wait(120);
 const box=q(".cc-center").getBoundingClientRect(),header=q("[data-syncworks-global-header]")?.getBoundingClientRect(),dock=q("nav[data-simple-customer-nav]")?.getBoundingClientRect();
 check(d().scrollingElement.scrollHeight<=cfg.h+1,"Root vertical overflow");check(d().documentElement.scrollWidth<=cfg.w+1,"Horizontal overflow");check(!header||box.top>=header.bottom-1,"Header overlap top="+box.top+" header="+header?.bottom);check(!dock||!dock.height||box.bottom<=dock.top+1,"Dock overlap");
 check(q(".cc-category").querySelectorAll("button").length===9,"Category grid");
 const desktop=cfg.w>=1024;
 const style=el=>f.contentWindow.getComputedStyle(el);
 check(desktop?(style(q(".cc-tabs")).flexDirection==="column"&&style(q(".cc-metrics")).display==="grid"&&style(q(".cc-dashboard-rail")).display==="flex"):(style(q(".cc-metrics")).display==="none"&&style(q(".cc-dashboard-rail")).display==="contents"),"Desktop layout leaked or missing");
 if(desktop){check(q(".cc-metrics").textContent.includes("Account records")&&q(".cc-metrics").textContent.includes("7"),"Verified metric missing");check(q(".cc-recent").textContent.includes("Synthetic conflicting saved categories"),"Recent account records missing");check(q(".cc-overview").scrollHeight<=q(".cc-overview").clientHeight+2,"Desktop dashboard overflow");const metric=Array.from(q(".cc-metrics").querySelectorAll("button")).find(b=>b.textContent.includes("Open records"));metric.click();await wait();check(q(".cc-select label:nth-child(2) select").value==="Open","Open record metric filter failed");await tap("Overview");const recent=q(".cc-recent button");recent.click();await wait();check(q(".cc-detail")?.textContent.includes("Synthetic conflicting saved categories"),"Recent record detail failed");await tap("Overview")}

 if(cfg.nativeSafe!==undefined){check(Math.abs((header?.top??-999)-cfg.nativeSafe)<=1,"Native safe area duplicated: "+header?.top);check(f.contentWindow.getComputedStyle(q(".cc-header>a")).display==="none","Duplicate mobile Back visible");check(!!q('[data-syncworks-global-header] button[aria-label="Back to previous SyncWorks section"]'),"Shared Back missing");}else check(f.contentWindow.getComputedStyle(q(".cc-header>a")).display!=="none","Desktop Back changed");
 const reviewUnsorted=q(".cc-unsorted");check(reviewUnsorted.textContent.includes("Review Unsorted · 2"),"Unsorted count missing");reviewUnsorted.click();await wait();check(q(".cc-list").textContent.includes("Synthetic debt words without saved category")&&q(".cc-list").textContent.includes("Synthetic conflicting saved categories"),"Unsorted records hidden or guessed");await tap("Overview");check(q(".cc-overview").scrollHeight<=q(".cc-overview").clientHeight+2,"Overview scroll");
 const item=Array.from(q(".cc-category").querySelectorAll("button")).find(b=>b.textContent.includes("SyncWorks pilot"));check(item.textContent.includes("2 open"),"Account category count");item.click();await wait();
 check(q(".cc-list").textContent.includes("Synthetic launch project")&&q(".cc-list").textContent.includes("Review the synthetic pilot checklist"),"Existing task and project not represented");
 check(!q(".cc-list").textContent.includes("Private calendar fixture"),"Unrelated calendar item leaked");
 await tap("Import");await tap("Use fictional example");await tap("Review summary");check(q(".cc-review").textContent.includes("Review the synthetic pilot checklist"),"Review missing");
 await tap("Confirm: save one task");await until(()=>q(".cc-review")?.textContent.includes("Matching account task already exists"),"Duplicate confirmation");
 return {w:cfg.w,h:cfg.h,passed:true,overviewFits:true,duplicateBlocked:true};
 }finally{f.remove()}}
 async function outsider(){const f=document.createElement("iframe");f.src="/customer/command-center?outsider=1";document.body.append(f);try{await until(()=>f.contentWindow.location.pathname==="/customer","outsider redirect");check(!f.contentDocument.querySelector("[data-command-center]"),"Outsider saw command center");return true}finally{f.remove()}}
 async function reviewedWrite(title,expected,verifyVisible=false){
 const f=document.createElement("iframe");f.style.cssText="border:0;width:390px;height:844px";document.body.append(f);f.src="/customer/command-center";
 const d=()=>f.contentDocument,q=s=>d().querySelector(s),button=text=>Array.from(d().querySelectorAll(".cc-center button")).find(b=>b.textContent.trim()===text);
 async function tap(text){const b=button(text);check(b&&!b.disabled,"Unavailable button "+text);b.click();await wait()}
 try{
  await until(()=>q("[data-command-center]")&&q(".cc-message")?.textContent.includes("synced"),"fresh account view");
  await tap("Import");const area=q("textarea");const summary=JSON.stringify({sourceDate:"2027-01-01",source:"Synthetic browser receipt",items:[{category:"SyncWorks pilot",type:"Task",status:"Open",title}]});
  Object.getOwnPropertyDescriptor(f.contentWindow.HTMLTextAreaElement.prototype,"value").set.call(area,summary);area.dispatchEvent(new f.contentWindow.Event("input",{bubbles:true}));await wait();
  await tap("Review summary");check(q(".cc-review").textContent.includes(title),"Reviewed title changed");
  await tap("Confirm: save one task");await until(()=>q(".cc-review")?.textContent.includes(expected),"receipt "+expected);
  check(button("Confirm: save one task")?.disabled||q(".cc-review").textContent.includes("Saved to your account"),"Repeat button still enabled");
  if(verifyVisible){await until(()=>button("Records")&&!button("Records").disabled,"save refresh finished");await tap("Records");await until(()=>q(".cc-list")?.textContent.includes(title),"Saved task visible in account records")}
  return true;
 }finally{f.remove()}
 }
 (async()=>{for(const cfg of configs){try{res.push(await run(cfg))}catch(e){res.push({...cfg,passed:false,error:String(e)})}}try{res.push({outside:await outsider()})}catch(e){res.push({outside:false,error:String(e)})}
 try{const positive=await reviewedWrite("Synthetic novel task","Saved to your account",true),repeat=await reviewedWrite("Synthetic novel task","Matching account task already exists"),ambiguous=await reviewedWrite("Synthetic ambiguous receipt","Unconfirmed"),uncertainRepeat=await reviewedWrite("Synthetic ambiguous receipt","Matching account task already exists");res.push({positive,repeat,ambiguous,uncertainRepeat})}catch(e){res.push({positive:false,error:String(e)})}
 document.getElementById("receipt").textContent=JSON.stringify(res)})();
 </script></body></html>`;
const types={".js":"text/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".json":"application/json",".woff2":"font/woff2",".jpg":"image/jpeg"};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 res.setHeader("Content-Security-Policy","default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; frame-src 'self'; font-src 'self' data:; media-src 'self' data: blob:");
 if(url.pathname.startsWith("/api/")){
  res.setHeader("Content-Type","application/json");
  if(req.method!=="GET"){
   writes++;
   if(req.method!=="POST"||!url.pathname.endsWith("/personal-calendar/events/")||req.headers.authorization!=="Token synthetic-founder-only"){res.statusCode=405;return res.end("{}")}
   let raw="";req.on("data",x=>raw+=x);req.on("end",()=>{let value;try{value=JSON.parse(raw)}catch{res.statusCode=400;return res.end("{}")}
    if(!["Synthetic novel task","Synthetic ambiguous receipt"].includes(value.title)||value.source!=="MANUAL"||value.external_calendar_id!=="syncworks:command-center:v1"||!(/^[a-f0-9]{64}$/).test(value.external_event_id)||value.metadata?.entity_type!=="TASK"||value.metadata?.task_status!=="OPEN"||value.metadata?.task_unscheduled!==true||value.metadata?.task_category!=="SyncWorks pilot"||value.metadata?.command_center_source_date!=="2027-01-01"||Object.hasOwn(value,"owner")||records.some(row=>row.external_event_id===value.external_event_id)){res.statusCode=409;return res.end("{}")}
    const receipt={...value,id:200+posted.length,status:"ACTIVE"};records.push(receipt);posted.push({title:value.title,source:value.source,namespace:value.external_calendar_id,key:value.external_event_id});
    // A synthetic committed-but-unconfirmed response. The reviewed client should never retry.
    res.statusCode=value.title==="Synthetic ambiguous receipt"?503:201;return res.end(JSON.stringify(value.title==="Synthetic ambiguous receipt"?{}:receipt));
   });return;
  }
  reads++;const out=String(req.headers.authorization||"").includes("outsider"),account=out?outsider:user,p=url.pathname;
  if(p.endsWith("/auth/me/"))return res.end(JSON.stringify(account));
  if(p.endsWith("/identity/profile/"))return res.end(JSON.stringify({user:account,identity:{onboarding_completed:true}}));
  if(p.endsWith("/personal-calendar/events/")){if(out)outsiderCalendarReads++;return res.end(JSON.stringify(out?[]:records))}
  return res.end("[]");
 }
 if(url.pathname==="/fixture"){res.setHeader("Content-Type","text/html");return res.end(harness)}
 if(url.pathname==="/customer/command-center"){res.setHeader("Content-Type","text/html");return res.end(index.replace("</head>",bootstrap+"</head>"))}
 if(url.pathname==="/customer"){res.setHeader("Content-Type","text/html");return res.end(index)}
 const disk=path.resolve(root,"."+url.pathname);
 if(!disk.startsWith(root+path.sep)||!fs.existsSync(disk)||!fs.statSync(disk).isFile()){res.statusCode=404;return res.end("not in fixture")}
 res.setHeader("Content-Type",types[path.extname(disk)]||"application/octet-stream");fs.createReadStream(disk).pipe(res);
});
async function runChrome(args){const child=spawn(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking",...args]);let out="",err="";child.stdout.on("data",d=>out+=d);child.stderr.on("data",d=>err+=d);const timer=setTimeout(()=>child.kill("SIGKILL"),120000);const code=await new Promise(r=>child.on("close",r));clearTimeout(timer);assert.equal(code,0,err.slice(-1200));return out}
try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 const out=await runChrome(["--virtual-time-budget=65000","--dump-dom",base+"/fixture"]);const encoded=out.match(/<pre id="receipt">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"Missing route receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Command Center actual synthetic route receipts",JSON.stringify(results),"reads",reads,"explicit synthetic writes",writes,"receipt count",posted.length);
 assert.ok(results.length===configs.length+2&&results.slice(0,-2).every(r=>r.passed)&&results.at(-2).outside&&["positive","repeat","ambiguous","uncertainRepeat"].every(k=>results.at(-1)[k]===true),JSON.stringify(results));assert.equal(writes,2,"Exactly two explicit synthetic task POSTs; no duplicate or auto retry");assert.equal(posted.length,2);assert.equal(new Set(posted.map(x=>x.key)).size,2);assert.ok(reads>0);
 fs.mkdirSync("command-center-screenshots",{recursive:true});
 for(const [name,w,h] of [["phone",390,844],["desktop",1440,900],["desktop-wide",1872,1017],["desktop-compact",1280,720]])await runChrome(["--window-size="+w+","+h,"--virtual-time-budget=12000","--screenshot="+path.resolve("command-center-screenshots/"+name+".png"),base+"/customer/command-center"]);
}finally{server.closeAllConnections?.();await new Promise(r=>server.close(r))}
