import {hit} from './softball.mjs';

// Local exhibition rules. Distances use feet and positive Z points toward the backstop.
export const positions=[[-57,-49],[-24,-77],[24,-77],[57,-49],[-149,-162],[-56,-220],[56,-220],[149,-162]];
export const bags=[[46,-46],[0,-92],[-46,-46],[0,0]];

function lineup(){
  return Array.from({length:10},()=>({ab:0,r:0,h:0,rbi:0,bb:0,k:0}));
}

export function lineScore(game,side){
  return game.lines[side].map((runs,index)=>{
    const half=index*2+side;
    const current=(game.inning-1)*2+game.side;
    if(half<=current)return runs;
    return game.done?'X':'–';
  });
}

export function newMatch(){
  return {inning:1,side:0,lastPitch:null,outs:0,balls:1,strikes:1,grace:true,bases:[null,null,null],
    contacts:[[],[]],batting:[lineup(),lineup()],score:[0,0],lines:[[0,0,0],[0,0,0]],order:[0,0],done:false};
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
  if(side===0)m.lastPitch=shot.pitchRead??null;
  const rows=m.batting[side];
  const batter=rows[m.order[side]];
  let scorers=[];
  if(shot.label==='Ball'){
    if(++m.balls<4)return 'Ball';
    label='Walk';
    let runner=m.order[side];
    for(let i=0;i<3&&runner!==null;i++)[runner,m.bases[i]]=[m.bases[i],runner];
    if(runner!==null)scorers.push(runner);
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
    // Third base crosses first. Non-HR walk-offs end at the winning run.
    scorers=moved.slice(3).filter(id=>id!==null).reverse();
    if(side===1&&m.inning===3&&play.advance!==4){
      scorers=scorers.slice(0,m.score[0]-m.score[1]+1);
    }
  }
  // Only completed appearances reach this point. Keep one ledger for runs and RBI.
  if(label==='Walk')batter.bb++;
  else batter.ab++;
  if(label==='Strikeout')batter.k++;
  if(play.advance)batter.h++;
  if(shot.feet && !shot.foul) {
    m.contacts[side].push({feet:shot.feet,angle:shot.angle,advance:play.advance});
  }
  const runs=scorers.length;
  for(const id of scorers)rows[id].r++;
  batter.rbi+=runs;
  m.score[side]+=runs;
  m.lines[side][m.inning-1]+=runs;
  nextBatter(m);
  if(m.inning===3&&(side===1 ? m.score[1]>m.score[0]||m.outs===3 : m.outs===3&&m.score[1]>m.score[0])){
    m.done=true;
  }else if(m.outs===3){
    m.outs=0;m.bases.fill(null);m.side=1-side;
    m.lastPitch=null;
    if(!m.side)m.inning++;
  }
  return label+(runs?' · +'+runs:'');
}

// Only resolved pitches build familiarity. Changing lane or arc breaks the streak.
export function pitchMemory(game,location,arc){
  const last=game?.lastPitch;
  const reads=last?.location===location&&last.arc===arc?Math.min(2,last.reads+1):0;
  return {location,arc,reads};
}

export function cpuShot(location,arc,random=Math.random,game=null){
  const pitchRead=pitchMemory(game,location,arc);
  const {reads}=pitchRead;
  const wide=Math.abs(location)>1;
  const take=wide ? .61+.055*reads : .09-.015*reads;
  if(random()<take)return {feet:0,label:wide?'Ball':'Taken',pitchRead};
  const swingStyle=['Contact','Power','Cut'][Math.floor(random()*3)];
  const aim=Math.floor(random()*3)-1;
  const error=(random()-.5)*(.66-.05*reads)+arc*.042+Math.sign(location)*(wide?.059:.014);
  return {...hit(error,aim,swingStyle,location),pitchRead,swingStyle};
}
