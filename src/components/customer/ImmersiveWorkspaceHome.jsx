import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, CheckCheck, ClipboardPlus, Command, ArrowUpRight, BriefcaseBusiness, Building2, ChartNoAxesCombined, HeartPulse, Spade, ShoppingBag, Sparkles, Clock3, LayoutGrid, Mail, Palette, SunMedium } from "lucide-react";
import "./ImmersiveWorkspaceHome.css";
import CustomerScheduleWidget from "./CustomerScheduleWidget";
import "./OfficePhotoBackground.css";
import "./OfficePhotoRefinements.css";
import "./GameLobbyV17.css";
import "./OfficeThemeAssetsV18.css";

const destinations = [
  { label:"Business", detail:"Customers & operations", path:"/sbo", icon:BriefcaseBusiness, className:"business" },
  { label:"Property", detail:"Tenants & properties", path:"/pm", icon:Building2, className:"property" },
  { label:"Finance", detail:"Payments & budgets", path:"/customer/finance", icon:ChartNoAxesCombined, className:"finance" },
  { label:"Health", detail:"Your wellness", path:"/customer/health", icon:HeartPulse, className:"health" },
  { label:"Games", detail:"Poker lounge & clubs", path:"/customer/games", icon:Spade, className:"games" },
  { label:"Shop Assist", detail:"Find what you need", path:"/customer/store", icon:ShoppingBag, className:"shop" },
];
const actionItems = [
 {label:"New request", path:"/customer/new-request", icon:ClipboardPlus},
 {label:"Calendar", path:"/calendar", icon:CalendarDays},
 {label:"My tasks", path:"/customer/tasks", icon:CheckCheck},
 {label:"Inbox", path:"/customer/inbox", icon:Mail},
 {label:"Quick capture", path:"/sync?prompt=Help%20me%20turn%20an%20appointment%20message%20into%20a%20calendar%20event.", icon:ClipboardPlus},
];
export default function ImmersiveWorkspaceHome({ displayName = "there", theme, onOpenLauncher, onOpenAppearance, snapshot = {} }) {
  const nav = useNavigate();
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),1000);return()=>clearInterval(timer);},[]);
  return <section className="sw-immersive-home sw-direct-office" aria-label="Your personal command center">
    <div className="sw-immersive-office-art" aria-hidden="true">
      <span className="sw-immersive-office-light"/><span className="sw-immersive-office-frame"/>
      <span className="sw-immersive-office-shelf"/><span className="sw-immersive-office-desk"/>
    </div>
    <div className="sw-immersive-content sw-lobby-content">
      <div className="sw-lobby-scene-label" aria-hidden="true">YOUR PERSONAL HQ <span>•</span> COMMAND CENTER</div>
      <div className="sw-immersive-hero">
        <div className="sw-immersive-welcome">
          <div className="sw-immersive-kicker"><span className="sw-immersive-live-dot"/> YOUR HOME BASE <span className="sw-immersive-kicker-line"/></div>
          <time className="sw-home-digital-clock" dateTime={now.toISOString()}>{now.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time><p className="sw-home-clock-date">{now.toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"})}</p><h1>Welcome, <em>{displayName}.</em></h1>
          <div className="sw-home-executive-snapshot" aria-label="Executive snapshot"><small>EXECUTIVE SNAPSHOT</small><div>{[["Open requests",snapshot.requests,"/customer/tickets"],["Payments due",snapshot.payments,"/customer/finance"],["Today's agenda",snapshot.agenda,"/calendar"]].map(([label,value,path])=><button type="button" key={label} onClick={()=>nav(path)}><strong>{value??"—"}</strong><span>{label}</span></button>)}</div></div>
        </div>
        <CustomerScheduleWidget />
      </div>
    </div>
  </section>;
}
