import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLeafCategoryIndex, resolveCatalogServiceCategory } from "../src/components/requests/new-request/requestCategoryResolver.js";

test("ambiguous fuzzy service matches require clarification", () => {
  const index = buildLeafCategoryIndex([
    {id: 1, name: "Heating repair residential"},
    {id: 2, name: "Heating repair commercial"},
  ]);
  assert.equal(resolveCatalogServiceCategory({key: "heater", label: "Heating repair service"}, index), null);
});

test("unique exact category match remains supported", () => {
  const index = buildLeafCategoryIndex([
    {id: 1, name: "Heating repair residential"},
    {id: 2, name: "Heating repair commercial"},
  ]);
  assert.equal(resolveCatalogServiceCategory({label: "Heating repair commercial"}, index).id, 2);
});

test("request integrity guards and destination disclosure remain wired", () => {
  const read = name => readFileSync(new URL("../src/components/requests/new-request/" + name, import.meta.url), "utf8");
  const creator = read("UniversalTicketCreator.jsx");
  assert.match(creator, /submissionLock\.current \|\| submissionComplete\.current \|\| submissionUncertain\.current/);
  assert.match(creator, /if \(!createdId\)/);
  assert.match(creator, /submissionComplete\.current = true/);
  assert.match(read("RequestReviewCard.jsx"), /shares your request details and service location/);
});
