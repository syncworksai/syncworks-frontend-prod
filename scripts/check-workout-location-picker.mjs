import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildWorkoutLocationGroups, savedWorkoutLocationPage } from "../src/components/customer-health/workoutLocationPicker.mjs";
const quick = [
  {id:"home",name:"Home",equipment:["Bodyweight","Floor space"]},
  {id:"bodyweight",name:"Floor / Bodyweight",equipment:["Bodyweight"]},
  {id:"hotel",name:"Hotel Gym",equipment:["Dumbbells"]},
  {id:"outdoors",name:"Outdoors",equipment:["Open space"]},
];
const home={id:"home",name:"Home",equipment:["Resistance bands"]};
const custom=Array.from({length:5},(_,i)=>({id:`gym-${i}`,name:`Gym ${i}`,equipment:["Dumbbells"]}));
test("saved standard overrides are kept; four quick locations remain visible in fixed order",()=>{
  const result=buildWorkoutLocationGroups([home,...custom],quick);
  assert.deepEqual(result.quickLocations.map(x=>x.id),quick.map(x=>x.id));
  assert.strictEqual(result.quickLocations[0],home);
  assert.equal(result.allLocations.filter(x=>x.id==="home").length,1);
  assert.deepEqual(result.customLocations,custom);
  assert.ok(result.allLocations.includes(custom[4]));
});
test("no saved gyms still exposes every quick location",()=>{
  const result=buildWorkoutLocationGroups([],quick);
  assert.deepEqual(result.quickLocations,quick);
  assert.deepEqual(result.customLocations,[]);
  assert.deepEqual(savedWorkoutLocationPage([],99),{page:0,pageCount:1,items:[]});
});
test("paging keeps every custom gym reachable, clamps stale page, selects newly appended gym",()=>{
  const pages=Array.from({length:3},(_,page)=>savedWorkoutLocationPage(custom,page));
  assert.deepEqual(pages.flatMap(x=>x.items),custom);
  assert.ok(pages.every(x=>x.items.length<=2));
  assert.equal(savedWorkoutLocationPage(custom,-1).page,0);
  assert.equal(savedWorkoutLocationPage(custom,Infinity).page,2);
  assert.equal(savedWorkoutLocationPage([...custom,...custom.slice(0,2)],Infinity).page,3);
});
const component=readFileSync(new URL("../src/components/customer-health/WorkoutLocationCheckInDrawer.jsx",import.meta.url),"utf8");
const style=readFileSync(new URL("../src/components/customer-health/workoutLocationPicker.css",import.meta.url),"utf8");
test("compact accessible picker retains explicit equipment adaptation, owner-only save and scoped viewport",()=>{
  assert.match(component,/aria-pressed=\{active\}/);
  assert.match(component,/aria-modal="true" aria-labelledby="sw-location-title"/);
  assert.match(component,/role="group" aria-label="Quick locations"/);
  assert.match(component,/saved\.items\.map/);
  assert.match(component,/disabled=\{!selected\}[\s\S]*?onClick=\{continueWorkout\}/);
  assert.match(component,/writeSavedGyms\(nextGyms,owner\)/);
  assert.match(component,/equipment_override: location\.equipment/);
  assert.match(component,/onConfirm\?\.\(location\)/);
  assert.match(component,/writeSavedGyms\(next,owner\)/);
  assert.match(component,/document\.body/);
  assert.match(style,/100dvh!important/);
  assert.match(style,/env\(safe-area-inset-bottom,0px\)/);
  assert.match(style,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(style,/min-height:44px;height:44px/);
});
