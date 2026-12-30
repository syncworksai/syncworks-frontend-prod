const SOURCES = ["website","facebook","instagram","email","referral","other"];
export const PILOT_CONSENT_VERSION="2026-12-29-v2";
export function pilotAttribution(search) {
  const params=new URLSearchParams(search);
  const source=params.get("source");
  const campaign=params.get("campaign")||"";
  return {source:SOURCES.includes(source)?source:"website",campaign:/^[A-Za-z0-9_-]{0,64}$/.test(campaign)?campaign:""};
}
export function pilotInterestBody(form,intent,search) {
  if (form.get("consent")!=="on" || !["HOUSEHOLD","BUSINESS"].includes(intent)) return null;
  return {email:String(form.get("email")||""),name:String(form.get("name")||""),
    company:intent==="BUSINESS"?String(form.get("company")||""):"",locality:String(form.get("locality")||""),
    intent,...pilotAttribution(search),consent_to_contact:true,consent_version:PILOT_CONSENT_VERSION,marketing_opt_in:form.get("marketing")==="on"};
}
