// Accept only account-specific, trusted media paths from the existing identity API.
export function homePhotoResult(payload, owner, apiBase, appOrigin) {
  if (!owner || String(payload?.user?.id ?? "") !== String(owner)) return {verified:false,url:null};
  const raw=payload?.identity?.profile_photo_url;
  if (raw == null || raw === "") return {verified:true,url:null};
  if (typeof raw !== "string") return {verified:false,url:null};
  try {
    const base=new URL(apiBase,appOrigin);
    const url=new URL(raw,base.origin);
    if (!["http:","https:"].includes(url.protocol) || url.username || url.password || url.hash || url.origin!==base.origin || !/^\/media\/(?:identity|customers)\/profile_photos\//.test(url.pathname)) return {verified:false,url:null};
    return {verified:true,url:url.href};
  } catch { return {verified:false,url:null}; }
}
export const homeAvatarInitials=name=>String(name||"").trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]).join("").toLocaleUpperCase()||"";
export function currentHomePhoto(receipt,owner,session) {
  return owner&&session&&receipt?.owner===owner&&receipt?.session===session ? receipt : null;
}
