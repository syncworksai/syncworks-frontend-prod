import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {buildSync} from "esbuild";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium needed for Finance view fixture; no browser installation.");
const source=fs.readFileSync("src/pages/CustomerFinanceBase.jsx","utf8");
assert.match(source,/<FinanceOverview model=\{overviewModel\}/);assert.match(source,/<FinanceInventory model=\{overviewModel\}/);assert.match(source,/<FinancePlanRows comparison=\{comparison\}/);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-finance-overview-"));
try{
 const entry=`
 import React,{useState} from "react";
 import {createRoot} from "react-dom/client";
 import FinanceOverview,{FinanceOverviewCategories,FinanceInventory,FinanceQuickActions,FinancePlanRows,HouseholdFinanceOverview} from ${JSON.stringify(path.resolve("src/pages/FinanceOverviewCompact.jsx"))};
 import {buildFinanceOverview,planComparison} from ${JSON.stringify(path.resolve("src/pages/financeOverviewModel.mjs"))};
 const events=[],cfg=window.__FIXTURE__;
 const liabilities=[{id:"closed",name:"Closed fixture",metadata:{account_status:"CLOSED"},kind:"CREDIT_CARD",outstanding_balance:"2000",apr:"30",minimum_payment:"25"},
   {id:"unknown",name:"Unknown rate fixture",kind:"CREDIT_CARD",outstanding_balance:"500",apr:null,minimum_payment:null},
   {id:"past",name:"Past date fixture",kind:"AUTO_LOAN",outstanding_balance:"1500",apr:"8",minimum_payment:"50",next_payment_date:"2027-01-01"},
   ...Array.from({length:29},(_,i)=>({id:"debt"+i,name:"Card fixture "+String(i+1).padStart(2,"0"),kind:"CREDIT_CARD",outstanding_balance:String(50+i),minimum_payment:"10",apr:"20",next_payment_date:"2027-02-03"}))];
 const accounts=[{id:"cash",kind:"CHECKING",name:"Checking fixture",current_balance:"700"},{id:"unknowncash",kind:"SAVINGS",name:"No balance",current_balance:null}];
 const obligations=[{id:"bill",name:"Phone fixture",next_due_date:"2027-02-02",expected_amount:"23"},{id:"nodate",name:"Missing date fixture",expected_amount:"5"},{id:"nodate2",name:"Second missing date fixture",expected_amount:"1"},{id:"pastbill",name:"Past bill fixture",expected_amount:"8",next_due_date:"2027-01-02"}];
 const incomeSources=[];
 const householdFinance={household:{name:"Fictional household"},summary:{active_members:2,shared_summary_members:1,visible_available_cash:"700",visible_total_debt:"9000",visible_known_minimum_payments:"80",visible_month_income:"0",visible_month_spending:"100",visible_30_day_obligations:"23"},members:[{is_self:true,summary:{total_debt:"9000"}},{is_self:false,summary:null,sharing:{}}]};
 const model=buildFinanceOverview({accounts,liabilities,obligations,incomeSources,householdFinance,planned:{expected_income:"0",expected_bills:"28",expected_outflow:"500"},today:"2027-02-01"});
 const plan=planComparison({first_target:{id:"closed",name:"Closed fixture"},priority:liabilities.map(x=>({id:x.id,name:x.name,balance:x.outstanding_balance}))},liabilities);
 const q=s=>document.querySelector(s),buttons=(root=document)=>Array.from(root.querySelectorAll("button")),wait=()=>new Promise(r=>setTimeout(r,40));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)},btn=(text,root=document)=>buttons(root).find(b=>b.textContent.trim()===text||b.getAttribute("aria-label")===text);
 const tap=async(text,root=document)=>{const b=btn(text,root);check(b&&!b.disabled,"Missing control "+text);b.click();await wait();};
 function Fixture(){
  const [tab,setTab]=useState("Overview"),[category,setCategory]=useState("ALL"),[details,setDetails]=useState(false);
  const openCategory=key=>{setCategory(key);setDetails(false);setTab("Accounts");};
  const add=(type,defaults)=>events.push(["add",type,defaults]),edit=(type,item)=>events.push(["edit",type,item.id]);
  return <div className="sw-finance-page" data-finance-theme="classic"><main className="sw-finance-main"><header className="sw-finance-header" style={{minHeight:70,padding:9,borderRadius:12}}><h1 style={{fontSize:17,margin:"0 0 5px"}}>Financial Command Center</h1><div className="grid" style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)"}}>{["Overview","Plan","Accounts","Household"].map(t=><button key={t} type="button" aria-current={t===tab?"page":undefined} onClick={()=>{setDetails(false);setTab(t)}}>{t}</button>)}</div></header><div className="sw-finance-viewport-body">
   {cfg.w<768&&<div style={{height:44}} className="sw-finance-mobile-payment">Existing payment record shortcut (fixture)</div>}
   {tab==="Overview"&&(details?<section className="sw-finance-panel"><FinanceOverviewCategories model={model} onCategory={openCategory}/><button onClick={()=>setDetails(false)}>Back to overview</button></section>:<FinanceOverview model={model} onAdd={add} onEdit={edit} onCategory={openCategory} onDetails={()=>setDetails(true)} onHousehold={()=>setTab("Household")} onPlan={()=>setTab("Plan")}/>)}
   {tab==="Accounts"&&<><FinanceQuickActions onAdd={add}/><FinanceInventory model={model} category={category} onCategory={setCategory} onEdit={edit}/></>}
   {tab==="Plan"&&<FinancePlanRows comparison={plan} onEdit={id=>events.push(["plan-edit",id])}/>}
   {tab==="Household"&&<HouseholdFinanceOverview finance={householdFinance}/>}
  </div></main></div>;
 }
 if(cfg.w<768){const nav=document.createElement("nav");nav.setAttribute("data-simple-customer-surface","finance");document.body.append(nav)}
 document.documentElement.classList.add("sw-finance-locked");document.body.classList.add("sw-finance-locked");
 document.documentElement.style.setProperty("--sw-module-top","100px");document.documentElement.style.setProperty("--sw-module-bottom","76px");
 createRoot(q("#root")).render(<Fixture/>);
 window.runFinanceFixture=async()=>{
   for(let i=0;i<50&&!q("[data-finance-overview]");i++)await wait();
   const panel=q("[data-finance-overview]"),body=q(".sw-finance-viewport-body");
   check(!!panel,"Actual overview did not mount");
   check(panel.textContent.includes("Not recorded")&&panel.textContent.includes("Recorded cash"),"Unknown income incorrectly represented");
   check(panel.textContent.includes("Personal · your records")&&!panel.textContent.includes("Fictional household"),"Household scope mixed into Personal");
   const measured={width:innerWidth,height:innerHeight,outerScroll:document.scrollingElement.scrollHeight>innerHeight+1,bodyOver:Math.max(0,body.scrollHeight-body.clientHeight)};
   check(!measured.outerScroll,"Root scroll escaped app shell");
   check(document.documentElement.scrollWidth<=innerWidth+1,"Horizontal overflow");
   if(cfg.h>=840)check(measured.bodyOver<=12,"Normal viewport needs extra vertical scroll: "+measured.bodyOver);
   check(q(".sw-finance-segment"),"Scheduled/review filters missing");
   check(q(".sw-finance-week-grid").querySelectorAll("button").length===7,"Calendar week cells missing");
   const dates=()=>Array.from(q(".sw-finance-week-grid").querySelectorAll("button")).map(b=>b.dataset.calendarDate);
   const initial=dates().join("|");await tap("Next week",q(".sw-finance-week-nav"));check(dates().join("|")!==initial,"Week navigation failed");await tap("Today",q(".sw-finance-week-nav"));check(dates().join("|")===initial,"Today did not restore recorded week");
   const review=buttons(q(".sw-finance-calendar-filters")).find(b=>b.textContent.startsWith("Review"));
   review.click();await wait();
   const drawer=()=>q("[data-finance-calendar-drawer]");
   check(!!drawer(),"Review drawer did not open");
   const first=drawer().querySelector(".sw-finance-calendar-record").textContent;
   const reviewNext=btn("Next page",drawer());if(reviewNext&&!reviewNext.disabled){await tap("Next page",drawer());check(drawer().querySelector(".sw-finance-calendar-record").textContent!==first,"Review pagination did not advance");}
   const noDate=buttons(drawer()).find(b=>b.textContent.startsWith("No date ("));check(!!noDate,"Missing date filter absent");noDate.click();await wait();check(drawer().innerText.includes("Missing date fixture")||drawer().innerText.includes("Second missing date fixture"),"Missing date records inaccessible");
   await tap("Close payment calendar",drawer());
   const scheduled=buttons(q(".sw-finance-calendar-filters")).find(b=>b.textContent.startsWith("Scheduled"));scheduled.click();await wait();const original=drawer().querySelector(".sw-finance-calendar-record").textContent;await tap("Next page",drawer());check(drawer().querySelector(".sw-finance-calendar-record").textContent!==original,"Scheduled pages lost records");await tap("Close payment calendar",drawer());
   q('[data-calendar-date="2027-02-02"]').click();await wait();
   check(drawer().innerText.includes("Phone fixture"),"Dated record missing from calendar drawer");
   check(drawer().innerText.includes("Scheduled"),"Date status missing");
   drawer().querySelector(".sw-finance-calendar-record").click();await wait();
   check(events.some(e=>e[0]==="edit"&&e[1]==="BILL"&&e[2]==="bill"),"Calendar row edit not bound");
   q('[data-calendar-date="2027-02-02"]').click();await wait();
   await tap("Add for this date",drawer());await tap("Add bill / recurring expense",drawer());
   check(events.some(e=>e[0]==="add"&&e[1]==="BILL"&&e[2].due_date==="2027-02-02"),"Calendar did not pass selected date to existing add action");
   await tap("Add income");check(events.some(e=>e[0]==="add"&&e[1]==="INCOME"),"Quick add callback lost");
   await tap("Household",q(".sw-finance-scope-line"));check(document.body.innerText.includes("authorized visible summary only"),"Household summary not distinct");
   await tap("Overview",q(".sw-finance-header"));
   if(cfg.w<768){await tap("Cash-flow details & categories");}
   const category=buttons(q(".sw-finance-category-grid")).find(b=>b.textContent.includes("Credit cards"));
   check(!!category,"Credit-card category action missing");category.click();await wait();
   check(q(".sw-finance-inventory-filter select").value==="CREDIT_CARD","Correct category was not opened");
   const names=new Set();
   for(let i=0;i<40;i++){for(const row of q(".sw-finance-inventory").querySelectorAll(".sw-finance-compact-row strong"))names.add(row.textContent);const next=btn("Next page",q(".sw-finance-inventory"));if(!next||next.disabled)break;next.click();await wait();}
   check(names.size===31,"Inventory pagination dropped credit card records: "+names.size);
   await tap("Plan",q(".sw-finance-header"));check(plan.first===null&&q(".sw-finance-plan-list").textContent.includes("Needs review"),"Unsafe recommendation rendered");
   return {...measured,passed:true,paged: names.size};
 };
 `;
 const output=buildSync({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"finance-overview-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),minify:true,define:{"process.env.NODE_ENV":'"production"'}});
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
 console.log("Actual Finance compact overview/record pages receipts",JSON.stringify(results));
 assert.ok(results.length===configs.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
