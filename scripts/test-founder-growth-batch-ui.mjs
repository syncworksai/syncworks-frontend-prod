import assert from "node:assert/strict";import fs from "node:fs";
const ui=fs.readFileSync(new URL("../src/components/platform/growth/FounderBatchPreviewCard.jsx",import.meta.url),"utf8");
assert.match(ui,/simulation:true/);assert.match(ui,/persisted===false/);assert.match(ui,/length:7/);assert.match(ui,/America\/Chicago/);assert.match(ui,/SHA-256/);assert.match(ui,/Revoke simulated review/);assert.match(ui,/expectedAuthToken/);assert.doesNotMatch(ui,/\/approve\/|\/revoke\/|media_publish|localStorage/);
assert.match(fs.readFileSync(new URL("../src/components/platform/PlatformGrowthEngineTab.jsx",import.meta.url),"utf8"),/<FounderBatchPreviewCard \/>/);
console.log("Founder Growth batch simulation contract passed.");
