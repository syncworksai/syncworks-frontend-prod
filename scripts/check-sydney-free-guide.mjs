import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {GUIDE_TOPICS,freeGuideReply,FREE_GUIDE_GREETING} from "../src/components/customer/sydneyFreeGuide.mjs";
test("all guide topics help first, ask a question and provide contextual Premium explanation on follow-up",()=>{
 for(const {id,label} of GUIDE_TOPICS){
  const first=freeGuideReply(label);
  assert.equal(first.topic,id,label);assert.equal(first.showPlans,false,label);assert.match(first.text,/\?$/,label);
  const follow=freeGuideReply("please show me how",first.topic);
  assert.equal(follow.topic,"",label);assert.equal(follow.showPlans,true,label);assert.match(follow.text,/\$19\.99 \/ month/,label);assert.match(follow.text,/Checkout is not available/,label);
 }
});
test("free guide clarifies limits, switches topics, refuses credential handling and does not invent execution",()=>{
 assert.equal(freeGuideReply("").text,FREE_GUIDE_GREETING);
 assert.equal(freeGuideReply("nutrition","business").topic,"nutrition");
 assert.match(freeGuideReply("buy everything for me").text,/cannot perform actions/);
 assert.match(freeGuideReply("my password is abc123").text,/don’t share/);
 assert.doesNotMatch(freeGuideReply("my password is abc123").text,/abc123/);
 assert.match(freeGuideReply("upgrade").text,/never uses AI credits/);
 assert.match(freeGuideReply("finance").text,/if enabled/);
});
test("free guide component is inert: no API, storage, payment, or provider calls",()=>{
 for(const path of ["src/components/customer/sydneyFreeGuide.mjs","src/components/customer/SydneyFreeGuide.jsx"]){
  const source=readFileSync(path,"utf8");
  assert.doesNotMatch(source,/\b(fetch\s*\(|axios\s*\.|api\.(?:get|post|patch|put|delete)|localStorage|sessionStorage|XMLHttpRequest|navigator\.geolocation|window\.open)\b/,path);
 }
});
