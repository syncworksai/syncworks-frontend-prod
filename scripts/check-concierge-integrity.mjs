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


test("guided Concierge submits in place rather than handing off to legacy review", () => {
  const source = readFileSync(new URL("../src/components/requests/new-request/MarketplaceSearchPanel.jsx", import.meta.url), "utf8");
  const finish = source.slice(source.indexOf("function finishIntake()"), source.indexOf("const provider = conciergeProviders.find", source.indexOf("function finishIntake()")));
  assert.match(finish, /setReview\(true\)/);
  assert.doesNotMatch(finish, /onConciergeIntake\(|closeConciergeForHandoff\(/);
  assert.match(source, /api\.post\("\/service-requests\/"/);
  assert.match(source, /response\?\.data\?\.ticket_id/);
  assert.match(source, /if \(!validTicketId\)/);
  assert.match(source, /submitLock\.current \|\| terminal\.current/);
  assert.match(source, /\["email","Email only"\]/);
  assert.match(source, /bestPhone:contact === "email" \? "" : contactValue/);
  assert.match(source, /if \(submitState !== "success" \|\| !receiptId\) return/);
});
