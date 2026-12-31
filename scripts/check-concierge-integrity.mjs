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
  const finish = source.slice(source.indexOf("function finishIntake()"), source.indexOf("const postal=", source.indexOf("function finishIntake()")));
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
const read = p => readFileSync(p,'utf8');
test('checkout redirect alone must not announce receipt or no charge', () => {
  const source = read('src/pages/CustomerInvoices.jsx');
  assert.doesNotMatch(source, /Payment received\. Your invoice status|No charge was completed\./);
  assert.match(source,/pending confirmation until your invoice shows Paid/);
  assert.match(source,/invoice\.derived_state === "PAID"/);
});
test('both customer request paths supply the server idempotency header', () => {
  for (const file of ['UniversalTicketCreator.jsx','MarketplaceSearchPanel.jsx']) {
    const source = read('src/components/requests/new-request/'+file);
    assert.match(source,/import \{ requestSubmissionHeaders \}/);
    assert.match(source,/requestSubmissionHeaders\(submissionAttempt,payload\)/);
  }
});

import { requestSubmissionHeaders } from '../src/components/requests/new-request/requestSubmissionHeaders.js';

test('each identical mounted submission retains one key, while changed payloads get a new key', () => {
  let n=0;
  const makeKey=()=>`synthetic-key-${++n}`;
  const attempt={current:null};
  const first=requestSubmissionHeaders(attempt,{title:'A'},makeKey);
  assert.deepEqual(requestSubmissionHeaders(attempt,{title:'A'},makeKey),first);
  assert.notDeepEqual(requestSubmissionHeaders(attempt,{title:'B'},makeKey),first);
  assert.equal(n,2);
});
test('separate account-scoped refs never reuse a key', () => {
  let n=0;
  const makeKey=()=>`synthetic-key-${++n}`;
  const a=requestSubmissionHeaders({current:null},{title:'A'},makeKey);
  const b=requestSubmissionHeaders({current:null},{title:'A'},makeKey);
  assert.notDeepEqual(a,b);
});
test('unavailable UUID support preserves existing guarded request behavior', () => {
  assert.equal(requestSubmissionHeaders({current:null},{title:'A'},()=>undefined),undefined);
});

