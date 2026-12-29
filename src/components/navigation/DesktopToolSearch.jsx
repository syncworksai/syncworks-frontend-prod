import React,{useEffect,useRef,useState} from "react";
import {Search} from "lucide-react";
import {desktopToolMatches} from "../customer/desktopHomeReferenceModel.mjs";
export default function DesktopToolSearch({navigate}){
 const ref=useRef(null),[query,setQuery]=useState(""),[focused,setFocused]=useState(false);
 const results=desktopToolMatches(query);
 useEffect(()=>{const key=event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();ref.current?.focus()}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[]);
 const choose=route=>{navigate(route);setQuery("");setFocused(false);ref.current?.blur()};
 return <form className="sw-desktop-tool-search" role="search" onSubmit={event=>{event.preventDefault();if(results.length)choose(results[0][1])}} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false)}} onKeyDown={event=>{if(event.key==="Escape"){setQuery("");setFocused(false);ref.current?.blur()}}}><Search size={20} aria-hidden="true"/><input ref={ref} type="search" aria-label="Find a SyncWorks tool" value={query} onFocus={()=>setFocused(true)} onChange={event=>{setQuery(event.target.value);setFocused(true)}} placeholder="Find a tool, app or workspace…"/><kbd>Ctrl K</kbd>{focused&&query.trim()&&<div className="sw-desktop-tool-results">{results.length?results.map(([label,route])=><button type="button" key={route} onClick={()=>choose(route)}>{label}</button>):<span role="status">No matching tool.</span>}</div>}</form>
}