import test from "node:test";
import assert from "node:assert/strict";
import {compareRecordedMeasurements,checkinPreset,findActiveCheckin,latestRecordedCheckin} from "../src/components/customer-health/progressCheckins.mjs";
test("compares recorded values chronological, ignores absent/invalid measurements and unit mismatch",()=>{
 const rows=[{type:"progress",date:"2026-12-30",weight:180,measurements:{waist:32,chest:"",units:"in"}},{type:"progress",date:"2026-12-01",weight:"184",measurements:{waist:34,chest:40,units:"in"}},{type:"progress",date:"2026-12-31",weight:"",measurements:{waist:80,units:"cm"}}];
 const by=Object.fromEntries(compareRecordedMeasurements(rows).map(row=>[row.id,row]));
 assert.equal(by.weight.change,-4);assert.equal(by.waist.change,-2);assert.equal(by.chest.change,null);assert.equal(by.hips.latest,null);
});
test("weekly/monthly preset valid only and existing manual matching reminder is reused",()=>{
 assert.equal(checkinPreset("weight").recurrence,"WEEKLY");assert.equal(checkinPreset("measurements").recurrence,"MONTHLY");assert.equal(checkinPreset("__proto__"),null);
 const rows=[{id:1,source:"MANUAL",status:"CANCELED",metadata:{syncfit_checkin:"weight"}},{id:2,source:"GOOGLE",status:"ACTIVE",metadata:{syncfit_checkin:"weight"}},{id:3,source:"MANUAL",status:"ACTIVE",metadata:{syncfit_checkin:"weight"}}];
 assert.equal(findActiveCheckin(rows,"weight").id,3);assert.equal(findActiveCheckin(rows,"measurements"),null);
});

test("dated real body values, not units-only or empty records, determine last check-in",()=>{
 const rows=[{type:"progress",date:"2026-12-30",measurements:{units:"in",waist:""}},{type:"progress",date:"2026-12-01",weight:175,measurements:{waist:31}},{type:"progress",date:"2026-12-15",weight:176,measurements:{units:"in",chest:40}}];
 assert.equal(latestRecordedCheckin(rows,"weight"),"2026-12-15");assert.equal(latestRecordedCheckin(rows,"measurements"),"2026-12-15");assert.equal(latestRecordedCheckin([rows[0]],"measurements"),null);
 assert.equal(findActiveCheckin([{source:"MANUAL",status:"ACTIVE",title:"SyncFit weekly weigh-in",metadata:{event_category:"BUSINESS",business_id:1}}],"weight"),null);
});
