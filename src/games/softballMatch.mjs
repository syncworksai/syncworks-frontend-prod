import {hit} from './softball.mjs';

// Local exhibition rules. Distances use feet and positive Z points toward the backstop.
export const positions=[[-57,-49],[-24,-77],[24,-77],[57,-49],[-149,-162],[-56,-220],[56,-220],[149,-162]];
export const bags=[[46,-46],[0,-92],[-46,-46],[0,0]];

export function newMatch(){
  return {inning:1,side:0,outs:0,balls:1,strikes:1,grace:true,bases:[null,null,null],
    score:[0,0],lines:[[0,0,0],[0,0,0]],order:[0,0],done:false};
}

export function flightPlay(shot){
  if(!shot.feet)return {label:shot.label,advance:0};
  if(shot.foul)return {label:'Foul',advance:0};
  if(shot.homer)return {label:'Home run',advance:4};
  const rad=shot.angle*Math.PI/180;
  const target=[Math.sin(rad)*shot.feet,-Math.cos(rad)*shot.feet];
  const distances=positions.map(([x,z])=>Math.hypot(x-target[0],z-target[1]));
  const nearest=Math.min(...distances);
  const fielder=distances.indexOf(nearest);
  const caught=nearest<Math.min(47,14+shot.feet*.13);
  const advance=caught||shot.feet<62?0:shot.feet>278&&nearest>82?3:shot.feet>241||nearest>85?2:1;
  return {fielder,target,advance,label:['Out','Single','Double','Triple'][advance]};
}

function nextBatter(m){
  m.order[m.side]=(m.order[m.side]+1)%10;
  m.balls=1;m.strikes=1;m.grace=true;
}

// Resolve exactly once per pitch. No animation or replay can mutate a game.
export function resolvePitch(m,shot){
  if(m.done)return 'Final';
  const play=flightPlay(shot);
  let label=play.label;
  const side=m.side;
  const before=m.score[side];
  if(shot.label==='Ball'){
    if(++m.balls<4)return 'Ball';
    label='Walk';
    let runner=m.order[side];
    for(let i=0;i<3&&runner!==null;i++)[runner,m.bases[i]]=[m.bases[i],runner];
    if(runner!==null)m.score[side]++;
  }else if(!shot.feet||shot.foul){
    if(m.strikes<2){
      m.strikes++;
      return shot.foul?'Foul strike':shot.label==='Taken'?'Called strike':shot.label+' · Strike';
    }
    if(shot.foul&&m.grace){m.grace=false;return 'Courtesy foul';}
    label=shot.foul?'Foul out':'Strikeout';
    m.outs++;
  }else if(!play.advance){
    m.outs++;
  }else{
    const moved=[...Array(play.advance-1).fill(null),m.order[side],...m.bases];
    m.bases=moved.slice(0,3);
    m.score[side]+=moved.slice(3).filter(id=>id!==null).length;
    if(side===1&&m.inning===3&&play.advance!==4)m.score[1]=Math.min(m.score[1],m.score[0]+1);
  }
  const runs=m.score[side]-before;
  m.lines[side][m.inning-1]+=runs;
  nextBatter(m);
  if(m.inning===3&&(side===1 ? m.score[1]>m.score[0]||m.outs===3 : m.outs===3&&m.score[1]>m.score[0])){
    m.done=true;
  }else if(m.outs===3){
    m.outs=0;m.bases.fill(null);m.side=1-side;
    if(!m.side)m.inning++;
  }
  return label+(runs?' · +'+runs:'');
}

// A plate location outside the zone can draw a chase. Changing height changes timing.
export function cpuShot(location,arc,random=Math.random){
  const wide=Math.abs(location)>1;
  if(random()<(wide?.61:.09))return {feet:0,label:wide?'Ball':'Taken'};
  const style=['Contact','Power','Cut'][Math.floor(random()*3)];
  const aim=Math.floor(random()*3)-1;
  const error=(random()-.5)*.46+arc*.042+Math.sign(location)*(wide?.059:.014);
  return hit(error,aim,style,location);
}
