import React,{useRef,useState,useEffect} from "react";
import {MessageSquareText,Send,X} from "lucide-react";
import WorkspaceDrawer from "../shell/WorkspaceDrawer";
import {FREE_GUIDE_GREETING,GUIDE_TOPICS,freeGuideReply} from "./sydneyFreeGuide.mjs";
import "./SydneyQuickChat.css";

// Mount only for verified free account; key by owner/session so changing
// accounts clears the local conversation. No backend/provider calls.
export default function SydneyFreeGuide({onDismiss,onViewPlans,portrait}){
 const [draft,setDraft]=useState(""),[topic,setTopic]=useState(""),[turns,setTurns]=useState([]);
 const body=useRef(null);
 useEffect(()=>{if(body.current)body.current.scrollTop=body.current.scrollHeight;},[turns.length]);
 const send=message=>{
  const question=typeof message==="string"?message.trim().slice(0,500):"";
  if(!question)return;
  const answer=freeGuideReply(question,topic);
  setTopic(answer.topic);setTurns(old=>[...old.slice(-11),{question,...answer}]);setDraft("");
 };
 return <WorkspaceDrawer label="Sydney free guide" variant="sheet" onDismiss={onDismiss} data-sydney-free-guide="true">
   <section className="sw-sydney-quick-chat" aria-label="Sydney free guide">
    <header>{portrait?<img src={portrait} alt=""/>:<MessageSquareText size={24}/>}<div><h2>Sydney</h2><small>Free setup guide · No AI credits</small></div><button type="button" aria-label="Close Sydney" onClick={onDismiss}><X size={22}/></button></header>
    <div className="sw-sydney-quick-body" ref={body} aria-live="polite">
     <div className="sw-sydney-bubble sw-sydney-incoming"><small>Sydney · Free guide</small><p>{FREE_GUIDE_GREETING}</p></div>
     {turns.map((turn,index)=><div className="sw-sydney-quick-turn" key={index}><div className="sw-sydney-bubble sw-sydney-outgoing"><span className="sr-only">You</span><p>{turn.question}</p></div><div className="sw-sydney-bubble sw-sydney-incoming"><small>Sydney · Free guide</small><p>{turn.text}</p>{turn.showPlans&&typeof onViewPlans==="function"&&<button type="button" className="sw-sydney-quick-example" onClick={onViewPlans}>Explore plans</button>}</div></div>)}
     {!turns.length&&<div aria-label="Choose a topic">{GUIDE_TOPICS.map(item=><button type="button" className="sw-sydney-quick-example" key={item.id} onClick={()=>send(item.label)}>{item.label}</button>)}</div>}
    </div>
    <p className="sw-sydney-chat-status">Built-in help only. No connected data, external actions or AI credit usage.</p>
    <form onSubmit={event=>{event.preventDefault();send(draft);}}><label><span className="sr-only">Ask Sydney for setup help</span><textarea rows={2} value={draft} maxLength={500} onChange={event=>setDraft(event.target.value)} placeholder="How can I help you get started?"/></label><button type="submit" aria-label="Send to Sydney free guide" disabled={!draft.trim()}><Send size={20}/></button></form>
   </section></WorkspaceDrawer>
}
