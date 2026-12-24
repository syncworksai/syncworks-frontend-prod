import { park, players } from './softballPark.mjs';
import { hit, standings } from './softball.mjs';

const layout = `
<div class="sb-board">
  <div><small id="side">HOME RUN DERBY</small><b id="player"></b></div>
  <div><small>PITCH</small><b id="count"></b></div>
  <div><small>HR</small><b id="runs"></b></div>
  <div><small>BEST</small><b id="best"></b></div>
</div>
<div class="sb-field">
  <canvas width="1200" height="1000" aria-label="Sunset softball park with a 300-foot fence"></canvas>
  <button id="camera">Batter ▾</button>
  <div id="call" aria-live="polite"></div>
</div>
<div class="sb-meter"><b></b></div>
<div id="hint">Swing when the marker reaches green</div>
<div class="sb-controls">
  <div role="group" aria-label="Aim" id="aim">
    <button>↖ Pull</button><button>↑ Center</button><button>↗ Opposite</button>
  </div>
  <div role="group" aria-label="Swing type" id="style">
    <button>Contact</button><button>Power</button><button>Cut</button>
  </div>
  <button id="action"></button>
  <button id="setup">Player &amp; teams</button>
</div>
<dialog>
  <form>
    <h2>Home run derby</h2>
    <label>Mode<select id="mode"><option>Solo · 10 pitches</option><option>Team cup · pass the phone</option></select></label>
    <div id="solo">
      <label>Player<input maxlength="18" value="Slugger"></label>
      <label>Number<input inputmode="numeric" maxlength="2" value="07"></label>
    </div>
    <div id="cup" hidden>
      <p>Two teams, three hitters each. Everyone gets three pitches. Most homers wins, then longest fair hit, then total fair distance.</p>
    </div>
    <p>Demo names and scores last until you leave. Starting over clears this round.</p>
    <button type="submit">Start new round</button>
    <button type="button" id="cancel">Keep playing</button>
  </form>
</dialog>`;

