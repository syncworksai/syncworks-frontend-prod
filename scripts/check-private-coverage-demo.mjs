import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {freshCoverage,addCoverage,coverageReady,sampleMatch} from "../src/pages/privateCoverageDemoModel.mjs";
import {CENSUS_PLACES_SOURCE,CENSUS_PLACE_STATE_CODES,searchCensusPlaces,getCensusPlace} from "../src/components/private/censusPlaces2026.mjs";
import {privatePreviewTab} from "../src/pages/onboardingLabModel.mjs";
test("default combined, explicit consent and exact service",()=>{const s=freshCoverage();assert.equal(s.mode,"COMBINED");assert.equal(coverageReady(s),false);assert.equal(sampleMatch(s,"36117","HVAC").status,"HELD");s.consent=true;assert.equal(sampleMatch(s,"36117","HVAC").status,"MATCH");assert.equal(sampleMatch(s,"36116","HVAC").reason,"Within sample centroid radius.");assert.equal(sampleMatch(s,"36066","HVAC").reason,"Explicit additional ZIP (sample).");assert.equal(sampleMatch(s,"36066","Plumbing").status,"NO_MATCH");assert.equal(sampleMatch(s,"99999","HVAC").status,"HELD")});
test("ZIP only empty holds and primary is not implicit",()=>{const s={...freshCoverage(),mode:"ZIP_ONLY",consent:true};assert.equal(sampleMatch(s,"36117","HVAC").status,"NO_MATCH");assert.equal(sampleMatch({...s,zips:[]},"36066","HVAC").status,"NO_MATCH");assert.equal(sampleMatch(s,"36066","HVAC").status,"MATCH")});
test("postal input unknown, duplicates and unsupported base distance held",()=>{const s={...freshCoverage(),consent:true};assert(addCoverage(s,"zip","99999").error);assert(addCoverage(s,"zip","36066").error);assert.equal(addCoverage(s,"zip","36116").state.consent,false);assert.equal(sampleMatch({...s,base:"30303"},"36116","HVAC").status,"HELD")});
test("official Census place directory preserves canonical duplicate names and explicit planning only",()=>{
 const s={...freshCoverage(),consent:true};
 assert.equal(CENSUS_PLACES_SOURCE.vintage,2026);
 assert.equal(CENSUS_PLACES_SOURCE.rowCount,32363);
 assert.equal(CENSUS_PLACE_STATE_CODES.length,52);
 const all=[];let offset=0;
 for(let n=0;n<20;n++){const page=searchCensusPlaces("Montgomery",{limit:3,offset});assert(page.items.length<=3);all.push(...page.items);if(page.nextOffset==null)break;offset=page.nextOffset;}
 const exact=all.filter(row=>row.name==="Montgomery");assert.equal(exact.length,12);assert.equal(new Set(exact.map(row=>row.geoid)).size,12);assert.deepEqual(exact.map(row=>row.state).sort(),["AL","GA","IL","IN","LA","MI","MN","NY","OH","PA","TX","WV"]);
 const mont=searchCensusPlaces("Mont",{limit:3});assert(mont.total>3);assert(mont.nextOffset!=null);
 const birmingham=searchCensusPlaces("Birmingham, AL",{limit:3}).items[0];assert.equal(birmingham.geoid,"0107000");assert.equal(getCensusPlace("0107000").canonicalName,"Birmingham city");
 assert.equal(searchCensusPlaces("Montgomery, AL",{state:"OH"}).total,0);assert.equal(searchCensusPlaces("Imaginary fictional place").total,0);
 assert(addCoverage(s,"city",{city:"Montgomery",state:"AL"}).error);
 const auburn=searchCensusPlaces("Auburn, AL",{limit:3}).items[0];const next=addCoverage(s,"city",auburn,getCensusPlace).state;assert.equal(next.cities[0].placeId,auburn.geoid);assert(addCoverage(next,"city",auburn,getCensusPlace).error);
 assert.equal(sampleMatch({...next,consent:true},"36830","HVAC").status,"PLANNING_ONLY");
 const multi=addCoverage(addCoverage(next,"city",exact.find(row=>row.state==="AL"),getCensusPlace).state,"city",exact.find(row=>row.state==="OH"),getCensusPlace).state;
 assert.equal(multi.cities.filter(row=>row.city==="Montgomery").length,2);
 const plan=addCoverage(next,"state","GA").state;assert(addCoverage(plan,"state","GA").error);assert.equal(sampleMatch({...plan,consent:true},"30303","HVAC").status,"PLANNING_ONLY");
});
test("founder gated route and no persistence or network in component",()=>{assert.equal(privatePreviewTab("coverage-demo"),"coverage-demo");const src=readFileSync("src/pages/OnboardingLab.jsx","utf8");assert(src.indexOf('if(!allowed)')<src.indexOf('if(preview==="coverage-demo")'));const demo=readFileSync("src/pages/PrivateCoverageDemo.jsx","utf8");assert.doesNotMatch(demo,/fetch\(|localStorage|sessionStorage|api\.|navigator\.geolocation/);const picker=readFileSync("src/pages/PrivateCoverageCityPicker.jsx","utf8");assert.match(picker,/import\("\.\.\/components\/private\/censusPlaces2026\.mjs"\)/);assert.match(picker,/PAGE_SIZE=3/);assert.match(picker,/directory.getCensusPlace\(selected.geoid\)/);assert.doesNotMatch(picker,/fetch\(|localStorage|sessionStorage|api\.|navigator\.geolocation/)});

test("sample radius matches 1..200 and ZIP-only ignores radius",()=>{const s={...freshCoverage(),consent:true};assert(coverageReady({...s,radius:"1"}));assert(coverageReady({...s,radius:"200"}));assert(!coverageReady({...s,radius:"0"}));assert(!coverageReady({...s,radius:"201"}));assert(coverageReady({...s,mode:"ZIP_ONLY",radius:""}))});
