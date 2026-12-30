import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {spawn,spawnSync} from "node:child_process";
import assert from "node:assert/strict";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(cmd=>spawnSync(cmd,["--version"],{stdio:"ignore"}).status===0);
assert.ok(chrome,"Existing runner Chromium required");
const root=path.resolve("dist"),index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const fixtureToday=new Date().toISOString().slice(0,10);
const liabilities=[{id:1,name:"Closed synthetic card",kind:"CREDIT_CARD",metadata:{account_status:"CLOSED"},outstanding_balance:"600",apr:"20",minimum_payment:"10"},{id:2,name:"Unknown synthetic card",kind:"CREDIT_CARD",outstanding_balance:"700",apr:null,minimum_payment:null},...Array.from({length:29},(_,i)=>({id:10+i,name:"Synthetic card "+String(i+1).padStart(2,"0"),kind:"CREDIT_CARD",outstanding_balance:String(i+200),apr:i>=3&&i<13?null:"10",minimum_payment:"11",metadata:i===0?{disputed:true}:i===2?{paid_this_cycle:true}:{},next_payment_date:i===1?fixtureToday:"2031-06-12"})),{id:81,name:"Synthetic mortgage",kind:"MORTGAGE",outstanding_balance:"99999",minimum_payment:"900",apr:"6",next_payment_date:"2031-06-12"},{id:82,name:"Synthetic car",kind:"AUTO_LOAN",outstanding_balance:"12000",minimum_payment:"300",apr:"8",next_payment_date:"2031-06-12"}];
const accounts=[{id:40,name:"Synthetic cash",kind:"CHECKING",currency:"USD",current_balance:"900"},{id:41,name:"Unknown savings",kind:"SAVINGS",currency:"USD",current_balance:null}];
const obligations=Array.from({length:6},(_,i)=>({id:60+i,name:"Synthetic bill "+i,category:i===0?"HOUSING":"UTILITIES",expected_amount:"25",next_due_date:i===1?fixtureToday:i%2===0?null:"2031-06-01",cadence:"MONTHLY"}));
const income_sources=[{id:91,name:"Synthetic income",kind:"PAYCHECK",amount:"2000",next_income_date:"2031-06-01",cadence:"MONTHLY"}];
const dashboard={accounts,liabilities,obligations,income_sources,planned_month:{expected_income:"2000",expected_outflow:"1400",expected_bills:"150"},connections:[],budgets:Array.from({length:9},(_,i)=>({id:110+i,name:"Synthetic budget "+i,monthly_limit:"44"})),goals:Array.from({length:8},(_,i)=>({id:130+i,name:"Synthetic goal "+i,current_amount:"20",target_amount:"100"}))};
const householdFinance={household:{id:501,name:"Synthetic household"},summary:{active_members:12,shared_summary_members:2,visible_available_cash:"900",visible_total_debt:"4000",visible_known_minimum_payments:"123",visible_month_income:"500",visible_month_spending:"300",visible_30_day_obligations:"70"},members:Array.from({length:12},(_,i)=>({user_id:101+i,display_name:"Synthetic member "+String(i+1).padStart(2,"0"),is_self:i===0,privacy_status:i===0?"SELF":i===1?"SHARED":"PRIVATE",sharing:i===1?{summary:true}:null,summary:i<2?{total_debt:"1000"}:null,privateBalance:i>1?"fixture-private-balance-should-never-render":null}))};
const user={id:101,email:"fixture@example.invalid",username:"fixture",first_name:"Synthetic",last_name:"User",entitlements:{finance_access:true},customer_settings:{},is_platform_admin:false};
let apiReads=0,writeAttempts=0;
const mock=p=>{
 if(p.endsWith("/auth/me/"))return user;
 if(p.endsWith("/identity/profile/"))return {user,identity:{onboarding_completed:true}};
 if(p.endsWith("/billing/subscription/status/"))return {modules:["FINANCE"]};
 if(p.endsWith("/personal-finance/dashboard/"))return dashboard;
 if(p.endsWith("/personal-finance/automation/"))return {budgets:dashboard.budgets,plan_1:{priority:liabilities.map(x=>({...x,balance:x.outstanding_balance})),first_target:{id:1,name:"Closed synthetic card"},comparison_incomplete:true,known_minimum_payments:"100"}};
 if(p.endsWith("/connections/plaid/status/"))return {configured:false};
 if(p.endsWith("/household/households/"))return [{id:501}];
 if(p.endsWith("/household/households/501/finance/"))return householdFinance;
 return [];
};
// Every API read goes to this synthetic-only localhost service. No write can
// leave this harness (also CSP restricts connects to same origin).
const bootstrap=`<script>
 localStorage.setItem("sw_token","synthetic-fixture-only");
 localStorage.setItem("sw_workspace_appearance_v1",JSON.stringify({theme:"classic",motion:false}));
 const nativeOpen=XMLHttpRequest.prototype.open;
 XMLHttpRequest.prototype.open=function(method,url,...rest){const u=new URL(url,location.href);if(u.pathname.includes("/api/v1/"))url=u.pathname+u.search;return nativeOpen.call(this,method,url,...rest)};
 const nativeFetch=window.fetch.bind(window);window.fetch=(input,init)=>{const u=new URL(input instanceof Request?input.url:input,location.href);return nativeFetch(u.pathname.includes("/api/v1/")?u.pathname+u.search:input,init)};
 </script>`;
