import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

// Synthetic layout regression, not a signed-in app or physical device test.
// Use the runner's existing browser only; never install a browser or make network reads.
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].find(command=>spawnSync(command,["--version"],{stdio:"ignore"}).status===0);
if(!chrome){console.log("SKIP phone Home viewport: existing Chromium not available");process.exit(0);}
const template="<html><head><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><style>*{box-sizing:border-box}html,body{margin:0;background:black;color:white;font-family:Arial,sans-serif}button{border:0;color:inherit;font:inherit;background:transparent}svg{display:inline-block;width:20px;height:20px} :root{--sw-classic-edge:#555;--sw-classic-gold:#dfc18d;--sw-classic-sheen:none;--sw-classic-glass:#151515} [data-syncworks-global-header]{position:fixed;left:0;right:0;top:58px;height:48px;display:flex;align-items:center;justify-content:space-between;padding:2px 12px} [data-syncworks-global-header]>div{display:flex;width:100%;justify-content:space-between;align-items:center} [data-syncworks-global-header]>div>div:last-child{display:flex} nav[data-simple-customer-nav]{position:fixed;bottom:0;left:0;right:0;height:78px;display:flex} nav button{flex:1;min-width:0} __CUSTOMER_HOME_CSS__</style></head><body><header data-syncworks-global-header=\"true\" data-phone-menu=\"true\"><div><div><a aria-label=\"Open SyncWorks home\"><img width=\"34\" height=\"34\"><span>SYNCWORKS</span></a></div><div><a class=\"sw-home-top-action\">✉</a><span class=\"sw-home-attention-slot\"><button class=\"sw-simple-icon sw-home-header-attention\">♧</button></span><a class=\"sw-home-top-action\">🎧</a><button aria-label=\"Open SyncWorks app navigation\">☰</button></div></div></header><div class=\"sw-workspace-root sw-customer-mobile-viewport\" data-customer-mobile-home=\"true\" data-workspace-theme=\"legacy\" style=\"--sw-simple-top:106px;--sw-simple-bottom:84px\"><section class=\"sw-simple-mobile-home\" data-simple-theme=\"legacy\"><div class=\"sw-simple-home-content\"><header class=\"sw-simple-home-heading\"><div class=\"sw-simple-home-title\"><h1>Good morning, Jacob</h1><p class=\"sw-simple-local-clock\">Tue, Dec 29 · 11:15 AM</p></div><div class=\"sw-simple-home-actions\"><button class=\"sw-simple-weather\" data-weather-moisture=\"true\"><span class=\"sw-weather-main\"><svg></svg><strong class=\"sw-weather-temperature\">63°</strong><span class=\"sw-weather-condition\">Partly cloudy</span></span><span class=\"sw-weather-sub\"><span>Today</span><b>15% precip</b></span><span class=\"sw-weather-meta\"><span>Montgomery</span><span>Now</span></span><span class=\"sw-weather-moisture\"><span>Humidity 63%</span><span>Dew 40°</span><span>Wind 5–10 mph</span></span></button></div></header><section class=\"sw-simple-calendar-snapshot\"><header><h2>Today's calendar</h2><button>Open calendar</button></header><ul><li><time>12:30 PM</time><span>Example calendar event 1 with title</span></li><li><time>12:30 PM</time><span>Example calendar event 2 with title</span></li><li><time>12:30 PM</time><span>Example calendar event 3 with title</span></li></ul><div class=\"sw-simple-next-event\"><span>Next · Wed, Dec 30</span><strong>Next appointment · 12:30 PM</strong></div></section><section class=\"sw-simple-updates\"><div class=\"sw-simple-update-grid\"><button data-tone=\"requests\"><span class=\"sw-simple-app-icon\"><svg></svg></span><strong>Requests</strong><small>Example label &amp; detail</small></button><button data-tone=\"requests\"><span class=\"sw-simple-app-icon\"><svg></svg></span><strong>Business</strong><small>Example label &amp; detail</small></button><button data-tone=\"requests\"><span class=\"sw-simple-app-icon\"><svg></svg></span><strong>Workout</strong><small>Example label &amp; detail</small></button><button data-tone=\"requests\"><span class=\"sw-simple-app-icon\"><svg></svg></span><strong>Nutrition</strong><small>Example label &amp; detail</small></button><button data-tone=\"requests\"><span class=\"sw-simple-app-icon\"><svg></svg></span><strong>Finance</strong><small>Example label &amp; detail</small></button><button data-tone=\"requests\"><span class=\"sw-simple-app-icon\"><svg></svg></span><strong>Social</strong><small>Example label &amp; detail</small></button></div></section></div><div class=\"sw-simple-sydney-footer\"><button>●</button></div></section></div><nav data-simple-customer-nav=\"true\"><button>Home</button><button>Brief</button><button>Concierge</button><button>Tasks</button><button>Apps</button></nav></body></html>";
const fixture=template.replace("__CUSTOMER_HOME_CSS__",fs.readFileSync("src/components/customer/CustomerSimpleMobile.css","utf8")+"\n"+fs.readFileSync("src/components/customer/MobileAttentionTopV35.css","utf8")+"\n.sw-home-attention-dialog[open]{animation:none!important}");
const sizes=[[390,844],[430,932],[375,667],[320,568]];
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-home-viewport-"));
try{
 const testPage=`<html><body><pre id="result"></pre><script>
 const fixture=${JSON.stringify(fixture)},sizes=${JSON.stringify(sizes)};
 async function run(){
 const results=[];
 for(const [width,height] of sizes){
 const frame=document.createElement("iframe");
 frame.style.width=width+"px";frame.style.height=height+"px";frame.style.border="0";
 await new Promise(resolve=>{frame.onload=resolve;frame.srcdoc=fixture;document.body.appendChild(frame);});
 const win=frame.contentWindow,doc=frame.contentDocument,root=doc.querySelector(".sw-simple-home-content"),tiles=[...doc.querySelectorAll(".sw-simple-update-grid button")];
 const result={width,height,rootScroll:doc.scrollingElement.scrollHeight>win.innerHeight,contentHeight:root.clientHeight,scrollHeight:root.scrollHeight,contentScroll:root.scrollHeight>root.clientHeight,overflowHorizontal:doc.documentElement.scrollWidth>win.innerWidth,tiles:tiles.length,lastVisible:tiles.at(-1).getBoundingClientRect().bottom<=root.getBoundingClientRect().bottom};
 root.scrollTop=root.scrollHeight;
 result.lastReachable=tiles.at(-1).getBoundingClientRect().bottom<=root.getBoundingClientRect().bottom+1;
 const modal=doc.createElement("dialog");modal.className="sw-home-attention-dialog";modal.dataset.attentionTheme="legacy";
 modal.innerHTML='<div class="sw-home-attention-inner"><header class="sw-home-attention-head"><h2>7-day forecast</h2><button aria-label="Close weather forecast">×</button></header><div class="sw-home-attention-body"><div class="sw-home-seven-day"><p>Saved location: Example City · Free</p><p>Forecast high and overnight low when available. Temperatures in °F.</p><ul>'+Array.from({length:7},(_,i)=>'<li><div><strong>Day '+(i+1)+'</strong><span>Day: Example partly cloudy forecast condition</span></div><div class="sw-home-week-values"><strong>H 63° / L 45°</strong><small>Precip. 20%</small><small>Day wind 5–10 mph</small></div></li>').join('')+'</ul></div></div></div>';
 doc.body.appendChild(modal);modal.showModal();
 const modalBody=modal.querySelector(".sw-home-attention-body"),last=modal.querySelector("li:last-child"),modalRect=modal.getBoundingClientRect(),headerRect=modal.querySelector("header").getBoundingClientRect();
 result.weatherRows=modal.querySelectorAll("li").length;result.weatherFits=modalRect.top>=0&&modalRect.bottom<=win.innerHeight&&modalRect.left>=0&&modalRect.right<=win.innerWidth;
 result.weatherCloseVisible=headerRect.top>=modalRect.top&&headerRect.bottom<=modalRect.bottom;
 modalBody.scrollTop=modalBody.scrollHeight;
 result.weatherLastReachable=last.getBoundingClientRect().bottom<=modalBody.getBoundingClientRect().bottom+1;
 modal.close();modal.remove();
 results.push(result);frame.remove();
 }
 document.getElementById("result").textContent=JSON.stringify(results);
 }
 run();
 </script></body></html>`;
 const file=path.join(dir,"fixture.html");fs.writeFileSync(file,testPage);
 const result=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--disable-sync","--no-first-run","--no-default-browser-check","--virtual-time-budget=6000","--dump-dom","--user-data-dir="+path.join(dir,"profile"),pathToFileURL(file).href],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
 assert.equal(result.status,0,result.stderr?.slice(-1000));const match=result.stdout.match(new RegExp('<pre id="result">([^<]+)</pre>'));
 assert.ok(match,"Synthetic viewport output missing");
 const rows=JSON.parse(match[1]);console.log("Synthetic real CSS phone Home dimensions:",JSON.stringify(rows));
 assert.equal(rows.length,sizes.length);
 for(const row of rows){assert.equal(row.rootScroll,false);assert.equal(row.overflowHorizontal,false);assert.equal(row.tiles,6);assert.equal(row.lastReachable,true);assert.equal(row.weatherRows,7);assert.equal(row.weatherFits,true);assert.equal(row.weatherCloseVisible,true);assert.equal(row.weatherLastReachable,true);if(row.height>=844){assert.equal(row.contentScroll,false);assert.equal(row.lastVisible,true);}}
}finally{fs.rmSync(dir,{recursive:true,force:true});}
