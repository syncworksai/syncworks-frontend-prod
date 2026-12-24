import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const page = read("src/pages/CustomerTasks.jsx");
import { categoryOfTask as taskCategory, taskFromEvent, createPersonalTask, updatePersonalTask } from "../src/api/personalTaskRecords.js";
test("Sydney planning_area is included in Finance and Property filtering", () => {
  const rows = [
    {title:"Tax records",raw:{metadata:{planning_area:"Finance"}}},
    {title:"Rental inspection",raw:{metadata:{planning_area:"PROPERTY"}}},
    {title:"Other",raw:{metadata:{task_category:"Health"}}},
  ];
  assert.deepEqual(rows.filter(row=>taskCategory(row)==="Finance").map(row=>row.title),["Tax records"]);
  assert.deepEqual(rows.filter(row=>taskCategory(row)==="Property").map(row=>row.title),["Rental inspection"]);
});
test("explicit category has precedence; unrelated links do not match Finance",()=>{
  assert.equal(taskCategory({raw:{metadata:{task_category:"FINANCE",planning_area:"Property"}}}),"Finance");
  assert.notEqual(taskCategory({raw:{metadata:{action_url:"/customer/financesomething"}}}),"Finance");
});

let unique=0;
async function withCalendar(run) {
  const oldWindow=globalThis.window;
  const oldMock=globalThis.__tasks_test_client;
  const events=new EventTarget();
  events.location={origin:"https://test.invalid"};
  globalThis.window=events;
  const state={token:"test-account-a",business:"1",api:{defaults:{baseURL:"https://api.test.invalid/api/v1"}}};
  globalThis.__tasks_test_client={api:state.api,getToken:()=>state.token,getActiveBusinessId:()=>state.business};
  const source=read("src/api/personalCalendarAgenda.js").replace(/^import [^\n]+ from "\.\/client";/, "const {api,getToken,getActiveBusinessId}=globalThis.__tasks_test_client;");
  try {
    const {fetchPersonalCalendarEvents}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64")+"#"+(++unique));
    await run(state,events,fetchPersonalCalendarEvents);
  } finally {
    if(oldWindow===undefined) delete globalThis.window;else globalThis.window=oldWindow;
    if(oldMock===undefined) delete globalThis.__tasks_test_client;else globalThis.__tasks_test_client=oldMock;
  }
}
test("business selection does not cancel a personal calendar read",()=>withCalendar(async(state,events,readEvents)=>{
  let release;state.api.get=()=>new Promise(resolve=>{release=resolve;});
  const reading=readEvents();
  state.business="2";events.dispatchEvent(new Event("sw:activeBusinessChanged"));
  release({data:[{id:1,status:"ACTIVE"}]});
  assert.deepEqual(await reading,[{id:1,status:"ACTIVE"}]);
}));
test("token change still refuses stale personal calendar result",()=>withCalendar(async(state,events,readEvents)=>{
  let release;state.api.get=()=>new Promise(resolve=>{release=resolve;});
  const reading=readEvents();state.token="test-account-b";
  release({data:[{id:1,status:"ACTIVE"}]});
  await assert.rejects(reading,/account context changed/);
}));
test("task mutations invalidate a stale read",()=>withCalendar(async(state,events,readEvents)=>{
  let release;state.api.get=()=>new Promise(resolve=>{release=resolve;});
  const reading=readEvents();events.dispatchEvent(new Event("syncworks:tasks-changed"));
  release({data:[{id:1,status:"ACTIVE"}]});
  await assert.rejects(reading,/account context changed/);
}));

function syntheticCalendarApi() {
  const rows=new Map();let seq=0;
  return {
    async post(path, payload) {
      assert.equal(path,"/personal-calendar/events/");
      const row={...structuredClone(payload),id:++seq,status:"ACTIVE"};
      rows.set(row.id,row);return {data:structuredClone(row)};
    },
    async patch(path,payload) {
      const id=Number(path.match(/\/(\d+)\/$/)[1]);
      const row={...rows.get(id),...structuredClone(payload)};
      rows.set(id,row);return {data:structuredClone(row)};
    },
    reopen:()=>[...rows.values()].map(row=>taskFromEvent(structuredClone(row))).filter(Boolean),
  };
}
test("synthetic TEST COMPLETE can be created, checked, then reopened as completed",async()=>{
  const api=syntheticCalendarApi();
  const task=await createPersonalTask(api,{title:"TEST COMPLETE",priority:"NORMAL"});
  assert.equal(task.done,false);
  assert.equal(api.reopen().length,1);
  const completed=await updatePersonalTask(api,task,{done:true,archived:false});
  assert.equal(completed.done,true);
  assert.equal(api.reopen()[0].done,true);
  assert.equal(api.reopen()[0].remoteId,task.remoteId);
  const reopened=await updatePersonalTask(api,completed,{done:false,archived:false});
  assert.equal(reopened.done,false);
});
test("unconfirmed create or status is never accepted as a saved task",async()=>{
  await assert.rejects(createPersonalTask({post:async()=>({data:{id:7}})},{title:"TEST COMPLETE",priority:"NORMAL"}),/not confirmed/);
  const api=syntheticCalendarApi();
  const task=await createPersonalTask(api,{title:"TEST COMPLETE",priority:"HIGH"});
  api.patch=async()=>({data:task.raw});
  await assert.rejects(updatePersonalTask(api,task,{done:true}),/not confirmed/);
});
test("task metadata and selected planning category survive completion",async()=>{
  const api=syntheticCalendarApi();
  let task=await createPersonalTask(api,{title:"Finance review",priority:"HIGH"});
  task.raw.metadata.planning_area="Finance";
  const result=await updatePersonalTask(api,task,{done:true});
  assert.equal(taskCategory(result),"Finance");
  assert.equal(result.raw.metadata.task_priority,"HIGH");
});
test("overlong title never reaches the server",async()=>{
  const api={post:()=>assert.fail("invalid title posted")};
  await assert.rejects(createPersonalTask(api,{title:"a".repeat(181),priority:"NORMAL"}),/180/);
});
test("Tasks uses the tested account-backed helpers and guards deletions",()=>{
  assert.match(page,/await createPersonalTask\(api/);
  assert.match(page,/await updatePersonalTask\(api/);
  assert.match(page,/rows\.map\(taskFromEvent\)/);
  assert.match(page,/async function remove\(id\) \{\s*if\(!validSession\(\)\|\|mutationLock\.current\)return;\s*mutationLock\.current=true;\s*readVersion\.current\+\+/);
});
