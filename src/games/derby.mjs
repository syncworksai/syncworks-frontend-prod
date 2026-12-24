import { ballPosition } from './softballFlight.mjs';
import { editor, editorMarkup } from './softballPlayer.mjs';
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
  <canvas class="sb-depth" hidden aria-label="3D softball park"></canvas>
  <button id="depth" type="button">Play 3D</button>
  <button id="camera">Batter ▾</button>

</div>
<div class="sb-meter"><b></b></div>
<div class="sb-feedback" aria-live="polite">
  <strong id="call"></strong><span id="hint">Swing when the marker reaches green</span>
</div>
<div class="sb-controls">
  <div class="sb-hands" role="group" aria-label="Batting side">
    <button type="button" id="lefty">Lefty</button>
    <button type="button" id="righty">Righty</button>
  </div>
  <div role="group" aria-label="Aim" id="aim">
    <button>↖ Pull</button><button>↑ Center</button><button>↗ Opposite</button>
  </div>
  <div role="group" aria-label="Swing type" id="style">
    <button>Contact</button><button>Power</button><button>Cut</button>
  </div>
  <button id="action"></button>
  <div class="sb-tools"><button id="edit">Edit player</button><button id="setup">Game mode</button><button id="replay" type="button" hidden>↻ Replay</button></div>
</div>
<dialog>
  <form>
    <h2>Home run derby</h2>
    <label>Mode<select id="mode"><option>Solo · 10 pitches</option><option>Team cup · pass the phone</option></select></label>
    <div id="cup" hidden>
      <p>Two teams, three hitters each. Everyone gets three pitches. Most homers wins, then longest fair hit, then total fair distance.</p>
    </div>
    <p>Demo names and scores last until you leave. Starting over clears this round.</p>
    <button type="submit">Start new round</button>
    <button type="button" id="cancel">Keep playing</button>
  </form>
