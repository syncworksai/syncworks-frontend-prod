import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {simpleCustomerModule} from "../src/components/customer/customerMobileLayout.mjs";
const source=fs.readFileSync("src/pages/CustomerWeather.jsx","utf8"),cache=fs.readFileSync("src/api/homeForecast.js","utf8");
assert.equal(simpleCustomerModule("/customer/weather","CUSTOMER"),"weather");
assert.doesNotMatch(source,/getBrowserCurrentLocation|getLiveWeather|map-preview|navigator\.geolocation|fetch\(/);
assert.match(source,/value:allowed\?peekFreeHomeForecast\(\):null/);
assert.equal([...source.matchAll(/getFreeHomeForecast\(\)/g)].length,1);
assert.match(source,/onClick=\{refresh\}/);
assert.match(cache,/export function peekFreeHomeForecast\(\)\{[\s\S]*?entry\?\.scope===scope/);
assert.match(source,/Full hourly temperatures and radar are not included/);
const chrome=["google-chrome","google-chrome-stable","chromium"].find(c=>spawnSync(c,["--version"],{stdio:"ignore"}).status===0);
if(!chrome){console.log("SKIP browser not available");process.exit(0);}
const css=fs.readFileSync("src/pages/CustomerWeatherSaved.css","utf8");
const markup='<html><head><style>*{box-sizing:border-box}body{margin:0;font-family:Arial}'+css+'</style></head><body><main class="sw-saved-weather" data-weather-phone="true"><header class="sw-saved-weather-head"><button>Home</button><h1>Weather</h1><button>Check forecast</button></header><section class="sw-saved-weather-card"><div>Montgomery · Free forecast</div><h2>63° <span>Partly cloudy</span></h2><p>Today · 15% precip · Wind 5–10 mph</p><div class="sw-saved-weather-location"><button>Set saved city / Home</button><button>Optional device location settings</button></div><small>Weather uses your saved location; no automatic GPS or map requests.</small></section><nav class="sw-saved-weather-tabs"><button>7-day</button><button>Current hour</button></nav><section class="sw-saved-weather-detail"><ul>'+Array.from({length:3},(_,i)=>'<li><div><strong>Day '+i+'</strong><span>Partly cloudy</span></div><div><strong>H 63° / L 42°</strong><span>15% precip · 5–10 mph</span></div></li>').join("")+'</ul><div class="sw-saved-weather-pager"><button>Previous</button><span>1 / 3</span><button>Next</button></div></section></main></body></html>';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"saved-weather-"));
try{const file=path.join(dir,"fixture.html");fs.writeFileSync(file,`<html><body><pre id="result"></pre><script>async function run(){const rows=[];for(const [width,height] of [[390,844],[430,932],[375,667],[320,568]]){const frame=document.createElement("iframe");frame.style.width=width+"px";frame.style.height=height+"px";frame.style.border=0;await new Promise(resolve=>{frame.onload=resolve;frame.srcdoc=${JSON.stringify(markup)};document.body.append(frame)});const doc=frame.contentDocument,root=doc.querySelector("main"),last=root.querySelector(".sw-saved-weather-pager"),row={width,height,rootScroll:doc.scrollingElement.scrollHeight>height,overflow:root.scrollHeight>root.clientHeight,horizontal:doc.documentElement.scrollWidth>width,rows:doc.querySelectorAll("li").length};root.scrollTop=root.scrollHeight;row.reachable=last.getBoundingClientRect().bottom<=root.getBoundingClientRect().bottom+1;rows.push(row);frame.remove()}document.getElementById("result").textContent=JSON.stringify(rows)}run()</script></body></html>`);
const run=spawnSync(chrome,["--headless","--no-sandbox","--disable-background-networking","--disable-gpu","--virtual-time-budget=6000","--dump-dom","--user-data-dir="+path.join(dir,"profile"),pathToFileURL(file).href],{encoding:"utf8",timeout:30000,maxBuffer:1000000});assert.equal(run.status,0);const result=JSON.parse(run.stdout.match(new RegExp('<pre id="result">([^<]+)</pre>'))[1]);console.log("Saved weather actual CSS synthetic route",JSON.stringify(result));for(const row of result){assert.equal(row.rootScroll,false);assert.equal(row.horizontal,false);assert.equal(row.rows,3);assert.equal(row.reachable,true);if(row.height>=667)assert.equal(row.overflow,false);}
}finally{fs.rmSync(dir,{recursive:true,force:true})}
