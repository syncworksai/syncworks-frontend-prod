import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {CENSUS_PLACES_SOURCE as source,CENSUS_PLACE_STATE_CODES as states,getCensusPlace,searchCensusPlaces as search} from '../src/components/private/censusPlaces2026.mjs';

test('source provenance, exact Birmingham and all 16 Montgomery prefix results',()=>{
 assert.equal(source.vintage,2026);assert.equal(source.rowCount,32363);assert.equal(source.planningOnly,true);assert.equal(source.coverageVerified,false);assert.equal(states.length,52);assert.ok(states.includes('DC')&&states.includes('PR'));
 const b=getCensusPlace('0107000');assert.deepEqual(b,{geoid:'0107000',state:'AL',name:'Birmingham',canonicalName:'Birmingham city',type:'city',lsad:'25',funcstat:'A'});
 assert.deepEqual(search(' BIRMINGHAM, al ').items,[b]);
 assert.equal(search('Birmingh').total,6);
 const montgomery=search('montgomery',{limit:50});assert.equal(montgomery.total,16);assert.equal(new Set(montgomery.items.map(x=>x.geoid)).size,16);
 assert.deepEqual(montgomery.items.filter(x=>x.name==='Montgomery').map(x=>x.state),['AL','GA','IL','IN','LA','MI','MN','NY','OH','PA','TX','WV']);
 assert.equal(search('Montgomery, AL').items[0].geoid,'0151000');assert.equal(search('Montgomery, AL',{state:'TX'}).total,0);
});

test('bounded paging, exact state, no guess, and normalized accents',()=>{
 const first=search('',{state:'AL',limit:999});assert.equal(first.items.length,50);assert.ok(first.total>500);assert.equal(first.nextOffset,50);
 const second=search('',{state:'AL',offset:first.nextOffset,limit:50});assert.equal(second.items.length,50);assert.ok(!second.items.some(r=>first.items.some(x=>x.geoid===r.geoid)));
 assert.equal(search('',{state:'ZZ'}).total,0);assert.equal(search('Montgomery, ZZ').total,0);assert.equal(search('not a real fixture place qqq').total,0);
 assert.equal(getCensusPlace('107000'),null);assert.equal(getCensusPlace(107000),null);assert.equal(getCensusPlace('9999999'),null);
 const pr=search('Anasco',{state:'PR'});assert.ok(pr.items.some(x=>x.name==='Añasco'&&x.type==='zona urbana'));
 const cd=search('Montgomery Creek',{state:'CA'}).items[0];assert.equal(cd.type,'CDP');assert.equal(cd.canonicalName,'Montgomery Creek CDP');
 const item=search('Montgomery City',{state:'MO'}).items[0];assert.equal(item.name,'Montgomery City');assert.equal(item.canonicalName,'Montgomery City city');assert.ok(Object.isFrozen(item));
});

test('all source rows round-trip with exact canonical projection hash and no duplicate GEOIDs',()=>{
 const rows=[];let offset=0;while(offset!==null){const page=search('',{offset,limit:50});assert.equal(page.total,source.rowCount);assert.ok(page.items.length<=50);rows.push(...page.items);offset=page.nextOffset;}
 assert.equal(rows.length,source.rowCount);assert.equal(new Set(rows.map(r=>r.geoid)).size,source.rowCount);assert.equal(new Set(rows.map(r=>r.state)).size,52);
 for(const row of rows){assert.strictEqual(getCensusPlace(row.geoid),row);assert.match(row.geoid,/^\d{7}$/);assert.ok(row.canonicalName&&row.type&&row.lsad&&row.funcstat);}
 const projected=rows.sort((a,b)=>a.geoid<b.geoid?-1:a.geoid>b.geoid?1:0).map(r=>[r.state,r.geoid,r.canonicalName,r.lsad,r.funcstat].join('|')+'\n').join('');
 assert.equal(createHash('sha256').update(projected).digest('hex'),source.canonicalProjectionSha256);
});
