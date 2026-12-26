import {practiceLine} from '../games/softballStats.mjs';
import React,{useState} from 'react';
import {Link} from 'react-router-dom';
import {results,scoreBook} from '../games/softballQab.mjs';
import './SoftballGroups.css';

const hitters=['Lane','Reed','Fox','Diaz','Cole','Gray','Hayes','Park','Jones','Brooks'];
const scorers=['Fan · Sam','Coach · Jo','League scorer · Lee'];

function Trial(){
  const [keeper,setKeeper]=useState('');
  const [choice,setChoice]=useState(scorers[0]);
  const [plays,setPlays]=useState([]);
  const [limit,setLimit]=useState(1);
  const [runs,setRuns]=useState(2);
  const [walkOff,setWalkOff]=useState(false);
  const {rows,remaining,total,average}=scoreBook(plays,limit);
  const stats=practiceLine(rows);
  const last=rows.at(-1);
  const ended=last?.walkOff&&last.grade==='A';
  const batter=hitters[plays.length%hitters.length];
  function record(result){
    if(!keeper||ended)return;
    setPlays([...plays,{batter,result,keeper,runs,walkOff:result==='Home run'&&walkOff&&remaining>0}]);
    setWalkOff(false);
  }
  return <section id="practice" className="sg-trial">
    <small>MEN’S SLOW PITCH · SIMULATION</small>
    <h2>Saturday Classic</h2>
    <p>Sample teams only. This practice book resets when you leave. No invitations or permissions are sent.</p>
    <div className="sg-row"><b>River City · 8–2</b><span>Semifinal · 11 AM</span></div>
    <details open><summary>Bracket</summary>
      <p>River City vs Oaks · Field 1<br/>Stars vs Pines · Field 2</p>
      <strong>Final · Winners meet at 2 PM</strong>
    </details>
    <details><summary>Players, lineup & quick stats</summary>
      <ol>{hitters.map(name=>{
        const line=rows.filter(r=>r.batter===name);
        const player=practiceLine(line);
        return <li key={name}>{name} · {player.h} for {player.ab} · {line.length} PA · QAB {line.length?(line.reduce((sum,r)=>sum+r.points,0)/line.length).toFixed(2):'—'}</li>;
      })}</ol>
      <p>Sample scouting report · Lane pulled 6 of 10 tracked balls in play. Limited sample.</p>
    </details>
    <h3>Game 1 · Scorekeeper</h3>
    <p>{keeper?'Active scorer · '+keeper:'Assign one person for this game.'}</p>
    <div className="sg-grid">
      <select aria-label="Choose scorekeeper" value={choice} onChange={e=>setChoice(e.target.value)}>
        {scorers.map(s=><option key={s}>{s}</option>)}
      </select>
      <button disabled={choice===keeper} onClick={()=>setKeeper(choice)}>{keeper?'Hand off book':'Assign scorer'}</button>
    </div>
    {keeper&&<>
      <h3>Team home run limit</h3>
      <div className="sg-grid">{[1,3,5,10].map(n=><button key={n} aria-pressed={limit===n} disabled={!!plays.length&&limit!==n} onClick={()=>setLimit(n)}>{n} HR</button>)}</div>
      <p>Over the limit counts as an out in this demo.</p>
      <div className="sg-row"><b>{ended?'Game over':'Up next · '+batter}</b><span>{remaining} HR left</span></div>
      <div aria-live="polite" className="sg-result">
        {last?<><b>{last.batter} · {last.grade} ({last.points})</b><p>{last.reason}</p></>:<b>Record the first plate appearance</b>}
        Team QAB · {total} points / {rows.length} PA · Avg {average?.toFixed(2)??'—'}
      </div>
      <details><summary>Practice stats · {stats.h} for {stats.ab}</summary>
        <p>AVG {stats.avg} · OBP {stats.obp} · SLG {stats.slg} · OPS {stats.ops}</p>
        <p>{stats.hr} HR · {stats.tb} total bases · {stats.pa} PA</p>
      </details>
      {!ended&&<>
        <div className="sg-grid">
          <label>Home run value<select disabled={!remaining} value={runs} onChange={e=>setRuns(Number(e.target.value))}>
            {[1,2,3,4].map(n=><option key={n} value={n}>{n} run{n===1?'':'s'}</option>)}
          </select></label>
          <label><input type="checkbox" checked={walkOff} disabled={!remaining} onChange={e=>setWalkOff(e.target.checked)}/> Walk-off HR</label>
        </div>
        <div className="sg-grid">{results.map(result=><button key={result} onClick={()=>record(result)}>{result}</button>)}</div>
      </>}
      <button disabled={!plays.length} onClick={()=>setPlays(plays.slice(0,-1))}>Undo last play</button>
      <details><summary>Scoring log · {rows.length}</summary>
        {rows.map((row,index)=><p key={index}>{index+1}. {row.batter} · {row.result} · {row.grade} ({row.points}) · {row.keeper}</p>)}
      </details>
      <details><summary>Trial QAB rules</summary>
        <p>A 5 · Double, triple, three or four-run homer or legal walk-off HR.</p>
        <p>B 4 · Single, walk or one to two-run homer with another HR available.</p>
        <p>C 3 · Sac fly or spending the last homer on one or two runs.</p>
        <p>D 2 · Hard-hit out. F 1 · Routine out, strikeout or excess HR. F −1 · Double play. F −2 · Triple play.</p>
      </details>
    </>}
  </section>;
}

export default function SoftballGroups({groups,loading,error}){
  React.useEffect(()=>{
    if(window.location.hash==='#practice'&&!loading) document.getElementById('practice')?.scrollIntoView();
  },[loading]);
  return <main className="sg-page"><div>
    <nav className="sg-row"><Link to="/customer/games">← Games</Link><Link to="/connect/sports?view=clubs">Teams & leagues →</Link></nav>
    <small>SYNCWORKS / ADULT SLOW PITCH</small>
    <h1>Softball groups</h1>
    <div className="sg-grid"><Link to="/connect">Social & invites</Link><Link to="/connect/sports?view=clubs">League setup</Link></div>
    <h2>My teams</h2>
    {loading?<p>Loading teams…</p>:error?<p role="alert">Teams unavailable. The practice book works offline once loaded.</p>:groups.length?groups.map(g=>
      <section key={g.id}><h3>{g.name}</h3><div className="sg-grid">
        <Link to={'/connect/groups/'+g.id+'/sports'}>Game day & stats</Link>
        <Link to={'/connect/groups/'+g.id+'?tab=Chat'}>Message board</Link>
        <Link to={'/connect/groups/'+g.id+'?tab=Members'}>Members</Link>
        <Link to={'/connect/groups/'+g.id}>Group overview</Link>
      </div></section>):<p>In Social, create a Team group to get started.</p>}
    <Trial/>
  </div></main>;
}
