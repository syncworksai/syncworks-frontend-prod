import React, {useEffect, useState} from "react";
import {Link, useSearchParams} from "react-router-dom";
import {ChevronRight, Users, BookOpen, Gamepad2, Trophy} from "lucide-react";
import {getPlayerCenter} from "../api/sports";
import "./MySports.css";

function Season({team}) {
  const [data,setData] = useState(null);
  const [split,setSplit] = useState("all");
  useEffect(()=>{
    let active=true;
    getPlayerCenter(team.id).then(center=>{
      if(active) setData(center || {failed:true});
    }).catch(()=>{if(active) setData({failed:true});});
    return ()=>{active=false;};
  },[team.id]);
  if(!data) return <p role="status">Loading your player card…</p>;
  if(data.failed) return <p role="alert">Player stats unavailable. Open your team to check access.</p>;
  const game=data.next_game;
  const date=game?.start_at && new Date(game.start_at);
  const row=data.player_stats?.[split];
  return <>
    <div className="ms-next">
      <small>Next game</small>
      <b>{game ? [game.opponent_name && 'vs '+game.opponent_name, date && Number.isFinite(date.getTime()) && date.toLocaleString(undefined,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}), game.venue_name].filter(Boolean).join(" · ") || "Details pending" : "No game scheduled"}</b>
    </div>
    {!data.player?.id ? <p>No linked player card. Open your team to check the roster with your coach.</p> :
    <>
      <div className="ms-splits" aria-label="My batting stats" role="group">
        {Object.entries({all:"All games", league:"League", tournament:"Tournament"}).map(([key,label])=>
          <button key={key} aria-pressed={split===key} onClick={()=>setSplit(key)}>{label}</button>)}
      </div>
      <dl aria-live="polite">{["avg","obp","slg","ops","h","hr","rbi","runs"].map((key,i)=>{
        const value=row?.[key];
        const valid=value!=null && value!=="" && Number.isFinite(Number(value));
        return <div key={key}><dt>{key.toUpperCase()}</dt><dd>{!valid ? "—" : i<4 ? Number(value).toFixed(3).replace(/^0\./,".") : value}</dd></div>;
      })}</dl>
    </>}
  </>;
}

export default function MySports({clubs,loading,error}) {
  const [params]=useSearchParams();
  const selected=params.get("sport")==="mens-slow-pitch";
  const [choice,setChoice]=useState("");
  const club=clubs.find(c=>String(c.team.id)===choice) || clubs[0];
  return <main className="ms-player">
    <header>
      {selected ? <Link to="/connect/sports">← My Sports</Link> : <small>SYNCSPORTS</small>}
      <Link to="/connect/sports?view=clubs">Teams & leagues →</Link>
    </header>
    {!selected ? <>
      <h1>My Sports</h1>
      <Link className="ms-entry" to="?sport=mens-slow-pitch">
        <Trophy/><strong>Men’s Slow-Pitch</strong><ChevronRight/>
      </Link>
      <Link className="ms-social" to="/connect">Back to Social</Link>
    </> : <>
      <h1>Men’s Slow-Pitch</h1>
      <article>
        {loading ? <p role="status">Loading teams…</p> : error ? <p role="alert">Teams unavailable. Try again from My Sports.</p> :
          !club ? <p>No softball team connected. Open Teams & leagues to set up your club.</p> : <>
            {clubs.length>1 ? <select aria-label="My softball team" value={club.team.id} onChange={e=>setChoice(e.target.value)}>
              {clubs.map(c=><option key={c.team.id} value={c.team.id}>{c.group.name}</option>)}
            </select> : <h2>{club.group.name}</h2>}
            <Season key={club.team.id} team={club.team}/>
          </>}
      </article>
      <nav aria-label="Slow-pitch tools">
        {!loading && !error && club && <Link to={'/connect/groups/'+club.group.id+'/sports'}><Users/>Team & roster</Link>}
        <Link to="/connect/softball"><Trophy/>Softball groups</Link>
        <Link to="/connect/softball#practice"><BookOpen/>Practice Game Book</Link>
        <Link to="/customer/games/softball"><Gamepad2/>Play softball</Link>
      </nav>
    </>}
  </main>;
}
