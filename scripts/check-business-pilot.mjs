// Run: node --test scripts/check-business-pilot.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { hasPaidJob, pilotNextAction } from "../src/utils/businessPilotWorkflow.js";

test("first use prioritizes the real customer and job intake", () => {
  assert.equal(pilotNextAction([]).target, "intake");
  assert.equal(hasPaidJob([]), false);
});

test("invoice due is more urgent than dispatch; it opens a real ticket", () => {
  const result = pilotNextAction([
    { id: 11, status: "NEW" },
    { id: 12, status: "INVOICED" },
  ]);
  assert.equal(result.target, "ticket");
  assert.equal(result.ticketId, 12);
});

test("completed job leads to invoicing and a new job leads to dispatch", () => {
  assert.equal(pilotNextAction([{ id: 13, status: "COMPLETED" }]).ticketId, 13);
  assert.equal(pilotNextAction([{ id: 14, status: "NEW" }]).target, "dispatch");
  assert.equal(pilotNextAction([{ id: 15, status: "IN_PROGRESS" }]).ticketId, 15);
});

test("finished paid jobs lead to reporting, not fake intake blockers", () => {
  const jobs = [{ id: 22, status: "PAID" }];
  assert.equal(hasPaidJob(jobs), true);
  assert.equal(pilotNextAction(jobs).target, "reports");
});

test("mobile onboarding does not hide the remainder of the Business dashboard", () => {
  const readiness = readFileSync("src/components/sbo/SboSetupReadiness.jsx", "utf8");
  assert.doesNotMatch(readiness, /#business-readiness\s*~\s*\*/);
  assert.match(readiness, /aria-expanded=\{expanded\}/);
});

test("quick intake offers a one-step handoff to the ticket or dispatcher", () => {
  const quick = readFileSync("src/pages/sbo/BusinessQuickIntake.jsx", "utf8");
  assert.match(quick, /Open ticket/);
  assert.match(quick, /Dispatch board/);
  const app = readFileSync("src/App.jsx", "utf8");
  assert.match(app, /path="\/sbo\/pilot"/);
  assert.match(app, /BusinessPilotTest/);
});

import {leadPreviewReceipt} from "../src/components/customer/leadPreviewReceipt.mjs";
test("Leads Only requires exact selected business receipt, truthful counts, and safe preview UI",()=>{
 const good={business_id:7,counts:{total:120,new:10,other:100,won:10},rows:[{id:1,title:"One"}]};
 assert.deepEqual(leadPreviewReceipt(good,"7"),{counts:good.counts,rows:good.rows});
 assert.equal(leadPreviewReceipt(good,"8"),null);
 assert.equal(leadPreviewReceipt({...good,counts:{...good.counts,total:0}},"7"),null);
 assert.equal(leadPreviewReceipt({business_id:7,rows:[]},"7"),null);
 assert.deepEqual(leadPreviewReceipt({business_id:7,counts:{total:0,new:0,other:0,won:0},rows:[]},"7").rows,[]);
 const page=readFileSync("src/pages/LeadsOnlyPreview.jsx","utf8"),css=readFileSync("src/pages/LeadsOnlyPreview.css","utf8");
 assert.match(page,/\/sales\/prospects\/business-preview\//);
 assert.doesNotMatch(page,/api\.get\("\/sales\/leads\/"\)/);
 assert.match(page,/business_id:businessId\},timeout:12000,signal:controller.signal/);
 assert.match(page,/controller.abort\(\)/);
 assert.match(page,/data.key===businessId&&data.state==="ready"&&valid/);
 assert.match(page,/Turn leads into jobs\./);
 assert.match(page,/Back to this workspace/);
 assert.match(page,/Existing CRM prospects/);
 assert.match(page,/Eligible Marketplace lead count: Not verified/);
 assert.match(page,/upgradeBusinessId===businessId/);
 assert.match(page,/disabled=\{!ready\}/);
 assert.doesNotMatch(page,/leadMarketplaceReceipt|navigate\("\/upgrade/);
 assert.match(page,/Dismiss upgrade promotion/);
 assert.match(css,/position:fixed;inset:var\(--lp-top,115px\) 0 0 0/);
 assert.match(css,/lp-inbox\[data-lead-list="compact"\]\{flex:0 0 auto/);
});
