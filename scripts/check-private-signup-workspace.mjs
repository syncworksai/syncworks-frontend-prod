import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {freshLab,labNext,labSteps} from "../src/pages/onboardingLabModel.mjs";
const read=p=>readFileSync(p,"utf8");
test("customer and business use same guided signup with verified sample code",()=>{for(const role of ["personal","business"]){let s={...freshLab(),role};s=labNext(s);assert.equal(s.step,1);assert.equal(labNext(s),s);s={...s,verified:true};for(let i=1;i<labSteps(role).length;i++)s=labNext(s);assert(s.finished);assert.equal(labSteps(role).length,role==="business"?16:10)}});
test("founder private workspace entry retains old flows and private coverage setup",()=>{const lab=read("src/pages/OnboardingLab.jsx"),ui=read("src/pages/PrivateAdvanceRideDemo.jsx");assert(lab.indexOf('if(!allowed)')<lab.indexOf('if(preview==="advance-ride-demo")'));assert.match(lab,/initialRole=\{role\}/);assert.match(lab,/onComplete=\{receipt=>\{setCoverage\(receipt\)/);assert.match(lab,/entryRole=\{entry\}/);assert.match(ui,/Customer signup/);assert.match(ui,/Business signup/);assert.match(ui,/Simulate opening share link or QR/);assert.match(ui,/Returning rider/);assert.match(ui,/useState\(false\)/);assert.match(ui,/signupCoverage/);assert.doesNotMatch(ui,/api\.|fetch\(|localStorage|sessionStorage/)});