const configs=[{w:1881,h:856},{w:1500,h:688},{w:1366,h:768},{w:1280,h:800},{w:1024,h:600,short:true},{w:390,h:844,phone:true},{w:430,h:932,phone:true},{w:375,h:667,phone:true,short:true}];
const harness=`<!doctype html><html><body><pre id="receipt"></pre><script>
 const configs=${JSON.stringify(configs)},wait=(ms=75)=>new Promise(r=>setTimeout(r,ms)),results=[];
 async function until(predicate,label){for(let i=0;i<100;i++){if(predicate())return;await wait()}throw Error("Timed out "+label)}
 async function run(cfg){
  const f=document.createElement("iframe");f.style.cssText="border:0;width:"+cfg.w+"px;height:"+cfg.h+"px";document.body.append(f);f.src="/customer/finance";
  const d=()=>f.contentDocument,w=()=>f.contentWindow,q=s=>d().querySelector(s),qa=s=>Array.from(d().querySelectorAll(s));
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const visible=b=>b&&b.getBoundingClientRect().width>0&&b.getBoundingClientRect().height>0&&w().getComputedStyle(b).visibility!=="hidden";
  const btn=(label,root=d())=>Array.from(root.querySelectorAll("button")).find(b=>visible(b)&&(b.textContent.trim()===label||b.getAttribute("aria-label")===label));
  async function tap(label,root){const b=btn(label,root);check(b&&!b.disabled,"Missing "+label);b.click();await wait()}
  try{
   await until(()=>q("[data-finance-overview]")&&q(".sw-finance-header")&&q("[data-syncworks-global-header=true]"),"real authenticated route");
   await wait(500);
   const main=q(".sw-finance-main"),body=q(".sw-finance-viewport-body"),header=q("[data-syncworks-global-header=true]"),overview=q("[data-finance-overview]"),dock=q(".sw-global-sync-launcher");
   const rect=x=>{const b=x.getBoundingClientRect();return {top:Math.round(b.top),bottom:Math.round(b.bottom),left:Math.round(b.left),right:Math.round(b.right),width:Math.round(b.width),height:Math.round(b.height)}};
   const r={w:cfg.w,h:cfg.h,desktop:d().body.dataset.swDesktopWorkspace||null,rootScroll:d().scrollingElement.scrollHeight>w().innerHeight+1,bodyOver:Math.max(0,body.scrollHeight-body.clientHeight),main:rect(main),header:rect(header),body:rect(body),overview:rect(overview),dock:visible(dock)?rect(dock):null};
   const checkCenter=()=>{
    const nav=q('nav[data-simple-customer-nav="true"]'),buttons=Array.from(nav?.querySelectorAll('button')||[]),center=nav?.querySelector('[data-metallic-center="true"]'),mark=center?.querySelector('img[data-metallic-center-mark="true"]');
    check(buttons.length===5,"Dock target count changed");
    check(buttons.map(x=>x.textContent.trim()).join('|')==='Home|Brief|Concierge|Tasks|Apps',"Personal dock targets changed");
    check(!!mark&&mark.complete&&mark.naturalWidth>0,"Metallic S missing");
    const c=rect(center),m=rect(mark),n=rect(nav),style=w().getComputedStyle(mark);
    // Approved borderless optical mark is 36×21 CSS px at 1.2 scale (43.2×25.2 visible); tap target independently at least 44×44.
    const compact=cfg.w<=340,expectedMarkWidth=compact?38.4:43.2,expectedMarkHeight=compact?22.8:25.2;
    check(c.width>=44&&c.height>=44&&Math.abs(m.width-expectedMarkWidth)<=1&&Math.abs(m.height-expectedMarkHeight)<=1&&style.objectFit==='contain',"Center mark or tap size changed: "+JSON.stringify({c,m}));
    check(m.left>=c.left&&m.right<=c.right&&m.top>=c.top&&m.bottom<=c.bottom&&c.bottom<=n.bottom&&n.bottom<=cfg.h,"Center mark escapes dock");
    check(new URL(mark.src).pathname==='/brands/syncworks-metallic-s-desktop.webp',"Approved metallic S asset changed");
    check(parseFloat(style.borderTopWidth)===0&&parseFloat(style.borderRightWidth)===0&&parseFloat(style.borderBottomWidth)===0&&parseFloat(style.borderLeftWidth)===0&&style.backgroundImage==='none'&&style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.boxShadow==='none'&&style.filter.includes('drop-shadow(')&&style.filter.includes('222, 193, 140'),"Approved borderless champagne halo changed: "+JSON.stringify({border:style.borderTopWidth,background:style.backgroundImage,color:style.backgroundColor,shadow:style.boxShadow,filter:style.filter}));
    check(center.contains(d().elementFromPoint(m.left+m.width/2,m.top+m.height/2)),"Center button is covered");
    center.focus();if(center.matches(':focus-visible'))check(w().getComputedStyle(center).outlineWidth==='2px',"Center focus indicator missing");center.blur();
    return {width:m.width,height:m.height,tapWidth:c.width,tapHeight:c.height};
   };
   if(cfg.phone)r.centerMark=checkCenter();
   check(!r.rootScroll,"Root scroll escaped protected route");
   check(d().documentElement.scrollWidth<=w().innerWidth+1,"Horizontal overflow");
   check(r.main.top>=r.header.bottom-1,"Global header covers Finance");
   if(cfg.phone&&!cfg.short){check(r.bodyOver<=2,"Normal phone actual route still scrolls: "+JSON.stringify(r));const record=btn("Record a debt payment",q(".sw-finance-header"));check(record,"Phone record action missing");}
   if(!cfg.phone){
    check(r.desktop==="glass","Actual desktop workspace missing");
    check(r.main.width>cfg.w*.88,"Unnecessary desktop side gutters");
    check(r.main.bottom>cfg.h-85,"Unnecessary blank bottom");
    if(r.dock)check(r.dock.top>=r.main.bottom-2,"Avatar or alert dock overlaps work area");
    if(!cfg.short)check(r.bodyOver<=2,"Overview still scrolls: "+JSON.stringify(r));
    const cards=qa(".sw-finance-category-grid .sw-finance-category");check(cards.length===6,"Incomplete category matrix");
    if(!cfg.short){for(const b of cards)check(rect(b).bottom<=r.body.bottom+1,"Clipped category "+b.textContent);check(rect(q(".sw-finance-overview-actions")).bottom<=r.body.bottom+1,"Clipped bottom actions");}
    const record=btn("Record a debt payment",q(".sw-finance-header"));check(record,"Manual payment record not in desk header");check(!visible(q(".sw-finance-payment-floating")),"Floating payment overlaps content");
    check(!w().getComputedStyle(record).backgroundColor.includes("6, 35, 56"),"Old blue payment styling");
    await tap("Record a debt payment",q(".sw-finance-header"));await until(()=>q('[aria-label="Choose a debt payment account"]')||d().body.innerText.includes("Which account did you pay?"),"manual payment picker");
    check(d().body.innerText.includes("No money is sent"),"Payment record disclaimer lost");
    await tap("Close debt payment accounts");
    await until(()=>!d().body.innerText.includes("Which account did you pay?"),"payment picker closed");
   }
   const calendar=q("[data-finance-calendar]"),day=()=>q('[data-calendar-date][aria-current="date"]'),calDrawer=()=>q("[data-finance-calendar-drawer]");
   check(calendar&&qa("[data-calendar-date]").length===7,"Calendar week missing");
   const date=day().dataset.calendarDate,week=qa("[data-calendar-date]").map(b=>b.dataset.calendarDate).join("|");
   await tap("Next week",calendar);check(qa("[data-calendar-date]").map(b=>b.dataset.calendarDate).join("|")!==week,"Week did not advance");
   await tap("Today",calendar);check(day()?.dataset.calendarDate===date,"Today control lost the current date");
   day().click();await until(()=>calDrawer()?.open,"Calendar day drawer");
   check(calDrawer().innerText.includes("Credit card")&&calDrawer().innerText.includes("Utilities bill"),"Category labels missing on selected day");
   const bill=qa(".sw-finance-calendar-record").find(b=>b.textContent.includes("Synthetic bill 1"));check(bill,"Selected bill missing");bill.click();
   await until(()=>btn("Close edit financial record")&&q('input[type="date"]'),"Existing edit drawer");
   check(q('input[type="date"]').value===date,"Existing edit date lost");
   const arrearsInput=Array.from(d().querySelectorAll("label")).find(el=>el.innerText.includes("Recorded arrears (optional)"))?.querySelector("input");
   check(arrearsInput&&arrearsInput.value===""&&arrearsInput.min==="0","Optional arrears field missing or value guessed");
   await tap("Close edit financial record");
   await until(()=>!btn("Close edit financial record"),"Close edit drawer");
   day().click();await until(()=>calDrawer()?.open,"Calendar date drawer reopened");
   await tap("Add for this date",calDrawer());await tap("Add bill / recurring expense",calDrawer());
   await until(()=>btn("Close add finance record")&&q('input[type="date"]'),"Existing add bill drawer");
   check(q('input[type="date"]').value===date,"Selected date not carried to manual add");await tap("Close add finance record");
   await until(()=>!btn("Close add finance record"),"Close add drawer");
   const openFilter=async label=>{const b=qa(".sw-finance-calendar-filters button").find(x=>x.textContent.startsWith(label));check(b,"Missing "+label);b.click();await until(()=>calDrawer()?.open,"Open "+label+" drawer")};
   await openFilter("Review");check(calDrawer().innerText.includes("Closed")||calDrawer().innerText.includes("Disputed"),"Review labels are missing");const missing=qa("[data-finance-calendar-drawer] button").find(b=>b.textContent.startsWith("No date ("));check(missing,"Missing-date filter absent");missing.click();await wait();check(calDrawer().innerText.includes("Date not recorded"),"No-date review missing");await tap("Close payment calendar",calDrawer());
   await openFilter("Scheduled");const namesDue=new Set();for(let i=0;i<40;i++){for(const row of qa("[data-finance-calendar-drawer] .sw-finance-calendar-record strong"))namesDue.add(row.textContent);const nx=btn("Next page",calDrawer());if(!nx||nx.disabled)break;nx.click();await wait()}check(namesDue.size>25,"Scheduled calendar pagination lost records");await tap("Close payment calendar",calDrawer());await openFilter("Marked paid");check(calDrawer().innerText.includes("Marked paid")&&calDrawer().innerText.includes("Synthetic card 03"),"Marked-paid view lost recorded entries");await tap("Close payment calendar",calDrawer());
   // Category, pages, actual edit/add, plan, household are the real route
   // controls, not isolated JSX fixture callbacks.
   if(cfg.phone){await tap("Cash-flow details & categories");await until(()=>qa(".sw-finance-category-grid .sw-finance-category").some(visible),"category drawer")}
   const cat=qa(".sw-finance-category-grid .sw-finance-category").find(b=>visible(b)&&b.innerText.includes("Credit cards"));check(cat,"Credit cards inaccessible");cat.click();await until(()=>q(".sw-finance-inventory-filter select")?.value==="CREDIT_CARD","actual Accounts route tab");
   const tabFits=label=>{const region=q(".sw-finance-viewport-body"),over=Math.max(0,region.scrollHeight-region.clientHeight);check(d().scrollingElement.scrollHeight<=w().innerHeight+1,label+" root scroll");if(!cfg.short)check(over<=2,label+" still scrolls by "+over+"px");return over};
   const accountOver=tabFits("Accounts"),accountRows=q(".sw-finance-inventory").querySelectorAll(".sw-finance-compact-row").length;
   if(cfg.phone&&!cfg.short)check(accountRows>=6,"Unused phone account rows");
   const names=new Set();for(let i=0;i<40;i++){for(const row of qa(".sw-finance-inventory .sw-finance-compact-row strong"))names.add(row.textContent);const next=btn("Next page",q(".sw-finance-inventory"));if(!next||next.disabled)break;next.click();await wait()}
   check(names.size===31,"Lost inventory pages: "+names.size);
   await tap("Plan",q(".sw-finance-header"));await until(()=>q(".sw-finance-plan-list"),"live Plan");
   check(q(".sw-finance-plan-list").textContent.includes("Needs review")&&!d().body.innerText.includes("Recorded comparison candidate: Closed"),"Unsafe closed-debt target");
   const planOver=tabFits("Plan review"),reviewNames=new Set();
   await tap("7-day cash",q(".sw-finance-planning-switch"));await until(()=>q("[data-finance-seven-day]"),"Seven-day personal cash review");
   const sevenDayOver=tabFits("Seven-day cash"),seven=q("[data-finance-seven-day]");
   check(seven.innerText.includes("$36.00")&&seven.innerText.includes("$900.00")&&seven.innerText.includes("Available cash is not verified"),"Seven-day recorded amounts or availability warning missing");
   check(!seven.innerText.includes("Synthetic household")&&!seven.innerText.includes("fixture-private-balance"),"Personal cash review contains household data");
   const dueButton=Array.from(seven.querySelectorAll("button")).find(b=>b.querySelector("small")?.textContent==="Recorded due");check(!!dueButton,"Due control missing");dueButton.click();
   await until(()=>q("[data-finance-tab-drawer]")?.open,"Seven-day due drawer");
   check(q("[data-finance-tab-drawer]").innerText.includes("Synthetic bill 1")&&q("[data-finance-tab-drawer]").innerText.includes("Synthetic card 02"),"Dated personal rows missing");
   await tap("Close seven-day review");
   await tap("Debt review",q(".sw-finance-planning-switch"));await until(()=>q(".sw-finance-plan-list"),"Debt review restored");
   for(let i=0;i<40;i++){for(const row of qa(".sw-finance-plan-list .sw-finance-compact-row strong"))reviewNames.add(row.textContent);const next=btn("Next page",q(".sw-finance-plan-list"));if(!next||next.disabled)break;next.click();await wait()}
   check(reviewNames.size>=13&&reviewNames.has("Closed synthetic card"),"Debt review paging lost closed or missing-rate records");
   const rate=qa(".sw-finance-plan-list .sw-finance-segment button").find(b=>b.textContent.startsWith("Recorded-rate"));rate.click();await wait();
   const compareOver=tabFits("Plan comparison"),compared=new Set();for(let i=0;i<40;i++){for(const row of qa(".sw-finance-plan-list .sw-finance-compact-row strong"))compared.add(row.textContent);const next=btn("Next page",q(".sw-finance-plan-list"));if(!next||next.disabled)break;next.click();await wait()}
   check(!compared.has("Closed synthetic card")&&compared.size>10,"Unsafe or missing comparison records");
   await tap("Budgets & goals",q(".sw-finance-planning-switch"));await until(()=>q(".sw-finance-planning-groups"),"Budgets and goals");
   const budgetOver=tabFits("Budgets"),budgetNames=new Set();
   for(let i=0;i<40;i++){for(const row of qa(".sw-finance-planning-groups .sw-finance-compact-row strong"))budgetNames.add(row.textContent);const next=btn("Next page",q(".sw-finance-planning-groups"));if(!next||next.disabled)break;next.click();await wait()}
   check(budgetNames.size===9,"Budget pages lost records");await tap("Add budget",q(".sw-finance-planning-groups"));await until(()=>btn("Close add finance record"),"Existing budget add");await tap("Close add finance record");
   const goalBtn=qa(".sw-finance-planning-groups .sw-finance-segment button").find(b=>b.textContent.startsWith("Goals"));goalBtn.click();await wait();const goalOver=tabFits("Goals"),goalNames=new Set();
   for(let i=0;i<40;i++){for(const row of qa(".sw-finance-planning-groups .sw-finance-compact-row strong"))goalNames.add(row.textContent);const next=btn("Next page",q(".sw-finance-planning-groups"));if(!next||next.disabled)break;next.click();await wait()}
   check(goalNames.size===8,"Goal pages lost records");await tap("Add goal",q(".sw-finance-planning-groups"));await until(()=>btn("Close add finance record"),"Existing goal add");await tap("Close add finance record");
   await tap("Household",q(".sw-finance-header"));await until(()=>q(".sw-finance-household-shell")?.innerText.includes("Synthetic household"),"Household summary");
   const householdOver=tabFits("Household"),household=q(".sw-finance-household-shell");
   check(household.innerText.includes("authorized visible summary only"),"Consent scope not visible");
   check(!household.innerText.includes("fixture-private-balance"),"Private detail exposed");
   await tap("Members & privacy (12)",household);await until(()=>q("[data-finance-tab-drawer]")?.open,"Member drawer");
   const members=new Set();for(let i=0;i<40;i++){for(const row of qa("[data-finance-tab-drawer] .sw-finance-readonly-row strong"))members.add(row.textContent);const next=btn("Next page",q("[data-finance-tab-drawer]"));if(!next||next.disabled)break;next.click();await wait()}
   check(members.size===12,"Household members inaccessible");check(d().body.innerText.includes("Finance private")&&!d().body.innerText.includes("fixture-private-balance"),"Private sharing status lost or detail exposed");
   await tap("Close household details");await tap("How sharing works",household);await until(()=>q("[data-finance-tab-drawer]")?.open,"Sharing help drawer");check(q("[data-finance-tab-drawer]").innerText.includes("Connection is not permission"),"Sharing instructions lost");await tap("Close household details");
   check(!!btn("Manage family & sharing",household),"Existing sharing navigation lost");
   return {...r,passed:true,paged:names.size,accountRows,accountOver,planOver,sevenDayOver,compareOver,budgetOver,goalOver,householdOver,reviewPaged:reviewNames.size,memberPaged:members.size};
  }finally{f.remove()}
 }
 (async()=>{for(const cfg of configs){try{results.push(await run(cfg))}catch(e){results.push({...cfg,passed:false,error:String(e)})}}document.getElementById("receipt").textContent=JSON.stringify(results)})();
 </script></body></html>`;
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".json":"application/json",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 res.setHeader("Content-Security-Policy","default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; frame-src 'self'; font-src 'self' data:; media-src 'self' data: blob:");
 if(url.pathname.startsWith("/api/")){res.setHeader("Content-Type","application/json");if(req.method!=="GET"){writeAttempts++;res.statusCode=405;return res.end("{}")}apiReads++;return res.end(JSON.stringify(mock(url.pathname)))}
 if(url.pathname==="/fixture"){res.setHeader("Content-Type","text/html");return res.end(harness)}
 if(url.pathname==="/customer/finance"){res.setHeader("Content-Type","text/html");return res.end(index.replace("</head>",bootstrap+"</head>"))}
 const disk=path.resolve(root,"."+url.pathname);
 if(!disk.startsWith(root+path.sep)||!fs.existsSync(disk)||!fs.statSync(disk).isFile()){res.statusCode=404;return res.end("not in fixture")}
 res.setHeader("Content-Type",types[path.extname(disk)]||"application/octet-stream");fs.createReadStream(disk).pipe(res);
});
try{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const port=server.address().port;
 const child=spawn(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--virtual-time-budget=120000","--dump-dom","http://127.0.0.1:"+port+"/fixture"]);
 let out="",err="";child.stdout.on("data",data=>out+=data);child.stderr.on("data",data=>err+=data);
 const timer=setTimeout(()=>child.kill("SIGKILL"),180000);
 const code=await new Promise(resolve=>child.on("close",resolve));clearTimeout(timer);
 assert.equal(code,0,err.slice(-2000));
 const encoded=out.match(/<pre id="receipt">([^<]*)<\/pre>/)?.[1];
 assert.ok(encoded,"Missing real-route receipt "+err.slice(-1200));
 const results=JSON.parse(encoded.replaceAll("&quot;",'"').replaceAll("&amp;","&"));
 console.log("Actual built Finance route viewport receipts",JSON.stringify(results),"Synthetic reads",apiReads,"Write attempts blocked",writeAttempts);
 assert.ok(results.length===configs.length&&results.every(r=>r.passed),JSON.stringify(results));
 assert.equal(writeAttempts,0,"This visual test must not change financial records");
 assert.ok(apiReads>0,"No synthetic authenticated API calls observed");
}finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve))}
