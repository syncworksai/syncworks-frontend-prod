import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readTenantSettings, writeTenantSettings, tenantSettingsKey, tenantSettingsAccountId, tenantSettingsReturnPath } from "../src/pages/tenantSettingsStorage.mjs";

function store(initial = []) {
  const data = new Map(initial);
  return { data, getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
}
test("preferences survive refresh for the same account; never load another account or legacy shared values", () => {
  const storage = store([["sw_tenant_settings", '{"full_name":"Unknown legacy owner","tenant_code":"LEGACY"}']]);
  writeTenantSettings(storage, 101, { full_name: "Synthetic A", email: "a@example.invalid", notify_sms: true, tenant_code: "SYNTHETIC-A" });
  assert.equal(readTenantSettings(storage, "101").full_name, "Synthetic A");
  assert.equal(readTenantSettings(storage, "101").notify_sms, true);
  assert.equal(readTenantSettings(storage, 202).full_name, "");
  assert.equal(readTenantSettings(storage, 202).tenant_code, "");
  writeTenantSettings(storage, 202, { full_name: "Synthetic B" });
  assert.equal(readTenantSettings(storage, 101).full_name, "Synthetic A");
  assert.equal(readTenantSettings(storage, 202).full_name, "Synthetic B");
  assert.equal(storage.data.get("sw_tenant_settings"), '{"full_name":"Unknown legacy owner","tenant_code":"LEGACY"}');
  assert.equal(JSON.parse(storage.data.get(tenantSettingsKey(101))).tenant_code, undefined);
});
test("unverified or malformed account IDs never read or write storage", () => {
  const storage = {getItem() { throw new Error("unexpected read"); }, setItem() { throw new Error("unexpected write"); }};
  for (const id of [undefined, null, "", " ", "anonymous", 0, -1, {}, "101:202"]) {
    assert.equal(tenantSettingsAccountId(id), null);
    assert.throws(() => readTenantSettings(storage, id), /Sign in/);
    assert.throws(() => writeTenantSettings(storage, id, {}), /Sign in/);
  }
});
test("corrupt preferences fail safely and invitation codes are stripped even from scoped records", () => {
  const storage = store([[tenantSettingsKey(101), "malformed"]]);
  assert.equal(readTenantSettings(storage, 101).full_name, "");
  storage.data.set(tenantSettingsKey(101), JSON.stringify({ full_name: 123, notify_sms: "yes", tenant_code: "OLD" }));
  assert.equal(readTenantSettings(storage, 101).full_name, "");
  assert.equal(readTenantSettings(storage, 101).notify_sms, false);
  assert.equal(readTenantSettings(storage, 101).tenant_code, "");
  assert.equal(readTenantSettings(null, 101).full_name, "");
  assert.throws(() => writeTenantSettings(null, 101, {}), /Device storage is unavailable/);
});
test("only internal return paths are accepted", () => {
  assert.equal(tenantSettingsReturnPath("/tenant?view=rent#ledger"), "/tenant?view=rent#ledger");
  for (const path of [null, "", "//example.invalid", "/\\example.invalid", "https://example.invalid", "/\n/example.invalid", "/foo/..//example.invalid"]) {
    assert.equal(tenantSettingsReturnPath(path), "/tenant");
  }
});
test("authenticated editor remounts by account, strips invite on success and cancels stale redirects", () => {
  const source = readFileSync(new URL("../src/pages/TenantSettings.jsx", import.meta.url), "utf8");
  assert.ok(source.includes("!sessionChanged && isAuthed ? tenantSettingsAccountId(user?.id) : null"));
  assert.ok(source.includes('event.key === "sw_token" || event.key === null'));
  assert.ok(source.includes('window.addEventListener("storage", invalidate)'));
  assert.ok(source.includes("<TenantSettingsEditor key={accountId} accountId={accountId}"));
  assert.ok(source.includes('writeTenantSettings(deviceStorage(), accountId, form)'));
  assert.ok(source.includes('if (!activeRef.current) return;'));
  assert.ok(source.includes('tenant_code: ""'));
  assert.ok(source.includes("activeRef.current = false;"));
});
