import React,{useEffect,useId,useMemo,useRef,useState} from "react";
import api,{getToken} from "../../../api/client";
import {ADDRESS_LOOKUP_DEBOUNCE_MS,ADDRESS_DATA_ATTRIBUTION,ADDRESS_DATA_ATTRIBUTION_URL,verifiedAddressSearchConfig,addressSearchDraft,addressSearchPayload,verifiedAddressSearchResults} from "./onlineAddressSearchModel.mjs";
import "./OnlineAddressSearch.css";

const EMPTY_FIELDS=Object.freeze({query:"",city:"",state:"",postal:""});
const CONFIG_PATH="/identity/address-search/config/";
const LOOKUP_PATH="/identity/address-search/";

// Held, unmounted future component. Existing manual/own-saved inputs remain
// outside this component; they are never copied into online query fields.
export default function OnlineAddressSearch({onSelect,onManual,client=api,readSession=getToken}){
 const initialSession=useRef(readSession()),alive=useRef(true),invalidated=useRef(false);
 const [cfg,setCfg]=useState(null),[configState,setConfigState]=useState("loading"),[open,setOpen]=useState(false),[consent,setConsent]=useState(false),[fields,setFields]=useState(EMPTY_FIELDS),[manualKey,setManualKey]=useState(null),[blocked,setBlocked]=useState(false),[status,setStatus]=useState("idle"),[receipt,setReceipt]=useState(null);
 const generation=useRef(0),activeController=useRef(null),activeTimer=useRef(null),lookupLock=useRef(null),noticeId=useId();
 const current=()=>alive.current&&!invalidated.current&&!!initialSession.current&&readSession()===initialSession.current;
 const cancel=()=>{generation.current++;if(activeTimer.current!==null){clearTimeout(activeTimer.current);activeTimer.current=null;}activeController.current?.abort();activeController.current=null;lookupLock.current=null;};
 const close=()=>{cancel();latestKey.current="";setOpen(false);setConsent(false);setFields(EMPTY_FIELDS);setManualKey(null);setReceipt(null);setStatus("idle");};
 useEffect(()=>{
  alive.current=true;
  const invalidate=()=>{if(!invalidated.current&&(!initialSession.current||readSession()!==initialSession.current)){invalidated.current=true;close();setCfg(null);setConfigState("unavailable");setBlocked(true);}};
  window.addEventListener("storage",invalidate);window.addEventListener("focus",invalidate);const watch=window.setInterval(invalidate,250);
  return()=>{alive.current=false;cancel();window.clearInterval(watch);window.removeEventListener("storage",invalidate);window.removeEventListener("focus",invalidate);};
 },[readSession]);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  if(!current()){setConfigState("unavailable");return()=>{active=false;controller.abort();};}
  client.get(CONFIG_PATH,{signal:controller.signal,timeout:8000}).then(response=>{
   if(!active||!current()||controller.signal.aborted)return;
   const verified=verifiedAddressSearchConfig(response?.data);
   setCfg(verified);setConfigState(verified?"ready":"unavailable");
  }).catch(()=>{if(active&&current()&&!controller.signal.aborted){setCfg(null);setConfigState("unavailable");}});
  return()=>{active=false;controller.abort();};
 },[client,readSession]);
 const draft=useMemo(()=>addressSearchDraft(fields,cfg),[fields,cfg]);
 const key=open&&consent&&cfg&&!blocked&&draft.valid&&current()&&(cfg.typeahead||manualKey===draft.key)?draft.key:"";
 const latestKey=useRef("");latestKey.current=key;
 const stopLookup=()=>{cancel();latestKey.current="";setReceipt(null);setManualKey(null);setStatus("idle");};
 const edit=(name,value)=>{const next={...fields,[name]:value},normalized=addressSearchDraft(next,cfg);if(!draft.valid||!normalized.valid||normalized.key!==draft.key)stopLookup();setFields(next);};
 const toggle=value=>{stopLookup();setConsent(value===true);};
 useEffect(()=>{
  if(!key||!cfg||!current())return;
  const version=++generation.current,controller=new AbortController();
  activeController.current=controller;
  const valid=()=>current()&&generation.current===version&&latestKey.current===key&&!controller.signal.aborted;
  setReceipt(null);setStatus("waiting");
  activeTimer.current=setTimeout(async()=>{
   activeTimer.current=null;if(!valid()||lookupLock.current===key)return;
   const requestId=globalThis.crypto?.randomUUID?.();
   const payload=addressSearchPayload(draft,true,requestId);
   if(!payload){if(valid()){setBlocked(true);setConsent(false);setStatus("unavailable");}return;}
   lookupLock.current=key;setStatus("searching");
   try{
    const response=await client.post(LOOKUP_PATH,payload,{signal:controller.signal,timeout:8000});
    if(!valid())return;
    const rows=verifiedAddressSearchResults(response?.data,cfg,requestId);
    if(!rows){setBlocked(true);setConsent(false);setReceipt(null);setStatus("unavailable");return;}
    setReceipt({key,rows});setStatus(rows.length?"ready":"empty");
   }catch(error){
    if(valid()){
     // Unknown, rate-limited, failed or unverified lookup may already have
     // consumed quota. Do not retry automatically or keep searching this session.
     setBlocked(true);setConsent(false);setReceipt(null);setStatus(error?.response?.status===429?"limited":"unavailable");
    }
   }finally{if(valid())lookupLock.current=null;}
  },ADDRESS_LOOKUP_DEBOUNCE_MS);
  return()=>{if(activeTimer.current!==null){clearTimeout(activeTimer.current);activeTimer.current=null;}controller.abort();if(activeController.current===controller)activeController.current=null;if(generation.current===version){generation.current++;lookupLock.current=null;}};
 },[key,cfg,client,readSession]);
 const rows=key&&receipt?.key===key&&current()?receipt.rows:[];
 const choose=row=>{
  if(!current()||!open||!consent||!cfg||!key||receipt?.key!==key||latestKey.current!==key||!rows.some(item=>item.key===row.key))return;
  // Explicit user selection only; caller receives a local address, not a booking.
  close();onSelect?.(row);
 };
 const manual=()=>{close();onManual?.();};
 if(!current()||blocked)return <section className="sw-online-address-search" aria-label="Online address search"><p role="status">{status==="limited"?"Online search has reached its current limit.":"Online address search is unavailable."} Continue with your saved or manually entered address.</p><button type="button" onClick={manual}>Use manual entry</button></section>;
 if(configState!=="ready"||!cfg)return <section className="sw-online-address-search" aria-label="Online address search"><p role="status">{configState==="loading"?"Checking online address search availability…":"Online address search is unavailable. Use a saved address or enter one manually."}</p></section>;
 if(!open)return <section className="sw-online-address-search" aria-label="Online address search"><button type="button" onClick={()=>{if(current()&&cfg){setOpen(true);setConsent(false);setFields(EMPTY_FIELDS);setManualKey(null);setReceipt(null);setStatus("idle");}}}>Search online addresses</button><p>Optional. Manual and saved locations never use online search.</p></section>;
 return <section className="sw-online-address-search" aria-label="Online address search">
  <div className="sw-online-address-heading"><strong>Online place search</strong><button type="button" onClick={manual}>Back to manual</button></div>
  <p id={noticeId}>Share only the place or street address and optional city/state/ZIP with Geoapify to find matching addresses. Do not include contact details, trip purpose, medical or appointment information. No GPS, booking, payment or automatic save.</p>
  <label className="sw-online-address-consent"><input type="checkbox" checked={consent} onChange={e=>toggle(e.target.checked)}/> I agree to send this place search to Geoapify. {cfg.typeahead?"While this is checked, typing searches after a short pause.":"Press Search for each lookup."}</label>
  <label>Place or street address<input aria-describedby={noticeId} autoComplete="off" value={fields.query} onChange={e=>edit("query",e.target.value)} maxLength={cfg.max} placeholder="e.g. YMCA" /></label>
  <div className="sw-online-address-bias"><label>City (optional)<input autoComplete="off" value={fields.city} onChange={e=>edit("city",e.target.value)} maxLength={100}/></label><label>State (optional)<input autoComplete="off" value={fields.state} onChange={e=>edit("state",e.target.value)} maxLength={2} placeholder="AL"/></label><label>ZIP (optional)<input autoComplete="off" value={fields.postal} onChange={e=>edit("postal",e.target.value)} maxLength={5} inputMode="numeric"/></label></div>
  {!draft.valid&&fields.query.trim()&&<p role="status">{draft.reason}</p>}
  {!cfg.typeahead&&<button type="button" disabled={!consent||!draft.valid||manualKey===draft.key||status==="waiting"||status==="searching"} onClick={()=>{if(current()&&consent&&draft.valid)setManualKey(draft.key);}}>Search addresses</button>}
  {status==="waiting"&&key&&<p role="status">Waiting to search…</p>}{status==="searching"&&key&&<p role="status">Searching online addresses…</p>}{status==="empty"&&key&&<p role="status">No matching address. Refine the place or use manual entry.</p>}
  {rows.length>0&&<div className="sw-online-address-results" role="group" aria-label="Online address matches">{rows.map(row=><button key={row.key} type="button" onClick={()=>choose(row)}>{row.formattedAddress}</button>)}</div>}
  <p className="sw-online-address-credit"><a href={cfg.attributionUrl} target="_blank" rel="noopener noreferrer">{cfg.attribution}</a> · <a href={ADDRESS_DATA_ATTRIBUTION_URL} target="_blank" rel="noopener noreferrer">{ADDRESS_DATA_ATTRIBUTION}</a></p>
 </section>;
}
