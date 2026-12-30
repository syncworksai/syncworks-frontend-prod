/**
 * Extract only SyncWorks-issued business-card codes. Never trust arbitrary
 * QR URLs as destinations or use them as API endpoints.
 */
export function extractBusinessCardCode(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^SW-[A-Za-z0-9_-]{8,80}$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !["syncworksapp.com","www.syncworksapp.com"].includes(url.hostname.toLowerCase())) return "";
    if (!["/customer/rolodex","/customer/business-cards"].includes(url.pathname.replace(/\/$/, ""))) return "";
    const code = url.searchParams.get("code") || "";
    return /^SW-[A-Za-z0-9_-]{8,80}$/.test(code) ? code : "";
  } catch { return ""; }
}

// Accept only official relative Rolodex paths with exactly one raw or encoded code.
export function canonicalRolodexReturnPath(value) {
  if(typeof value!=="string"||value.length>200||/[\\#\s]/.test(value))return "";
  const match=value.match(/^(\/customer\/(?:rolodex|business-cards))\?code=([^&=?]+)$/);
  if(!match)return "";
  let decoded;try{decoded=decodeURIComponent(match[2]);}catch{return "";}
  if(!/^SW-[A-Za-z0-9_-]{8,61}$/.test(decoded)||extractBusinessCardCode(decoded)!==decoded)return "";
  return match[1]+"?code="+encodeURIComponent(decoded);
}
export function isRolodexReturnTarget(value){return typeof value==="string"&&/^\/customer\/(?:rolodex|business-cards)(?:[/?#\\]|$)/.test(value);}
