// Route ownership selects presentation/navigation only. The API and protected
// route gates remain authoritative for data and actions.
const OWNERS = [["customer","CUSTOMER"],["sbo","SBO"],["pm","PM"],["employee","EMPLOYEE"],["platform","PLATFORM"],["sales","SALES"]];
const HOME = {CUSTOMER:"/customer",SBO:"/sbo",PM:"/pm",EMPLOYEE:"/employee",PLATFORM:"/platform",SALES:"/sales"};
const SAFE_SHARED = /^\/(?:calendar|profile(?:\/legacy)?|settings|inbox|support|connect(?:\/[A-Za-z0-9_-]+)*|tickets)(?:\/)?$/;
const PERSONAL = /^\/(?:calendar|profile(?:\/legacy)?|settings|support|connect(?:\/.*)?|newsfeed|learn)(?:\/)?$/;
const SHARED_RETURN = /^\/(?:sync(?:\/.*)?|upgrade|tickets\/[^/]+|inbox|support)(?:\/)?$/;
const clean = value => String(value||"").replace(/\/+$/,"")||"/";
const allowed = (owner, access) => owner==="CUSTOMER" || Boolean(owner && access?.[owner]===true);

// Presentation only: require a verified visible membership for a selected business.
export function hasActiveBusinessMembership(activeId, memberships, access) {
  if (access?.SBO !== true || !activeId || !Array.isArray(memberships)) return false;
  return memberships.some(row => {
    if (!row || row.workspace_hidden === true) return false;
    const id = row.business_id ?? row.business?.id ?? row.id;
    return id != null && String(id) === String(activeId);
  });
}
export function explicitRouteOwner(pathname) {
  const path=clean(pathname);
  for(const [prefix,owner] of OWNERS) if(path===`/${prefix}`||path.startsWith(`/${prefix}/`))return owner;
  if(PERSONAL.test(path))return "CUSTOMER";
  return null;
}
export function validatedReturn(search, access={CUSTOMER:true}) {
  const params=new URLSearchParams(search||"");
  const raw=params.get("return")||params.get("return_to");
  if(!raw||raw.length>1600||!raw.startsWith("/")||raw.startsWith("//")||/[\\\x00-\x20\x7f]/.test(raw))return null;
  let url;try{url=new URL(raw,"https://syncworks.invalid");}catch{return null;}
  if(url.origin!=="https://syncworks.invalid"||url.username||url.password||url.hash||url.searchParams.has("return")||url.searchParams.has("return_to"))return null;
  const rawPath=raw.split("?")[0];
  if(/%|(?:^|\/)\.{1,2}(?:\/|$)/.test(rawPath)||!/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?$/.test(rawPath))return null;
  const owner=explicitRouteOwner(url.pathname);
  if(owner&&owner!=="PLATFORM"&&owner!=="SALES"&&allowed(owner,access))return raw;
  if(SAFE_SHARED.test(clean(url.pathname))&&(!owner||allowed(owner,access)))return raw;
  return null;
}
export function contextualRouteMode(pathname,search="",fallback="CUSTOMER",access={CUSTOMER:true}) {
  const path=clean(pathname);
  if(/^\/(tenant|investor|platform)(?:\/|$)/.test(path)||path==="/god-mode")return null;
  const explicit=explicitRouteOwner(path);
  if(explicit)return allowed(explicit,access)?explicit:null;
  if(SHARED_RETURN.test(path)){
    const target=validatedReturn(search,access), owner=target&&explicitRouteOwner(target.split("?")[0]);
    if(owner&&(!/^\/tickets\/[^/]+$/.test(path)||owner==="CUSTOMER"||owner===fallback))return owner;
  }
  if(/^\/(?:sync(?:\/.*)?|upgrade)$/.test(path))return "CUSTOMER";
  return allowed(fallback,access)?fallback:"CUSTOMER";
}
export function parentRouteFor(pathname,search="",fallback="CUSTOMER",access={CUSTOMER:true}) {
  const path=clean(pathname);
  if(path==="/customer/plans"&&validatedReturn(search,access)==="/customer/settings")return "/customer/settings";
  if(SHARED_RETURN.test(path)){
    const target=validatedReturn(search,access);
    if(target&&clean(target.split("?")[0])!==path)return target;
  }
  const game=path.match(/^\/connect\/groups\/([^/]+)\/sports\/games\/[^/]+$/);if(game)return `/connect/groups/${game[1]}/sports`;
  const sports=path.match(/^\/connect\/groups\/([^/]+)\/sports$/);if(sports)return `/connect/groups/${sports[1]}`;
  if(/^\/connect\/(?:groups|events)\/[^/]+$/.test(path))return "/connect";
  if(/^\/connect\/sports\/commissioner(?:\/[^/]+)?$/.test(path))return path==="/connect/sports/commissioner"?"/connect/sports":"/connect/sports/commissioner";
  if(path.startsWith("/connect/"))return "/connect";
  if(/^\/customer\/business-cards\/[^/]+$/.test(path))return "/customer/business-cards";
  if(path.startsWith("/customer/"))return "/customer";
  if(/^\/pm\/properties\/[^/]+$/.test(path))return "/pm/properties";
  for(const prefix of ["sbo","pm","employee","tenant","investor"])if(path.startsWith(`/${prefix}/`))return `/${prefix}`;
  if(/^\/tickets\/[^/]+$/.test(path))return contextualRouteMode(path,search,fallback,access)==="CUSTOMER"?"/customer/tickets":"/tickets";
  if(path==="/profile/legacy")return "/profile";
  if(path==="/upgrade"||path.startsWith("/sync/assist/"))return "/customer/settings";
  if(PERSONAL.test(path)||path==="/sync")return "/customer";
  return HOME[contextualRouteMode(path,search,fallback,access)]||"/customer";
}
