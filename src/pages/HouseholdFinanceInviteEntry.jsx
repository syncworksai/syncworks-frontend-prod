import React from "react";
import {useNavigate} from "react-router-dom";
import {Link2} from "lucide-react";
import {HOUSEHOLD_INVITE_PREVIEW_PATH} from "./householdFinanceLabModel.mjs";

// Navigation to a private simulation only; never creates a token or membership.
export default function HouseholdFinanceInviteEntry({auth}){
 const navigate=useNavigate();
 if(!auth?.isAuthed||String(auth.user?.email||"").trim().toLowerCase()!=="jacoblord7@outlook.com")return null;
 return <div className="mt-2 rounded-xl border border-amber-300/20 bg-amber-500/[.04] p-3">
   <p className="text-xs text-amber-100">Founder preview only. Test an invitation and independent finance consent using fictional people, before any live link is enabled.</p>
   <button type="button" onClick={()=>navigate(HOUSEHOLD_INVITE_PREVIEW_PATH)} className="mt-2 min-h-11 w-full rounded-xl border border-amber-300/35 bg-black/30 px-3 text-xs font-black text-amber-100"><Link2 className="mr-2 inline h-4 w-4"/>Preview household invite link</button>
 </div>;
}
