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

import {mountDerby} from '../src/games/derby.mjs';
function gameFixture(t){
  const elements=new Map();
  const inputs=[];
  const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  function element(){
    return {
      children:[],style:{},value:'',querySelector:find,
      showModal(){this.open=true;},close(){this.open=false;},
      append(child){this.children.push(child);},
      getContext:()=>ctx,
      setAttribute(key,value){this[key]=value;},
      click(){if(!this.disabled)this.onclick();}
    };
  }
  function find(key){
    if(!elements.has(key))elements.set(key,element());
    return elements.get(key);
  }
  const aim=[element(),element(),element()];
  const styles=['Contact','Power','Cut'].map(textContent=>({...element(),textContent}));
  const root={
    querySelector:find,replaceChildren(){},
    querySelectorAll(selector){
      if(selector==='#cup input')return inputs;
      if(selector==='#pitchLane button'||selector==='#arc button')return [element(),element(),element(),element()];
      if(selector==='#aim button')return aim;
      if(selector==='#style button')return styles;
      return [...aim,...styles,find('#lefty'),find('#righty')];
    }
  };
  let frame,now=0;
  const globals={
    document:{createElement(tag){
      const node=element();
      if(tag==='input')inputs.push(node);
      return node;
    }},
    requestAnimationFrame(callback){frame=callback;return 1;},
    cancelAnimationFrame(){frame=null;}
  };
  for(const [key,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
  }
  t.mock.method(performance,'now',()=>now);
  t.mock.method(Math,'random',()=>.5);
  const advance=ms=>{now+=ms;frame();};
  return {root,find,advance};
}

test('half-speed replay preserves the result, batting side and next pitch',t=>{
  const {root,find,advance}=gameFixture(t);
  const unmount=mountDerby(root);
  const snapshot=()=>['#runs','#count','#best','#call','#action','#player'].map(id=>find(id).textContent);
  find('#lefty').click();
  find('#action').click();
  advance(1625);
  find('#action').click();
  advance(1300);
  assert.equal(find('#runs').textContent,1);
  const before=snapshot();
  find('#replay').click();
  advance(1200);
  assert.equal(find('#action').disabled,true);
  find('#righty').click();
  assert.equal(find('#lefty')['aria-pressed'],'true');
  advance(1400);
  assert.deepEqual(snapshot(),before);
  find('#action').click();
  assert.equal(find('#count').textContent,'2/10');
  assert.equal(find('#replay').hidden,true);
  unmount();
});

import {exhibitionSlot} from '../src/games/softballSave.mjs';
import {newMatch,resolvePitch,cpuShot} from '../src/games/softballMatch.mjs';

function device(t){
  const data=new Map();
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  return data;
}

test('pause, leave during pitch, resume the last completed play and confirm discard',t=>{
  const data=device(t);
  const {root,find,advance}=gameFixture(t);
  let stop=mountDerby(root,'demo');
  find('#setup').click();
  find('#mode').selectedIndex=2;
  find('form').onsubmit({preventDefault(){}});
  find('#action').click();
  advance(1700);
  advance(1400);
  assert.equal(find('#best').textContent,'1–0');
  find('#setup').click();
  assert.equal(find('#modeTitle').textContent,'Game paused');
  assert.equal(find('#newRound').disabled,true);
  find('#resume').click();
  find('#action').click();
  advance(500);
  assert.equal(find('#setup').disabled,true);
  stop();
  // A new DOM is created by innerHTML on a real remount.
  find('#setup').disabled=false;
  find('#action').disabled=false;
  find('#mode').selectedIndex=0;
  stop=mountDerby(root,'demo');
  find('#setup').click();
  assert.equal(find('#resume').hidden,false);
  find('#resume').click();
  assert.equal(find('#best').textContent,'1–0');
  assert.equal(find('#batterName').textContent,'Fox');
  assert.equal(find('#replay').hidden,true);
  find('#setup').click();
  find('#discardMatch').click();
  assert.equal(data.size,1);
  find('#discardMatch').click();
  assert.equal(data.size,0);
  assert.equal(find('#newRound').disabled,false);
  stop();
});

test('reloaded game equals every completed pitch across 50 seeded exhibitions and clears at final',t=>{
  const data=device(t);
  let seed=86;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<50;i++){
    const game=newMatch();
    let slot=exhibitionSlot('demo');
    assert.ok(slot.start());
    for(let n=0;n<500&&!game.done;n++){
      const shot=cpuShot([-1,0,1,1.85][Math.floor(random()*4)],Math.floor(random()*3)-1,random,game);
      if(game.side)delete shot.pitchRead;
      resolvePitch(game,shot);
      assert.ok(slot.record(shot,game.done));
      slot=exhibitionSlot('demo');
      if(!game.done)assert.deepEqual(slot.read().game,game);
    }
    assert.ok(game.done);
    assert.equal(data.size,0);
  }
});

test('guest, account isolation, stale tab, incompatible save and blocked storage',t=>{
  const data=device(t);
  assert.equal(exhibitionSlot().start(),false);
  const a=exhibitionSlot('a'),tab=exhibitionSlot('a'),b=exhibitionSlot('b');
  assert.ok(a.start());
  assert.equal(b.read().status,'empty');
  assert.equal(tab.read().status,'saved');
  assert.ok(a.record(cpuShot(0,0,()=>0),false));
  assert.equal(tab.discard(),false);
  assert.equal(tab.record(cpuShot(1,1,()=>0),false),false);
  assert.equal(a.read().game.strikes,2);
  const key=[...data.keys()][0];
  for(const raw of ['{','{"version":2,"plays":[]}','{"version":1,"plays":[[999,0,false,0,0]]}']){
    data.set(key,raw);
    assert.equal(a.read().status,'invalid');
    assert.equal(a.start(),false);
    assert.equal(data.get(key),raw);
    assert.ok(a.discard());
  }
  localStorage.setItem=()=>{throw Error('quota');};
  assert.equal(a.start(),false);
  localStorage.getItem=()=>{throw Error('blocked');};
  assert.equal(a.read().status,'unavailable');
});
