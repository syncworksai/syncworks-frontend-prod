import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright-core");
import {spawnSync} from "node:child_process";
const chrome=process.env.CHROME_PATH||["google-chrome","chromium","chromium-browser"].find(x=>spawnSync(x,["--version"],{stdio:"ignore"}).status===0);
assert.ok(chrome,"Existing Chromium required");
const root=path.resolve("dist"),index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const account={id:88001,email:"avatar-test@example.invalid",username:"synthetic",first_name:"Jacob",last_name:"Example",role:"CUSTOMER",entitlements:{},customer_settings:{},is_platform_admin:false};
const photo="/media/identity/profile_photos/synthetic.png";
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jYwAAAABJRU5ErkJggg==","base64");
const types={".js":"text/javascript",".css":"text/css",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2"};
let writes=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(url.pathname.startsWith("/api/v1/")){
  res.setHeader("Content-Type","application/json");
  if(req.method!=="GET"){writes++;res.statusCode=405;return res.end("{}")}
  const mode=String(req.headers.authorization||"").replace("Token synthetic-","");
  const p=url.pathname;
  if(p.endsWith("/auth/me/"))return res.end(JSON.stringify(account));
  if(p.endsWith("/identity/profile/"))return res.end(JSON.stringify({user:mode==="mismatch"?{...account,id:88002}:account,identity:{onboarding_completed:true,display_name:"Jacob Example",profile_photo_url:mode==="empty"?null:mode==="broken"?"/media/identity/profile_photos/unavailable.png":photo},locations:[]}));
  return res.end("[]");
 }
 if(url.pathname===photo){res.setHeader("Content-Type","image/png");return res.end(png)}
 if(["/customer","/profile"].includes(url.pathname)){res.setHeader("Content-Type","text/html");return res.end(index)}
 const disk=path.resolve(root,"."+url.pathname);
 if(!disk.startsWith(root+path.sep)||!fs.existsSync(disk)||!fs.statSync(disk).isFile()){res.statusCode=404;return res.end("not in fixture")}
 res.setHeader("Content-Type",types[path.extname(disk)]||"application/octet-stream");fs.createReadStream(disk).pipe(res);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-background-networking"]});
try{
 for(const cfg of [{w:320,h:667,mode:"empty"},{w:390,h:844,mode:"photo"},{w:430,h:932,mode:"broken"},{w:1440,h:900,mode:"photo"},{w:390,h:844,mode:"mismatch"}]){
  const page=await browser.newPage({viewport:{width:cfg.w,height:cfg.h}});
  await page.addInitScript(({mode})=>{localStorage.setItem("sw_token","synthetic-"+mode);localStorage.setItem("sw_workspace_appearance_v1",JSON.stringify({theme:"classic",motion:false}));const nativeOpen=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url,...rest){const target=new URL(url,location.href);return nativeOpen.call(this,method,target.pathname.startsWith("/api/v1/")?target.pathname+target.search:url,...rest)};},cfg);
  // Isolate all non-fixture requests, including configured build API origins.
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.pathname.startsWith("/api/v1/")||u.pathname.startsWith("/media/identity/profile_photos/")){
    if(u.origin===base)return route.continue();
    const ret=await route.fetch({url:base+u.pathname+u.search});
    return route.fulfill({response:ret,headers:{...ret.headers(),"access-control-allow-origin":"*"}});
   }
   if(u.origin!==base)return route.abort();
   return route.continue();
  });
  await page.goto(base+"/customer",{waitUntil:"domcontentloaded"});
  const button=page.locator(".sw-home-profile-photo");
  await button.waitFor({timeout:20000});
  await page.waitForTimeout(1000);
  const label=await button.getAttribute("aria-label");
  if(cfg.mode==="photo"){
   assert.equal(label,"Edit profile photo");await page.waitForFunction(()=>{const img=document.querySelector(".sw-home-profile-photo img");return img?.naturalWidth>0});
  }else{
   assert.equal(await button.locator("img").count(),0);
   assert.equal(label,cfg.mode==="empty"?"Add profile photo":"Open profile");
   assert.ok((await button.innerText()).includes("J"));
  }
  const rect=await button.evaluate(el=>{const box=el.getBoundingClientRect(),title=el.closest("h1").getBoundingClientRect(),weather=document.querySelector(".sw-simple-weather,.sw-desktop-home-weather")?.getBoundingClientRect();return {w:box.width,h:box.height,right:box.right,titleRight:title.right,weatherLeft:weather?.left,docWidth:document.documentElement.scrollWidth,screenWidth:innerWidth}});
  assert.ok(rect.w>=43&&rect.h>=43&&rect.right<=rect.titleRight+1&&rect.docWidth<=rect.screenWidth+1,JSON.stringify(rect));
  if(cfg.w<600)assert.ok(rect.right<rect.weatherLeft+1,JSON.stringify(rect));
  if(cfg.w===390&&cfg.mode==="photo"&&process.env.PROFILE_SCREENSHOT)await page.screenshot({path:process.env.PROFILE_SCREENSHOT});
  if(cfg.mode==="empty"){await button.click();await page.waitForURL("**/profile");await page.getByLabel("Choose a profile photo (optional)").waitFor({state:"attached"});}
  console.log("PASS",cfg,rect);
  await page.close();
 }
 assert.equal(writes,0);
}finally{await browser.close();server.closeAllConnections?.();await new Promise(r=>server.close(r));}
