import test from "node:test";
import assert from "node:assert/strict";
import { pilotKey, defaults, decode, eligible, options } from "../src/components/appearance/preferences.mjs";

test("only the signed in pilot gets an account-specific key", () => {
  assert.equal(pilotKey(null), null);
  assert.equal(pilotKey({ id: 1, email: "someone@example.org" }), null);
  assert.equal(pilotKey({ id: 1, email: "JacobLord7@outlook.com" }), "sw_appearance_pilot_v1:1");
});
test("invalid data and old office settings never enable Classic", () => {
  for (const raw of [null, "{", '{"theme":"classic"}', JSON.stringify({...defaults, theme: "__proto__"})])
    assert.equal(decode(raw).look, "original");
});
test("all pilot combinations round trip", () => {
  for (const [key, choices] of Object.entries(options))
    for (const choice of Object.keys(choices)) {
      const draft = {...defaults, [key]: choice};
      assert.deepEqual(decode(JSON.stringify(draft)), draft);
    }
});
test("restrict to personal reference routes", () => {
  for (const path of ["/customer", "/customer/settings", "/calendar", "/customer/tasks", "/customer/rolodex"])
    assert.ok(eligible(path));
  for (const path of ["/pm", "/customer/forge", "/customer/health", "/sbo", "/customer/finance", "/login"])
    assert.ok(!eligible(path));
});
