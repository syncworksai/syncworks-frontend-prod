import test from "node:test";
import {residentWeek} from "../src/pages/residentWeek.mjs";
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

import { readInvestorSettings, writeInvestorSettings, investorSettingsKey, investorSettingsAccountId, investorSettingsReturnPath } from "../src/pages/investorSettingsStorage.mjs";
test("Property Owner preferences survive own-account refresh and never read legacy, tenant or other-owner records", () => {
  const legacy='{"full_name":"Unknown legacy owner","investor_code":"LEGACY"}';
  const data=new Map([["sw_investor_settings",legacy],[tenantSettingsKey(101),'{"full_name":"Tenant contact"}']]);
  const reads=[];
  const storage={getItem:key=>{reads.push(key);return data.get(key);},setItem:(key,value)=>data.set(key,value)};
  assert.equal(readInvestorSettings(storage, 101).full_name, "");
  writeInvestorSettings(storage, 101, {full_name:"Owner A",email:"a@example.invalid",notify_sms:true,investor_code:"SYNTHETIC",unverified_owner_id:202});
  assert.equal(readInvestorSettings(storage, "101").full_name, "Owner A");
  assert.equal(readInvestorSettings(storage, "101").notify_sms, true);
  assert.equal(readInvestorSettings(storage,202).full_name,"");
  writeInvestorSettings(storage,202,{full_name:"Owner B"});
  assert.equal(readInvestorSettings(storage,101).full_name,"Owner A");
  assert.equal(readInvestorSettings(storage,202).full_name,"Owner B");
  assert.equal(data.get("sw_investor_settings"),legacy);
  assert.ok(reads.every(key=>key===investorSettingsKey(101)||key===investorSettingsKey(202)));
  assert.equal(JSON.parse(data.get(investorSettingsKey(101))).investor_code,undefined);
  assert.equal(JSON.parse(data.get(investorSettingsKey(101))).unverified_owner_id,undefined);
});
test("Property Owner storage rejects unverified identity, malformed data and persisted invitation secrets",()=>{
  const storage={getItem(){throw new Error("unexpected read");},setItem(){throw new Error("unexpected write");}};
  for(const id of [undefined,null,""," ",0,-1,{}, "101:202"]) {
    assert.equal(investorSettingsAccountId(id),null);
    assert.throws(()=>readInvestorSettings(storage,id),/Sign in/);
    assert.throws(()=>writeInvestorSettings(storage,id,{}),/Sign in/);
  }
  const corrupt=store([[investorSettingsKey(101),"malformed"]]);
  assert.equal(readInvestorSettings(corrupt,101).full_name,"");
  corrupt.data.set(investorSettingsKey(101),JSON.stringify({full_name:123,notify_sms:"yes",investor_code:"old code"}));
  assert.equal(readInvestorSettings(corrupt,101).full_name,"");
  assert.equal(readInvestorSettings(corrupt,101).notify_sms,false);
  assert.equal(readInvestorSettings(corrupt,101).investor_code,"");
  assert.equal(readInvestorSettings(null,101).full_name,"");
  assert.throws(()=>writeInvestorSettings(null,101,{}),/Device storage is unavailable/);
});
test("Property Owner return path is internal and editor remount/cross-tab session changes cancel stale state",()=>{
  assert.equal(investorSettingsReturnPath("/investor/properties?view=statements#owned"),"/investor/properties?view=statements#owned");
  for(const path of [null,"","//example.invalid","/\\example.invalid","https://example.invalid","/\n/example.invalid","/foo/..//example.invalid"])assert.equal(investorSettingsReturnPath(path),"/investor");
  const source=readFileSync(new URL("../src/pages/InvestorSettings.jsx",import.meta.url),"utf8");
  assert.ok(source.includes("!sessionChanged && isAuthed ? investorSettingsAccountId(user?.id) : null"));
  assert.ok(source.includes('event.key === "sw_token" || event.key === null'));
  assert.ok(source.includes('window.addEventListener("storage", invalidate)'));
  assert.ok(source.includes("<InvestorSettingsEditor key={accountId} accountId={accountId}"));
  assert.ok(source.includes("if (!activeRef.current) return;"));
  assert.ok(source.includes("activeRef.current = false; clearRedirectTimer();"));
  assert.ok(source.includes('investor_code: ""'));
  assert.ok(source.includes('writeInvestorSettings(deviceStorage(), accountId, form)'));
  assert.ok(source.includes('await api.post("/pm-hub/access/investors/accept/", { code })'));
  assert.ok(!source.includes('localStorage.getItem("sw_investor_settings")'));
});

import {isCustomerPhoneViewport} from "../src/components/customer/customerMobileLayout.mjs";
test("owner and tenant portal phone views retain scoped native records, actions and measured chrome",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
 for(const width of [320,390,430])assert.equal(isCustomerPhoneViewport(width,800),true);
 assert.equal(isCustomerPhoneViewport(1440,900),false);
 const owner=read("../src/pages/PMInvestorPortfolio.jsx"),investor=read("../src/pages/InvestorDashboard.jsx"),tenant=read("../src/pages/TenantDashboard.jsx"),css=read("../src/pages/PropertyPortalPhone.css");
 for(const c of [owner,investor,tenant]){assert.ok(c.includes("useAnchoredPhoneDrawer(screen,phone)"));assert.ok(c.includes("data-portal-phone={phone?"));}
 assert.ok(owner.includes('PortalInlinePanel title="Connect to a management company"'));
 assert.ok(owner.includes('portfolioReady?n:"—"'));
 assert.ok(owner.includes('view!=="statements"'));
 assert.ok(owner.includes('portfolio.documents?.length'));
 assert.ok(owner.includes('/pm-hub/access/investors/portfolio/'));
 assert.ok(tenant.includes('getTenantPortalAccount()'));
 assert.ok(tenant.includes('sendTenantMaintenanceRequest({...maintenanceForm,tenant_id:tenantId,occupancy_id:scopedPortal.occupancy.id})'));
 assert.ok(tenant.includes('No connected tenant account was found.'));
 assert.ok(tenant.includes('portalMoney(account.amount_due)'));
 assert.ok(css.includes("@media(max-width:767px)"));
 assert.ok(css.includes("overflow-y:auto"));
 assert.ok(css.includes("focus-visible"));
});

