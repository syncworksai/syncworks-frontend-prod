import test from 'node:test';
import assert from 'node:assert/strict';
import {newMatch,resolvePitch,flightPlay,cpuShot,lineScore} from '../src/games/softballMatch.mjs';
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

test('line score distinguishes upcoming, scoreless and skipped halves',()=>{
  const m=newMatch();
  assert.deepEqual(lineScore(m,0),[0,'–','–']);
  assert.deepEqual(lineScore(m,1),['–','–','–']);
  repeat(m,3);resolvePitch(m,hr);repeat(m,12);
  assert.equal(m.done,true);
  assert.deepEqual(lineScore(m,1),[1,0,'X']);
  const tie=newMatch();
  repeat(tie,18);
  assert.deepEqual(lineScore(tie,1),[0,0,0]);
});
test('walk forces runner zero, excludes at-bat and credits RBI',()=>{
  const m=newMatch();
  repeat(m,3,hit);
  repeat(m,2,ball);
  assert.equal(m.batting[0][3].bb,0);
  resolvePitch(m,ball);
  assert.equal(m.batting[0][0].r,1);
  assert.deepEqual(m.batting[0][3],{ab:0,r:0,h:0,rbi:1,bb:1,k:0});
  resolvePitch(m,hr);
  assert.deepEqual(m.batting[0][4],{ab:1,r:1,h:1,rbi:4,bb:0,k:0});
  assert.equal(m.batting[0].filter(row=>row.r===1).length,5);
});
test('only completed at-bats count, including a courtesy foul out and a strikeout',()=>{
  const m=newMatch();
  repeat(m,2,{feet:170,foul:true});
  assert.equal(m.batting[0][0].ab,0);
  resolvePitch(m,{feet:190,foul:true});
  assert.equal(m.batting[0][0].ab,1);
  assert.equal(m.batting[0][0].k,0);
  repeat(m,2,{feet:0,label:'Taken'});
  assert.equal(m.batting[0][1].k,1);
  assert.equal(m.batting[0][1].ab,1);
  assert.equal(m.batting[1][1].ab,0);
});
test('walk-off double credits only the winning runner, grand slam counts all four',()=>{
  for(const [shot,runs] of [[{feet:260,angle:0},1],[hr,4]]){
    const m=newMatch();
    repeat(m,15);repeat(m,3,hit);resolvePitch(m,shot);
    assert.equal(m.done,true);
    assert.equal(m.batting[1][6].r,1);
    assert.equal(m.batting[1][7].r,runs===4?1:0);
    assert.equal(m.batting[1][9].rbi,runs);
    assert.equal(m.score[1],runs);
  }
});
test('batting stats survive lineup wrap and clear on rematch',()=>{
  const m=newMatch();
  repeat(m,11,hr);
  assert.equal(m.batting[0][0].h,2);
  assert.equal(m.batting[0][0].r,2);
  assert.equal(newMatch().batting[0][0].h,0);
});
test('seeded exhibitions reconcile runs, RBI, inning totals and batting order',()=>{
  let seed=20261224;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<1000;i++){
    const m=newMatch();
    for(let n=0;n<500&&!m.done;n++){
      resolvePitch(m,cpuShot([-1,0,1,1.85][Math.floor(random()*4)],Math.floor(random()*3)-1,random));
    }
    assert.ok(m.done);
    for(const side of [0,1]){
      const total=key=>m.batting[side].reduce((n,row)=>n+row[key],0);
      assert.equal(total('r'),m.score[side]);
      assert.equal(total('rbi'),m.score[side]);
      assert.equal(m.lines[side].reduce((a,b)=>a+b),m.score[side]);
      assert.equal((total('ab')+total('bb'))%10,m.order[side]);
    }
  }
});
