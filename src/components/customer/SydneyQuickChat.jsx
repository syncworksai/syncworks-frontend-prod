import React,{useEffect,useRef,useState} from "react";
import {Maximize2,MessageSquareText,Phone,Mic,Square,Send,X} from "lucide-react";
import api,{getToken} from "../../api/client";
import WorkspaceDrawer from "../shell/WorkspaceDrawer";
import "./SydneyQuickChat.css";
import {describeSydneyReply} from "./sydneyQuickChatPresentation.mjs";
import {quickTaskIntent,quickBriefIntent} from "./sydneyQuickTaskIntent.mjs";
function SydneyTurn({turn}){const reply=describeSydneyReply(turn.answer);return <div className="sw-sydney-quick-turn"><div className="sw-sydney-bubble sw-sydney-outgoing"><span className="sr-only">You</span><p>{turn.question}</p></div><div className="sw-sydney-bubble sw-sydney-incoming"><small>{turn.brief?"Sydney · Daily brief (no AI credits)":turn.quick?"Sydney · Quick answer":"Sydney"}</small>{reply.collapsed&&!turn.brief?<details><summary>{reply.label}</summary><p>{reply.text}</p></details>:<p>{reply.text}</p>}</div></div>;}

export default function SydneyQuickChat({owner,session,draft,setDraft,receipt,setReceipt,onDismiss,onExpand,portrait}){
 const [status,setStatus]=useState(null),[history,setHistory]=useState([]),[notice,setNotice]=useState("Checking Sydney access…"),[busy,setBusy]=useState(false),[turns,setTurns]=useState([]);
 const generation=useRef(0),bodyRef=useRef(null),requestRef=useRef(null);
 const [callOpen,setCallOpen]=useState(false),[voiceRecording,setVoiceRecording]=useState(false),[voiceNote,setVoiceNote]=useState("");
 const voiceRef=useRef(null),voiceTimer=useRef(null);
 const [checking,setChecking]=useState(true),[historyLoading,setHistoryLoading]=useState(false),[serverTurns,setServerTurns]=useState([]);
 useEffect(()=>{const body=bodyRef.current;if(body)body.scrollTop=body.scrollHeight},[history.length,turns.length,serverTurns.length]);
 const valid=(g)=>g===generation.current&&session===getToken();
 async function check(){
  if(requestRef.current)return;
  const g=++generation.current,controller=new AbortController();requestRef.current=controller;
  setStatus(null);setHistory([]);setServerTurns([]);setChecking(true);setHistoryLoading(false);setNotice("Opening Sydney…");
  if(!owner||!session||session!==getToken()){requestRef.current=null;onDismiss();return;}
  try{
   const r=await api.get("/sync-ai/assistant/quick-chat/",{expectedAuthToken:session,signal:controller.signal,timeout:8000});
   if(!valid(g))return;
   const data=r.data;
   if(String(data?.user_id)!==owner||data?.access!==true){setNotice("Sydney access could not be verified.");return;}
   setStatus(data);setChecking(false);
   if(Array.isArray(data.recent_text_turns))setServerTurns(data.recent_text_turns.filter(row=>typeof row.request_id==="string"&&typeof row.question==="string"&&typeof row.answer==="string"));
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
 useEffect(()=>{void check();const update=()=>{if(session!==getToken()){releaseVoice();onDismiss();}};window.addEventListener("storage",update);return()=>{generation.current++;requestRef.current?.abort();requestRef.current=null;releaseVoice();window.removeEventListener("storage",update)}},[owner,session]);
 function releaseVoice(){
  if(voiceTimer.current!==null){window.clearTimeout(voiceTimer.current);voiceTimer.current=null;}
  const recognition=voiceRef.current;voiceRef.current=null;
  if(recognition){recognition.onresult=recognition.onend=recognition.onerror=null;try{recognition.abort();}catch{/* already stopped */}}
 }
 const recognitionClass=typeof window!=="undefined"&&(window.SpeechRecognition||window.webkitSpeechRecognition);
 function toggleCall(){if(!verified)return;if(callOpen){releaseVoice();setVoiceRecording(false);setVoiceNote("");}setCallOpen(!callOpen);}
 useEffect(()=>{if(callOpen&&bodyRef.current)bodyRef.current.scrollTop=0;},[callOpen]);
 function stopVoiceDraft(){releaseVoice();setVoiceRecording(false);setVoiceNote("Dictation cancelled. Your draft is unchanged.");}
 function startVoiceDraft(){
  // This is an explicit one-shot browser transcription, not a provider call.
  // Never send, synthesize, or start listening just by opening the Call control.
  if(!verified||!recognitionClass||busy||receipt?.id||voiceRef.current)return;
  const base=draft.trim(),g=generation.current;
  let recognition;
  try{recognition=new recognitionClass();recognition.lang=navigator.language||"en-US";recognition.interimResults=false;recognition.continuous=false;voiceRef.current=recognition;}
  catch{setVoiceNote("Device dictation is unavailable. You can still type a draft.");return;}
  const current=()=>voiceRef.current===recognition&&valid(g);
  const finish=(note)=>{if(voiceRef.current!==recognition)return;const allowed=valid(g);releaseVoice();if(allowed){setVoiceRecording(false);setVoiceNote(note);}};
  recognition.onresult=(event)=>{if(!current()){if(voiceRef.current===recognition)releaseVoice();return;}const transcript=Array.from(event.results||[]).filter(row=>row.isFinal).map(row=>String(row[0]?.transcript||"")).join(" ").trim();if(!transcript)return;
   setDraft([base,transcript].filter(Boolean).join(" ").slice(0,6000));finish("Transcript added to your draft. Review it before sending; nothing was sent automatically.");};
  recognition.onerror=()=>finish("Dictation failed or microphone permission was declined. Your draft is unchanged.");
  recognition.onend=()=>finish("No completed transcript. Your draft is unchanged.");
  setVoiceRecording(true);setVoiceNote("Listening for a short phrase… Nothing will be sent to Sydney automatically.");
  try{recognition.start();if(voiceRef.current===recognition)voiceTimer.current=window.setTimeout(()=>finish("Dictation timed out. Your draft is unchanged."),20000);}
  catch{finish("Could not start device dictation. Your draft is unchanged.");}
 }
 const verified=status?.access===true&&String(status?.user_id)===owner&&session===getToken();
 const ready=verified&&status?.provider_ready===true&&status?.chat_ready===true;
 const briefIntent=quickBriefIntent(draft),briefQuick=verified&&status?.quick_brief_ready===true&&briefIntent;
 const briefBlocked=briefIntent&&!briefQuick;
 const quick=briefQuick||(verified&&status?.quick_tasks_ready===true&&quickTaskIntent(draft));
 async function send(event){event.preventDefault();if((!ready&&!quick)||busy||voiceRecording||!draft.trim()||briefBlocked)return;
  const message=draft.trim(),g=generation.current,isQuick=quick,isBrief=briefQuick;
  let requestId;
  if(!isQuick){if(receipt?.message===message)requestId=receipt.id;else{if(!window.crypto?.randomUUID){setNotice("Secure message receipt unavailable.");return;}requestId=window.crypto.randomUUID();setReceipt({id:requestId,message});}}
  setBusy(true);
  try{
   const r=await api.post("/sync-ai/assistant/quick-chat/",{message,...(isQuick?{time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone}:{request_id:requestId})},{expectedAuthToken:session,timeout:isQuick?20000:40000});
   if(!valid(g))return;
   if(typeof r.data?.message!=="string"||!r.data.message.trim()||(String(r.data?.user_id)!==owner)||(isQuick?(isBrief?r.data?.reply_kind!=="QUICK_BRIEF":r.data?.reply_kind!=="QUICK_TASKS"):(r.data?.reply_kind!=="METERED_PERSONAL"||r.data?.request_id!==requestId))){setNotice("No reply was confirmed. Your draft remains here.");return;}
   setTurns(current=>[...current,{request_id:r.data.request_id,question:message,answer:r.data.message,quick:isQuick,brief:isBrief}]);setDraft("");
   if(!isQuick){setReceipt(null);setStatus(current=>({...current,personal_usage:r.data.personal_usage||current.personal_usage,chat_ready:(r.data.personal_usage?.remaining_cents??1)>0}));}
   if(isQuick)setNotice(isBrief?"Daily brief from saved records. No AI credits used.":ready?"Ready to chat.":"Quick answers available. AI chat is paused.");
  }catch{if(valid(g))setNotice(isQuick?(isBrief?"Could not read your daily brief. Your draft remains here.":"Could not check your saved tasks. Your draft remains here."):"No reply was confirmed. Your draft and receipt remain here; retry will not send twice.")}
  finally{if(valid(g))setBusy(false)}
 }
 return <WorkspaceDrawer label="Sydney conversation" variant="sheet" onDismiss={onDismiss} data-sydney-quick-chat="true"><section className="sw-sydney-quick-chat" aria-label="Sydney quick conversation"><header>{portrait?<img src={portrait} alt=""/>:<MessageSquareText size={24}/>}<div><h2>Sydney</h2><small>Personal conversation</small></div><button type="button" aria-label="Call Sydney" title="Call Sydney: voice options" aria-expanded={callOpen} aria-controls="sw-sydney-call-options" disabled={!verified} onClick={toggleCall}><Phone size={19}/></button><button type="button" aria-label="Expand Sydney conversation" disabled={!verified||voiceRecording||!!(receipt?.id&&receipt.message===draft.trim())} onClick={()=>onExpand(draft)}><Maximize2 size={19}/></button><button type="button" aria-label="Close Sydney" onClick={onDismiss}><X size={22}/></button></header><div className="sw-sydney-quick-body" ref={bodyRef}>{callOpen&&verified&&<section id="sw-sydney-call-options" className="sw-sydney-call-options" aria-label="Sydney voice options"><strong>Live call is not connected yet</strong><p>No call, AI request or paid voice started. {recognitionClass?"You can dictate a short draft instead. Your browser may process microphone audio online. Review your transcript before sending.":"This browser does not support voice dictation. You can still type a message."}</p>{recognitionClass&&<button className="sw-sydney-voice-draft" type="button" disabled={!voiceRecording&&(busy||!!receipt?.id)} onClick={voiceRecording?stopVoiceDraft:startVoiceDraft}>{voiceRecording?<Square size={16}/>:<Mic size={16}/>}<span>{voiceRecording?"Cancel dictation":"Dictate a draft"}</span></button>}{receipt?.id&&<p>Resolve the previous message receipt before changing the draft by voice.</p>}{voiceNote&&<p role="status">{voiceNote}</p>}</section>}{checking?<div className="sw-sydney-opening" role="status"><div/><div/><span>Opening your conversation…</span></div>:!verified&&<button type="button" onClick={check}>Check connection</button>}{historyLoading&&<p role="status">Loading saved messages…</p>}{verified&&history.length>0&&<><small className="sw-sydney-history-label">Saved conversation</small>{history.map((turn,index)=><SydneyTurn key={index} turn={turn}/>)}</>}{verified&&serverTurns.filter(row=>!turns.some(turn=>turn.request_id&&turn.request_id===row.request_id)).map(row=><SydneyTurn key={row.request_id} turn={row}/>)}{verified&&turns.map((turn,index)=><SydneyTurn key={"new-"+index} turn={turn}/>)}{verified&&!historyLoading&&!history.length&&!turns.length&&!serverTurns.length&&<p>Your conversation will appear here.</p>}</div><p className="sw-sydney-chat-status" role="status">{notice}{verified&&status?.personal_usage?.warning===true&&" Your AI allowance is nearly used; no automatic top-ups."}</p>{verified&&<form onSubmit={send}><label><span className="sr-only">Message Sydney</span><textarea rows={2} value={draft} disabled={voiceRecording} maxLength={6000} onChange={e=>setDraft(e.target.value)} placeholder="Message Sydney…"/></label><button type="submit" aria-label="Send message to Sydney" disabled={(!ready&&!quick)||!draft.trim()||busy||voiceRecording||briefBlocked}><Send size={20}/></button></form>}{verified&&briefBlocked&&<small className="sw-sydney-quick-note">Daily brief is not yet available. This draft will not be sent to AI.</small>}{verified&&!briefBlocked&&!ready&&!quick&&draft.trim()&&<small className="sw-sydney-quick-note">Draft only · AI chat paused. Try “What are my tasks today?”</small>}{verified&&!voiceRecording&&!ready&&!draft.trim()&&status?.quick_tasks_ready===true&&<button type="button" className="sw-sydney-quick-example" onClick={()=>setDraft("What are my tasks today?")}>What are my tasks today?</button>}{verified&&!voiceRecording&&!draft.trim()&&status?.quick_brief_ready===true&&<button type="button" className="sw-sydney-quick-example" onClick={()=>setDraft("Give me my daily brief")}>Give me my daily brief</button>}</section></WorkspaceDrawer>
}
