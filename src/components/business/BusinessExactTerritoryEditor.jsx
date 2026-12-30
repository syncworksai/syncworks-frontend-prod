import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../api/client";
import {ownerTerritoryReceipt,parseTerritoryZipList,verifiedTerritorySave} from "./exactTerritoryModel.mjs";
import "./BusinessExactTerritoryEditor.css";

export default function BusinessExactTerritoryEditor({businessId,ownerKey}){
 const session=getToken(),identity=String(ownerKey||""),scopeKey=identity&&session&&businessId?identity+":"+String(businessId):"";
 const latest=useRef(null);latest.current={scopeKey,session};
 const [state,setState]=useState({status:"loading",receipt:null,scopeKey:"",session:null}),[draft,setDraft]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[retry,setRetry]=useState(0);
 const lock=useRef(false),generation=useRef(0);
 const current=()=>latest.current?.scopeKey===scopeKey&&latest.current?.session===session&&getToken()===session;
 useEffect(()=>{
  const requestVersion=++generation.current,controller=new AbortController();lock.current=false;setBusy(false);setNotice("");setConfirmed(false);setDraft("");setState({status:"loading",receipt:null,scopeKey,session});
  const valid=()=>current()&&generation.current===requestVersion&&!controller.signal.aborted;
  if(!scopeKey){setState({status:"unavailable",receipt:null,scopeKey,session});return ()=>controller.abort();}
  api.get(`/businesses/${encodeURIComponent(String(businessId))}/territory/`,{signal:controller.signal,timeout:12000}).then(({data})=>{
   if(!valid())return;const receipt=ownerTerritoryReceipt(data,businessId);setState({status:receipt?"ready":"unavailable",receipt,scopeKey,session});if(receipt)setDraft(receipt.zipCodes.join("\n"));
  }).catch(error=>{if(valid())setState({status:[403,404].includes(error?.response?.status)?"restricted":"unavailable",receipt:null,scopeKey,session})});
  return ()=>{controller.abort();generation.current++;};
 },[scopeKey,session,businessId,retry]);
 const receipt=state.scopeKey===scopeKey&&state.session===session&&current()?state.receipt:null;
 const parsed=parseTerritoryZipList(draft);
 const changed=receipt&&(receipt.mode!=="EXPLICIT_ZIP"||parsed.valid&&(parsed.zipCodes.length!==receipt.zipCodes.length||parsed.zipCodes.some(code=>!receipt.zipCodes.includes(code))));
 async function save(){
  if(!receipt||!confirmed||!parsed.valid||!changed||!current()||lock.current)return;
  const expected=[...parsed.zipCodes],requestVersion=generation.current;lock.current=true;setBusy(true);setNotice("");
  try{
   const {data}=await api.patch(`/businesses/${encodeURIComponent(String(businessId))}/territory/`,{zip_codes:expected});
   if(!current()||generation.current!==requestVersion)return;const saved=verifiedTerritorySave(data,businessId,expected);
   if(!saved){setState({status:"unavailable",receipt:null,scopeKey,session});setNotice("Save could not be verified. Reload territory before making another change.");return;}
   setState({status:"ready",receipt:saved,scopeKey,session});setDraft(saved.zipCodes.join("\n"));setConfirmed(false);setNotice("Exact ZIP coverage saved and verified.");
  }catch(error){if(current()&&generation.current===requestVersion){setState({status:[403,404].includes(error?.response?.status)?"restricted":"unavailable",receipt:null,scopeKey,session});setNotice("Save was not confirmed. Reload territory before trying again.");}}
  finally{if(current()&&generation.current===requestVersion){lock.current=false;setBusy(false);}}
 }
 return <section className="sw-exact-territory" aria-label="Exact service ZIP coverage"><h3>Exact service ZIP coverage</h3>
  {!receipt?<><p role="status">{state.status==="loading"?"Checking owner coverage permission…":state.status==="restricted"?"Only the selected business owner can edit exact ZIP coverage.":"Exact ZIP territory could not be verified. No changes are enabled."}</p>{notice&&<p role="alert">{notice}</p>}{state.status!=="loading"&&<button type="button" onClick={()=>setRetry(n=>n+1)}>Reload territory</button>}</>:<>
   <p>{receipt.mode==="LEGACY"?"Current routing is legacy. Saving this exact list replaces legacy coverage for matching; your saved headquarters and radius are not deleted.":"Current routing is exact ZIP only. Saved headquarters and radius do not add ZIPs to this territory."}</p>
   <p className="sw-exact-territory-sub">Saved base ZIP: {receipt.baseZip||"Not entered"} · {receipt.radius} miles. Include the base ZIP explicitly if you serve it.</p>
   <label>ZIP codes served (five digits, one per line or separated by commas)<textarea aria-label="Exact service ZIP codes" value={draft} onChange={e=>{setDraft(e.target.value);setConfirmed(false);setNotice("");}} disabled={busy} rows={4} placeholder="36117, 36116" maxLength={3500}/></label>
   {parsed.valid?<p>{parsed.zipCodes.length} ZIP codes in draft; {receipt.zipCodes.length} verified saved.</p>:<p role="alert">{parsed.error}</p>}
   {parsed.valid&&parsed.zipCodes.length===0&&<p className="sw-exact-territory-warning">An empty explicit territory stops all matching until you save ZIP codes.</p>}
   {parsed.valid&&changed&&<label className="sw-exact-territory-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={busy}/> I confirm this exact ZIP list replaces legacy coverage for matching.</label>}
   <button type="button" disabled={!parsed.valid||!changed||!confirmed||busy} onClick={save}>{busy?"Saving…":"Save exact ZIP coverage"}</button>
   {notice&&<p role="status">{notice}</p>}<p className="sw-exact-territory-sub">Matching still requires the exact service, provider eligibility and fulfillment preference. Availability is not verified.</p>
  </>}
 </section>;
}
