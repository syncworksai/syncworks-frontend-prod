import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {webcrypto} from "node:crypto";
if(!globalThis.crypto)Object.defineProperty(globalThis,"crypto",{value:webcrypto});
import {CATEGORIES,UNSORTED,NAMESPACE,template,parseSummary,accountItems,categoryCounts,storageKey,normalizeLocal,taskKey,saveReviewedTask} from "../src/pages/commandCenterModel.mjs";
import {projectsFounderAccess} from "../src/components/customer/projectsScope.mjs";
const [task,note]=parseSummary(template);
const payload=(title=task.title)=>JSON.stringify({sourceDate:"2027-01-01",source:"Synthetic only",items:[{category:"SyncWorks pilot",type:"Task",status:"Open",title}]});
test("strict summary schema, category/status/source/date and duplicate rejection",()=>{
 assert.equal(CATEGORIES.length,9);assert.equal(task.type,"Task");
 assert.throws(()=>parseSummary("raw transcript"));
 assert.throws(()=>parseSummary(payload("x".repeat(181))));
 assert.throws(()=>parseSummary(payload().replace("2027-01-01","2027-02-30")));
 assert.throws(()=>parseSummary(payload().replace('"Open"','"Recorded"')));
 assert.throws(()=>parseSummary(payload().replace('"SyncWorks pilot"','"Unknown"')));
 const body=JSON.parse(payload());body.items.push({...body.items[0],title:body.items[0].title.toUpperCase()});assert.throws(()=>parseSummary(JSON.stringify(body)),/Duplicate/);
});
test("local notes owner-specific and task data never cached as local note",()=>{
 assert.notEqual(storageKey("101"),storageKey("102"));assert.equal(storageKey("bad"),null);
 assert.deepEqual(normalizeLocal([task,note,note]),[note]);
 assert.deepEqual(normalizeLocal([{...note,sourceDate:"bad"}]),[]);
});
test("existing account rows preserve type, project category, completion and unknown categories",()=>{
 const rows=[{id:1,title:"Project",status:"ACTIVE",metadata:{entity_type:"PROJECT",project_type:"BUSINESS",project_status:"ACTIVE",planning_category:"SyncWorks pilot"}},{id:2,title:"Task",status:"ACTIVE",metadata:{entity_type:"TASK",project_id:"1",task_status:"DONE"}},{id:3,title:"Appointment",status:"ACTIVE",metadata:{}},{id:4,title:"Archived",status:"ARCHIVED",metadata:{entity_type:"TASK"}},{id:5,title:"Unclassified",status:"ACTIVE",metadata:{entity_type:"TASK"}}];
 const records=accountItems(rows);assert.equal(records.length,3);assert.equal(records[1].category,"SyncWorks pilot");assert.equal(records[1].status,"DONE");assert.equal(records[2].category,UNSORTED);
});
test("exact founder route and catalog gate; synthetic outsider blocked",()=>{
 const app=fs.readFileSync("src/App.jsx","utf8"),workspace=fs.readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8");
 assert.match(app,/path="\/customer\/command-center" element=\{<ProtectedRoute founderOnly><PrivateCommandCenter/);
 assert.match(workspace,/privateExecutivePilot[^\n]*Command Center/);assert.equal(projectsFounderAccess({email:"synthetic-outsider@example.invalid"}),false);
});
test("explicit one-task write after fresh read; namespace/idempotency and account receipt",async()=>{
 const calls=[];const result=await saveReviewedTask({item:task,scopeValid:()=>true,readFresh:async()=>{calls.push("GET");return []},post:async body=>{calls.push(body);return {data:{...body,id:42}}}});
 assert.equal(result.status,"saved");assert.equal(calls.length,2);assert.equal(calls[0],"GET");
 const body=calls[1];assert.equal(body.source,"MANUAL");assert.equal(body.external_calendar_id,NAMESPACE);assert.equal(body.external_event_id,await taskKey(task));assert.equal(body.metadata.task_unscheduled,true);assert.equal(body.metadata.task_status,"OPEN");assert.equal(body.metadata.task_category,task.category);assert.equal(body.metadata.command_center_source_date,task.sourceDate);assert.ok(!("owner" in body));assert.ok(!("project_id" in body.metadata));
 assert.equal(await taskKey({...task,title:task.title.toUpperCase()}),await taskKey(task));
});
test("existing titles or source namespace dedupe; no write, no account-change write",async()=>{
 let posts=0;const post=async()=>{posts++};
 for(const row of [{title:task.title.toUpperCase(),metadata:{entity_type:"TASK"}},{title:"renamed",source:"MANUAL",external_calendar_id:NAMESPACE,external_event_id:await taskKey(task),metadata:{entity_type:"TASK"}}]){
  assert.equal((await saveReviewedTask({item:task,readFresh:async()=>[row],post,scopeValid:()=>true})).status,"duplicate");
 }
 let checks=0;await assert.rejects(()=>saveReviewedTask({item:task,readFresh:async()=>[],post,scopeValid:()=>++checks===1}),/Account changed/);
 await assert.rejects(()=>saveReviewedTask({item:note,readFresh:async()=>[],post,scopeValid:()=>true}),/Only/);
 assert.equal(posts,0);
});
test("ambiguous failure and mismatched confirmation are never automatically retried",async()=>{
 let posts=0;
 for(const post of [async()=>{posts++;throw Error("lost response")},async()=>{posts++;return {data:{id:4,title:"not matching"}}}]){
 assert.equal((await saveReviewedTask({item:task,scopeValid:()=>true,readFresh:async()=>[],post})).status,"uncertain");
 }
 assert.equal(posts,2);
});

test("legacy categories use existing labels, routes and categorized projects, never title guesses or mutations",()=>{
 const rows=[
  {id:11,title:"Title alone mentions job debt",status:"ACTIVE",metadata:{entity_type:"TASK"}},
  {id:12,title:"Known planning label",status:"ACTIVE",metadata:{entity_type:"task",planning_category:"job_search",task_status:"open"}},
  {id:13,title:"Known linked app",status:"ACTIVE",metadata:{entity_type:"TASK",action_url:"/customer/health?view=training"}},
  {id:14,title:"Conflicting explicit categories",status:"ACTIVE",metadata:{entity_type:"TASK",task_category:"Finance",planning_area:"Health"}},
  {id:15,title:"Reviewed imported category",status:"ACTIVE",source:"MANUAL",external_calendar_id:NAMESPACE,external_event_id:"unchanged-id",metadata:{entity_type:"TASK",command_center_category:"Property",planning_area:"Health",task_status:"done"}},
  {id:16,title:"Generic business project",status:"ACTIVE",metadata:{entity_type:"PROJECT",project_type:"BUSINESS"}},
  {id:17,title:"External path must stay unsorted",status:"ACTIVE",metadata:{entity_type:"TASK",action_url:"https://example.invalid/customer/finance"}},
  {id:18,title:"Categorized project",status:"ACTIVE",metadata:{entity_type:"PROJECT",category:"softball"}},
  {id:19,title:"Project task",status:"ACTIVE",metadata:{entity_type:"TASK",project_id:"18",task_status:"OPEN"}}
 ];
 const before=JSON.stringify(rows),result=accountItems(rows);
 assert.deepEqual(result.map(x=>x.category),[UNSORTED,"Income & jobs","SyncFit",UNSORTED,"Property",UNSORTED,UNSORTED,"SyncSports","SyncSports"]);
 assert.equal(result[3].categoryEvidence,"Conflicting saved categories");
 assert.equal(result[4].categoryEvidence,"Reviewed Command Center category");
 assert.equal(result[4].raw.external_event_id,"unchanged-id");assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(categoryCounts(result,UNSORTED),{total:4,open:4});
 assert.deepEqual(categoryCounts(result,"Property"),{total:1,open:0});
 assert.deepEqual(categoryCounts(result,"SyncSports"),{total:2,open:2});
});
test("mobile native header rule and inner Back suppression are Command Center-specific",()=>{
 const css=fs.readFileSync("src/pages/PrivateCommandCenter.css","utf8");
 assert.ok(css.includes('body:has([data-command-center]) [data-syncworks-global-header=true][data-phone-menu=true]{top:var(--cc-native-safe-top,env(safe-area-inset-top,0px))!important}'));
 assert.ok(css.includes('body:has([data-syncworks-global-header=true][data-phone-menu=true] button[aria-label="Back to previous SyncWorks section"]) [data-command-center] .cc-header>a{display:none!important}'));
});
