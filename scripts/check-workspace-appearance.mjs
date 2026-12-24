import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { WORKSPACE_APPEARANCE_REQUEST, requestWorkspaceAppearance } from "../src/components/customer/workspaceAppearanceNavigation.mjs";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("appearance request is one local event, with no route or workspace mutation", () => {
  const target = new EventTarget();
  let opened = 0;
  target.addEventListener(WORKSPACE_APPEARANCE_REQUEST, () => opened++);
  requestWorkspaceAppearance(target);
  assert.equal(opened, 1);
  const menu = read("src/components/navigation/GlobalModeBar.jsx");
  const button = menu.match(/<button[^\n]*>Appearance<\/button>/)?.[0];
  assert.ok(button);
  assert.match(button, /requestWorkspaceAppearance\(\)/);
  assert.doesNotMatch(button, /navigate\(|setMode\(|setActiveBusinessId\(/);
  const dock = read("src/components/navigation/RoleAwareMobileNav.jsx");
  assert.match(dock, /drawer === "appearance"\) \{\s*requestWorkspaceAppearance\(\);\s*return;/);
});

test("authenticated routes mount existing preference controls in native modal", () => {
  const guard = read("src/components/ProtectedRoute.jsx");
  assert.match(guard, /<GlobalModeBar \/><WorkspaceAppearanceDialog key=\{String\(user.id\)\}/);
  const dialog = read("src/components/customer/WorkspaceAppearanceDialog.jsx");
  assert.match(dialog, /dialog\.showModal\(\)/);
  assert.match(dialog, /<WorkspaceAppearancePanel settings=\{settings\} update=\{update\}/);
  assert.doesNotMatch(dialog, /useNavigate|setActiveBusinessId|setMode\(/);
});

test("old drawer deep links work on desktop and preserve unrelated query and hash", () => {
  const code = read("src/components/customer/CustomerWorkspace.jsx");
  assert.doesNotMatch(code, /if \(!phoneMode\) return;\s*const query/);
  assert.match(code, /query\.delete\("workspace"\)/);
  assert.match(code, /search: query\.toString\(\), hash: location\.hash/);
});

test("existing Classic Office preference survives a fresh persisted read", () => {
  const src = read("src/components/customer/CustomerWorkspace.jsx");
  const header = src.slice(src.indexOf("export const WORKSPACE_THEMES"), src.indexOf("export const OFFICE_CATEGORIES")).replace("export ", "");
  const implementation = src.slice(src.indexOf("export function readWorkspaceAppearance"), src.indexOf("export function useWorkspaceAppearance")).replaceAll("export ", "");
  const storage = new Map();
  const localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  const context = () => vm.runInNewContext(header + implementation + "\n({readWorkspaceAppearance, saveWorkspaceAppearance})", {
    localStorage, window: new EventTarget(), CustomEvent,
  });
  const first = context();
  first.saveWorkspaceAppearance({ theme: "classic", motion: false, compact: true });
  const reloaded = context().readWorkspaceAppearance();
  assert.equal(reloaded.theme, "classic");
  assert.equal(reloaded.motion, false);
  assert.equal(reloaded.compact, true);
  first.saveWorkspaceAppearance({ theme: "legacy", motion: true, compact: false });
  assert.equal(context().readWorkspaceAppearance().theme, "legacy");
});

test("employee marketplace defaults to Coming Soon until server confirms the free pilot", () => {
  const src = read("src/pages/AIEmployeeMarketplace.jsx");
  assert.match(src, /\[pilot,setPilot\]=useState\(false\)/);
  assert.match(src, /pilot_entitlement!=="FREE_TEST_ACCOUNT"\|\|!Array\.isArray\(data\.employees\)/);
  assert.match(src, /setTeam\(data\.employees\);setPilot\(true\)/);
  assert.match(src, /<AccountEmployeeMarketplace key=\{String\(user\?\.id/);
  assert.match(src, /disabled aria-disabled="true"[^>]*><ShoppingCart[^>]*\/> Purchase · coming soon/);
});
