import React,{useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,BookOpen,ChevronRight,LifeBuoy,Search,MessageSquareText,X} from "lucide-react";
import {useAnchoredPhoneDrawer} from "../shell/useAnchoredPhoneDrawer";
import ResponsiveWorkspaceDrawer from "../shell/ResponsiveWorkspaceDrawer";
import {HELP_GUIDES,HELP_QUICK_TOPICS,searchHelp,guideLinkAllowed} from "./helpGuides.mjs";
import "./HelpCenterPhone.css";
import DownloadGuideButton from "./DownloadGuideButton";

export default function MobileHelpCenter({requested,navigate,back,permissions}){
 const ref=useRef(null);
 useAnchoredPhoneDrawer(ref,true,"nav.sw-role-mobile-nav,nav[data-simple-customer-nav=true]");
 const [query,setQuery]=useState(""),[audience,setAudience]=useState("All"),[page,setPage]=useState(0);
 const [selected,setSelected]=useState(HELP_GUIDES.some(row=>row.key===requested)?requested:null);
 useEffect(()=>{if(HELP_GUIDES.some(row=>row.key===requested))setSelected(requested)},[requested]);
 useEffect(()=>{setPage(0)},[query,audience]);
 const results=useMemo(()=>{
  if(query.trim()||audience!=="All")return searchHelp(query,audience);
  return [...HELP_QUICK_TOPICS.map(key=>HELP_GUIDES.find(row=>row.key===key)).filter(Boolean),...HELP_GUIDES.filter(row=>!HELP_QUICK_TOPICS.includes(row.key))];
 },[query,audience]);
 const count=Math.max(1,Math.ceil(results.length/6)),at=Math.min(page,count-1),guide=HELP_GUIDES.find(row=>row.key===selected);
 const support=(view)=>{setSelected(null);navigate("/support?view="+view+"&return=%2Flearn",{state:{returnTo:"/learn"}})};
 return <main ref={ref} data-help-phone="true" className="sw-help-phone" aria-label="Help center">
  <header><button type="button" aria-label="Back to previous workspace" onClick={()=>navigate(back)}><ArrowLeft size={19}/></button><div><h1>Help center</h1><small>Quick answers & support</small></div><DownloadGuideButton compact audience={audience} permissions={permissions}/></header>
  <section className="sw-help-search"><h2>Quick Help</h2><p>Instant built-in guide suggestions, not live chat or paid AI.</p><label><Search size={17}/><input type="search" aria-label="Ask a help question" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Ask how to do something"/></label><select aria-label="Guide category" value={audience} onChange={e=>setAudience(e.target.value)}>{["All","Personal","Business","Property"].map(value=><option key={value} value={value}>{value==="All"?"All topics":value}</option>)}</select></section>
  <div className="sw-help-list" aria-label="Suggested help guides">{query.trim()&&<p role="status">{results.length?results.length+" matching guides":"No matching guide. Try another question or contact Support."}</p>}
  {results.slice(at*6,at*6+6).map(row=><button type="button" key={row.key} onClick={()=>setSelected(row.key)}><BookOpen size={18}/><span><strong>{row.title}</strong><small>{row.audience}</small></span><ChevronRight size={16}/></button>)}</div>
  {count>1&&<div className="sw-help-pages"><button type="button" disabled={at===0} onClick={()=>setPage(at-1)}>Previous</button><span>{at+1}/{count}</span><button type="button" disabled={at>=count-1} onClick={()=>setPage(at+1)}>More guides</button></div>}
  <footer className="sw-help-actions"><button type="button" onClick={()=>support("new")}><LifeBuoy size={18}/>Create support ticket</button><button type="button" onClick={()=>support("history")}><MessageSquareText size={18}/>My tickets</button></footer>
  {guide&&<ResponsiveWorkspaceDrawer label={guide.title} variant="side" onDismiss={()=>setSelected(null)} drawerProps={{"data-help-guide":"true"}}>{()=> <div className="sw-help-guide"><header><h2>{guide.title}</h2><button type="button" aria-label="Close guide" onClick={()=>setSelected(null)}><X size={20}/></button></header><div className="sw-help-guide-body"><p>{guide.summary}</p><ol>{guide.steps.map((step,i)=><li key={i}><b>{i+1}</b><span>{step}</span></li>)}</ol>{!guideLinkAllowed(guide,permissions)&&<p>Switch to an authorized workspace in the hamburger menu to use this guide.</p>}</div><footer>{guideLinkAllowed(guide,permissions)&&<button type="button" onClick={()=>{setSelected(null);navigate(guide.route,{state:{returnTo:"/learn"}})}}>{guide.action}</button>}<button type="button" onClick={()=>support("new")}>Still need help?</button></footer></div>}</ResponsiveWorkspaceDrawer>}
 </main>;
}
