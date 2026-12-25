// Preserve established customer layout boundary; desktop remains the existing cockpit.
export function isCustomerPhoneViewport(width,height,phoneUa=false,coarse=false){
  return width<768 || ((phoneUa||coarse)&&width<900&&height>=width);
}
export const SIMPLE_CUSTOMER_TABS=["home","concierge","apps"];
export function matchesMobileApp(name,path,query){
  const aliases={"/pm":"property management rentals real estate","/customer/health":"health fitness gym syncfit","/connect/sports":"sports softball syncsports","/customer/inbox":"inbox messages email","/sync":"sydney ai assistant","/customer/tickets":"requests tickets","/customer/new-request":"concierge need someone"};
  const haystack=[name,path,aliases[String(path||"").split("?")[0]]].filter(Boolean).join(" ").toLowerCase();
  return String(query||"").trim().toLowerCase().split(/\s+/).filter(Boolean).every(word=>haystack.includes(word));
}

export function quickUpdateLabel(status,count,singular,plural){
  if(status==="ready"&&Number.isFinite(count))return `${count} ${count===1?singular:plural}`;
  if(status==="partial"&&Number.isFinite(count)&&count>0)return `${count}+ ${plural}`;
  return status==="loading"?"Loading…":"Open to check";
}
