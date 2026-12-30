import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ADDRESS_LOOKUP_DEBOUNCE_MS,ADDRESS_LOOKUP_ATTRIBUTION,ADDRESS_LOOKUP_ATTRIBUTION_URL,ADDRESS_DATA_ATTRIBUTION,ADDRESS_DATA_ATTRIBUTION_URL,verifiedAddressSearchConfig,addressSearchDraft,addressSearchPayload,verifiedAddressSearchResults} from "../src/components/requests/new-request/onlineAddressSearchModel.mjs";
const ready={enabled:true,provider:"geoapify",status:"READY",minimum_query_length:4,maximum_query_length:120,maximum_results:5,attribution:ADDRESS_LOOKUP_ATTRIBUTION,attribution_url:ADDRESS_LOOKUP_ATTRIBUTION_URL,consent_required:true};
const off={...ready,enabled:false,status:"QUOTA_AND_PROVIDER_UNVERIFIED"};
const uuid="12345678-1234-4abc-8abc-123456789abc";
const fixture={address_line1:"101 Fictional Main St",city:"Example",state:"AL",postal_code:"00501",country:"US",formatted_address:"101 Fictional Main St, Example AL 00501",data_attribution:ADDRESS_DATA_ATTRIBUTION,data_attribution_url:ADDRESS_DATA_ATTRIBUTION_URL,latitude:11,longitude:22};
const blank={query:"YMCA",city:"",state:"",postal:""};

test("unconditional disabled or malformed config cannot enable online search",()=>{
 assert.equal(verifiedAddressSearchConfig(off),null);
 for(const bad of [null,{...ready,status:"QUOTA_AND_PROVIDER_UNVERIFIED"},{...ready,enabled:"true"},{...ready,provider:"unknown"},{...ready,consent_required:false},{...ready,minimum_query_length:2},{...ready,maximum_query_length:121},{...ready,maximum_results:6},{...ready,attribution_url:"https://example.invalid"},{...ready,attribution:"Made up"}])assert.equal(verifiedAddressSearchConfig(bad),null);
 assert.equal(verifiedAddressSearchConfig(ready).typeahead,false);
 assert.equal(verifiedAddressSearchConfig({...ready,typeahead_allowed:true,minimum_query_length:3}).typeahead,true);
 assert.equal(verifiedAddressSearchConfig({...off,typeahead_allowed:true}),null);
 assert.equal(ADDRESS_LOOKUP_DEBOUNCE_MS,400);
});
test("exact consented request only contains manually entered place and optional bias",()=>{
 const cfg=verifiedAddressSearchConfig(ready);
 for(const fields of [{...blank,query:"YMC"},{...blank,city:"Montgomery"},{...blank,state:"ZZ"},{...blank,postal:"36117-1234"},{...blank,query:"a@example.com"},{...blank,query:"https://example.invalid"},{...blank,query:"YMCA\nnotes"}])assert.equal(addressSearchDraft(fields,cfg).valid,false);
 const d=addressSearchDraft({...blank,query:" YMCA ",city:"Montgomery",state:"al",postal:"00501",gps:"never",purpose:"never"},cfg);
 assert.equal(d.valid,true);assert.equal(addressSearchPayload(d,false,uuid),null);assert.equal(addressSearchPayload(d,true,uuid.toUpperCase()),null);assert.equal(addressSearchPayload(d,true,"invalid"),null);
 assert.deepEqual(addressSearchPayload({...d,fields:{...d.fields,latitude:1,purpose:"never"}},true,uuid),{query:"YMCA",city:"Montgomery",state:"AL",postal_code:"00501",consent:true,request_id:uuid});
 assert.deepEqual(addressSearchPayload(addressSearchDraft(blank,cfg),true,uuid),{query:"YMCA",city:"",state:"",postal_code:"",consent:true,request_id:uuid});
});
test("verified result echo, attribution and complete structured address are required; dedup stable",()=>{
 const cfg=verifiedAddressSearchConfig(ready);
 const response={request_id:uuid,attribution:ADDRESS_LOOKUP_ATTRIBUTION,attribution_url:ADDRESS_LOOKUP_ATTRIBUTION_URL,results:[fixture,{...fixture,formatted_address:"Duplicate address label"},{...fixture,address_line1:"202 Fictional Main St"}]};
 const rows=verifiedAddressSearchResults(response,cfg,uuid);
 assert.equal(rows.length,2);assert.equal(rows[0].formattedAddress,"101 Fictional Main St, Example, AL 00501");assert.equal("latitude" in rows[0],false);assert.equal("purpose" in rows[0],false);
 assert.deepEqual(verifiedAddressSearchResults(response,cfg,uuid),rows);
 for(const bad of [{...response,request_id:"12345678-1234-4abc-8abc-123456789abd"},{...response,attribution_url:"https://example.invalid"},{...response,results:Array.from({length:6},()=>fixture)},{...response,results:[{...fixture,data_attribution:"unknown"}]},{...response,results:[{...fixture,data_attribution_url:"https://example.invalid"}]},{...response,results:[{...fixture,postal_code:""}]},{...response,results:[{...fixture,country:"CA"}]},{...response,results:[{...fixture,state:"ZZ"}]}])assert.equal(verifiedAddressSearchResults(bad,cfg,uuid),null);
 assert.deepEqual(verifiedAddressSearchResults({...response,results:[]},cfg,uuid),[]);
});
test("held component only consults scoped server config/lookup; explicit consent, cancel and session guards",()=>{
 const src=readFileSync("src/components/requests/new-request/OnlineAddressSearch.jsx","utf8");
 for(const term of ['CONFIG_PATH="/identity/address-search/config/"','LOOKUP_PATH="/identity/address-search/"','open&&consent&&cfg&&!blocked&&draft.valid&&current()','cfg.typeahead||manualKey===draft.key','controller.signal','generation.current===version','latestKey.current===key','addressSearchPayload(draft,true,requestId)','verifiedAddressSearchResults(response?.data,cfg,requestId)','readSession()===initialSession.current','ADDRESS_LOOKUP_DEBOUNCE_MS','lookupLock.current===key','setBlocked(true)','close();onSelect?.(row)'])assert.ok(src.includes(term),term);
 assert.doesNotMatch(src,/fetch\(|navigator\.geolocation|localStorage|sessionStorage|api\.post\([^)]*geoapify/);
});
