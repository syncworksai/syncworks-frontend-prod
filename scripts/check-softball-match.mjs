import test from 'node:test';
import assert from 'node:assert/strict';
import {newMatch,resolvePitch,flightPlay,cpuShot} from '../src/games/softballMatch.mjs';
import {battingIndex,overall} from '../src/games/softballRating.mjs';
const out={feet:42,angle:0},hit={feet:136,angle:0};
const hr={homer:true,feet:350,angle:5},ball={feet:0,label:'Ball'};
const repeat=(m,n,play=out)=>{for(let i=0;i<n;i++)resolvePitch(m,play);};
test('three scoreless innings end tied and final state stays immutable',()=>{
  const m=newMatch();
  repeat(m,17);assert.equal(m.done,false);
  resolvePitch(m,out);assert.equal(m.done,true);
  const copy=structuredClone(m);resolvePitch(m,hr);
  assert.deepEqual(m,copy);
});
test('forced walks, grand slam and runner zero',()=>{
  const m=newMatch();
  repeat(m,3,hit);assert.deepEqual(m.bases,[2,1,0]);
  repeat(m,3,ball);assert.deepEqual(m.score,[1,0]);
  resolvePitch(m,hr);assert.deepEqual(m.score,[5,0]);
  assert.deepEqual(m.bases,[null,null,null]);
});
test('walk does not force a runner on second with first empty',()=>{
  const m=newMatch();m.bases[1]=9;repeat(m,3,ball);
  assert.deepEqual(m.bases,[0,9,null]);
});
test('one courtesy foul then foul out, taken strike and strikeout',()=>{
  const m=newMatch();repeat(m,3,{foul:true,feet:180});
  assert.equal(m.outs,1);repeat(m,2,{feet:0,label:'Taken'});
  assert.equal(m.outs,2);assert.equal(m.order[0],2);
});
test('third out clears bases and batting order carries across innings',()=>{
  const m=newMatch();repeat(m,1,hit);repeat(m,3);
  assert.equal(m.side,1);assert.deepEqual(m.bases,[null,null,null]);
  repeat(m,3);assert.equal(m.inning,2);assert.deepEqual(m.order,[4,3]);
});
test('home lead skips bottom third only after third out',()=>{
  const m=newMatch();repeat(m,3);resolvePitch(m,hr);repeat(m,11);
  assert.equal(m.done,false);assert.equal(m.inning,3);resolvePitch(m,out);
  assert.equal(m.done,true);assert.deepEqual(m.score,[0,1]);
});
test('home run walk-off scores all runners and visitor can win',()=>{
  const home=newMatch();repeat(home,15);repeat(home,3,hit);resolvePitch(home,hr);
  assert.deepEqual(home.score,[0,4]);assert.equal(home.done,true);
  const away=newMatch();resolvePitch(away,hr);repeat(away,18);
  assert.deepEqual(away.score,[1,0]);assert.equal(away.done,true);
});
test('placement, defense and CPU take',()=>{
  assert.equal(flightPlay({feet:220,angle:15}).label,'Out');
  assert.equal(flightPlay({feet:260,angle:0}).label,'Double');
  assert.equal(flightPlay({feet:295,angle:0}).label,'Triple');
  assert.equal(cpuShot(1.85,1,()=>0).label,'Ball');
});
const events=Array.from({length:60},(_,i)=>({id:'e'+i,source:'scorebook',playerId:'demo',cohort:'D',verified:true,final:true,result:i%2?'1B':'OUT'}));
test('no rating from insufficient, unverified, other or simulated data',()=>{
  const invalid=[{source:'game'},{verified:false},{voided:true},{final:false},{playerId:'other'},{cohort:'C'}];
  const excluded=invalid.flatMap(change=>events.map(e=>({...e,...change})));
  const r=battingIndex([...events.slice(0,9),...excluded],'demo','D');
  assert.deepEqual(r,{pa:9,rating:null,status:'Unrated'});
});
test('sample limits, identity checks and power contribution',()=>{
  assert.equal(battingIndex(events.slice(0,12),'demo','D').status,'Provisional');
  const r=battingIndex(events,'demo','D');
  assert.equal(r.status,'Established');assert.equal(r.hits,30);
  assert.ok(battingIndex(events.map(e=>({...e,result:e.result==='1B'?'HR':e.result})),'demo','D').rating>r.rating);
  assert.throws(()=>battingIndex([...events,events[0]],'demo','D'));
});
test('overall waits for comparable, established skill evidence',()=>{
  const skill=rating=>({rating,status:'Established',cohort:'D'});
  const demo={batting:skill(80),fielding:skill(72),arm:skill(65),running:skill(70)};
  assert.equal(overall(demo),75);
  assert.equal(overall({...demo,arm:null}),null);
  assert.equal(overall({...demo,running:{...demo.running,cohort:'A'}}),null);
  assert.equal(overall({...demo,fielding:{...demo.fielding,status:'Provisional'}}),null);
});
