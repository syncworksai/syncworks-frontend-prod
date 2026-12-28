import React,{useEffect,useRef,useState} from "react";
import {Maximize2,MessageSquareText,Send,X} from "lucide-react";
import api,{getToken} from "../../api/client";
import WorkspaceDrawer from "../shell/WorkspaceDrawer";
import "./SydneyQuickChat.css";
import {describeSydneyReply} from "./sydneyQuickChatPresentation.mjs";
import {quickTaskIntent} from "./sydneyQuickTaskIntent.mjs";
function SydneyTurn({turn}){const reply=describeSydneyReply(turn.answer);return <div className="sw-sydney-quick-turn"><div className="sw-sydney-bubble sw-sydney-outgoing"><span className="sr-only">You</span><p>{turn.question}</p></div><div className="sw-sydney-bubble sw-sydney-incoming"><small>{turn.quick?"Sydney · Quick answer":"Sydney"}</small>{reply.collapsed?<details><summary>{reply.label}</summary><p>{reply.text}</p></details>:<p>{reply.text}</p>}</div></div>;}

export default function SydneyQuickChat({owner,session,draft,setDraft,onDismiss,onExpand,portrait}){
 const [status,setStatus]=useState(null),[history,setHistory]=useState([]),[notice,setNotice]=useState("Checking Sydney access…"),[busy,setBusy]=useState(false),[turns,setTurns]=useState([]);
 const generation=useRef(0),bodyRef=useRef(null),requestRef=useRef(null);
 const [checking,setChecking]=useState(true),[historyLoading,setHistoryLoading]=useState(false);
 useEffect(()=>{const body=bodyRef.current;if(body)body.scrollTop=body.scrollHeight},[history.length,turns.length]);
 const valid=(g)=>g===generation.current&&session===getToken();
 async function check(){
  if(requestRef.current)return;
  const g=++generation.current,controller=new AbortController();requestRef.current=controller;
  setStatus(null);setHistory([]);setChecking(true);setHistoryLoading(false);setNotice("Opening Sydney…");
  if(!owner||!session||session!==getToken()){requestRef.current=null;onDismiss();return;}
  try{
   const r=await api.get("/sync-ai/assistant/quick-chat/",{expectedAuthToken:session,signal:controller.signal,timeout:8000});
   if(!valid(g))return;
   const data=r.data;
   if(String(data?.user_id)!==owner||data?.access!==true){setNotice("Sydney access could not be verified.");return;}
   setStatus(data);setChecking(false);
   setNotice(data.chat_ready===true?"Ready to chat.":data.quick_tasks_ready===true?"Quick answers available. AI chat is paused.":data.provider_ready===true?"Messaging is paused until usage limits are verified.":"Sydney is offline right now. You can still read saved messages and write a draft.");
   if(data.history_available===true){
    setHistoryLoading(true);
    try{
     const response=await api.get("/sync-ai/assist/pilot/chief/agent/",{params:{view:"conversations"},expectedAuthToken:session,signal:controller.signal,timeout:8000});
     if(!valid(g))return;
     const conversations=Array.isArray(response.data?.conversations)?response.data.conversations:[];
     const latest=conversations.find(row=>Array.isArray(row.turns)&&row.turns.some(turn=>turn.speaker_id==="executive-female"));
     setHistory(latest?(latest.turns||[]).filter(turn=>turn.speaker_id==="executive-female").slice(-3):[]);
    }catch{if(valid(g))setHistory([])}finally{if(valid(g))setHistoryLoading(false)}
   }
  }catch{if(valid(g))setNotice("Sydney connection unavailable. No message was sent.")}
  finally{if(requestRef.current===controller)requestRef.current=null;if(valid(g))setChecking(false)}
 }
 useEffect(()=>{void check();const update=()=>{if(session!==getToken())onDismiss()};window.addEventListener("storage",update);return()=>{generation.current++;requestRef.current?.abort();requestRef.current=null;window.removeEventListener("storage",update)}},[owner,session]);
 const verified=status?.access===true&&String(status?.user_id)===owner&&session===getToken();
 const ready=verified&&status?.provider_ready===true&&status?.chat_ready===true;
 const quick=verified&&status?.quick_tasks_ready===true&&quickTaskIntent(draft);
 async function send(event){event.preventDefault();if((!ready&&!quick)||busy||!draft.trim())return;
  const message=draft.trim(),g=generation.current,isQuick=quick;
  setBusy(true);
  try{
   const r=await api.post("/sync-ai/assistant/quick-chat/",{message,...(isQuick?{time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone}:{})},{expectedAuthToken:session,timeout:20000});
   if(!valid(g))return;
   if(typeof r.data?.message!=="string"||!r.data.message.trim()||(isQuick&&(r.data?.reply_kind!=="QUICK_TASKS"||String(r.data?.user_id)!==owner))){setNotice("No reply was confirmed. Your draft remains here.");return;}
   setTurns(current=>[...current,{question:message,answer:r.data.message,quick:isQuick}]);setDraft("");
   if(isQuick)setNotice("Quick answers available. AI chat is paused.");
  }catch{if(valid(g))setNotice("Could not check your saved tasks. Your draft remains here.")}
  finally{if(valid(g))setBusy(false)}
 }
 return <WorkspaceDrawer label="Sydney conversation" variant="sheet" onDismiss={onDismiss} data-sydney-quick-chat="true"><section className="sw-sydney-quick-chat" aria-label="Sydney quick conversation"><header>{portrait?<img src={portrait} alt=""/>:<MessageSquareText size={24}/>}<div><h2>Sydney</h2><small>Personal conversation</small></div><button type="button" aria-label="Expand Sydney conversation" disabled={!verified} onClick={()=>onExpand(draft)}><Maximize2 size={19}/></button><button type="button" aria-label="Close Sydney" onClick={onDismiss}><X size={22}/></button></header><div className="sw-sydney-quick-body" ref={bodyRef}>{checking?<div className="sw-sydney-opening" role="status"><div/><div/><span>Opening your conversation…</span></div>:!verified&&<button type="button" onClick={check}>Check connection</button>}{historyLoading&&<p role="status">Loading saved messages…</p>}{verified&&history.length>0&&<><small className="sw-sydney-history-label">Saved conversation</small>{history.map((turn,index)=><SydneyTurn key={index} turn={turn}/>)}</>}{verified&&turns.map((turn,index)=><SydneyTurn key={"new-"+index} turn={turn}/>)}{verified&&!historyLoading&&!history.length&&!turns.length&&<p>Your conversation will appear here.</p>}</div><p className="sw-sydney-chat-status" role="status">{notice}</p>{verified&&<form onSubmit={send}><label><span className="sr-only">Message Sydney</span><textarea rows={2} value={draft} maxLength={6000} onChange={e=>setDraft(e.target.value)} placeholder="Message Sydney…"/></label><button type="submit" aria-label="Send message to Sydney" disabled={(!ready&&!quick)||!draft.trim()||busy}><Send size={20}/></button></form>}{verified&&!ready&&!quick&&draft.trim()&&<small className="sw-sydney-quick-note">Draft only · AI chat paused. Try “What are my tasks today?”</small>}{verified&&!ready&&!draft.trim()&&status?.quick_tasks_ready===true&&<button type="button" className="sw-sydney-quick-example" onClick={()=>setDraft("What are my tasks today?")}>What are my tasks today?</button>}</section></WorkspaceDrawer>
}
