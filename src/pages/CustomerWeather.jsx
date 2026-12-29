import React,{useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {ArrowLeft,CloudSun,MapPin,RefreshCw} from "lucide-react";
import {useAuth} from "../auth/AuthContext";
import {getToken} from "../api/client";
import {peekFreeHomeForecast,getFreeHomeForecast} from "../api/homeForecast";
import {freeForecastLabel,sevenDayForecastRows} from "../api/freeHomeForecast.mjs";
import {homeWeatherDisplayAllowed} from "../api/currentWeatherSnapshot.mjs";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import "./CustomerWeatherSaved.css";

const degree=value=>Number.isFinite(value)?Math.round(value)+"°":"—";
export default function CustomerWeather(){
 const nav=useNavigate(),phone=useCustomerPhoneMode();
 const {user,isAuthed,profiles,customerSettings}=useAuth();
 const owner=String(user?.id||""),session=getToken(),allowed=isAuthed&&Boolean(owner&&session)&&homeWeatherDisplayAllowed({user,profiles,customerSettings});
 const scope=useRef({owner,session,allowed});scope.current={owner,session,allowed};
 const [cached,setCached]=useState(null),[loading,setLoading]=useState(false),[tab,setTab]=useState("week"),[page,setPage]=useState(0);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const read=()=>{setCached({owner,session,value:allowed?peekFreeHomeForecast():null});setNow(Date.now());};read();setLoading(false);setPage(0);setTab("week");window.addEventListener("focus",read);const timer=window.setInterval(read,30000);return()=>{window.removeEventListener("focus",read);window.clearInterval(timer)}},[owner,session,allowed]);
 const forecast=allowed&&cached?.owner===owner&&cached?.session===session?cached.value:null;
 const summary=freeForecastLabel(forecast,now),days=summary?sevenDayForecastRows(forecast,now):[];
 async function refresh(){
  if(!allowed||loading)return;const requested={owner,session};setLoading(true);
  try{const value=await getFreeHomeForecast();if(scope.current.allowed&&scope.current.owner===requested.owner&&scope.current.session===requested.session&&getToken()===session){setCached({...requested,value});setNow(Date.now())}}
  finally{if(scope.current.owner===requested.owner&&scope.current.session===requested.session)setLoading(false)}
 }
 const reason=!allowed?"Weather display is off or unavailable.":forecast?.reason==="US_ONLY"?"Free forecasts are available for U.S. saved locations only.":/SAVED_.*REQUIRED/.test(forecast?.reason||"")?"Choose a saved city or Home location first.":"No fresh cached forecast. Tap Check forecast when ready.";
 const size=3,pages=Math.ceil(days.length/size)||1,shown=days.slice(Math.min(page,pages-1)*size,Math.min(page,pages-1)*size+size);
 return <main className="sw-saved-weather" data-weather-phone={phone?"true":undefined} data-classic-utility="weather">
  <header className="sw-saved-weather-head"><button type="button" onClick={()=>nav("/customer")}><ArrowLeft size={18}/> Home</button><h1>Weather</h1><button type="button" disabled={!allowed||loading} onClick={refresh}><RefreshCw size={18}/> {loading?"Checking…":"Check forecast"}</button></header>
  <section className="sw-saved-weather-card" aria-label="Saved city forecast">
   <div><MapPin size={16}/> {summary?summary.locationLabel:"Saved location"} · Free forecast</div>
   {summary?<><h2><CloudSun size={25}/> {summary.temperature} <span>{summary.condition}</span></h2><p>{summary.period} · {summary.rain||"Precipitation unavailable"}{summary.wind?" · Wind "+summary.wind:""}</p></>:<p role="status">{reason}</p>}
   <div className="sw-saved-weather-location"><button type="button" onClick={()=>nav("/profile?panel=location&return=%2Fcustomer%2Fweather")}>Set saved city / Home</button><button type="button" onClick={()=>nav("/profile")}>Optional device location settings</button></div>
   <small>Weather uses your saved location; no automatic GPS or map requests.</small>
  </section>
  <nav className="sw-saved-weather-tabs" aria-label="Forecast view">{[["week","7-day"],["hour","Current hour"]].map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>{setTab(id);setPage(0)}}>{label}</button>)}</nav>
  {tab==="week"?<section className="sw-saved-weather-detail" aria-label="Seven-day forecast">{days.length?<><ul>{shown.map(row=><li key={row.key}><div><strong>{row.label}</strong><span>{row.available?row.condition||"Conditions unavailable":"Forecast unavailable"}</span></div><div><strong>H {degree(row.high)} / L {degree(row.low)}</strong><span>{row.rain===null?"":Math.round(row.rain)+"% precip."}{row.wind?" · "+row.wind:""}</span></div></li>)}</ul><div className="sw-saved-weather-pager"><button type="button" disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>Previous</button><span>{page+1} / {pages}</span><button type="button" disabled={page>=pages-1} onClick={()=>setPage(p=>Math.min(pages-1,p+1))}>Next</button></div></>:<p role="status">Seven-day forecast unavailable.</p>}</section>:<section className="sw-saved-weather-detail" aria-label="Hourly availability"><h2>Current hour</h2>{summary?.moisture?<p>Humidity {summary.moisture.humidity||"—"} · Dew point {summary.moisture.dewPoint||"—"}</p>:<p role="status">Current-hour humidity and dew point unavailable.</p>}<p>Full hourly temperatures and radar are not included in this free saved-city forecast.</p></section>}
 </main>;
}