import {propertyPortalReturn} from "../src/pages/propertyPortalReturn.mjs";
test("portal back respects verified role availability and rejects external origins",()=>{
 assert.equal(propertyPortalReturn("/pm",{CUSTOMER:true,PM:true}),"/pm");
 assert.equal(propertyPortalReturn("/sbo?tab=home",{CUSTOMER:true,SBO:true}),"/sbo?tab=home");
 for(const path of ["/pm","//outside.invalid","/investor","/tenant","https://outside.invalid","/platform","/pm/../sbo"])assert.equal(propertyPortalReturn(path,{CUSTOMER:true}),"/customer");
});

test("linked resident phone home exposes only verified personal balance and existing safe actions",()=>{
 const source=readFileSync(new URL("../src/pages/TenantDashboard.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/pages/PropertyPortalPhone.css",import.meta.url),"utf8");
 assert.ok(source.includes('account.balance_scope==="TENANT_ONLY"'));
 assert.ok(source.includes('tenantBalanceVerified?account.current_balance:null'));
 assert.ok(source.includes('portalMoney(verifiedCurrent)'));
 assert.ok(source.includes('disabled aria-describedby="tenant-payment-help">Pay Rent'));
 assert.ok(source.includes('communicationMatches&&scopedPortal.occupancy?.id'));
 assert.ok(source.includes('String(portal.tenant.id)===String(tenantId)'));
 assert.ok(source.includes('tenant_id:tenantId,occupancy_id:scopedPortal.occupancy.id'));
 assert.ok(source.includes('sendTenantMaintenanceRequest({...maintenanceForm,tenant_id:tenantId,occupancy_id:scopedPortal.occupancy.id})'));
 assert.ok(source.includes('TenantDashboardBody key={accountId}'));
 assert.ok(source.includes('sessionMatches()'));
 assert.ok(source.includes('nav(phone?"/customer/settings":"/tenant/settings")'));
 assert.ok(source.includes('hidden={phone} className="portal-tabs"'));
 assert.ok(css.includes('.tenant-home-grid'));
 assert.ok(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
});

test("weekly resident information uses verified scope and real dates without invented grace",()=>{
 const now=new Date(2026,11,28,12);
 const a={balance_scope:"TENANT_ONLY",as_of:"2026-12-28",next_due_date:"2026-12-29",verified_next_rent_date:"2027-01-01"};
 const p={maintenance_schedule_verified:true,maintenance:[
  {id:1,status:"SCHEDULED",title:"Repair",scheduled_for:new Date(2026,11,30,10).toISOString()},
  {id:2,status:"COMPLETED",scheduled_for:new Date(2026,11,29,10).toISOString()},
  {id:3,status:"NEW",scheduled_for:new Date(2026,11,29,10).toISOString()}
 ]};
 assert.equal(residentWeek(a,p,true,now).due,"2027-01-01");
 assert.equal(residentWeek({...a,verified_next_rent_date:null},p,true,now).rent,"unavailable");
 assert.equal(residentWeek(a,p,true,now).upcoming.item.id,1);
 assert.equal(residentWeek(a,p,false,now).upcoming,null);
 assert.equal(residentWeek(a,{...p,maintenance_schedule_verified:false},true,now).upcoming,null);
 assert.equal(residentWeek({...a,balance_scope:"OWNER"},p,true,now).rent,"unavailable");
 assert.equal(residentWeek({...a,verified_next_rent_date:"2027-01-08"},p,true,now).rent,"none");
 assert.equal(residentWeek({...a,verified_next_rent_date:"2027-02-30"},p,true,now).rent,"unavailable");
 assert.equal(residentWeek(a,{maintenance_schedule_verified:true,maintenance:[p.maintenance[2]]},true,now).upcoming,null);
});

test("weekly card follows the rent actions before utility shortcuts",()=>{const page=readFileSync(new URL("../src/pages/TenantDashboard.jsx",import.meta.url),"utf8");assert.ok(page.indexOf("tenant-home-actions")<page.indexOf("tenant-home-week"));assert.ok(page.indexOf("tenant-home-week")<page.indexOf("tenant-home-grid"));});

test("Live resident weekly card uses conditional accents without changing status or navigation",()=>{
 const page=readFileSync(new URL("../src/pages/TenantDashboard.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("../src/pages/PropertyPortalPhone.css",import.meta.url),"utf8");
 assert.match(page,/data-week-tone=\{!loading&&week.rent==="due"\?"rent":undefined\}/);assert.match(page,/data-week-tone=\{!loading&&\(week.upcoming\|\|week.active\)\?"maintenance":undefined\}/);assert.match(css,/tenant-home-week button\[data-week-tone=rent\]/);assert.match(css,/tenant-home-week button\[data-week-tone=maintenance\]/);assert.match(css,/tenant-home-week button:focus-visible/);
});
