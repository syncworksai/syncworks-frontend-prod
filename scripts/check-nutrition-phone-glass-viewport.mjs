import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {buildSync} from "esbuild";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Existing Chromium required for actual Nutrition HQ phone verification; no browser install.");
const route=fs.readFileSync("src/pages/CustomerHealth.jsx","utf8");
assert.match(route,/handleDashboardOpen\(focus==="nutrition"\?"nutrition":"my-workouts"\)/);
assert.match(route,/nutrition: "nutrition-dashboard"/);
assert.match(route,/<NutritionDashboard\s+phoneMode=\{phoneMode\}/);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-nutrition-glass-"));
try{
 const source=path.resolve("src/components/customer-health/NutritionDashboard.jsx");
 const entry=`
 import React from "react";
 import {createRoot} from "react-dom/client";
 import NutritionDashboard from ${JSON.stringify(source)};
 const config=window.__NUTRITION_FIXTURE__||{},events=[];
 const ymd=new Date();const date=ymd.getFullYear()+"-"+String(ymd.getMonth()+1).padStart(2,"0")+"-"+String(ymd.getDate()).padStart(2,"0");
 const meals=[{id:"m1",type:"meal",ymd:date,description:"Synthetic chicken lunch",calories:700,protein:45,carbs:80,fat:20},{id:"m2",type:"meal",ymd:date,description:"Synthetic yogurt meal",calories:500,protein:25,carbs:60,fat:14}];
 const snapshot=config.missing?{}:{calorie_goal:2000,protein_goal:150,carb_goal:250,fat_goal:60,week_plan:[]};
 createRoot(document.getElementById("root")).render(<NutritionDashboard open={true} phoneMode={!config.desktop} onClose={()=>events.push(["close"])} profile={{}} snapshot={snapshot} progressLogs={meals} onOpenCoach={meal=>events.push(["coach",meal])} onOpenMealPlanner={()=>events.push(["mealPlanner"])} onOpenGoals={()=>events.push(["goals"])} onEditMeal={meal=>events.push(["edit",meal.id])} onReuseMeal={meal=>events.push(["reuse",meal.id])} onDeleteMeal={meal=>events.push(["delete",meal.id])}/>);
 const wait=()=>new Promise(r=>setTimeout(r,35)),q=s=>document.querySelector(s),buttons=(scope=document)=>Array.from(scope.querySelectorAll("button"));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const btn=(text,scope=document)=>{const b=buttons(scope).find(x=>x.textContent.trim()===text||x.getAttribute("aria-label")===text);check(!!b,"Missing control "+text);return b};
 const tap=async(text,scope=document)=>{btn(text,scope).click();await wait();};
 const rect=el=>el.getBoundingClientRect(),style=el=>getComputedStyle(el);
 const borderless=el=>parseFloat(style(el).borderTopWidth)===0&&parseFloat(style(el).borderLeftWidth)===0;
 const allVisible=(els,container)=>els.every(el=>rect(el).top>=rect(container).top-1&&rect(el).bottom<=rect(container).bottom+1);
 const received=(type,id)=>events.some(e=>e[0]===type&&(id===undefined||e[1]===id));
 window.runNutritionFixture=async()=>{
  for(let i=0;i<30&&!q(".syncfit-fuel-sheet");i++)await wait();
  const sheet=q(".syncfit-fuel-sheet"),panel=q(".syncfit-fuel-sheet>section"),header=q(".syncfit-fuel-header"),actions=q(".syncfit-fuel-actions"),tabs=q(".syncfit-fuel-tabs"),content=q(".syncfit-fuel-content");
  check(!!sheet&&!!panel,"Actual Nutrition HQ not rendered");
  const cards=Array.from(document.querySelectorAll(".syncfit-macro-card"));
  check(cards.length===4,"Macro values missing");
  for(const [idx,[value,target]] of [["1200","2000"],["70g","150g"],["140g","250g"],["34g","60g"]].entries()){
   check(cards[idx].textContent.includes(value),"Actual logged macro changed");
   if(!config.missing)check(cards[idx].textContent.includes(target),"Explicit macro target changed");
  }
  if(config.desktop){
   check(!sheet.classList.contains("syncfit-fuel-phone-glass"),"Desktop received phone treatment");
   check(btn("Close nutrition").textContent.trim()==="X","Desktop close appearance changed");
   check(btn("+ Log Meal"),"Desktop original actions missing");
   return {desktop:true,passed:true};
  }
  check(sheet.classList.contains("syncfit-fuel-phone-glass"),"Phone glass marker missing");
  const close=btn("Close nutrition"),icon=close.querySelector("svg");
  check(borderless(close)&&rect(close).width>=44&&rect(close).height>=44,"Close button framed or undersized");
  check(icon&&Math.abs((rect(icon).left+rect(icon).right)-(rect(close).left+rect(close).right))<=1,"Close icon not centered");
  check(buttons(actions).every(b=>borderless(b)&&rect(b).height>=44),"Quick-action buttons still framed or undersized");
  check(buttons(tabs).every(b=>borderless(b)&&rect(b).height>=44),"Tab buttons still framed or undersized");
  const active=q('.syncfit-fuel-tabs button[aria-pressed="true"]');
  check(style(active).backgroundColor.startsWith("rgba("),"Tab selection is solid rather than glass");
  check(cards.every(card=>borderless(card)&&style(card).backgroundColor.startsWith("rgba(")),"Macro card still outlined/opaque");
  check(borderless(btn("View meal timeline")),"Timeline shortcut still framed");
  check(style(actions).backdropFilter!=="none"||style(actions).webkitBackdropFilter!=="none","Glass action group missing blur");
  const receipt={width:innerWidth,height:innerHeight,rootScroll:document.scrollingElement.scrollHeight>innerHeight+1,bodyOverflow:style(document.body).overflow,contentScroll:content.scrollHeight>content.clientHeight+1,panelBottom:rect(panel).bottom,cards:cards.length,frameless:true};
  check(!receipt.rootScroll&&receipt.bodyOverflow==="hidden","Page/root not anchored");
  check(Math.abs(receipt.panelBottom-innerHeight)<=1,"Panel not full viewport");
  check(document.documentElement.scrollWidth<=innerWidth+1,"Horizontal page overflow");
  check(allVisible([header,actions,tabs],panel),"Header/actions/tabs not fully visible");
  check(!receipt.contentScroll||config.missing,"Default Today view needs internal scrolling");
  if(!config.missing)check(allVisible([...cards,btn("View meal timeline")],content),"Default Today macro/timeline partially clipped");
  await tap("Log Meal");check(received("coach"),"Log Meal callback missing");
  await tap("What to Eat");check(received("mealPlanner"),"Meal planner callback missing");
  await tap("Goals");check(q('[data-fuel-view="goals"]'),"Goals view missing");
  await tap("Open Full Target Settings");check(received("goals"),"Existing goals callback missing");
  await tap("Hide Goals");
  await tap("View meal timeline");check(q('[data-fuel-view="meals"]'),"Meal timeline route missing");
  check(document.body.innerText.includes("Synthetic chicken lunch")&&document.body.innerText.includes("Synthetic yogurt meal"),"Meal history lost");
  const meal=Array.from(document.querySelectorAll(".syncfit-fuel-meal-card")).find(el=>el.textContent.includes("Synthetic chicken lunch"));check(!!meal,"Meal card missing");
  await tap("Reuse",meal);await tap("Edit",meal);await tap("Delete",meal);
  check(received("reuse","m1")&&received("edit","m1")&&received("delete","m1"),"Existing meal actions not wired to original ID");
  await tap("History");check(q('[data-fuel-view="history"]')&&document.body.innerText.includes("Last 7 days"),"History not available");
  await tap("Guidance");check(q('[data-fuel-view="guidance"]')&&document.body.innerText.includes("SYNC nutrition status"),"Guidance not available");
  // Long alternate details can scroll inside content but must never scroll the outer page.
  check(style(document.body).overflow==="hidden","Outer page unlocked while switching views");
  await tap("Today");check(q('[data-fuel-view="today"]'),"Today return missing");
  if(config.missing){check(document.body.innerText.includes("Target not set"),"Missing target falsely populated");await tap("Set nutrition targets");check(received("goals"),"Missing targets action lost");}
  await tap("Close nutrition");check(received("close"),"Close callback missing");
  return {...receipt,passed:true,events:events.map(e=>e[0])};
 };
 `;
 const out=buildSync({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"nutrition-fixture.jsx",loader:"jsx"},bundle:true,write:false,format:"iife",platform:"browser",outfile:path.join(dir,"fixture.js"),minify:true,define:{"process.env.NODE_ENV":'"production"'}});
 const js=out.outputFiles.find(f=>f.path.endsWith(".js"))?.text,css=out.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
 assert.ok(js,"Actual React fixture bundling failed");
 const globalCss=fs.readFileSync("src/components/customer-health/syncfit.css","utf8");
 const baseCss="*{box-sizing:border-box}html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}button{font:inherit;cursor:pointer}svg{display:inline-block;flex:none;width:20px;height:20px}button,input,select{max-width:100%}";
 const fixture="<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>"+baseCss+globalCss+css+"</style></head><body><div id='root'></div><script>window.__NUTRITION_FIXTURE__=__CONFIG__;<"+"/script><script>"+js.replace(/<\/script/gi,"<\\/script")+"<"+"/script></body></html>";
 const configs=[{w:390,h:844},{w:430,h:932},{w:375,h:667},{w:320,h:568},{w:375,h:667,missing:true},{w:1280,h:800,desktop:true}];
 const page="<html><body><pre id='result'></pre><script>const fixture="+JSON.stringify(fixture).replace(/<\/script/gi,"<\\/script")+",cases="+JSON.stringify(configs)+"; (async()=>{const results=[];for(const cfg of cases){const f=document.createElement('iframe');f.style.cssText='width:'+cfg.w+'px;height:'+cfg.h+'px;border:0';await new Promise(resolve=>{f.onload=resolve;f.srcdoc=fixture.replace('__CONFIG__',JSON.stringify(cfg));document.body.append(f)});try{for(let i=0;i<30&&!f.contentWindow.runNutritionFixture;i++) await new Promise(r=>setTimeout(r,30));results.push(await f.contentWindow.runNutritionFixture());}catch(e){results.push({w:cfg.w,h:cfg.h,passed:false,error:String(e)});}f.remove();}document.getElementById('result').textContent=JSON.stringify(results);})();<"+"/script></body></html>";
 const file=path.join(dir,"index.html");fs.writeFileSync(file,page);
 const browser=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=20000","--dump-dom","file://"+file],{encoding:"utf8",timeout:90000,maxBuffer:20*1024*1024});
 assert.equal(browser.status,0,browser.stderr?.slice(-2000));
 const encoded=browser.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];assert.ok(encoded,"No nutrition viewport receipt");
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Nutrition HQ actual React glass/viewport/callback receipts",JSON.stringify(results));
 assert.ok(results.length===configs.length&&results.every(r=>r.passed),JSON.stringify(results));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
