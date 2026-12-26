import {exhibitionLine,sprayChart} from './softballStats.mjs';
import {exhibitionSlot} from './softballSave.mjs';
import {lineScore,newMatch,resolvePitch,cpuShot,flightPlay,positions,bags} from './softballMatch.mjs';
import { ballPosition } from './softballFlight.mjs';
import { editor, editorMarkup } from './softballPlayer.mjs';
import { park, players } from './softballPark.mjs';
import { hit, standings } from './softball.mjs';

const layout = `
<div class="sb-board">
  <div><small id="side">HOME RUN DERBY</small><b id="player"></b></div>
  <div><small id="countLabel">PITCH</small><b id="count"></b></div>
  <div><small id="runsLabel">HR</small><b id="runs"></b></div>
  <div><small id="bestLabel">BEST</small><b id="best"></b></div>
</div>
<div class="sb-field">
  <button type="button" id="boxScore" hidden aria-haspopup="dialog">Box score</button>
  <div class="sb-match-info" hidden>
    <span id="batterName"></span>
    <span id="traffic" aria-label="Runners"></span>
  </div>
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
  <div role="group" id="pitchLane" aria-label="Pitch location" hidden>
    <button>Inside</button><button>Middle</button><button>Outside</button><button>Wide</button>
  </div>
  <div role="group" id="arc" aria-label="Pitch arc" hidden>
    <button>Low</button><button>Normal</button><button>High</button>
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
    <h2 id="modeTitle">Game mode</h2>
    <p id="saveStatus" role="status"></p>
    <button type="button" id="resume" hidden>Resume exhibition</button>
    <button type="button" id="discardMatch" hidden>Discard saved game</button>
    <label>Mode<select id="mode"><option>Solo · 10 pitches</option><option>Team cup · pass the phone</option><option>3 innings · vs CPU</option></select></label>
    <p id="rules" hidden>You're the home team. Pick a spot and arc to pitch, then hit for your lineup. Start at 1–1 with one courtesy foul at two strikes. Take wide pitches to walk. Three outs switch sides. Ties stand after three innings.</p>
    <div id="cup" hidden>
      <p>Two teams, three hitters each. Everyone gets three pitches. Most homers wins, then longest fair hit, then total fair distance.</p>
    </div>
    <p>Solo and cup scores reset when you leave or start another round.</p>
    <button id="newRound" type="submit">Start new round</button>
    <button type="button" id="cancel">Keep playing</button>
  </form>
</dialog>
${editorMarkup}
<dialog id="scoreSheet" aria-labelledby="sheetTitle">
  <div class="sb-sheet-heading">
    <h2 id="sheetTitle">Box score</h2>
    <button type="button" id="closeSheet">Close</button>
  </div>
  <p id="sheetStatus"></p>
  <div id="sheetTables"></div>
  <p>AB at-bats · R runs · H hits · RBI runs batted in · BB walks · K strikeouts</p>
  <p>Exhibition only · No real scorebook updates.</p>
</dialog>`;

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
  const slot=exhibitionSlot(userId);
  let saving=false,confirmDiscard=false,slotStatus='empty';
  const inProgress=()=>match&&!match.done;
  const hasSave=()=>slotStatus==='saved'||slotStatus==='invalid';
  mode.onchange=()=>{
    $('#cup').hidden=mode.selectedIndex!==1;
    $('#rules').hidden=mode.selectedIndex!==2;
    $('#newRound').disabled=mode.selectedIndex===2&&hasSave();
  };
  $('#setup').onclick=()=>{
    const active=inProgress();
    const saved=active?{status:saving?'saved':'unavailable',game:match}:slot.read();
    slotStatus=saved.status;
    confirmDiscard=false;
    $('#modeTitle').textContent=active?'Game paused':'Game mode';
    $('#resume').hidden=slotStatus!=='saved'&&!active;
    $('#resume').textContent=active?'Resume game':'Resume exhibition';
    $('#cancel').hidden=!!active;
    $('#discardMatch').hidden=!hasSave();
    $('#discardMatch').textContent='Discard saved game';
    const game=saved.game;
    $('#saveStatus').textContent=slotStatus==='saved'?
      'Saved on this device · '+(game.side?'Bottom ':'Top ')+game.inning+' · CPU '+game.score[0]+' – You '+game.score[1]+'. Discard to start a new exhibition.':
      slotStatus==='invalid'?'Unreadable or incompatible save. Discard to start a new exhibition.':
      slotStatus==='unavailable'?'Session only. Leaving this round loses unsaved progress.':
      'Three-inning games save after each pitch on this device.';
    mode.selectedIndex=match?2:cup()?1:0;
    mode.onchange();
    dialog.showModal();
  };
  $('#resume').onclick=()=>{
    if(inProgress()){dialog.close();return;}
    const saved=slot.read();
    if(!saved.game){$('#discardMatch').hidden=true;$('#saveStatus').textContent='Save changed. Reopen Game mode.';return;}
    mode.selectedIndex=2;
    dialog.close();
    begin(saved.game);
  };
  $('#discardMatch').onclick=()=>{
    if(!confirmDiscard){
      confirmDiscard=true;
      $('#discardMatch').textContent='Confirm discard';
      $('#saveStatus').textContent='Delete the exhibition and its box score from this device?';
      return;
    }
    if(!slot.discard()){$('#saveStatus').textContent='Could not discard. Reopen Game mode.';return;}
    if(inProgress()){
      mode.selectedIndex=0;
      begin();
    }
    slotStatus='empty';
    $('#discardMatch').hidden=$('#resume').hidden=true;
    $('#cancel').hidden=false;
    $('#modeTitle').textContent='Game mode';
    $('#saveStatus').textContent='Saved exhibition discarded.';
    mode.selectedIndex=2;
    mode.onchange();
  };
  $('#cancel').onclick=()=>dialog.close();
  let match=null,laneChoice=1,arcChoice=1,arc=0,computer=null;
  const pitching=()=>match && !match.done && match.side===0;
  const orderNames=[['Gray','Fox','Rivera','King','Davis','Brooks','Santos','Reed','Hall','Price'],
    ['You','Banks','Cole','Chen','Riley','Perez','West','Lane','Lee','Jones']];
  let view=0, field=park(view), aim=0, style='Contact', teams, turn;
  let phase, start, duration, location, result, frame, flightAt;
  const team=()=>teams[teams.length===1?0:Math.floor(turn/9)];
  const hitter=()=>{
    if(!match)return team().names[cup()?Math.floor((turn%9)/3):0];
    const index=match.order[match.side];
    return match.side===1&&index===0?player.name:orderNames[match.side][index];
  };
  const cup=()=>teams.length===2;
  const sheet=$('#scoreSheet');
  const boxButton=$('#boxScore');
  $('#closeSheet').onclick=()=>sheet.close();
  boxButton.onclick=()=>{
    if(!match||boxButton.disabled||sheet.open)return;
    const target=$('#sheetTables');
    target.replaceChildren();
    function table(title,columns,rows){
      const grid=document.createElement('table');
      grid.createCaption().textContent=title;
      const body=grid.createTBody();
      function row(parent,values,heading=false){
        const tr=parent.insertRow();
        values.forEach((value,index)=>{
          const cell=document.createElement(heading||index===0?'th':'td');
          if(heading||index===0)cell.scope=heading?'col':'row';
          cell.textContent=value;
          tr.append(cell);
        });
      }
      row(grid.createTHead(),columns,true);
      rows.forEach(values=>row(body,values));
      target.append(grid);
      return values=>row(grid.createTFoot(),values);
    }
    const teams=['CPU','You'];
    const columns=['ab','r','h','rbi','bb','k'];
    const totals=match.batting.map(rows=>columns.map(key=>rows.reduce((n,r)=>n+r[key],0)));
    $('#sheetStatus').textContent=match.done?'Final · '+$('#player').textContent:
      (match.side?'Bottom ':'Top ')+match.inning+' · '+match.outs+' out';
    table('Line score',['Team','1','2','3','R','H'],teams.map((name,i)=>
      [name,...lineScore(match,i),match.score[i],totals[i][2]]));
    for(const side of [1,0]){
      const rows=match.batting[side].map((stats,index)=>{
        const name=side===1&&index===0?player.name:orderNames[side][index];
        return [name,...columns.map(key=>stats[key])];
      });
      const footer=table(teams[side]+' · Batting',['Player',...columns.map(k=>k.toUpperCase())],rows);
      footer(['Total',...totals[side]]);
    }
    const keys=['avg','obp','slg','ops','hr'];
    table('Exhibition rates',['Team',...keys.map(k=>k.toUpperCase())],teams.map((name,i)=>{
      const stats=exhibitionLine(match,i);
      return [name,...keys.map(k=>stats[k])];
    }));
    const spray=document.createElement('details');
    spray.className='sb-spray';
    spray.innerHTML='<summary>Spray chart · fair contact</summary>';
    for(const side of [1,0]){
      const contacts=match.contacts[side];
      const card=document.createElement('div');
      card.innerHTML='<b>'+teams[side]+' · '+contacts.length+' fair</b>'+
        (contacts.length?sprayChart(contacts):'<p>No fair contact yet</p>');
      spray.append(card);
    }
    spray.insertAdjacentHTML('beforeend','<p>Green ● hit · Gold ● HR · × out</p>');
    target.append(spray);
    sheet.showModal();
    sheet.scrollTop=0;
  };
  let player=editor(root,userId,(updated,persisted)=>{
    player=updated;
    if(!cup()) team().names[0]=player.name;
    score();
    draw(0);
    if(!match && phase==='ready') $('#hint').textContent=persisted?'Player saved on this device':'Player updated for this session';
  });
  const current=()=>match?{...player,name:hitter(),
    hand:match.side===0?'Right':player.hand,
    kit:match.side===0?(player.kit==='Crimson'?'Emerald':'Crimson'):player.kit,
    number:match.side===1&&match.order[1]===0?player.number:String(20+match.order[match.side])}:cup()?{...player,name:hitter(),number:String(Math.floor(turn%9/3)+1)}:player;
  function score(){
    const left=player.hand==='Left';
    $('#lefty').setAttribute('aria-pressed',String(left));
    $('#righty').setAttribute('aria-pressed',String(!left));
    $('#aim button:first-child').textContent=left?'↗ Pull':'↖ Pull';
    $('#aim button:last-child').textContent=left?'↖ Opposite':'↗ Opposite';
    $('#aim button:first-child').style.order=left?'2':'0';
    $('#aim button:last-child').style.order=left?'-1':'0';
    const defense=!!pitching();
    for(const group of ['#aim','#style','.sb-hands'])$(group).hidden=defense;
    for(const group of ['#pitchLane','#arc'])$(group).hidden=!defense;
    $('.sb-match-info').hidden=!match;
    boxButton.hidden=!match;
    $('#setup').textContent=inProgress()?'Pause':slotStatus==='saved'?'Game mode · Resume':'Game mode';
    $('#countLabel').textContent=match?'B–S':'PITCH';
    $('#runsLabel').textContent=match?'OUT':'HR';
    $('#bestLabel').textContent=match?'CPU–YOU':'BEST';
    if(match){
      $('#side').textContent=match.done?'FINAL':(match.side?'BOTTOM ':'TOP ')+match.inning+' / 3';
      $('#player').textContent=match.done?(match.score[0]===match.score[1]?'Tie game':match.score[1]>match.score[0]?'You win':'CPU wins'):defense?'Pitching':'Batting';
      $('#count').textContent=match.done?'–':match.balls+'–'+match.strikes;
      $('#runs').textContent=match.done?'–':match.outs;
      $('#best').textContent=match.score.join('–');
      $('#batterName').textContent=match.done?'Final':hitter();
      $('#traffic').textContent=match.done?'':match.bases.map((id,i)=>id===null?'◇':(i+1)+'◆').join(' ');
      return;
    }
    $('#side').textContent=cup()?team().name:'HOME RUN DERBY';
    $('#player').textContent=hitter();
    $('#count').textContent=cup()?(turn%3+1)+'/3':(turn+1)+'/10';
    $('#runs').textContent=team().hr;
    $('#best').textContent=team().best+'′';
  }
  function begin(restored=null){
    const row=(name,names)=>({name,names,hr:0,total:0,best:0});
    const inputs=Array.from(root.querySelectorAll('#cup input'),i=>i.value.trim()||i.defaultValue);
    match=mode.selectedIndex===2?(restored??newMatch()):null;
    saving=!!match&&(!!restored||slot.start());
    slotStatus=match?(saving?'saved':'unavailable'):slot.read().status;
    teams=mode.selectedIndex===1?[row(inputs[0],inputs.slice(1,4)),row(inputs[4],inputs.slice(5,8))]:[row('Solo',[player.name])];
    turn=0;
    ready();
  }
  $('form').onsubmit=e=>{
    e.preventDefault();
    if(mode.selectedIndex===2&&hasSave())return;
    dialog.close();
    begin();
  };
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
    if(pitching())$('#hint').textContent='Choose location and arc · CPU at bat';
    action.textContent=pitching()?'Throw pitch':'Pitch';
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
    const position=ballPosition({phase:state,p,location,result,t,style:clip?.style??result?.swingStyle??style,arc});
    const game=clip?.game??match;
    if(state==='pitch')$('.sb-meter b').style.left=Math.min(100,p*80)+'%';
    if(active){
      try{
        stadium.render({view,player:batter,phase:state,p,swing,t,position,hr:team().hr,best:team().best,game,play:state==='flight'&&game?flightPlay(result):null});
        return;
      }catch{fallback();}
    }
    ctx.drawImage(field.bg,0,0,600,500);
    if(game){
      function marker([x,z],color){
        const [u,v]=field.project(x,-z);
        const size=Math.max(3,8+z*.025);
        ctx.fillStyle='#f5eee0';ctx.fillRect(u-size*.32,v-size,size*.64,size);
        ctx.fillStyle=color;ctx.fillRect(u-size*.55,v-size*2,size*1.1,size);
        ctx.beginPath();ctx.arc(u,v-size*2.25,size*.41,0,7);ctx.fill();
      }
      positions.forEach(pos=>marker(pos,game.side?'#e54337':'#174896'));
      game.bases.forEach((runner,i)=>{
        if(runner!==null)marker(bags[i],game.side?'#174896':'#e54337');
      });
    }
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
    boxButton.disabled=value;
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
      recorded={player:{...current()},style:result.swingStyle??style,game:match?{...match,bases:[...match.bases],score:[...match.score]}:null};
      replay.hidden=false;
    }
    if(match){
      const prev=match.side;
      const outcome=resolvePitch(match,result);
      if(saving){
        saving=slot.record(result,match.done);
        slotStatus=!saving?'unavailable':match.done?'empty':'saved';
      }
      $('#call').textContent=outcome;
      phase=match.done?'done':'between';
      score();
      if(match.done||prev!==match.side){
        $('#hint').textContent='CPU '+lineScore(match,0).join(' · ')+' / You '+lineScore(match,1).join(' · ');
      }else{
        $('#hint').textContent=pitching()?(match.lastPitch?.reads?'CPU adjusting · Mix location or arc':'Choose location and arc'):'Batting · Swing on green';
      }
      action.disabled=false;
      if(!saving&&!match.done&&userId!=null)$('#hint').textContent='Session only · Progress not saved';
      action.textContent=match.done?'Play again':pitching()?'Throw pitch':'Next pitch';
      locked(false);
      draw(0);
      return;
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
    if(phase==='pitch' && computer && now-start>=duration){
      result=computer;
      computer=null;
      if(!result.swingStyle){finish();return;}
      flightAt=now;
      phase='flight';
      action.textContent=result.feet?'Ball in flight':'CPU at bat';
    }
    if(phase==='pitch' && now-start>=duration+280){
      result={feet:0,label:match&&Math.abs(location)>1?'Ball':'Taken'};
      finish(); return;
    }
    if(phase==='flight' && now-flightAt>=(result.feet?1295:410)){
      finish(); return;
    }
    draw(now);
    frame=requestAnimationFrame(tick);
  }
  function play(){
    if(dialog.open || sheet.open || phase==='flight') return;
    if(phase==='done'){mode.selectedIndex=match?2:cup()?1:0;begin();return;}
    if(phase==='between'){
      turn++;
      ready();
      if(cup() && turn%3===0) return;
    }
    if(phase==='ready'){
      phase='pitch';
      locked(true);
      start=performance.now();
      arc=match?(pitching()?arcChoice-1:Math.floor(Math.random()*3)-1):0;
      duration=1450+Math.random()*450+arc*200;
      const lane=Math.floor(Math.random()*3)-1;
      const spot=match&&!pitching()&&Math.random()<.22?1.85:lane;
      location=pitching()?[-1,0,1,1.85][laneChoice]:player.hand==='Left'?-spot:spot;
      computer=pitching()?cpuShot(location,arc,Math.random,match):null;
      $('#call').textContent='';
      $('#hint').textContent=['Inside','Middle','Outside'][lane+1]+' · Swing on green';
      if(match)$('#hint').textContent=pitching()?'CPU at bat':spot>1?'Wide · Take for a ball':['Inside','Middle','Outside'][lane+1]+' · Swing on green';
      action.disabled=!!computer;
      action.textContent=computer?'Pitching…':'Swing';
      tick();
    } else if(phase==='pitch'&&!computer){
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
  select('#pitchLane',1,i=>laneChoice=i);
  select('#arc',1,i=>arcChoice=i);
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
