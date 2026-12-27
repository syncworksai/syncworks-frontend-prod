import React,{useState} from "react";
import {useAuth} from "../../auth/AuthContext";
import {HOME_CARD_CHOICES,readHomeCards,writeHomeCards} from "./homeCardPreferences.mjs";
export default function HomeCardSettings(){
 const {user}=useAuth();const owner=String(user?.id||"");
 return <HomeCardFields key={owner} owner={owner}/>;
}
function HomeCardFields({owner}){
 const [choices,setChoices]=useState(()=>readHomeCards(owner,window.localStorage));
 const [message,setMessage]=useState("");
 const change=(index,value)=>{const next=choices.map((id,i)=>i===index?value:id);if(writeHomeCards(owner,window.localStorage,next)){setChoices(next);setMessage("Home shortcuts saved on this device.");window.dispatchEvent(new CustomEvent("sw:home-cards-change",{detail:{owner}}));}else setMessage("Could not save the shortcuts. Try again.");};
 return <section aria-label="Home shortcuts" className="rounded-xl border border-white/15 p-3 space-y-3"><h3 className="font-semibold">Home shortcuts</h3><p className="text-sm">Tasks, Requests, Social and Business stay fixed. Choose the other two cards for this device.</p>{choices.map((value,index)=><label key={index} className="block text-sm">Shortcut {index+1}<select aria-label={"Home shortcut "+(index+1)} disabled={!owner} className="block w-full rounded-xl border border-white/20 bg-black/20 p-3 text-current" value={value} onChange={e=>change(index,e.target.value)}>{HOME_CARD_CHOICES.filter(row=>row.id===value||!choices.includes(row.id)).map(row=><option value={row.id} key={row.id} style={{color:"#111"}}>{row.label}</option>)}</select></label>)}{message&&<p role="status">{message}</p>}</section>;
}
