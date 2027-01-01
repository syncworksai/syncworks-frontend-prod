import React,{useEffect,useState} from "react";
import {UserRound,Camera} from "lucide-react";
import api,{getToken} from "../../api/client";
import {currentHomePhoto,homeAvatarInitials,homePhotoResult} from "./homeProfilePhoto.mjs";
import "./HomeProfilePhoto.css";

export default function HomeProfilePhoto({name,owner,onOpen}) {
  const session=getToken(),account=String(owner||"");
  const [receipt,setReceipt]=useState(null);
  const [failed,setFailed]=useState(null);
  useEffect(()=>{
    if(!account||!session)return;
    let active=true;
    let pending=null;
    const load=()=>{
      pending?.abort();
      const controller=new AbortController();
      pending=controller;
      setReceipt(null);
      setFailed(null);
      api.get("/identity/profile/",{expectedAuthToken:session,signal:controller.signal,timeout:8000}).then(response=>{
        if(!active||controller.signal.aborted||getToken()!==session)return;
        setReceipt({owner:account,session,...homePhotoResult(response?.data,account,api.defaults.baseURL,window.location.origin)});
      }).catch(()=>{if(active&&!controller.signal.aborted&&getToken()===session)setReceipt({owner:account,session,verified:false,url:null})});
    };
    load();
    window.addEventListener("sw:identity-updated",load);
    return()=>{active=false;pending?.abort();window.removeEventListener("sw:identity-updated",load)};
  },[account,session]);
  const current=currentHomePhoto(receipt,account,session);
  const photo=current?.url&&failed!==current ?current.url:null;
  const label=photo?"Edit profile photo":current?.verified&&!current.url?"Add profile photo":"Open profile";
  const initials=homeAvatarInitials(name);
  if(!account||!session)return null;
  return <button type="button" className="sw-home-profile-photo" onClick={onOpen} aria-label={label} title={label} data-has-photo={photo?"true":"false"}>
    {photo?<img src={photo} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(current)}/>:initials?<span aria-hidden="true">{initials}</span>:<UserRound size={19} aria-hidden="true"/>}
    {!photo&&<i className="sw-home-profile-camera" aria-hidden="true"><Camera size={10}/></i>}
  </button>;
}
