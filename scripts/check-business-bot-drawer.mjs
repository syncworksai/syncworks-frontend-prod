import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sbo=readFileSync("src/components/sbo/SboCompactOffice.jsx","utf8");
const dock=readFileSync("src/components/sync/BusinessAssistantDock.jsx","utf8");
const launcher=readFileSync("src/components/sync/SyncAssistantLauncher.jsx","utf8");
const quick=readFileSync("src/components/sync/BusinessAgentQuickChat.jsx","utf8");

test("SBO uses a single persistent agent dock instead of duplicate header and mobile portraits",()=>{
  assert.doesNotMatch(sbo,/className="sw-sbo-desktop-ai /);
  assert.doesNotMatch(sbo,/className="sw-sbo-ai-dock /);
  assert.match(sbo,/\["Hire AI Agents","\/sync\/assist\/employees"\]/);
  assert.match(dock,/getPilotAgentsForUser\(user, AVATARS\)/);
  assert.match(dock,/visibleAgents\.map\(agent=>/);
  assert.match(dock,/agents\.slice\(1\)\.map/);
  assert.match(launcher,/showBusinessDock&&<BusinessAssistantDock/);
  assert.ok(launcher.includes("sbo(?:\\/|$)"),"SBO landing must be included in route scope");
  assert.match(launcher,/showBusinessDock=pilotFounder && businessWorkspaceRoute/);
});
test("Persistent business dock uses the same drawer event",()=>{
  assert.match(dock,/syncworks:business-agent-open/);
  assert.match(launcher,/addEventListener\("syncworks:business-agent-open"/);
  assert.match(launcher,/<BusinessAgentQuickChat/);
  assert.match(launcher,/showChief&&businessAgentId&&!excludedVictoria/);
});
test("Chat is explicitly business-scoped, role-specific and opt-in for paid AI",()=>{
  assert.match(quick,/sendSyncAiMessage\(\{workspace:"business"/);
  assert.match(quick,/getActiveBusinessId/);
  assert.match(quick,/ROLE_SUGGESTIONS/);
  assert.match(quick,/Business health/);
  assert.match(quick,/Next task/);
  assert.match(quick,/AI replies may incur pilot usage/);
});
test("Chat drawer preserves reduced motion, keyboard close and no outer scrolling",()=>{
  const css=readFileSync("src/components/sync/BusinessAgentQuickChat.css","utf8");
  assert.match(css,/height:100dvh/);
  assert.match(css,/overflow-y:auto/);
  assert.match(css,/prefers-reduced-motion/);
  assert.match(quick,/e\.key==="Escape"/);
});