export function mountDerby(root) {
  root.innerHTML=layout;
  const $=s=>root.querySelector(s);
  const canvas=$('canvas'), ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  const action=$('#action'), dialog=$('dialog'), mode=$('#mode');
  for(const team of ['Rockets','Heat']){
    const label=document.createElement('label');
    label.textContent='Team and batting order';
    for(const value of [team,'Alex','Jay','Sam']){
      const input=document.createElement('input');
      input.defaultValue=value;
      input.maxLength=18;
      input.setAttribute('aria-label',team+' '+(label.children.length?'hitter '+label.children.length:'name'));
      label.append(input);
    }
    $('#cup').append(label);
  }
  mode.onchange=()=>{
    $('#cup').hidden=!mode.selectedIndex;
    $('#solo').hidden=!!mode.selectedIndex;
  };
  $('#setup').onclick=()=>dialog.showModal();
  $('#cancel').onclick=()=>dialog.close();
  let view=0, field=park(view), aim=0, style='Contact', teams, turn, number;
  let phase, start, duration, location, swingAt, result, frame, flightAt;
  const team=()=>teams[teams.length===1?0:Math.floor(turn/9)];
  const hitter=()=>team().names[cup()?Math.floor((turn%9)/3):0];
  const cup=()=>teams.length===2;
  function score(){
    $('#side').textContent=cup()?team().name:'HOME RUN DERBY';
    $('#player').textContent=hitter();
    $('#count').textContent=cup()?(turn%3+1)+'/3':(turn+1)+'/10';
    $('#runs').textContent=team().hr;
    $('#best').textContent=team().best+'′';
  }
  function begin(){
    const row=(name,names)=>({name,names,hr:0,total:0,best:0});
    const inputs=Array.from(root.querySelectorAll('input'),i=>i.value.trim()||i.defaultValue);
    number=/^\d{1,2}$/.test(inputs[1])?inputs[1]:'07';
    teams=mode.selectedIndex?[row(inputs[2],inputs.slice(3,6)),row(inputs[6],inputs.slice(7,10))]:[row('Solo',[inputs[0]])];
    turn=0;
    ready();
  }
  $('form').onsubmit=e=>{e.preventDefault(); dialog.close(); begin();};
  function ready(){
    phase='ready';
    result=null;
    swingAt=null;
    score();
    $('#call').textContent=cup()?team().name+' · '+hitter():'';
    $('#hint').textContent='Swing when the marker reaches green';
    action.textContent='Pitch';
    $('.sb-meter b').style.left='0%';
    draw(0);
  }
  function draw(now){
    const p=phase==='pitch'?(now-start)/duration:0;
    ctx.drawImage(field.bg,0,0,600,500);
    players(ctx,field,p,swingAt===null?0:Math.min(1,(now-swingAt)/410),view,cup()?String(Math.floor(turn%9/3)+1):number);
    if(phase!=='pitch' && phase!=='flight') return;
    let x,y,r;
    if(phase==='pitch'){
      const z=Math.max(-4,50*(1-p));
      [x,y]=field.project(-1.5*(1-p)+location*p,z,3+23*p*(1-p));
      r=Math.min(19,4+10*p**4);
      $('.sb-meter b').style.left=Math.min(100,p*80)+'%';
    } else {
      const t=Math.min(1,(now-flightAt)/1150);
      const angle=result.angle*Math.PI/180;
      const d=result.feet*t;
      const height=(1-t)*3+result.feet*(style==='Cut'?.44:.59)*t*(1-t);
      [x,y]=field.project(location*(1-t)+Math.sin(angle)*d,Math.cos(angle)*d,height);
      r=4+10*(1-t)**4;
    }
    ctx.fillStyle='#efff35'; ctx.strokeStyle='#4d4612'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle='#d37721';
    ctx.beginPath(); ctx.arc(x+r,y,r,2.2,4.1); ctx.stroke();
  }
  function locked(value){
    $('#setup').disabled=value;
    $('#camera').disabled=value;
    root.querySelectorAll('[role=group] button').forEach(b=>b.disabled=value);
  }
  function finish(){
    phase='between';
    if(result.homer) team().hr++;
    if(!result.foul){
      team().total+=result.feet;
      team().best=Math.max(team().best,result.feet);
    }
    score();
    draw(0);
    $('#call').textContent=result.label+(result.feet?' · '+result.feet+' ft':'');
    $('#hint').textContent=result.timing?result.timing+' · '+style+' · '+(result.angle < -10?'Left field':result.angle>10?'Right field':'Center'):'Aim for the green zone';
    action.disabled=false;
    locked(false);
    if(turn===(cup()?17:9)){
      phase='done';
      const [a,b]=standings(teams);
      const tie=b && a.hr===b.hr && a.best===b.best && a.total===b.total;
      $('#hint').textContent=b?(tie?'Tie':a.name+' wins')+' · '+a.hr+'–'+b.hr+' HR · '+a.best+'′–'+b.best+'′ best':'Round complete · '+a.hr+' HR · '+a.best+' ft best';
      action.textContent='Play again';
    } else action.textContent=cup() && turn%3===2?'Next hitter':'Next pitch';
  }
  function tick(){
    const now=performance.now();
    if(phase==='pitch' && now-start>=duration+280){
      result={feet:0,label:'Taken'};
      finish(); return;
    }
    if(phase==='flight' && now-flightAt>=(result.feet?1150:410)){
      finish(); return;
    }
    if(phase==='flight' && !result.feet) {
      ctx.drawImage(field.bg,0,0,600,500);
      players(ctx,field,0,Math.min(1,(now-swingAt)/410),view,number);
    } else draw(now);
    frame=requestAnimationFrame(tick);
  }
  function play(){
    if(dialog.open || phase==='flight') return;
    if(phase==='done'){begin();return;}
    if(phase==='between'){
      turn++;
      ready();
      if(cup() && turn%3===0) return;
    }
    if(phase==='ready'){
      phase='pitch';
      locked(true);
      start=performance.now();
      duration=1450+Math.random()*450;
      location=Math.floor(Math.random()*3)-1;
      $('#call').textContent='';
      $('#hint').textContent=['Inside','Middle','Outside'][location+1]+' · Swing on green';
      action.textContent='Swing';
      tick();
    } else if(phase==='pitch'){
      flightAt=swingAt=performance.now();
      result=hit((swingAt-start-duration)/1000,aim,style,location);
      phase='flight';
      action.disabled=true;
      action.textContent=result.feet?'Ball in flight':'Miss';
    }
  }
  action.onclick=play;
  function select(group,initial,change){
    const buttons=root.querySelectorAll(group+' button');
    buttons.forEach((button,i)=>{
      button.onclick=()=>{
        buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
        change(i,button.textContent);
      };
    });
    buttons[initial].click();
  }
  select('#aim',1,i=>aim=i-1);
  select('#style',0,(_,name)=>style=name);
  $('#camera').onclick=()=>{
    view=(view+1)%3;
    field=park(view);
    $('#camera').textContent=['Batter','High','First person'][view]+' ▾';
    draw(0);
  };
  begin();
  return ()=>{cancelAnimationFrame(frame); root.replaceChildren();};
}
