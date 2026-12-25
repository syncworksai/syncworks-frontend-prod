import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildTaskViews, localTaskDay, taskDate, taskDateLabel, TASK_VIEWS } from "../src/pages/taskViews.mjs";
import { taskFromEvent, createPersonalTask, updatePersonalTask } from "../src/api/personalTaskRecords.js";

const today="2026-12-23";
const task=(id,metadata={},flags={})=>({id,title:id,raw:{metadata},...flags});
const ids=rows=>rows.map(x=>x.id);
const source=readFileSync(new URL("../src/pages/CustomerTasks.jsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../src/pages/CustomerTasksMobileV34.css",import.meta.url),"utf8");

test("five views retain every active, completed and archived record exactly once in canonical buckets",()=>{
  const rows=[
    task("overdue",{due_date:"2026-12-22"}),
    task("today",{due_date:today}),
    task("future",{due_date:"2026-12-24"}),
    task("undated",{task_unscheduled:true},{raw:{metadata:{task_unscheduled:true},start_at:"2026-12-23T12:00:00"}}),
    task("completed",{due_date:today},{done:true}),
    task("archive-done",{due_date:today},{done:true,archived:true}),
    task("archive-open",{due_date:today},{archived:true}),
  ];
  const original=structuredClone(rows);
  const views=buildTaskViews(rows,today);
  assert.deepEqual(ids(views.today),["overdue","today"]);
  assert.deepEqual(ids(views.upcoming),["future"]);
  assert.deepEqual(ids(views.active),["overdue","today","future","undated"]);
  assert.deepEqual(ids(views.completed),["completed"]);
  assert.deepEqual(ids(views.archive),["archive-done","archive-open"]);
  assert.deepEqual(rows,original);
  assert.equal(new Set([...views.active,...views.completed,...views.archive]).size,rows.length);
});
test("date-only input is not shifted by UTC and invalid dates stay in Open",()=>{
  assert.equal(localTaskDay("2026-12-23"),today);
  assert.equal(localTaskDay("2026-02-30"),"");
  assert.equal(localTaskDay("invalid"),"");
  const record=task("bad",{due_date:"2026-02-30"});
  const views=buildTaskViews([record],today);
  assert.deepEqual(ids(views.active),["bad"]);
  assert.deepEqual(views.today,[]);
  assert.deepEqual(views.upcoming,[]);
});
test("unscheduled event placeholders do not make a task due today",()=>{
  const record=taskFromEvent({id:4,title:"Undated task",status:"ACTIVE",start_at:"2026-12-23T16:00:00",metadata:{entity_type:"TASK",task_status:"OPEN",task_unscheduled:true}});
  assert.equal(taskDate(record).day,"");
  assert.equal(taskDateLabel(record,today),"No date set");
  assert.deepEqual(ids(buildTaskViews([record],today).active),["remote:4"]);
});
test("explicit scheduled task uses its real calendar date, explicit due date takes precedence",()=>{
  const base={id:"planned",title:"Planned",raw:{metadata:{task_unscheduled:false},start_at:"2026-12-24T12:00:00"}};
  assert.equal(taskDate(base).kind,"Scheduled");
  assert.deepEqual(ids(buildTaskViews([base],today).upcoming),["planned"]);
  const due={...base,raw:{...base.raw,metadata:{task_unscheduled:false,due_date:"2026-12-22"}}};
  assert.equal(taskDate(due).kind,"Due");
  assert.match(taskDateLabel(due,today),/^Overdue /);
  assert.deepEqual(ids(buildTaskViews([due],today).today),["planned"]);
});
test("no implied date from a legacy calendar start unless scheduling is explicit",()=>{
  const item={id:"legacy",title:"Legacy",raw:{metadata:{},start_at:"2026-12-23T12:00:00"}};
  assert.equal(taskDate(item).day,"");
  assert.equal(taskDate({...item,raw:{...item.raw,metadata:{fixed:true,task_unscheduled:true}}}).day,"");
});
test("the actual record adapter preserves metadata across completion, archive and restore views",async()=>{
  let saved;
  const api={post:async(path,body)=>{assert.equal(path,"/personal-calendar/events/");saved={...structuredClone(body),id:12,status:"ACTIVE"};return {data:structuredClone(saved)};},
    patch:async(path,body)=>{assert.equal(path,"/personal-calendar/events/12/");saved={...saved,...structuredClone(body)};return {data:structuredClone(saved)};}};
  let row=await createPersonalTask(api,{title:"Synthetic task",priority:"HIGH"});
  saved.metadata.planning_area="Finance";
  saved.metadata.due_date=today;
  row=taskFromEvent(saved);
  assert.deepEqual(ids(buildTaskViews([row],today).today),["remote:12"]);
  row=await updatePersonalTask(api,row,{done:true,archived:false});
  assert.deepEqual(ids(buildTaskViews([row],today).completed),["remote:12"]);
  row=await updatePersonalTask(api,row,{archived:true,done:true});
  assert.deepEqual(ids(buildTaskViews([row],today).archive),["remote:12"]);
  row=await updatePersonalTask(api,row,{archived:false,done:false});
  assert.deepEqual(ids(buildTaskViews([row],today).today),["remote:12"]);
  assert.equal(row.raw.metadata.planning_area,"Finance");
  assert.equal(row.raw.metadata.task_priority,"HIGH");
  assert.equal(row.remoteId,12);
});
test("all required tabs, filters, pagination and details use the existing Tasks route and callbacks",()=>{
  assert.deepEqual(TASK_VIEWS.map(view=>view.id),["today","upcoming","active","completed","archive"]);
  assert.match(source,/TASK_VIEWS\.map/);
  assert.match(source,/buildTaskViews\(allTasks,today\)/);
  assert.match(source,/aria-label="Search tasks"/);
  assert.match(source,/aria-label="Filter tasks by priority"/);
  assert.match(source,/aria-label="Filter tasks by category"/);
  assert.match(source,/aria-label="Previous page"/);
  assert.match(source,/aria-label="Next page"/);
  assert.match(source,/dialog\.showModal\(\)/);
  assert.match(source,/onClose=\{onClose\}/);
  assert.match(source,/toggle=\{toggle\} beginEdit=\{beginEdit\} archiveTask=\{archiveTask\} restoreTask=\{restoreTask\} remove=\{confirmRemove\}/);
  assert.match(source,/nav\(\x60\/sync\?return=\$\{encodeURIComponent\("\/customer\/tasks"\)\}/);
});
test("archive deletion is explicit and local-service code unchanged in the page contract",()=>{
  assert.match(source,/!item\?\.archived\|\|!window\.confirm\(/);
  assert.match(source,/await createPersonalTask\(api,/);
  assert.match(source,/await updatePersonalTask\(api,remote,changes\)/);
  assert.match(source,/await api\.delete\(\x60\/personal-calendar\/events\/\$\{task\.remoteId\}\//);
  assert.match(source,/localStorage\.setItem\(key, JSON\.stringify\(tasks\)\)/);
});
test("CSS keeps Tasks scoped, uses inherited Classic/glass tokens and reserves space at the actual shell",()=>{
  assert.match(css,/--task-surface: var\(--cl-work, var\(--sw-lobby-glass/);
  assert.match(css,/\.sw-todo-anchored\s*\{[^}]*max-width: 1100px/s);
  assert.match(css,/\.sw-todo-shell-main \{ padding-bottom: calc\(108px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(css,/body:has\(\.sw-todo-anchored\) nav\.sw-role-mobile-nav/);
  assert.match(css,/grid-template-columns: repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(css,/\.sw-todo-compact-button,\.sw-todo-button,\.sw-todo-action,\.sw-todo-overflow,\.sw-todo-check,\.sw-todo-filter-clear \{ min-height: 44px; \}/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});
