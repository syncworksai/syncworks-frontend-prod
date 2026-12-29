// Account-scoped bridge from the already-authenticated Health AI status to its mobile dock.
export const SYNCFIT_SOPHIE_AVATAR = "/brands/syncfit-sophie-avatar.webp";
export const SYNCFIT_SOPHIE_PORTRAIT = "/brands/syncfit-sophie-approved.jpg";
// Keep the old internal import compatible; do not change any saved key or role.
export const SYNCFIT_SARAH_AVATAR = SYNCFIT_SOPHIE_AVATAR;
export const SYNCFIT_COACH_ACCESS = "syncfit:coach-access";
export const SYNCFIT_COACH_ACCESS_REQUEST = "syncfit:coach-access-request";
export const SYNCFIT_DOCK_OPEN = "syncfit:open-mobile-center";

// Only the backend's confirmed active subscription or existing founder exemption
// expose Sophie. No global Sydney access, role, email guess, local storage or
// ordinary Health module access substitutes for this check.
export function verifiedSarahAccess(status, tokenMatches) {
  return tokenMatches === true && status?.has_ai_access === true &&
    ((status.access_source === "owner" && status.owner_access === true) ||
     (status.access_source === "subscription" && status.subscription_active === true));
}

export function syncfitDockAccess(proof, owner) {
  return owner != null && String(owner).trim() !== "" &&
    String(proof?.owner ?? "") === String(owner) &&
    proof?.healthAccess === true && proof?.sarahAllowed === true;
}

export function syncfitCenterConfig(proof, owner) {
  return syncfitDockAccess(proof, owner)
    ? { label:"Sophie", ariaLabel:"Open Sophie, SYNCFIT coach", portrait:SYNCFIT_SOPHIE_AVATAR, sync:true }
    : proof?.healthAccess===true&&String(proof?.owner??"")===String(owner)&&String(owner??"").trim()? {label:"Coach",ariaLabel:proof.coachAccessPending===true?"Open SYNCFIT coach (checking access)":"Open SYNCFIT free coach chat",portrait:null,sync:false}: {label:"Plan",ariaLabel:"View fitness plan options",portrait:null,sync:false};
}

export function syncfitDockReserve(viewportHeight, dockTop) {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0 || !Number.isFinite(dockTop) || dockTop <= 0 || dockTop >= viewportHeight) return null;
  return Math.ceil(viewportHeight - dockTop) + 6;
}
