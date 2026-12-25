import {newMatch,resolvePitch,pitchMemory} from './softballMatch.mjs';

// Rebuild from completed plays, never from stored scores, names or animation state.
function restore(raw){
  const {version,plays}=JSON.parse(raw);
  if(version!==1||!Array.isArray(plays)||plays.length>4096)throw Error('Invalid save');
  const game=newMatch();
  for(const play of plays){
    if(!Array.isArray(play)||play.length!==5)throw Error('Invalid play');
    const [feet,angle,ball,lane,arc]=play;
    if(!Number.isInteger(feet)||feet<0||feet>407||!Number.isFinite(angle)||Math.abs(angle)>90||
      typeof ball!=='boolean'||(feet&&ball)||(!feet&&angle!==0))throw Error('Invalid result');
    const foul=Math.abs(angle)>45;
    const shot={feet,angle,foul,homer:!foul&&feet>=300,label:ball?'Ball':'Taken'};
    if(game.side===0){
      if(![-1,0,1,1.85].includes(lane)||![-1,0,1].includes(arc)||(ball&&lane!==1.85))throw Error('Invalid pitch');
      shot.pitchRead=pitchMemory(game,lane,arc);
    }else if(lane!==null||arc!==null)throw Error('Unexpected pitch');
    resolvePitch(game,shot);
    if(game.done)throw Error('Completed game');
  }
  return {game,plays};
}

export function exhibitionSlot(userId){
  const key=userId==null||userId===''?null:'sw.softball.exhibition.'+userId;
  let expected=null,plays=[];
  function read(){
    if(!key)return {status:'unavailable'};
    try{expected=localStorage.getItem(key);}catch{return {status:'unavailable'};}
    if(expected===null)return {status:'empty'};
    try{
      const saved=restore(expected);
      plays=saved.plays;
      return {status:'saved',game:saved.game};
    }catch{return {status:'invalid'};}
  }
  function write(value){
    if(!key)return false;
    try{
      if(localStorage.getItem(key)!==expected)return false;
      if(value===null)localStorage.removeItem(key);
      else localStorage.setItem(key,value);
      expected=value;
      return true;
    }catch{return false;}
  }
  function discard(){return write(null);}
  function save(){return plays.length<=4096&&write(JSON.stringify({version:1,plays}));}
  function start(){
    if(read().status!=='empty')return false;
    plays=[];
    return save();
  }
  function record(shot,done){
    if(done)return discard();
    const {location=null,arc=null}=shot.pitchRead??{};
    plays.push([shot.feet,shot.angle??0,shot.label==='Ball',location,arc]);
    return save();
  }
  return {read,start,record,discard};
}
