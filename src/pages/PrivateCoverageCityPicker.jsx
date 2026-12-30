import React,{useEffect,useMemo,useRef,useState} from "react";

// Local Census bundle is loaded once when the founder enters this private step,
// never when typing, paging or selecting. No dynamic place/network lookup.
const PAGE_SIZE=3,COMPACT_PAGE_SIZE=2;
const EMPTY={items:[],total:0,nextOffset:null};
function splitSearch(query,state,codes){
 const text=query.trim(),m=text.match(/^(.*),\s*([A-Za-z]{2})$/);
 if(!m||!codes.includes(m[2].toUpperCase()))return {query:text,state,conflict:false};
 const explicit=m[2].toUpperCase();return {query:m[1].trim(),state:explicit,conflict:!!state&&state!==explicit};
}
export default function PrivateCoverageCityPicker({cities,onAdd,onRemove,onEdit}){
 const [directory,setDirectory]=useState(null),[status,setStatus]=useState("loading"),[retry,setRetry]=useState(0);
 const [pageSize,setPageSize]=useState(()=>typeof window!=="undefined"&&window.matchMedia("(max-width:340px)").matches?COMPACT_PAGE_SIZE:PAGE_SIZE);
 const [query,setQuery]=useState(""),[state,setState]=useState(""),[offset,setOffset]=useState(0),[selected,setSelected]=useState(null);
 const input=useRef(null),results=useRef([]);
 useEffect(()=>{let active=true;setStatus("loading");import("../components/private/censusPlaces2026.mjs").then(module=>{if(active){setDirectory(module);setStatus("ready");}}).catch(()=>{if(active){setDirectory(null);setStatus("unavailable");}});return()=>{active=false;};},[retry]);
 useEffect(()=>{const media=window.matchMedia("(max-width:340px)");const fit=()=>{setPageSize(media.matches?COMPACT_PAGE_SIZE:PAGE_SIZE);setOffset(0);setSelected(null);};media.addEventListener?.("change",fit);return()=>media.removeEventListener?.("change",fit);},[]);
 const codes=directory?.CENSUS_PLACE_STATE_CODES||[];
 const search=useMemo(()=>splitSearch(query,state,codes),[query,state,codes]);
 const page=useMemo(()=>directory&&!search.conflict&&search.query.length>=2?directory.searchCensusPlaces(search.query,{state:search.state,offset,limit:pageSize}):EMPTY,[directory,search,offset,pageSize]);
 const revise=()=>{setOffset(0);setSelected(null);onEdit?.();};
 const pageTo=value=>{setOffset(value);setSelected(null);};
 const select=row=>{setSelected(row);onEdit?.();};
 const add=()=>{
  if(!selected||!directory)return;
  const canonical=directory.getCensusPlace(selected.geoid);
  if(!canonical)return;
  if(onAdd(canonical,directory.getCensusPlace)){setQuery("");setSelected(null);setOffset(0);input.current?.focus();}
 };
 const moveFocus=(event,index)=>{
  const next=event.key==="ArrowDown"?index+1:event.key==="ArrowUp"?index-1:null;
  if(event.key==="Escape"){event.preventDefault();input.current?.focus();return;}
  if(next!==null){event.preventDefault();if(next<0)input.current?.focus();else results.current[next]?.focus();}
 };
 return <section className="sw-coverage-city-step" aria-label="Whole city planning">
   <h2>Whole city planning</h2>
   <p>2026 Census places, not all postal names. Planning only.<span className="sw-coverage-city-detail"> Includes cities/CDPs, not every neighborhood; no live routing.</span></p>
   {status==="loading"?<p role="status">Loading local Census place directory…</p>:status==="unavailable"?<><p role="alert">Local place directory is unavailable. No city can be added until it loads.</p><button type="button" onClick={()=>setRetry(n=>n+1)}>Retry directory</button></>:<>
    <div className="sw-coverage-pair">
     <label>City<input ref={input} placeholder="Montgomery or Birmingham" value={query} onChange={e=>{setQuery(e.target.value);revise();}} onKeyDown={e=>{if(e.key==="ArrowDown"&&page.items.length){e.preventDefault();results.current[0]?.focus();}}} autoComplete="off" maxLength={90}/></label>
     <label>State filter<select aria-label="City state filter" value={state} onChange={e=>{setState(e.target.value);revise();}}><option value="">All states</option>{codes.map(code=><option key={code}>{code}</option>)}</select></label>
    </div>
    <p role="status" className="sw-coverage-city-count">{search.conflict?"Typed state and filter disagree. Choose the same state or clear the filter.":search.query.length<2?"Type at least two letters to search.":page.total?("Matches "+(offset+1)+"–"+Math.min(offset+page.items.length,page.total)+" of "+page.total):"No matching Census place. Try another spelling or state."}</p>
    {page.items.length>0&&<>
     <div className="sw-coverage-city-results" role="group" aria-label="Census place matches">
      {page.items.map((row,index)=><button ref={el=>{results.current[index]=el;}} key={row.geoid} type="button" aria-pressed={selected?.geoid===row.geoid} onClick={()=>select(row)} onKeyDown={e=>moveFocus(e,index)} className="sw-coverage-city-result">
       <span><strong>{row.name}, {row.state}</strong><small>{row.type} · GEOID {row.geoid}</small></span><span aria-hidden="true">{selected?.geoid===row.geoid?"✓":"›"}</span>
      </button>)}
     </div>
    </>}
    {selected&&<p className="sw-coverage-city-selected" role="status">Selected: <strong>{selected.canonicalName}, {selected.state}</strong> · GEOID {selected.geoid}</p>}
    <div className="sw-coverage-city-actions"><button type="button" aria-label="Previous results" disabled={offset===0} onClick={()=>pageTo(Math.max(0,offset-pageSize))}>Prev</button><button type="button" aria-label="Next results" disabled={page.nextOffset==null} onClick={()=>pageTo(page.nextOffset)}>Next</button><button className="sw-coverage-city-add" type="button" aria-label="Add whole city (plan)" disabled={!selected} onClick={add}>Add city</button></div>
   </>}
   {cities.length>0&&<div className="sw-coverage-chips sw-coverage-city-chips" aria-label="Planned Census places">{cities.map(c=><button key={c.placeId} type="button" aria-label={"Remove city "+c.city+" "+c.state+" "+c.placeId} onClick={()=>onRemove(c.placeId)}>{c.city}, {c.state} · {c.type} ×</button>)}</div>}
 </section>;
}
