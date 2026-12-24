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

test('only resolved defensive pitches build a bounded read, reset by lane, arc or side',()=>{
  const m=newMatch();
  const offer=(loc=0,arc=0)=>cpuShot(loc,arc,()=>.5,m);
  const first=offer();
  assert.equal(first.swingStyle,'Power');
  assert.equal(first.pitchRead.reads,0);
  assert.equal(m.lastPitch,null);
  resolvePitch(m,first);
  assert.equal(offer().pitchRead.reads,1);
  assert.equal(offer(1).pitchRead.reads,0);
  assert.equal(offer(0,-1).pitchRead.reads,0);
  for(let i=0;i<4;i++)resolvePitch(m,offer());
  assert.equal(m.lastPitch.reads,2);
  for(let i=0;i<6;i++){
    const take=cpuShot(0,0,()=>.05,m);
    assert.equal(take.swingStyle,undefined);
    resolvePitch(m,take);
  }
  assert.equal(m.side,1);
  assert.equal(m.lastPitch,null);
  assert.equal(newMatch().lastPitch,null);
});

test('CPU recognizes a repeated wide pitch without swinging at ball four',()=>{
  const m=newMatch();
  const wide=()=>cpuShot(1.85,0,()=>.65,m);
  assert.ok(wide().swingStyle);
  resolvePitch(m,cpuShot(1.85,0,()=>0,m));
  assert.equal(resolvePitch(m,wide()),'Ball');
  assert.equal(wide().swingStyle,undefined);
  assert.equal(resolvePitch(m,wide()),'Walk');
  assert.equal(m.batting[0][0].bb,1);
});

test('rotating lanes beats each repeated strike location across three arcs',()=>{
  function average(lane,arc){
    let seed=42,runs=0;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<1000;i++){
      const m=newMatch();
      for(let n=1;!m.side&&n<=500;n++)resolvePitch(m,cpuShot(lane??(n%3-1),arc,random,m));
      assert.equal(m.side,1);
      runs+=m.score[0];
    }
    return runs/1000;
  }
  for(const arc of [-1,0,1]){
    const mixed=average(null,arc);
    for(const lane of [-1,0,1]){
      const fixed=average(lane,arc);
      assert.ok(fixed>mixed && fixed<4,JSON.stringify({arc,lane,mixed,fixed}));
    }
  }
});

import {ballPosition,mound,pitchingHand,releaseTime} from '../src/games/softballFlight.mjs';
test('underhand delivery tracks the throwing hand until release and preserves plate timing',()=>{
  for(const arc of [-1,0,1])for(const location of [-1,0,1,1.85]){
    const pitch=p=>ballPosition({phase:'pitch',p,arc,location});
    for(let i=0;i<=20;i++){
      const p=releaseTime*(i/20);
      const [x,y,z]=pitchingHand(p);
      assert.deepEqual(pitch(p),[mound[0]-x,y,mound[2]-z]);
    }
    const release=pitch(releaseTime);
    const next=pitch(releaseTime+1e-6);
    assert.ok(next[2]>release[2]&&next[1]>release[1]);
    assert.ok(next.every((value,i)=>Math.abs(value-release[i])<.001));
    assert.deepEqual(pitch(1),[location,3,0]);
  }
});
