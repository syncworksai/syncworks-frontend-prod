// Allowlisted legacy registry routes keep their meaning on phones without a redundant page.
export const SETTINGS_REGISTRY_PANELS=Object.freeze({CONNECTIONS:"connections",ACCOUNT:"registryAccount",FEES:"registryFees",NAVIGATION:"navigation",ACCESS:"registryAccess",AI_USAGE:"usage"});
export const REGISTRY_SECTIONS=Object.freeze({connections:"services",workspaceList:"workspaces",registryAccount:"account",registryFees:"fees",registryAccess:"access",registryAll:"all"});
export function registryPhonePanel(search){
 const q=new URLSearchParams(search||"");
 const tab=String(q.get("tab")||"").toUpperCase();
 if(tab==="CONNECTIONS"||!tab){
  if(q.get("section")==="workspaces")return "workspaceList";
  if(q.get("registry")==="1"||q.get("section")==="services")return "connections";
  return "registryAll";
 }
 return SETTINGS_REGISTRY_PANELS[tab]||"registryAll";
}
export function registryPanelFromSearch(search){
 const panel=new URLSearchParams(search||"").get("registryPanel");
 return Object.hasOwn(REGISTRY_SECTIONS,panel)||panel==="navigation"||panel==="usage"||panel==="subscriptions"?panel:null;
}
