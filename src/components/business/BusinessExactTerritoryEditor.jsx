import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../api/client";
import {ownerTerritoryReceipt,parseTerritoryZipList,verifiedTerritorySave} from "./exactTerritoryModel.mjs";
import "./BusinessExactTerritoryEditor.css";

export default function BusinessExactTerritoryEditor({businessId,ownerKey}){
 const session=getToken(),identity=String(ownerKey||""),scopeKey=identity&&session&&businessId?identity+":"+String(businessId):"";
 const latest=useRef(null);latest.current={scopeKey,session};
 const [state,setState]=useState({status:"loading",receipt:null,scopeKey:"",session:null}),[draft,setDraft]=useState(""),[draftMode,setDraftMode]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[retry,setRetry]=useState(0);
 const lock=useRef(false),generation=useRef(0);
 const current=()=>latest.current?.scopeKey===scopeKey&&latest.current?.session===session&&getToken()===session;
 useEffect(()=>{
  const requestVersion=++generation.current,controller=new AbortController();lock.current=false;setBusy(false);setNotice("");setConfirmed(false);setDraft("");setDraftMode("");setState({status:"loading",receipt:null,scopeKey,session});
  const valid=()=>current()&&generation.current===requestVersion&&!controller.signal.aborted;
  if(!scopeKey){setState({status:"unavailable",receipt:null,scopeKey,session});return ()=>controller.abort();}
  api.get(`/businesses/${encodeURIComponent(String(businessId))}/territory/`,{signal:controller.signal,timeout:12000}).then(({data})=>{
   if(!valid())return;const receipt=ownerTerritoryReceipt(data,businessId);setState({status:receipt?"ready":"unavailable",receipt,scopeKey,session});if(receipt){setDraft(receipt.zipCodes.join("\n"));setDraftMode(receipt.mode==="LEGACY"?receipt.recommendedMode:receipt.mode);}
  }).catch(error=>{if(valid())setState({status:[403,404].includes(error?.response?.status)?"restricted":"unavailable",receipt:null,scopeKey,session})});
  return ()=>{controller.abort();generation.current++;};
 },[scopeKey,session,businessId,retry]);
 const receipt=state.scopeKey===scopeKey&&state.session===session&&current()?state.receipt:null;
 const parsed=parseTerritoryZipList(draft);
 const validMode=draftMode==="ZIP_ONLY"||draftMode==="COMBINED";
 const changed=receipt&&validMode&&(receipt.mode!==draftMode||parsed.valid&&(parsed.zipCodes.length!==receipt.zipCodes.length||parsed.zipCodes.some(code=>!receipt.zipCodes.includes(code))));
 async function save(){
  if(!receipt||!confirmed||!parsed.valid||!validMode||!changed||!current()||lock.current)return;
  const expected=[...parsed.zipCodes],expectedMode=draftMode,requestVersion=generation.current;lock.current=true;setBusy(true);setNotice("");
  try{
   const {data}=await api.patch(`/businesses/${encodeURIComponent(String(businessId))}/territory/`,{mode:expectedMode,zip_codes:expected});
   if(!current()||generation.current!==requestVersion)return;const saved=verifiedTerritorySave(data,businessId,expectedMode,expected);
   if(!saved){setState({status:"unavailable",receipt:null,scopeKey,session});setNotice("Save could not be verified. Reload territory before making another change.");return;}
   setState({status:"ready",receipt:saved,scopeKey,session});setDraft(saved.zipCodes.join("\n"));setDraftMode(saved.mode);setConfirmed(false);setNotice("Service coverage settings saved and verified.");
  }catch(error){if(current()&&generation.current===requestVersion){setState({status:[403,404].includes(error?.response?.status)?"restricted":"unavailable",receipt:null,scopeKey,session});setNotice("Save was not confirmed. Reload territory before trying again.");}}
  finally{if(current()&&generation.current===requestVersion){lock.current=false;setBusy(false);}}
 }
 return <section className="sw-exact-territory" aria-label="Service coverage"><h3>Service coverage</h3>
  {!receipt?<><p role="status">{state.status==="loading"?"Checking owner coverage permission…":state.status==="restricted"?"Only the selected business owner can edit service coverage.":"Service coverage could not be verified. No changes are enabled."}</p>{notice&&<p role="alert">{notice}</p>}{state.status!=="loading"&&<button type="button" onClick={()=>setRetry(n=>n+1)}>Reload coverage</button>}</>:<>
   <p>{receipt.mode==="LEGACY"?"Current routing is legacy. Review a coverage mode to replace it; saved headquarters and radius are not deleted.":receipt.mode==="COMBINED"?"Current routing is nearby radius plus additional ZIPs.":"Current routing is ZIP-only; saved radius does not expand it."}</p>
   <p className="sw-exact-territory-sub">Saved base ZIP: {receipt.baseZip||"Not entered"} · saved radius {receipt.radius} miles. {draftMode==="COMBINED"?(receipt.effectiveRadius==null?"Effective radius unavailable.":"Effective radius "+receipt.effectiveRadius+" miles (maximum 200)."):"Radius is ignored in ZIP-only."} Straight-line ZIP centroid distance, not driving distance or availability.</p>
   <fieldset className="sw-exact-territory-modes"><legend>Choose a coverage mode</legend>
    <label><input type="radio" name={"coverage-"+scopeKey} value="COMBINED" checked={draftMode==="COMBINED"} onChange={()=>{setDraftMode("COMBINED");setConfirmed(false);setNotice("");}} disabled={busy}/> <span>Nearby radius + additional ZIPs{receipt.recommendedMode==="COMBINED"?" (recommended)":""}<small>Matches your saved base ZIP, explicitly added ZIPs, or ZIPs within a verified local radius.</small></span></label>
    <label><input type="radio" name={"coverage-"+scopeKey} value="ZIP_ONLY" checked={draftMode==="ZIP_ONLY"} onChange={()=>{setDraftMode("ZIP_ONLY");setConfirmed(false);setNotice("");}} disabled={busy}/> <span>ZIP codes only{receipt.recommendedMode==="ZIP_ONLY"?" (recommended)":""}<small>Only the exact list below. No radius or city expansion.</small></span></label>
   </fieldset>
   {draftMode==="COMBINED"&&<p className="sw-exact-territory-sub">{receipt.mode==="ZIP_ONLY"?"Radius evidence will be checked when combined settings are saved.":receipt.radiusEvidence==="LOCAL_POSTAL_DATA_AVAILABLE"?"Local base ZIP centroid is available. Each requested ZIP must also have valid distance evidence.":"Local radius evidence is currently unavailable. Unknown distances will not match; a valid base ZIP and explicit ZIPs still can."}</p>}
   <label>{draftMode==="COMBINED"?"Additional ZIP codes served":"ZIP codes served"} (five digits, one per line or separated by commas)<textarea aria-label="Exact service ZIP codes" value={draft} onChange={e=>{setDraft(e.target.value);setConfirmed(false);setNotice("");}} disabled={busy} rows={4} placeholder="36117, 36116" maxLength={3500}/></label>
   {parsed.valid?<p>{parsed.zipCodes.length} ZIP codes in draft; {receipt.zipCodes.length} verified saved.</p>:<p role="alert">{parsed.error}</p>}
   {parsed.valid&&parsed.zipCodes.length===0&&<p className="sw-exact-territory-warning">{draftMode==="ZIP_ONLY"?"An empty ZIP-only territory stops all matching until you save ZIP codes.":"No additional ZIPs. Only valid saved base ZIP and verified local radius matching remain."}</p>}
   {parsed.valid&&changed&&<label className="sw-exact-territory-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={busy}/> I confirm the selected coverage mode and ZIP list for matching.</label>}
   <button type="button" disabled={!validMode||!parsed.valid||!changed||!confirmed||busy} onClick={save}>{busy?"Saving…":"Save service coverage"}</button>
   {notice&&<p role="status">{notice}</p>}<p className="sw-exact-territory-sub">City/state areas are planned only, not active for verified matching. Matching still requires exact service, eligibility and fulfillment preference. Availability is not verified.</p>
  </>}
 </section>;
}
