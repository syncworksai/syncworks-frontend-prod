// Men's slow pitch trial rubric. One result per completed plate appearance.
export const results=['Single','Double','Triple','Home run','Walk','Sac fly','Hard-hit out','Routine out','Strikeout','Double play','Triple play'];
const grades={5:'A',4:'B',3:'C',2:'D',1:'F','-1':'F','-2':'F'};
export function gradeAtBat({result,remaining,runs,walkOff=false}){
  function score(points,reason){return {points,grade:grades[points],reason};}
  if(!results.includes(result))throw Error('Unknown result');
  if(result==='Triple play')return score(-2,'Two extra outs');
  if(result==='Double play')return score(-1,'One extra out');
  if(result==='Strikeout'||result==='Routine out')return score(1,'Unproductive out');
  if(result==='Hard-hit out')return score(2,'Hard contact despite the out');
  if(result==='Home run'){
    if(!Number.isInteger(remaining)||remaining<0||!Number.isInteger(runs)||runs<1||runs>4)throw Error('Invalid home run context');
    if(!remaining)return score(1,'Over the limit · automatic out in this demo');
    if(walkOff||runs===4)return score(5,walkOff?'Game winner':'All four runs scored');
    if(remaining===1&&runs<=2)return score(3,'Used the final available homer for fewer than three runs');
    return score(runs>=3?5:4,'Legal homer with '+runs+' runs');
  }
  if(result==='Sac fly')return score(3,'Traded an out for a run');
  if(result==='Walk'||result==='Single')return score(4,'Reached safely');
  return score(5,'Extra-base hit');
}

export function scoreBook(plays,limit){
  let remaining=limit,total=0;
  const rows=plays.map(play=>{
    const grade=gradeAtBat({...play,remaining});
    if(play.result==='Home run'&&remaining>0)remaining--;
    total+=grade.points;
    return {...play,...grade};
  });
  return {rows,remaining,total,average:rows.length?total/rows.length:null};
}
