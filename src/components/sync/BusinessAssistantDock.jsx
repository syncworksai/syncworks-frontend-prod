import React from "react";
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
  const isPM=/^\/pm(?:\/|$)/.test(pathname);
  const agents=getPilotAgentsForUser(user, AVATARS).filter(agent=>!isPM||["chief_of_staff","property_manager"].includes(agent.workerRole));
  return <nav className={`sw-business-assist-dock${isPM?" sw-pm-assist-dock":""}`} aria-label={isPM?"Property management AI team":"Business AI team"}>
    <span className="sw-business-assist-caption">AI TEAM</span>
    {agents.map(agent=><button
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
  </nav>;
}