</dialog>
${editorMarkup}`;

export function mountDerby(root,userId) {
  root.innerHTML=layout;
  const $=s=>root.querySelector(s);
  const canvas=$('canvas'), ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  const depth=$('#depth'), surface=$('.sb-depth');
  let stadium=null, active=false, disposed=false, loading=false;
  function showDepth(value){
    active=value;
    canvas.hidden=value;
    surface.hidden=!value;
    depth.textContent=value?'Use 2D':'Play 3D';
  }
  function fallback(){
    showDepth(false);
    stadium?.dispose();
    stadium=null;
    depth.textContent='Retry 3D';
    $('#hint').textContent='3D unavailable · 2D is active';
  }
  surface.onwebglcontextlost=event=>{
    event.preventDefault();
    if(!disposed)fallback();
  };
  depth.onclick=async()=>{
    if(loading || depth.disabled)return;
    if(!stadium){
      loading=true;
      locked(true);
      action.disabled=true;
      depth.textContent='Loading…';
      try{
        const {createStadium}=await import('./softball3d.mjs');
        if(disposed)return;
        stadium=createStadium(surface);
      }catch{
        if(!disposed)fallback();
        return;
      }finally{
        loading=false;
        if(!disposed){locked(false);action.disabled=false;}
      }
    }
    showDepth(!active);
    draw(0);
  };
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

  };
  $('#setup').onclick=()=>dialog.showModal();
  $('#cancel').onclick=()=>dialog.close();
  let view=0, field=park(view), aim=0, style='Contact', teams, turn;
  let phase, start, duration, location, result, frame, flightAt;
  const team=()=>teams[teams.length===1?0:Math.floor(turn/9)];
  const hitter=()=>team().names[cup()?Math.floor((turn%9)/3):0];
  const cup=()=>teams.length===2;
  let player=editor(root,userId,(updated,persisted)=>{
    player=updated;
    if(!cup()) team().names[0]=player.name;
    score();
    draw(0);
    if(phase==='ready') $('#hint').textContent=persisted?'Player saved on this device':'Player updated for this session';
  });
  const current=()=>cup()?{...player,name:hitter(),number:String(Math.floor(turn%9/3)+1)}:player;
  function score(){
    const left=player.hand==='Left';
    $('#lefty').setAttribute('aria-pressed',String(left));
    $('#righty').setAttribute('aria-pressed',String(!left));
    $('#aim button:first-child').textContent=left?'↗ Pull':'↖ Pull';
    $('#aim button:last-child').textContent=left?'↖ Opposite':'↗ Opposite';
    $('#aim button:first-child').style.order=left?'2':'0';
    $('#aim button:last-child').style.order=left?'-1':'0';
    $('#side').textContent=cup()?team().name:'HOME RUN DERBY';
    $('#player').textContent=hitter();
    $('#count').textContent=cup()?(turn%3+1)+'/3':(turn+1)+'/10';
    $('#runs').textContent=team().hr;
    $('#best').textContent=team().best+'′';
  }
  function begin(){
    const row=(name,names)=>({name,names,hr:0,total:0,best:0});
    const inputs=Array.from(root.querySelectorAll('#cup input'),i=>i.value.trim()||i.defaultValue);
    teams=mode.selectedIndex?[row(inputs[0],inputs.slice(1,4)),row(inputs[4],inputs.slice(5,8))]:[row('Solo',[player.name])];
    turn=0;
    ready();
  }
  $('form').onsubmit=e=>{e.preventDefault(); dialog.close(); begin();};
  const replay=$('#replay');
  let recorded=null;
  function ready(){
    recorded=null;
    replay.hidden=true;
    phase='ready';
    result=null;
    score();
    $('#call').textContent=cup()?team().name+' · '+hitter():'';
    $('#hint').textContent='Swing when the marker reaches green';
    action.textContent='Pitch';
    $('.sb-meter b').style.left='0%';
    draw(0);
  }
  function draw(now,clip=null){
    const state=clip?'flight':phase;
    const batter=clip?clip.player:current();
    const elapsed=clip?now:now-flightAt;
    const p=state==='pitch'?(now-start)/duration:0;
    const swing=state==='flight'?Math.min(1,elapsed/410):0;
    const t=state==='flight'?Math.max(0,Math.min(1,(elapsed-145)/1150)):0;
    const position=ballPosition({phase:state,p,location,result,t,style:clip?.style??style});
    if(state==='pitch')$('.sb-meter b').style.left=Math.min(100,p*80)+'%';
    if(active){
      try{
        stadium.render({view,player:batter,phase:state,p,swing,t,position,hr:team().hr,best:team().best});
        return;
      }catch{fallback();}
    }
    ctx.drawImage(field.bg,0,0,600,500);
    players(ctx,field,p,swing,view,batter);
    if(!position)return;
    const [x,y]=field.project(position[0],-position[2],position[1]);
    const r=state==='pitch'?Math.min(19,4+10*p**4):4+10*(1-t)**4;
    ctx.fillStyle='#efff35'; ctx.strokeStyle='#4d4612'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle='#d37721';
    ctx.beginPath(); ctx.arc(x+r,y,r,2.2,4.1); ctx.stroke();
  }
  function locked(value){
    replay.disabled=value;
    depth.disabled=value;
    $('#edit').disabled=value;
    $('#setup').disabled=value;
    $('#camera').disabled=value;
    root.querySelectorAll('[role=group] button').forEach(b=>b.disabled=value);
  }
  function finish(){
    phase='between';
    if(result.feet){
      recorded={player:{...current()},style};
      replay.hidden=false;
    }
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
  // Replay renders the last contact at half speed without calling finish() again.
  replay.onclick=()=>{
    if(!recorded || replay.disabled || !['between','done'].includes(phase))return;
    const label=action.textContent;
    const started=performance.now();
    locked(true);
    action.disabled=true;
    action.textContent='Replay · ½ speed';
    function show(){
      const elapsed=(performance.now()-started)/2;
      if(elapsed<1295){
        draw(elapsed,recorded);
        frame=requestAnimationFrame(show);
      }else{
        draw(0);
        locked(false);
        action.textContent=label;
        action.disabled=false;
      }
    }
    show();
  };
  function tick(){
    const now=performance.now();
    if(phase==='pitch' && now-start>=duration+280){
      result={feet:0,label:'Taken'};
      finish(); return;
    }
    if(phase==='flight' && now-flightAt>=(result.feet?1295:410)){
      finish(); return;
    }
    draw(now);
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
      const lane=Math.floor(Math.random()*3)-1;
      location=player.hand==='Left'?-lane:lane;
      $('#call').textContent='';
      $('#hint').textContent=['Inside','Middle','Outside'][lane+1]+' · Swing on green';
      action.textContent='Swing';
      tick();
    } else if(phase==='pitch'){
      flightAt=performance.now();
      const side=player.hand==='Left'?-1:1;
      result=hit((flightAt-start-duration)/1000,aim,style,location*side);
      if(result.feet)result.angle*=side;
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
  return ()=>{
    disposed=true;
    cancelAnimationFrame(frame);
    surface.onwebglcontextlost=null;
    stadium?.dispose();
    root.replaceChildren();
  };
}