test("phone Concierge keeps native modal and compact black glass with keyboard-safe composer",()=>{
 const source=read("src/components/requests/new-request/MarketplaceSearchPanel.jsx");
 const css=read("src/components/requests/new-request/UniversalTicketImmersive.css");
 assert.match(source,/data-concierge-stage=/);
 assert.match(source,/viewport.addEventListener\("resize",update\)/);
 assert.match(source,/viewport.removeEventListener\("resize",update\)/);
 assert.match(source,/aria-label="Close Concierge"/);
 assert.doesNotMatch(source,/sw-concierge-destinations/);
 assert.match(source,/authoritativeSavedCandidates\(data,eligibilityQuery\)/);
 assert.match(source,/\/me\/favorites\/businesses\/eligible\//);
 assert.doesNotMatch(source,/conciergeProviders\.filter\(row=>exactConciergeProvider/);
 assert.match(source,/onClick=\{closeConciergeForHandoff\}/);
 assert.ok(css.includes("@media(max-width:767px)"));
 assert.ok(css.includes("rgba(0,0,0,.94)"));
 assert.ok(css.includes("--sw-concierge-vv-bottom"));
 assert.ok(css.includes("data-concierge-stage=welcome"));
 assert.ok(css.includes("focus-visible"));
 assert.ok(css.includes("overflow-y:auto;overflow-x:hidden"));
});

import {searchConciergeServices,isPassengerRideIntent,searchMarketplaceServices} from "../src/components/requests/new-request/requestMarketplaceCatalog.js";
test("passenger rides and generic home/work context do not suggest unrelated services",()=>{
 for(const q of ["I need a ride from home to work","Book a taxi with someone","need a lift","pick me up at home","home work","I need someone to help at home","", "    "]) assert.deepEqual(searchConciergeServices(q),[],q);
 assert.equal(isPassengerRideIntent("I need a ride from home to work"),true);
 assert.equal(isPassengerRideIntent("repair my ride-on mower"),false);
 assert.ok(searchMarketplaceServices("home").length,"Manual directory search remains unchanged");
});
test("explicit real service intent keeps known service matches",()=>{
 for(const [q,key] of [["mow my lawn","lawn_mowing"],["get my grass cut","lawn_mowing"],["clean my house","house_cleaning"],["need a handyman","handyman_general"],["AC not cooling HVAC","hvac_ac_not_cooling"]]){
  assert.ok(searchConciergeServices(q).slice(0,4).some(row=>row.key===key),q);
 }
});
test("Concierge uses conservative intent matcher with explicit passenger ride limitation",()=>{
 const source=read("src/components/requests/new-request/MarketplaceSearchPanel.jsx");
 assert.match(source,/searchVerifiedConciergeLeaves\(need, categoryIndex, 50\)/);
 assert.doesNotMatch(source,/onConciergeSavedProvider\(row\)/);
 assert.match(source,/isPassengerRideIntent\(conciergeNeeds\[activeNeed\]\) \? <RidePlanningDraft/);
 const draft=read("src/components/requests/new-request/RidePlanningDraft.jsx");
 assert.match(draft,/Passenger ride booking is not available in Concierge yet/);
 assert.match(draft,/Your ride plan · not booked/);
 assert.doesNotMatch(draft,/api\.|fetch\(|localStorage|geolocation|onConciergeIntake/);
});

test("AC intent distinguishes repairs, maintenance, installation and danger",()=>{
 for(const [query,expected] of [["AC not cooling",["hvac_ac_not_cooling"]],["AC maintenance",["hvac_maintenance"]],["I need to install a new AC",[]],["I need AC help",[]],["smoke coming from outlet",[]],["my car won't start",["mobile_mechanic"]],["cut my grass",["lawn_mowing"]],["clean my house",["house_cleaning"]],["someone to repair work",[]]])assert.deepEqual(searchConciergeServices(query).map(row=>row.key),expected,query);
});

test("shared header and Concierge use the metallic S without wordmark or portrait",()=>{
 const global=read("src/components/navigation/GlobalModeBar.jsx");
 const brand=global.split("\n").find(line=>line.includes('aria-label="Open SyncWorks home"'));
 assert.ok(brand);assert.match(brand,/syncworks-metallic-s-desktop\.webp/);assert.doesNotMatch(brand,/>SYNCWORKS</);
 const panel=read("src/components/requests/new-request/MarketplaceSearchPanel.jsx");
 assert.doesNotMatch(panel,/jarvis-avatars\/concierge\.png/);
 assert.match(panel,/<h2 className="font-bold">Concierge<\/h2>/);
 assert.equal((panel.match(/syncworks-metallic-s-desktop\.webp/g)||[]).length,2);
});

test("rideshare plan prompts destination before pickup, time and optional contact details locally",()=>{
 const draft=read("src/components/requests/new-request/RidePlanningDraft.jsx");
 assert.ok(draft.indexOf('key:"destination"')<draft.indexOf('key:"pickup"'));
 assert.ok(draft.indexOf('key:"pickup"')<draft.indexOf('key:"when"'));
 for(const label of ["Where to?","Where are you coming from?","When do you need the ride?","Contact phone","Ride details","Use a company I know","Help me find a company","Your ride plan · not booked"]) assert.ok(draft.includes(label),label);
 assert.match(draft,/cannot verify ride company availability or send alerts/);
 assert.doesNotMatch(draft,/api\.|fetch\(|localStorage|geolocation|onConciergeIntake/);
});

import {CONCIERGE_GROUPS,CONCIERGE_LEAVES,resolveKnownConciergeLeaf,searchVerifiedConciergeLeaves,conciergeQuestions,conciergeRouteDecision,classifyFrontendConciergeChip,conciergeFulfillmentPreference,splitConciergeNeeds} from "../src/components/requests/new-request/conciergeServiceRegistry.mjs";
import {FLAT_MARKETPLACE_SERVICES} from "../src/components/requests/new-request/requestMarketplaceCatalog.js";
const knownIndex={leaves:CONCIERGE_LEAVES.map((row,i)=>({...row,id:i+1,is_active:true,is_leaf:true}))};
test("all 202 registered live non-demo backend leaves have exact runtime routing and relevant group questions",()=>{
 assert.equal(CONCIERGE_LEAVES.length,202);assert.equal(Object.keys(CONCIERGE_GROUPS).length,65);
 for(const leaf of CONCIERGE_LEAVES){
  const service=resolveKnownConciergeLeaf(leaf.key,knownIndex);
  assert.ok(service?.categoryId&&service.backendCategoryKey===leaf.key,leaf.key);
  assert.ok(conciergeQuestions(service).length>=1,leaf.key);
  assert.equal(resolveKnownConciergeLeaf(leaf.key,{leaves:[{...leaf,id:999,is_active:false,is_leaf:true}]}),null);
  assert.equal(resolveKnownConciergeLeaf(leaf.key,{leaves:[{...leaf,id:999,is_active:true,is_leaf:false}]}),null);
  assert.equal(resolveKnownConciergeLeaf(leaf.key,{leaves:[{...leaf,id:999,name:"wrong leaf",is_active:true,is_leaf:true}]}),null);
 }
 assert.equal(resolveKnownConciergeLeaf("syncworks-demo-hvac",knownIndex),null);
 assert.equal(resolveKnownConciergeLeaf(CONCIERGE_LEAVES[0].groupKey,knownIndex),null);
 const counts={};for(const chip of FLAT_MARKETPLACE_SERVICES){const result=classifyFrontendConciergeChip(chip);counts[result.status]=(counts[result.status]||0)+1;if(result.status==="EXACT_LEAF")assert.ok(resolveKnownConciergeLeaf(result.key,knownIndex));if(result.status==="CLARIFY_GROUP")assert.ok(CONCIERGE_GROUPS[result.key]);}
 assert.deepEqual(counts,{UNMAPPED:105,EXACT_LEAF:44,CLARIFY_GROUP:35});
});
test("priority intents route only exact leaves, ambiguity and unsupported tasks do not produce guessed categories",()=>{
 const match=q=>searchVerifiedConciergeLeaves(q,knownIndex);
 assert.equal(match("dog groomer")[0].backendCategoryKey,"pets-animal-services--pet-grooming--dog-grooming");
 assert.equal(match("mobile notary")[0].backendCategoryKey,"business-admin-professional--notary--mobile-notary-visit");
 assert.equal(match("wedding photos")[0].backendCategoryKey,"events-creative-lifestyle--photography--wedding-photography");
 assert.equal(match("outlet repair")[0].backendCategoryKey,"home-property-services--electrical--replace-outlet");assert.equal(match("outlet repair")[0].explicit,false);
 assert.equal(match("photography").length,3);assert(match("photography").every(x=>!x.explicit));
 assert.equal(match("notary").length,2);assert(match("notary").every(x=>!x.explicit));
 for(const q of ["I need a ride from home to work","install a new AC","AC maintenance","fix my home","smoke coming from outlet","haircut"]) assert.deepEqual(match(q),[],q);
 assert.deepEqual(searchVerifiedConciergeLeaves("dog groomer",{leaves:[{id:1,name:"Dog grooming",key:"wrong-key",is_leaf:true,is_active:true}]}),[]);
});
test("guided service routing preserves exact fulfillment constraints",()=>{
 const service=searchVerifiedConciergeLeaves("dog grooming",knownIndex)[0];
 assert.equal(conciergeRouteDecision(service,[{id:"groomLocation",answer:"Shop / drop-off"}]).canSubmit,false);
 assert.equal(conciergeRouteDecision(service,[{id:"groomLocation",answer:"Mobile / at my location"}]).canSubmit,true);
 assert.equal(conciergeRouteDecision(searchVerifiedConciergeLeaves("mobile notary",knownIndex)[0],[]).canSubmit,true);
 assert.equal(conciergeFulfillmentPreference(searchVerifiedConciergeLeaves("mobile notary",knownIndex)[0],[]),"Mobile visit");
});

test("compound exact service names stay together and explicit details avoid duplicate questions",()=>{
 assert.deepEqual(splitConciergeNeeds("Bath and nail trim",knownIndex),["Bath and nail trim"]);
 assert.deepEqual(splitConciergeNeeds("mow lawn and clean my house",knownIndex),["mow lawn","clean my house"]);
 const groom=searchVerifiedConciergeLeaves("dog grooming",knownIndex)[0];
 assert(!conciergeQuestions(groom,"dog grooming for my large dog").some(x=>x.id==="size"));
 assert(conciergeQuestions(groom,"dog grooming for my large dog").some(x=>x.id==="groomLocation"));
 const photo=searchVerifiedConciergeLeaves("wedding photos",knownIndex)[0];
 assert(!conciergeQuestions(photo,"wedding photos for two hours").some(x=>x.id==="duration"));
});


import {authoritativeSavedCandidates,exactServicePostal,savedEligibilityQuery} from "../src/components/requests/new-request/authoritativeSavedProviderModel.mjs";
test("saved provider suggestions require exact current server coverage evidence; unknown radius withheld",()=>{
 const query=savedEligibilityQuery({categoryId:17,exactCategoryResolved:true},"36117","Mobile visit");
 const candidate={business_id:2,business_name:"Example service (fictional)",coverage_mode:"COMBINED",coverage_match:"LOCAL_RADIUS"};
 const receipt={category_id:17,service_zip:"36117",preference:"Mobile visit",coverage_availability_verified:false,unknown_radius_count:1,candidates:[candidate]};
 assert.deepEqual(authoritativeSavedCandidates(receipt,query),{rows:[{id:2,name:"Example service (fictional)",coverageMode:"COMBINED",coverageMatch:"LOCAL_RADIUS",saved_source:"account"}],unknownRadiusCount:1});
 for(const [mode,match] of [["COMBINED","EXPLICIT_ZIP"],["COMBINED","PRIMARY_ZIP"],["ZIP_ONLY","EXPLICIT_ZIP"],["LEGACY","LEGACY_EXACT_ZIP"]]) assert.equal(authoritativeSavedCandidates({...receipt,candidates:[{...candidate,coverage_mode:mode,coverage_match:match}]},query).rows[0].coverageMatch,match);
 for(const bad of [{...receipt,service_zip:"36118"},{...receipt,category_id:18},{...receipt,preference:"Shop / drop-off"},{...receipt,coverage_availability_verified:true},{...receipt,unknown_radius_count:-1},{...receipt,unknown_radius_count:null},{...receipt,candidates:[{...candidate,coverage_mode:"ZIP_ONLY",coverage_match:"LOCAL_RADIUS"}]},{...receipt,candidates:[{...candidate,coverage_mode:"LEGACY",coverage_match:"PRIMARY_ZIP"}]},{...receipt,candidates:[{...candidate,coverage_match:"UNKNOWN"}]},{...receipt,candidates:[...receipt.candidates,...receipt.candidates]}])assert.equal(authoritativeSavedCandidates(bad,query),null);
 assert.deepEqual(authoritativeSavedCandidates({...receipt,candidates:[]},query),{rows:[],unknownRadiusCount:1});
 assert.equal(authoritativeSavedCandidates({...receipt,candidates:Array.from({length:26},(_,i)=>({...candidate,business_id:i+1}))},query),null);
 assert.equal(savedEligibilityQuery({categoryId:17,exactCategoryResolved:false},"36117",""),null);
 assert.equal(savedEligibilityQuery({categoryId:17},"36x117",""),null);assert.equal(exactServicePostal("36117-1234"),"36117");
});

import {savedRideLocations,matchSavedRideLocations} from "../src/components/requests/new-request/savedRideLocations.mjs";
test("rideshare suggestions use only valid account-saved identity receipt and discard coordinates",()=>{
 const location=(id,kind,label,extra={})=>({id,kind,label,address_line1:"100 Test Street",address_line2:"Suite 3",city:"Example",state:"AL",postal_code:"00501",country:"US",latitude:11,longitude:20,...extra});
 const home=location(1,"HOME","Home"),work=location(2,"WORK","Office"),ymca=location(3,"SAVED","YMCA"),profile={source:"IDENTITY",homeLocation:home,defaultServiceLocation:home,savedLocations:[home,work,ymca,location(4,"SAVED","Incomplete",{postal_code:""}),location(5,"SAVED","Foreign",{country:"CA"}),location(6,"OTHER","Wrong kind"),location(7,"SAVED","Bad street",{address_line1:""})]};
 const rows=savedRideLocations(profile);assert.deepEqual(rows.map(row=>row.id),[1,2,3]);assert.equal(rows[0].address,"100 Test Street, Suite 3, Example, AL 00501");assert.equal(rows[0].zip,"00501");assert.equal("latitude" in rows[0],false);assert.deepEqual(matchSavedRideLocations(profile,"ymc").map(row=>row.id),[3]);assert.deepEqual(matchSavedRideLocations(profile,"work").map(row=>row.id),[2]);assert.deepEqual(matchSavedRideLocations(profile,"").map(row=>row.id),[1,2]);assert.deepEqual(matchSavedRideLocations(profile,"Unsaved YMCA branch"),[]);assert.deepEqual(savedRideLocations({...profile,source:"LEGACY"}),[]);assert.deepEqual(savedRideLocations(null),[]);
});
test("ride address suggestions reuse session-scoped loaded receipt, no extra place lookup or automatic data write",()=>{
 const panel=read("src/components/requests/new-request/MarketplaceSearchPanel.jsx"),draft=read("src/components/requests/new-request/RidePlanningDraft.jsx"),field=read("src/components/requests/new-request/SavedRideAddressField.jsx");
 assert.doesNotMatch(panel,/<RidePlanningDraft[^>]*savedProviders=/);
 assert.match(panel,/savedLocationProfile=\{currentSession\(\)&&locationStatus==="ready"\?locationProfile:null\}/);
 assert.match(draft,/getToken\(\)!==session.current/);assert.match(draft,/setValues\(empty\)/);assert.match(draft,/window.addEventListener\("storage",invalidate\)/);
 assert.match(field,/onClick=\{\(\)=>\{setSelected\(row\);onChange\(row.address\);\}\}/);assert.match(field,/No matching saved address/);
 for(const source of [draft,field])assert.doesNotMatch(source,/api\.(?:get|post|patch)|fetch\(|localStorage|geolocation|PlaceSearchField/);
});

import {EMPTY_REVIEWED_ADDRESS,reviewedAddressDraft,sameReviewedAddress,findOwnedReviewedDuplicate,verifiedReviewedSave,mergeSameSessionSavedLocations} from "../src/components/requests/new-request/reviewedSavedAddressModel.mjs";
test("reviewed saved address requires separate full fields and exact private SAVED payload",()=>{
 const base={...EMPTY_REVIEWED_ADDRESS,label:"Gym",street:"101 Fictional Main St",unit:"Suite 2",city:"Example",state:"al",zip:"00501"};
 for(const fields of [{...base,label:""},{...base,street:""},{...base,city:""},{...base,state:"ZZ"},{...base,zip:"00501-1234"},{...base,street:"one\nother"},{...base,label:"a".repeat(81)}])assert.equal(reviewedAddressDraft(fields).valid,false);
 const result=reviewedAddressDraft({...base,reuse_existing:false,kind:"HOME",latitude:22,country:"CA",is_default_service:true});
 assert.deepEqual(result.payload,{reuse_existing:true,kind:"SAVED",label:"Gym",address_line1:"101 Fictional Main St",address_line2:"Suite 2",city:"Example",state:"AL",postal_code:"00501",country:"US",is_default_service:false});
 assert.equal(reviewedAddressDraft({label:"YMCA",street:"",unit:"",city:"",state:"",zip:""}).valid,false);
});
test("reviewed address exact owned duplicate never relabels Home/Work, no fuzzy unit/ZIP merge",()=>{
 const p=reviewedAddressDraft({label:"Gym",street:"101 Fictional Main St",unit:"Suite 2",city:"Example",state:"AL",zip:"00501"}).payload;
 const home={id:3,kind:"HOME",label:"Home existing",address_line1:"101  fictional Main St",address_line2:"suite 2",city:"EXAMPLE",state:"al",postal_code:"00501",country:"us",is_default_service:true,latitude:22,longitude:33};
 assert(sameReviewedAddress(home,p));assert(!sameReviewedAddress({...home,address_line2:"Suite 3"},p));assert(!sameReviewedAddress({...home,postal_code:"00501-1234"},p));
 const own={source:"IDENTITY",homeLocation:home,savedLocations:[]};
 const duplicate=findOwnedReviewedDuplicate(own,p);assert.equal(duplicate.id,3);assert.equal(duplicate.label,"Home existing");assert.equal(duplicate.is_default_service,true);assert.equal("latitude" in duplicate,false);
 assert.equal(findOwnedReviewedDuplicate({...own,source:"LEGACY"},p),null);
 const saved=verifiedReviewedSave({status:200,data:home},p);assert.equal(saved.created,false);assert.equal(saved.row.label,"Home existing");
 const newRow={...p,id:4};delete newRow.reuse_existing;
 assert.equal(verifiedReviewedSave({status:201,data:newRow},p).created,true);
 for(const bad of [{status:201,data:home},{status:201,data:{...newRow,label:"Other"}},{status:201,data:{...newRow,latitude:22}},{status:200,data:{...home,address_line2:"Suite 3"}},{status:202,data:newRow}])assert.equal(verifiedReviewedSave(bad,p),null);
 const overlay=mergeSameSessionSavedLocations(null,[verifiedReviewedSave({status:201,data:newRow},p).row]);assert.equal(savedRideLocations(overlay)[0].label,"Gym");assert.equal(mergeSameSessionSavedLocations(null,[]),null);
});
test("private address write is isolated, explicit, scoped, and does not submit a ride",()=>{
 const review=read("src/components/requests/new-request/ReviewedSavedAddress.jsx"),draft=read("src/components/requests/new-request/RidePlanningDraft.jsx"),field=read("src/components/requests/new-request/SavedRideAddressField.jsx");
 for(const text of ['SAVE_PATH="/identity/locations/save-reviewed/"','!confirmed||held||lock.current','client.post(SAVE_PATH,review.payload','verifiedReviewedSave(result,review.payload)','readSession()===session.current','controller.current?.abort()','onUncertain?.()'])assert.ok(review.includes(text),text);
 assert.match(review,/No automatic retry/);assert.doesNotMatch(review,/localStorage|sessionStorage|geolocation|PlaceSearchField|fetch\(/);
 assert.match(draft,/if\(saveReviewOpen\|\|saveReviewBusy\)return/);assert.match(draft,/if\(receipt.server\)clearCustomerRequestProfileCache\(\)/);assert.match(draft,/setSavedOverlay\(\[\]\)/);
 assert.match(field,/Save this address/);assert.match(field,/saveBlocked/);assert.match(field,/\/profile\?panel=location/);assert.match(read("src/App.jsx"),/path="\/profile"/);assert.match(read("src/pages/IdentitySettings.jsx"),/get\("panel"\)==="location"/);
});

import {conciergeClarifyingPrompt,conciergeCarCareIntent} from "../src/components/requests/new-request/conciergeServiceRegistry.mjs";
import {ownedServiceLocations} from "../src/components/requests/new-request/ownedServiceLocations.mjs";
test("natural car wash and detailing requests clarify only exact verified leaves",()=>{
 const expected=["automotive-transportation--detailing--exterior-wash-and-wax","automotive-transportation--detailing--full-interior-detail","automotive-transportation--detailing--interior-shampoo"];
 for(const text of ["wash my car","get my car cleaned","clean my car","I need my car cleaned","car wash","clean my truck","I need my vehicle washed"]){
  assert.equal(conciergeCarCareIntent(text),"WASH");
  const matches=searchVerifiedConciergeLeaves(text,knownIndex);
  assert.deepEqual(matches.map(row=>row.key).sort(),expected);
  assert(matches.every(row=>row.explicit===false));
  assert.match(conciergeClarifyingPrompt(text),/plain wash-only service is not verified/);
 }
 const only={leaves:knownIndex.leaves.filter(row=>row.key===expected[0])};
 assert.equal(searchVerifiedConciergeLeaves("car wash",only)[0].explicit,false);
 assert.deepEqual(searchVerifiedConciergeLeaves("car wash",{leaves:[]}),[]);
 assert.deepEqual(searchVerifiedConciergeLeaves("car wash",{leaves:[only.leaves[0],{...only.leaves[0],id:9999}]}),[]);
 for(const q of ["get my car detailed","I need to detail my car"])assert.equal(searchVerifiedConciergeLeaves(q,knownIndex).length,4);
 assert.equal(searchVerifiedConciergeLeaves("Full interior detail",knownIndex)[0].explicit,true);
 assert.deepEqual(searchVerifiedConciergeLeaves("I need a ride to work",knownIndex),[]);
 for(const text of ["AC not working","AC won't work","AC is broken","air conditioner stopped working"]){
  assert.equal(searchVerifiedConciergeLeaves(text,knownIndex)[0].key,"home-property-services--hvac--ac-not-cooling");
 }
 assert.deepEqual(searchVerifiedConciergeLeaves("install new AC",knownIndex),[]);
 assert.deepEqual(searchVerifiedConciergeLeaves("book me a mystery",knownIndex),[]);
 assert(!conciergeQuestions(searchVerifiedConciergeLeaves("AC blowing warm air since yesterday",knownIndex)[0],"AC blowing warm air since yesterday").some(q=>["symptom","onset"].includes(q.id)));
});
test("general service shortcuts are exact complete own saved addresses, not guessed default or stale legacy",()=>{
 const row=(id,kind,label,extra={})=>({id,kind,label,address_line1:id+" Fictional St",address_line2:"",city:"Example",state:"AL",postal_code:"00501",country:"US",latitude:20,longitude:10,...extra});
 const home=row(1,"HOME","Personal home"),work=row(2,"WORK","Office"),gym=row(3,"SAVED","Gym");
 const result=ownedServiceLocations({source:"IDENTITY",homeLocation:home,defaultServiceLocation:gym,savedLocations:[home,work,gym,row(4,"SAVED","Duplicate",{address_line1:" 3 fictional st "}),row(5,"SAVED","Missing ZIP",{postal_code:""}),row(6,"SAVED","Wrong state",{state:"ZZ"}),row(7,"SAVED","International",{country:"CA"}),row(8,"OTHER","Not account place")]});
 assert.deepEqual(result.map(row=>[row.id,row.label]),[[1,"Home"],[2,"Work"],[3,"Gym"]]);assert.equal(result[2].postal_code,"00501");assert.equal("latitude" in result[0],false);
 assert.deepEqual(ownedServiceLocations({source:"LEGACY",homeLocation:home}),[]);
 assert.deepEqual(ownedServiceLocations({source:"IDENTITY",defaultServiceLocation:gym}).map(row=>row.label),["Gym"]);
});

test("detailing asks mobile versus shop first and only explicit mobile may reach verified on-site routing",()=>{
 for(const service of searchVerifiedConciergeLeaves("clean my car",knownIndex)){
  const first=conciergeQuestions(service)[0];assert.equal(first.id,"detailLocation");
  assert.deepEqual(first.choices,["Mobile / at my location","Shop / drop-off","Not sure"]);
  for(const answer of ["Shop / drop-off","Not sure","", "unrecognized"])assert.equal(conciergeRouteDecision(service,[{id:"detailLocation",answer}]).canSubmit,false);
  assert.equal(conciergeRouteDecision(service,[]).canSubmit,false);
  const answers=[{id:"detailLocation",answer:"Mobile / at my location"}];
  assert.equal(conciergeRouteDecision(service,answers).canSubmit,true);
  assert.equal(conciergeFulfillmentPreference(service,answers),"Mobile / at my location");
 }
});

// Keep the full phrase matrix in the existing automatic prebuild suite.
import "./check-concierge-common-phrases.mjs";
