import React from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { AVATARS, getAvatarPhotoForUser, getAvatarFallbackPhotoForUser } from "./JarvisAvatar";
import { getPilotAgentsForUser } from "./pilotAgentRoster";
import "./BusinessAssistantDock.css";

/**
 * Global business assistant controls. Mount once in the persistent shell,
 * rather than duplicating agents in every business module.
 *
 * This is a navigation/launcher affordance, not a claim that every specialist
 * has a live autonomous worker connected.
 */
export default function BusinessAssistantDock({user,onVictoria}) {
  const {pathname}=useLocation();
  const [expanded,setExpanded]=React.useState(false);
  const isPM=/^\/pm(?:\/|$)/.test(pathname);
  const pmOrder=["chief_of_staff","property_manager","accounting_finance"];
  const businessRoles=["chief_of_staff","business_manager","accounting_finance","sales_manager","social_media_marketing","customer_service","executive_assistant","quality_assurance","research_analyst","technology_research"];
  const agents=getPilotAgentsForUser(user, AVATARS).filter(agent=>isPM?pmOrder.includes(agent.workerRole):businessRoles.includes(agent.workerRole));
  if(isPM)agents.sort((a,b)=>pmOrder.indexOf(a.workerRole)-pmOrder.indexOf(b.workerRole));
  const visibleAgents=isPM?agents:agents.slice(0,1);
  return createPortal(<nav className={`sw-business-assist-dock${isPM?" sw-pm-assist-dock":""}`} aria-label={isPM?"Property management AI team":"Business AI team"}>
    <span className="sw-business-assist-caption">AI TEAM</span>
    {visibleAgents.map(agent=><button
      type="button"
      key={agent.id}
      aria-label={`Open ${agent.name}, ${agent.role}`}
      title={`${agent.name} — ${agent.role}`}
      className="sw-business-assist-person"
      onClick={()=>agent.role==="Chief of Staff"?onVictoria():window.dispatchEvent(new CustomEvent("syncworks:business-agent-open",{detail:{agentId:agent.id}}))}
    >
      <img src={getAvatarPhotoForUser(agent,user)} alt="" loading="lazy" onError={(event)=>{const fallback=getAvatarFallbackPhotoForUser(agent,user);if(fallback && event.currentTarget.src !== new URL(fallback,window.location.href).href)event.currentTarget.src=fallback;}}/>
      <span>{agent.name}</span>
    </button>)}
    {!isPM&&agents.length>1&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)} className="sw-business-assist-person"><span style={{fontSize:18}}>•••</span><span>Team</span></button>}
    {!isPM&&expanded&&<div className="sw-business-assist-team-popover" role="group" aria-label="Business specialists">{agents.slice(1).map(agent=><button type="button" key={agent.id} onClick={()=>{setExpanded(false);window.dispatchEvent(new CustomEvent("syncworks:business-agent-open",{detail:{agentId:agent.id}}));}} className="sw-business-assist-team-row"><img src={getAvatarPhotoForUser(agent,user)} alt=""/><span>{agent.name} · {agent.role}</span></button>)}</div>}
  </nav>, document.body);
}
