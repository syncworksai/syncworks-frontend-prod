import React from "react";
import {useAuth} from "../../auth/AuthContext";
import {isFounderPilot} from "../sync/pilotAgentRoster";
import {modulePrice,BUSINESS_FEE_DISCLOSURE,MONTHLY_PLATFORM_FEE_REVIEW,OVERDUE_PLATFORM_FEE_REVIEW,BUSINESS_PLAN_REPLACEMENT} from "../upgrade/approvedModuleCatalog.mjs";

// Held founder-only commercial review. No amount appears absent an authoritative
// business-scoped settlement/entitlement receipt. This component does not fetch
// customer, payment-method, invoice or account records, and cannot mutate them.
export default function FounderCommercialReview({businessId}){
 const {user,isPlatformAdmin}=useAuth();
 if(isPlatformAdmin!==true||!isFounderPilot(user)||!Number.isSafeInteger(businessId)||businessId<=0)return null;
 const fields=[
  ["Verified current plan","Not verified"],
  ["Eligible collected pre-tax service subtotal","No verified amount"],
  ["Separate tax line / determination provenance","Not verified; location, category, registration, exemptions and effective date required"],
  ["Customer pass-through eligibility","Not verified; business remains liable"],
  ["Eligible platform fees accrued","No verified amount"],
  ["Invoiced / outstanding platform fees","No verified amount"],
  ["Actually collected by SyncWorks (provider receipt)","No verified amount"],
  ["Projected next invoice","Not available"],
  ["Projection as of","No verified timestamp"],
  ["Overdue / restriction review","Not verified; no restriction activated here"],
  ["Refund / adjustment reconciliation","Not verified"],
  ["Stripe billing and provider receipt verification","Not verified"],
  ["Optional payment method / autopay consent","Not verified; no charge authorized here"],
 ];
 return <details className="rounded-2xl border border-slate-700 p-3 mt-2" aria-label="Held business commercial analytics">
  <summary className="cursor-pointer font-semibold">Commercial analytics review · Workspace #{businessId}</summary>
  <p className="mt-2 text-xs text-slate-400">Founder review only. These are approved proposed terms, not verified account balances, active subscriptions or invoices. Missing figures are not zero.</p>
  <ul className="mt-2 text-sm space-y-1"><li>Leads Only · {modulePrice("LEADS")}</li><li>Full Business Metered · {modulePrice("SBO")} + eligible transaction fee</li><li>Full Business Flat · {modulePrice("SBO_FLAT")} · no additional 1%</li></ul>
  <dl className="mt-3 grid gap-2 sm:grid-cols-2">{fields.map(([label,value])=><div key={label} className="rounded-xl border border-slate-700 p-2"><dt className="text-xs text-slate-400">{label}</dt><dd className="font-semibold text-sm">{value}</dd></div>)}</dl>
  <p className="mt-3 text-xs">{BUSINESS_PLAN_REPLACEMENT}</p><p className="mt-2 text-xs">{BUSINESS_FEE_DISCLOSURE}</p>
  <p className="mt-2 text-xs">{MONTHLY_PLATFORM_FEE_REVIEW}</p><p className="mt-2 text-xs">{OVERDUE_PLATFORM_FEE_REVIEW}</p>
 </details>;
}
