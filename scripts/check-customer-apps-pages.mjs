import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const ui=readFileSync("src/components/customer/CustomerWorkspace.jsx","utf8");
const css=readFileSync("src/components/customer/CustomerAppsPaged.css","utf8");
test("Apps panel uses pages rather than unbounded list or document scrolling",()=>{
 assert.match(ui,/const appsPerPage=narrowApps\?6:9/);
 assert.match(ui,/apps\.slice\(currentAppsPage\*appsPerPage/);
 assert.match(ui,/Page \{currentAppsPage\+1\} of \{appsPages\}/);
 assert.match(ui,/setAppsPage\(0\)/);
 assert.match(css,/overflow:hidden!important/);
 assert.match(css,/grid-template-rows:repeat\(3/);
});
test("Apps inherits shared photographic glass styling without changing legacy",()=>{
 assert.match(ui,/data-workspace-panel=\{panel\}/);
 assert.match(css,/:not\(\[data-office-drawer-theme="legacy"\]\)/);
 assert.match(css,/background-image:linear-gradient\(135deg,color-mix/);
 assert.match(css,/var\(--office-drawer-photo\)!important/);
 assert.match(css,/backdrop-filter:blur\(20px\) saturate\(125%\)/);
 assert.doesNotMatch(css,/background:#0b0e14!important/);
 const shared=readFileSync("src/components/customer/OfficeDrawersV21.css","utf8");
 assert.match(shared,/data-office-drawer-theme="modern"/);
 assert.match(shared,/modern-dark\.webp/);
 assert.match(shared,/--office-drawer-tile:rgba/);
});
test("Complete Apps catalog includes SYNCFIT and retains private gates",()=>{
 assert.match(ui,/OFFICE_CATEGORIES\.flatMap\(category => category\.items\)/);
 assert.match(ui,/new Map\(/);
 assert.match(ui,/panel === "apps" \? completeApps/);
 assert.match(ui,/\["SYNCFIT", "\/customer\/health", Heart\]/);
 assert.match(ui,/dayTradingEnabled \|\| name !== "Day Trade"/);
 assert.match(ui,/forgeEnabled && \(panel === "apps" \|\| panel === "personal"\)/);
});
test("Other workspace views and dedicated games routes are preserved",()=>{
 assert.match(ui,/panel==="apps"\?apps\.slice/);
 assert.match(ui,/visibleApps=panel==="apps"/);
 assert.match(ui,/\["Games","\/customer\/games"/);
 assert.match(ui,/\["The Forge", "\/customer\/forge"/);
});
