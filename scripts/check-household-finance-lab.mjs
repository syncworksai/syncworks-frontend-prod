import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {labInitial,validLabReceipt,labEvent,emptyLabScopes,LAB_SCOPES,HOUSEHOLD_LAB_SOURCE} from "../src/pages/householdFinanceLabModel.mjs";
const request=labInitial(),accountId=42;
const valid={source:HOUSEHOLD_LAB_SOURCE,viewer_account_id:accountId,household:request.household,viewer:request.viewer,period:request.period,audience_revision:1,audience:[],members:[],audit:[],whitney:{source:"FICTIONAL_RECORDED_SCHEDULES",recipient:"SYDNEY_REVIEW_ONLY",balance_status:"NOT_VERIFIED",delivery:"NOT_SENT_NO_ACTION",members:[],draft_reminders:[]},live_actions:{records_written:false,money_moved:false,messages_sent:false,provider_called:false},read_receipt:{household:request.household,viewer:request.viewer,revision:1,event_count:0,mode:"SIMULATED_READ_ONLY"}};
test("only a verified founder-account, synthetic household and exact view receipt may render",()=>{
 assert.equal(validLabReceipt(valid,request,accountId),true);
 for(const bad of [{...valid,source:"ACTUAL_HOUSEHOLD"},{...valid,viewer_account_id:88},{...valid,household:"other-demo"},{...valid,viewer:"sam"},{...valid,period:"weekly"},{...valid,audience_revision:2},{...valid,live_actions:{...valid.live_actions,provider_called:true}},{...valid,whitney:{...valid.whitney,delivery:"SENT"}},{...valid,read_receipt:{...valid.read_receipt,event_count:1}}])assert.equal(validLabReceipt(bad,request,accountId),false);
 assert.equal(validLabReceipt(valid,request,""),false);
});
test("consent proposal binds fixture actor and owner, current revision, all category choices, and explicit revoke",()=>{
 const initial=emptyLabScopes();assert.equal(Object.keys(initial).length,LAB_SCOPES.length);assert.ok(Object.values(initial).every(v=>v===false));
 const changed={...initial,bills:true,with_ai:true};
 const proposed=labEvent(request,valid,"grant",changed);
 assert.deepEqual(proposed.events,[{id:"e1",type:"grant",household:"home-demo",actor:"alex",owner:"alex",scopes:changed,revision:1}]);
 assert.deepEqual(request.events,[]);
 const revoke=labEvent(proposed,valid,"revoke",changed);
 assert.equal(revoke.events[1].type,"revoke");assert.equal(revoke.events[1].owner,"alex");assert.ok(!("scopes" in revoke.events[1]));
 assert.equal(labEvent(request,{...valid,household:"other-demo"},"grant",changed),null);
 assert.equal(labEvent(request,{...valid,viewer:"sam"},"grant",changed),null);
});
test("Private founder lab has one stateless synthetic endpoint, explicit consent/revoke and read-only Whitney review",()=>{
 const page=readFileSync("src/pages/HouseholdFinanceReviewLab.jsx","utf8"),privatePage=readFileSync("src/pages/PrivateShowcase.jsx","utf8"),css=readFileSync("src/pages/HouseholdFinanceReviewLab.css","utf8");
 assert.match(privatePage,/tab"\)==="household-finance-lab"/);
 assert.match(page,/const ENDPOINT="\/household\/finance-review-lab\/"/);
 assert.match(page,/expectedAuthToken:token/);
 assert.match(page,/validLabReceipt\(res.data,next,owner\)/);
 assert.match(page,/setResult\(null\)/);
 assert.match(page,/Confirm selected choices for current audience \(demo\)/);
 assert.match(page,/Revoke sharing/);
 assert.match(page,/Fictional|fictional/);
 assert.match(page,/Draft only · Not sent/);
 assert.doesNotMatch(page,/localStorage|sessionStorage|\/me\/finance|\/personal-finance|\/stripe|\/plaid|createCheckout/);
 assert.match(css,/inset:var\(--lab-top,74px\) 0 var\(--lab-bottom,84px\)/);
 assert.match(css,/overscroll-behavior:contain/);
});
