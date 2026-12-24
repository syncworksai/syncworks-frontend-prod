import test from 'node:test';
import assert from 'node:assert/strict';
import {hit,standings} from '../src/games/softball.mjs';

test('all swing styles clear center on perfect timing',()=>{
  for(const style of ['Contact','Power','Cut']){
    const shot=hit(0,0,style,0);
    assert.equal(shot.homer,true);
    assert.equal(shot.timing,'Perfect');
  }
});
test('power trades timing forgiveness for carry',()=>{
  assert.ok(hit(0,0,'Power',0).feet>hit(0,0,'Cut',0).feet);
  assert.equal(hit(.17,0,'Power',0).feet,0);
  assert.ok(hit(.17,0,'Contact',0).feet>0);
  assert.equal(hit(-.31,0,'Contact',0).label,'Too early');
});
test('opposite field rewards an outside pitch, late slices can go foul',()=>{
  assert.ok(hit(0,1,'Cut',1).feet>hit(0,-1,'Cut',1).feet);
  const foul=hit(.055,1,'Power',1);
  assert.ok(foul.feet>300 && foul.foul && !foul.homer);
});
test('team ranking uses home runs, best fair hit and total distance in order',()=>{
  const teams=[{hr:1,best:390,total:750},{hr:1,best:400,total:600},{hr:2,best:330,total:660},{hr:1,best:400,total:680}];
  assert.deepEqual(standings(teams),[teams[2],teams[3],teams[1],teams[0]]);
});

import { profile } from '../src/games/softballPlayer.mjs';
test('left-handed player settings survive a local profile round trip',()=>{
  const p={name:'Ace',number:'00',hand:'Left',build:'Power',tone:0,kit:'Violet',bat:'Ice',beard:true};
  assert.deepEqual(profile(JSON.parse(JSON.stringify(p))),p);
});
test('invalid or missing player preferences fall back to playable defaults',()=>{
  assert.deepEqual(profile({name:' ',number:'X',tone:-1,kit:'constructor',bat:42}),profile());
});

import { ballPosition, visibleRadius } from '../src/games/softballFlight.mjs';
test('2D and 3D share the plate, flight path and landing distance',()=>{
  for(const location of [-1,0,1]){
    const pitched=ballPosition({phase:'pitch',p:1,location});
    const shot={phase:'flight',location,result:hit(0,location,'Power',location)};
    assert.deepEqual(ballPosition({...shot,t:0}).map(n=>n||0),pitched);
    const [x,y,z]=ballPosition({...shot,t:1});
    assert.equal(y,0);
    assert.ok(Math.abs(Math.hypot(x,z)-shot.result.feet)<.001);
  }
  assert.equal(ballPosition({phase:'flight',result:{feet:0}}),null);
});
test('ball remains readable in flight without growing with distance from home',()=>{
  assert.equal(visibleRadius(11),.16);
  assert.ok(visibleRadius(50)<.5);
  assert.equal(visibleRadius(410),.55);
});
