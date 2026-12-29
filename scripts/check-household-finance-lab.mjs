import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {labInitial,validLabReceipt,labEvent,labInviteEvent,validLabInvite,emptyLabScopes,LAB_SCOPES,HOUSEHOLD_LAB_SOURCE,HOUSEHOLD_INVITE_PREVIEW_PATH} from "../src/pages/householdFinanceLabModel.mjs";
const request=labInitial(),accountId=42;
const valid={source:HOUSEHOLD_LAB_SOURCE,viewer_account_id:accountId,household:request.household,viewer:request.viewer,period:request.period,audience_revision:1,invite:null,audience:[{person:'pending',status:'INVITED'}],members:[],audit:[],whitney:{source:"FICTIONAL_RECORDED_SCHEDULES",recipient:"SYDNEY_REVIEW_ONLY",balance_status:"NOT_VERIFIED",delivery:"NOT_SENT_NO_ACTION",members:[],draft_reminders:[]},live_actions:{records_written:false,money_moved:false,messages_sent:false,provider_called:false},read_receipt:{household:request.household,viewer:request.viewer,revision:1,event_count:0,mode:"SIMULATED_READ_ONLY"}};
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

test("Finance founder invitation entry points to synthetic lab only; not the existing live social invitation path",()=>{
 const finance=readFileSync("src/pages/CustomerFinanceBase.jsx","utf8"),entry=readFileSync("src/pages/HouseholdFinanceInviteEntry.jsx","utf8"),page=readFileSync("src/pages/HouseholdFinanceReviewLab.jsx","utf8");
 assert.equal(HOUSEHOLD_INVITE_PREVIEW_PATH,"/private?tab=household-finance-lab&view=invite");
 assert.match(finance,/<HouseholdFinanceInviteEntry auth=\{auth\}\/>/);
 assert.match(finance,/initialPanel==="household"\?"household":"overview"/);
 assert.match(entry,/navigate\(HOUSEHOLD_INVITE_PREVIEW_PATH\)/);
 assert.match(entry,/if\(!auth\?\.isAuthed\|\|String\(auth\.user\?/);
 assert.match(entry,/Founder preview only/);
 assert.doesNotMatch(entry,/createGroupInviteLink|requestJoinGroup|createHousehold|api\./);
 assert.match(page,/params.get\("view"\)==="invite"/);
 assert.match(page,/Copy demo entry link/);
 assert.match(page,/Simulate Taylor sign-in & request join/);
 assert.match(page,/Approve fictional join request/);
 assert.match(page,/Revoke demo invitation/);
 assert.match(page,/Simulate expiration/);
 assert.match(page,/\/customer\/finance\?panel=household/);
 assert.doesNotMatch(page,/\/social\/invite\/|createGroupInviteLink|\/memberships\/|navigator\.share/);
});
test("synthetic invitation requests bind exact fictional owner and recipient, no live token or cross-scope receipt",()=>{
 const issued={id:"e1",target:"pending",status:"ISSUED",hours_remaining:24,simulated:true,shareable_token:false};
 const ownerResult={...valid,invite:issued};
 assert.equal(validLabInvite(issued,request),true);
 for(const bad of [{...issued,shareable_token:true},{...issued,token:"live"},{...issued,hours_remaining:-1},{...issued,status:"UNKNOWN"},{...issued,id:1}])assert.equal(validLabInvite(bad,request),false);
 assert.equal(validLabInvite(issued,{...request,viewer:"sam"}),false);
 assert.equal(validLabReceipt({...valid,invite:undefined},request,accountId),false);
 const issue=labInviteEvent(request,valid,"invite_issue");
 assert.deepEqual(issue.events,[{id:"e1",type:"invite_issue",household:"home-demo",actor:"alex",member:"pending"}]);
 assert.equal(labInviteEvent(issue,ownerResult,"invite_issue"),null);
 assert.equal(labInviteEvent(issue,ownerResult,"invite_admit"),null);
 const accept=labInviteEvent(issue,ownerResult,"invite_accept");
 assert.deepEqual(accept.events[1],{id:"e2",type:"invite_accept",household:"home-demo",actor:"pending",invite_id:"e1"});
 const requested={...ownerResult,invite:{...issued,status:"REQUESTED"}};
 const approve=labInviteEvent(accept,requested,"invite_admit");
 assert.deepEqual(approve.events[2],{id:"e3",type:"invite_admit",household:"home-demo",actor:"alex",invite_id:"e1"});
 for(const status of ["EXPIRED","USED","REVOKED","AUDIENCE_CHANGED"]){
   const stale={...ownerResult,invite:{...issued,status}};
   for(const type of ["invite_accept","invite_admit","invite_revoke","invite_advance_time"])assert.equal(labInviteEvent(accept,stale,type),null);
 }
 assert.equal(labInviteEvent(accept,requested,"invite_revoke").events[2].invite_id,"e1");
 assert.equal(labInviteEvent(accept,requested,"invite_advance_time").events[2].actor,"alex");
 assert.equal(labInviteEvent({...request,viewer:"sam"}, {...valid,viewer:"sam"},"invite_issue"),null);
});
