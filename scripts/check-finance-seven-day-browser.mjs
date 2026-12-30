import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {buildSync} from "esbuild";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium needed for Finance view fixture; no browser installation.");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-finance-seven-day-"));
try{
 const entry=`
 import React from "react";
 import {createRoot} from "react-dom/client";
 import FinanceSevenDay from ${JSON.stringify(path.resolve("src/pages/FinanceSevenDay.jsx"))};
 import {sevenFixture} from ${JSON.stringify(path.resolve("scripts/finance-seven-day-fixture.mjs"))};
 const cfg=window.__FIXTURE__,events=[],q=s=>document.querySelector(s),wait=()=>new Promise(r=>setTimeout(r,40));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const find=(text,root=document)=>Array.from(root.querySelectorAll("button")).find(b=>b.textContent.trim()===text||b.getAttribute("aria-label")===text||b.querySelector("small")?.textContent===text);
 const tap=async(text,root=document)=>{const b=find(text,root);check(!!b&&!b.disabled,"Missing "+text);b.click();await wait();};
 function Fixture(){return <div className="sw-finance-page" data-finance-theme="classic"><main className="sw-finance-main"><header className="sw-finance-header" style={{minHeight:70,padding:9}}><h1>Financial Command Center</h1><p>Plan · 7-day cash</p></header><div className="sw-finance-viewport-body"><FinanceSevenDay model={sevenFixture} onEdit={(type,item)=>events.push([type,item.id])}/></div></main></div>;}
 if(cfg.w<768){const nav=document.createElement("nav");nav.setAttribute("data-simple-customer-surface","finance");document.body.append(nav)}
 document.documentElement.classList.add("sw-finance-locked");document.body.classList.add("sw-finance-locked");
 document.documentElement.style.setProperty("--sw-module-top","100px");document.documentElement.style.setProperty("--sw-module-bottom","76px");
 createRoot(q("#root")).render(<Fixture/>);
 window.runFinanceFixture=async()=>{
  for(let i=0;i<50&&!q("[data-finance-seven-day]");i++)await wait();
  const panel=q("[data-finance-seven-day]"),body=q(".sw-finance-viewport-body");
  check(!!panel,"Cash review did not mount");
  for(const text of ["$400.11","$320.25","$35.00","$500.00","Available cash is not verified"])check(panel.textContent.includes(text),"Missing "+text);
  check(!panel.textContent.includes("555555")&&!panel.textContent.includes("Partner PRIVATE"),"Household data exposed");
  const measured={width:innerWidth,height:innerHeight,outerScroll:document.scrollingElement.scrollHeight>innerHeight+1,bodyOver:Math.max(0,body.scrollHeight-body.clientHeight)};
  check(!measured.outerScroll&&document.documentElement.scrollWidth<=innerWidth+1,"Root or horizontal overflow");
  if(cfg.h>=840)check(measured.bodyOver<=12,"Normal viewport needs extra scroll");
  await tap("Recorded due",panel);
  let drawer=()=>q("[data-finance-tab-drawer]");
  check(!!drawer(),"Due records drawer did not open");
  check(drawer().innerText.includes("Mortgage due")&&drawer().innerText.includes("Groceries due")&&drawer().innerText.includes("Card minimum"),"Essentials or minimum due missing");
  const select=(value)=>{const el=drawer().querySelector("select");el.value=value;el.dispatchEvent(new Event("change",{bubbles:true}));};
  select("overdue");await wait();check(drawer().innerText.includes("Explicit arrears")&&!drawer().innerText.includes("Stale statement"),"Arrears inferred from past date");
  select("needsReview");await wait();const found=new Set();
  for(let i=0;i<6;i++){for(const row of drawer().querySelectorAll(".sw-finance-compact-row strong"))found.add(row.textContent);const next=find("Next page",drawer());if(!next||next.disabled)break;await tap("Next page",drawer());}
  check(found.size===8&&found.has("Linked liability")&&found.has("Stale statement"),"Review pagination dropped records");
  select("expected");await wait();check(drawer().innerText.includes("Expected payroll")&&drawer().innerText.includes("Jan 6"),"Expected next deposits not clear");
  select("cashRows");await wait();check(drawer().innerText.includes("Recorded available amount: $150.00"),"Recorded cash not separate");
  await tap("Close seven-day review",drawer());
  await tap("Recorded due",panel);drawer().querySelector(".sw-finance-compact-row").click();await wait();check(events.some(e=>e[0]==="BILL"&&e[1]===20),"Existing edit callback not bound");
  return {...measured,passed:true,reviewRows:found.size,events};
 };
 `;

 const output=buildSync({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"finance-seven-day-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),minify:true,define:{"process.env.NODE_ENV":'"production"'}});
 const js=output.outputFiles.find(f=>f.path.endsWith(".js"))?.text,css=output.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
 assert.ok(js);
 const baseCss="*{box-sizing:border-box}html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}button{font:inherit;cursor:pointer}svg{display:inline-block;flex:none}button,input,select{max-width:100%}h1,h2,p{margin:0}";
 const shellCss=fs.readFileSync("src/pages/FinanceOneScreenV36.css","utf8");
 const fixture="<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>"+baseCss+shellCss+css+"</style></head><body><div id='root'></div><script>window.__FIXTURE__=__CONFIG__;<"+"/script><script>"+js.replace(/<\/script/gi,"<\\/script")+"<"+"/script></body></html>";
 const configs=[{w:390,h:844},{w:430,h:932},{w:375,h:667},{w:320,h:568},{w:1280,h:800},{w:1920,h:1080}];
 const html="<html><body><pre id='result'></pre><script>const fixture="+JSON.stringify(fixture).replace(/<\/script/gi,"<\\/script")+",cases="+JSON.stringify(configs)+"; (async()=>{const results=[];for(const cfg of cases){const f=document.createElement('iframe');f.style.cssText='width:'+cfg.w+'px;height:'+cfg.h+'px;border:0';await new Promise(resolve=>{f.onload=resolve;f.srcdoc=fixture.replace('__CONFIG__',JSON.stringify(cfg));document.body.append(f)});try{for(let i=0;i<30&&!f.contentWindow.runFinanceFixture;i++) await new Promise(r=>setTimeout(r,30));results.push(await f.contentWindow.runFinanceFixture());}catch(e){results.push({w:cfg.w,h:cfg.h,passed:false,error:String(e)});}f.remove();}document.getElementById('result').textContent=JSON.stringify(results);})();<"+"/script></body></html>";
 const file=path.join(dir,"index.html");fs.writeFileSync(file,html);
 const browser=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=40000","--dump-dom","file://"+file],{encoding:"utf8",timeout:90000,maxBuffer:20*1024*1024});
 assert.equal(browser.status,0,browser.stderr?.slice(-2000));
 const encoded=browser.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"No Finance compact viewport receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Actual seven-day cash review receipts",JSON.stringify(results));
 assert.ok(results.length===configs.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
