import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeAtBat,scoreBook} from '../src/games/softballQab.mjs';
const hr={result:'Home run',runs:2};
test('last homer, ample allowance, walk-off and exhausted allowance',()=>{
  for(const [remaining,walkOff,grade] of [[1,false,'C'],[10,false,'B'],[1,true,'A'],[0,true,'F']]){
    assert.equal(gradeAtBat({...hr,remaining,walkOff}).grade,grade);
  }
  assert.equal(gradeAtBat({...hr,remaining:1,runs:4}).points,5);
});
test('out values and negative penalties count once per appearance',()=>{
  const book=scoreBook(['Hard-hit out','Strikeout','Double play','Triple play'].map(result=>({result})),1);
  assert.deepEqual(book.rows.map(x=>x.points),[2,1,-1,-2]);
  assert.equal(book.average,0);
  assert.equal(scoreBook([],1).average,null);
});
test('undo and corrections recalculate the team limit across different hitters',()=>{
  const plays=[{...hr,batter:1},{...hr,batter:2}];
  assert.deepEqual(scoreBook(plays,2).rows.map(x=>x.grade),['B','C']);
  assert.equal(scoreBook(plays.slice(0,1),2).remaining,1);
  assert.equal(scoreBook(plays.slice(1),2).rows[0].grade,'B');
  assert.deepEqual(scoreBook(plays,1).rows.map(x=>x.points),[3,1]);
  assert.throws(()=>scoreBook([{...hr,runs:0}],1));
});

import {practiceLine,exhibitionLine,sprayChart} from '../src/games/softballStats.mjs';
import {newMatch,resolvePitch} from '../src/games/softballMatch.mjs';

test('practice stats handle sac flies, walks, over-limit outs and undo',()=>{
  const plays=[hr,hr,{result:'Walk'},{result:'Sac fly'},{result:'Single'}];
  const line=limit=>practiceLine(scoreBook(plays,limit).rows);
  assert.deepEqual(line(1),{pa:5,ab:3,h:2,tb:5,hr:1,avg:'.667',obp:'.600',slg:'1.667',ops:'2.267'});
  assert.equal(line(2).hr,2);
  assert.equal(practiceLine([]).ops,'—');
  assert.equal(practiceLine([{result:'Walk'}]).obp,'1.000');
  assert.equal(practiceLine(scoreBook(plays.slice(0,1),1).rows).hr,1);
});

test('fair contact stays on its batting side across inning changes',()=>{
  const game=newMatch();
  for(const angle of [-25,0,25])resolvePitch(game,{feet:340,angle,homer:true});
  resolvePitch(game,{feet:150,angle:60,foul:true});
  for(let i=0;i<3;i++)resolvePitch(game,{feet:42,angle:0});
  assert.equal(game.side,1);
  assert.equal(exhibitionLine(game,0).ops,'2.500');
  assert.equal(exhibitionLine(game,1).avg,'—');
  assert.match(sprayChart(game.contacts[0]),/Left 1, center 4, right 1/);
  assert.equal(newMatch().contacts[0].length,0);
});
