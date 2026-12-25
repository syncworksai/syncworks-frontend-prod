import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { matchesPMProperty } from "../src/utils/pmPropertySearch.js";

const roxana = {id:1, name:"Roxana", address:"3380 Roxana Road", city:"Montgomery",state:"AL",zip:"36109"};
const chastain = {id:2, name:"Chastain", address:"9073 Chastain Park Dr", city:"Montgomery",state:"AL",zip:"36117"};
test("partial house number and name match in any order", () => {
  assert.equal(matchesPMProperty(roxana, "338 roxana"), true);
  assert.equal(matchesPMProperty(roxana, "roxana 338"), true);
  assert.equal(matchesPMProperty(chastain, "907 chastain"), true);
  assert.equal(matchesPMProperty(chastain, "chastain park 907"), true);
});
test("matches city, ZIP and case-insensitive multiword address", () => {
  assert.equal(matchesPMProperty(roxana, "MONT 36109"), true);
  assert.equal(matchesPMProperty(chastain, "chastain dr"), true);
  assert.equal(matchesPMProperty(roxana, "907 chastain"), false);
});
test("blank search shows all properties; unmatched location does not match", () => {
  assert.equal(matchesPMProperty(roxana, ""), true);
  assert.equal(matchesPMProperty(roxana, "   "), true);
  assert.equal(matchesPMProperty(roxana, "3380 Chicago"), false);
});

test("PM true-black phone shell is bounded to owner Home, inventory and standalone ledger",()=>{
 const shell=readFileSync("src/components/pm/PMShell.jsx","utf8");
 const pay=readFileSync("src/pages/PMPayments.jsx","utf8");
 const css=readFileSync("src/components/pm/PMSimpleMobile.css","utf8");
 assert.match(shell,/data-pm-simple-surface=\{viewport.phone&&\["\/pm","\/pm\/properties"\]\.includes\(pathname\)\?"true":undefined\}/);
 assert.match(pay,/data-pm-ledger-page="true"/);
 assert.match(pay,/data-pm-ledger-drawer="true"/);
 assert.match(pay,/pmMobileInsets\(window.innerHeight,header\?\.bottom\?\?115,docks.map\(rect=>rect.top\)\)/);
 assert.match(css,/@media\(max-width:767px\)/);
 assert.match(css,/data-pm-nav="true"/);
 assert.match(css,/data-menu-theme="light"/);
 assert.match(css,/background:#000!important/);
 assert.match(css,/overflow-y:auto/);
 assert.match(css,/\.pm-month-ledger article\{background:#0b0b0b!important/);
 assert.doesNotMatch(css,/\.pm-month-ledger article\{[^}]*border-color/);
 assert.match(pay,/Record Payment/);
 assert.match(pay,/Lease & Billing Rules/);
 assert.match(pay,/Search ledger history/);
 assert.match(readFileSync("src/components/pm/PMMonthlyLedger.jsx","utf8"),/Waive fee/);
});
