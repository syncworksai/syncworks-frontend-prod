import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {captureTaskPayload,findCaptureTask,CAPTURE_GROUPS} from "../src/pages/executiveClosetCapture.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("future reminder uses existing personal task contract",()=>{
 const now=new Date("2026-12-12T12:00:00Z");
 const p=captureTaskPayload("2026-12-13T15:00:00Z",now,"America/Chicago");
 assert.equal(p.metadata.task_deadline,"2026-12-13T15:00:00.000Z");
 assert.equal(p.metadata.entity_type,"TASK");assert.equal(p.metadata.task_status,"OPEN");assert.equal(p.metadata.task_category,"Executive Closet");
 assert.equal(p.metadata.action_url,"/customer/executive-closet");assert.equal(p.metadata.task_unscheduled,true);
 assert.throws(()=>captureTaskPayload("invalid",now,"America/Chicago"));
 assert.throws(()=>captureTaskPayload("2026-12-11T12:00:00Z",now,"America/Chicago"));
});
test("existing open task is recognized but completed task is not",()=>{
 const p=captureTaskPayload("2026-12-13T15:00:00Z",new Date("2026-12-12T12:00:00Z"),"America/Chicago");
 assert.equal(findCaptureTask([p]),p);
 assert.equal(findCaptureTask([{...p,metadata:{...p.metadata,task_status:"DONE"}}]),undefined);
 assert.equal(findCaptureTask([{...p,metadata:{...p.metadata,task_status:"ARCHIVED"}}]),undefined);
 assert.equal(new Set(CAPTURE_GROUPS).size,8);
});
test("founder route and personal drawer stay restricted",()=>{
 assert.match(read("src/App.jsx"),/path="\/customer\/executive-closet" element=\{<ProtectedRoute founderOnly><CustomerExecutiveCloset/);
 assert.match(read("src/components/customer/CustomerWorkspace.jsx"),/privateExecutivePilot && panel === "personal" \? \[\["Executive Closet"/);
 const page=read("src/pages/CustomerExecutiveCloset.jsx");
 assert.match(page,/if\(email!==/);
 assert.match(page,/Private photo upload is not enabled/);
 assert.match(page,/api\.post\("\/personal-calendar\/events\/",payload\)/);
 assert.match(page,/const existing=findCaptureTask\(rows\)/);
 assert.doesNotMatch(page,/YMCA/i);
});
