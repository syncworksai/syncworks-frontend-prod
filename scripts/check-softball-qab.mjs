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
