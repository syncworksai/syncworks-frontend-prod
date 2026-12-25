import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPmPortfolioScopedRequest as scoped } from "../src/api/pmPortfolioRequestScope.mjs";

test("PM portfolio reads ignore unrelated business context, preserving PM workspace authorization", () => {
  for (const route of ["workspaces/current", "dashboard/command-center", "properties/search", "tenants", "ledger", "tenant-invitations", "property-owners"]) {
    assert.equal(scoped("/pm-hub/" + route + "/", "get"), true, route);
  }
  assert.equal(scoped("/pm-hub/tenants/", "post"), true);
  assert.equal(scoped("/pm-hub/leases/", "post"), true);
  assert.equal(scoped("/pm-hub/document-packets/", "post"), true);
  assert.equal(scoped("/pm-hub/ledger/", "post"), false);
  assert.equal(scoped("/pm-hub/lead-addons/checkout/", "post"), false);
  assert.equal(scoped("/sbo/dashboard/", "get"), false);
  assert.equal(scoped("/pm-hub/tenants/123/send-invite/", "post"), true);
  assert.equal(scoped("/pm-hub/tenants/123/send-invite/", "delete"), false);
});
test("resident account, invitation, communications and document requests are user scoped", () => {
  for (const route of ["billing/my-account", "tenant-portal/communications", "tenant-invitations/accept", "document-requests/my", "conversations/mine", "conversations/123/requester-reply", "onboarding/applications/my"]) {
    assert.equal(scoped("/pm-hub/" + route + "/", "post"), true, route);
  }
  assert.equal(scoped("/pm-hub/billing/my-account/another/", "get"), false);
  assert.equal(scoped("/pm-hub/billing/tenants/123/", "get"), false);
});
test("dashboard scopes current and legacy reads to the same resolved portfolio", () => {
  const code = readFileSync(new URL("../src/pages/PropertyManagerDashboard.jsx", import.meta.url), "utf8");
  assert.ok(code.includes('api.get("/pm-hub/workspaces/current/")'));
  assert.ok(code.includes('api.get("/pm-hub/dashboard/command-center/", { headers, timeout: 30000 })'));
  assert.ok(code.includes('loadLegacyCommandCenter(workspace)'));
  assert.ok(code.includes('caught?.response?.status !== 404'));
});
