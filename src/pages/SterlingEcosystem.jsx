import React,{useState} from "react";
const seed={requests:[{id:"REQ-1",title:"Dog grooming",state:"Requested"}],appointments:["Thursday · Property inspection"],workouts:[],campaigns:[{title:"Winter maintenance",state:"Draft"}],balance:6200,ledger:[],activity:[]};
const key="sw-experience-lab-ecosystem-v1";
const load=()=>{try{return JSON.parse(sessionStorage.getItem(key))||structuredClone(seed)}catch{return structuredClone(seed)}};
export function useSterlingEcosystem(){const [data,setData]=useState(load);const change=(fn)=>setData(old=>{const next=fn(old);try{sessionStorage.setItem(key,JSON.stringify(next))}catch{}return next});return {data,change,reset:()=>{try{sessionStorage.removeItem(key)}catch{}setData(structuredClone(seed))}}}
export default function SterlingEcosystem({section,store,onSection,jobs,kpi}){
const {data,change}=store;
const [input,setInput]=useState("");
const act=(label,fn)=>change(old=>({...fn(old),activity:[label,...old.activity].slice(0,30)}));
const addRequest=()=>{const title=input.trim();if(!title)return;act("Concierge created "+title,s=>({...s,requests:[...s.requests,{id:crypto.randomUUID(),title,state:"Requested"}]}));setInput("")};
const card=(title,children)=><section className="sterling-panel"><header className="sterling-panel-head"><h2>{title}</h2></header>{children}</section>;
const button=(label,fn)=><button type="button" className="sterling-inline-link" onClick={fn}>{label}</button>;
return <div className="sterling-ecosystem" style={{display:"grid",gap:8}}>
{section==="hq"&&card("Sydney · Personal headquarters",<><p>{jobs.length} business tickets · {kpi.active} active · {data.requests.length} personal requests · {data.workouts.length} workouts logged</p><div className="sterling-drawer-actions">{[["concierge","Need Someone"],["household","Household finance"],["fitness","SyncFit"],["marketing","Growth OS"],["schedule","Calendar"]].map(([id,label])=><button key={id} onClick={()=>onSection(id)}>{label}</button>)}</div><h3>Recent simulated activity</h3>{data.activity.slice(0,4).map((a,i)=><p key={i}>{a}</p>)}</>)}
{section==="concierge"&&card("Need Someone · Service requests",<><input className="sterling-search" value={input} onChange={e=>setInput(e.target.value)} placeholder="What service do you need?" aria-label="Service request"/>{button("Create simulated request",addRequest)}{data.requests.slice(-4).map(r=><div key={r.id} className="sterling-data-row"><span>{r.title} · {r.state}</span>{r.state==="Requested"&&button("Schedule",()=>act("Scheduled "+r.title,s=>({...s,requests:s.requests.map(x=>x.id===r.id?{...x,state:"Scheduled"}:x),appointments:[...s.appointments,"Friday · "+r.title]})))}</div>)}</>)}
{section==="household"&&card("Household finance · Fictional ledger",<><h3>Available balance: ${data.balance.toLocaleString()}</h3>{button("Record simulated $125 groceries",()=>act("Recorded grocery expense",s=>({...s,balance:s.balance-125,ledger:[...s.ledger,"Groceries · $125"]})))}{data.ledger.slice(-4).map((x,i)=><p key={i}>{x}</p>)}</>)}
{section==="fitness"&&card("SyncFit · Training",<><p>Today's plan: strength and recovery</p>{button("Log completed strength session",()=>act("SyncFit logged strength session",s=>({...s,workouts:[...s.workouts,"Strength session · 35 minutes"]})))}<p>{data.workouts.length} sessions completed</p>{data.workouts.slice(-3).map((x,i)=><p key={i}>{x}</p>)}</>)}
{section==="marketing"&&card("Growth OS · Campaigns",<>{data.campaigns.map(c=><div key={c.title}><p>{c.title} · {c.state}</p>{c.state==="Draft"&&button("Approve simulated campaign",()=>act("Approved campaign "+c.title,s=>({...s,campaigns:s.campaigns.map(x=>({...x,state:"Approved locally"}))})))}</div>)}<p>No external posts are sent.</p></>)}
{section==="schedule"&&card("Personal demo appointments",<>{data.appointments.slice(-4).map((a,i)=><p key={i}>{a}</p>)}</>)}
<p className="sterling-muted">Local fictional simulation · no live integrations or AI model calls.</p>
</div>
}
