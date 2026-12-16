// src/components/requests/new-request/UniversalTicketCreator.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import api, { getToken } from "../../../api/client";
import { useAuth } from "../../../auth/AuthContext";
import BarcodeScannerModal from "../../BusinessCards/BarcodeScannerModal";
import { extractBusinessCardCode } from "../../../utils/businessQrCodes.mjs";
import {
  readRequestProviderPrefill,
  readSavedProviders,
  removeSavedProvider,
} from "../../../utils/savedProviders";
import {
  readBusinessCustomers,
  saveBusinessCustomer,
} from "../../../utils/savedCustomers";

import RequestStepNav from "../RequestStepNav";
import "./UniversalTicketImmersive.css";
import RequestDetailsCard from "../RequestDetailsCard";
import RequestLocationCard from "../RequestLocationCard";

import MarketplaceSearchPanel from "./MarketplaceSearchPanel";
import {
  buildLeafCategoryIndex,
  attachResolvedCategory,
} from "./requestCategoryResolver";
import RequestPriorityCard from "./RequestPriorityCard";
import RequestScheduleCard from "./RequestScheduleCard";
import DynamicIntakeCard from "./DynamicIntakeCard";
import MarketplaceAgreementCard from "./MarketplaceAgreementCard";
import RequestReviewCard from "./RequestReviewCard";

import {
  MARKETPLACE_MODES,
  FULFILLMENT_TYPES,
  cx,
} from "./requestMarketplaceCatalog";

import {
  buildFullServiceAddress,
  buildServiceRequestPayload,
  buildStructuredIntake,
  canSubmitUniversalTicket,
  getCreatedId,
  getMissingSubmitRequirements,
  inferFulfillmentType,
  normalizeZip,
} from "./requestPayloadBuilder";

const STEPS = [
  { key: "find", label: "Find" },
  { key: "urgency", label: "Urgency" },
  { key: "location", label: "Location" },
  { key: "details", label: "Details" },
  { key: "review", label: "Review" },
];

function defaultNeededByDate() {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toISOString().slice(0, 10);
}

function defaultP4EndDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

function ModePill({ mode }) {
  const isBusinessInternal = mode === MARKETPLACE_MODES.BUSINESS_INTERNAL;

  return (
    <div
      className={cx(
        "rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em]",
        isBusinessInternal
          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-100"
          : "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
      )}
    >
      {isBusinessInternal ? "Business Only" : "Marketplace"}
    </div>
  );
}

function FormAlert({ type = "error", children }) {
  const cls =
    type === "success"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
      : type === "warning"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-100"
      : "border-rose-500/30 bg-rose-500/10 text-rose-100";

  return (
    <div className={cx("rounded-2xl border px-4 py-3 text-sm", cls)}>
      {children}
    </div>
  );
}


function RequestRouteChooser({routeMode,setRouteMode,savedProviders,selectedProvider,onSelectProvider,onProviderAdded,providersLoading,providersError}) {
  const [open,setOpen]=useState(false),[scan,setScan]=useState(false),[code,setCode]=useState(""),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const ref=useRef(null);
  useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!scan&&!d.open)d.showModal();else if((!open||scan)&&d.open)d.close();},[open,scan]);
  async function resolve(raw){
    const value=extractBusinessCardCode(raw);
    setPreview(null);setError("");
    if(!value){setError("Enter a valid SyncWorks business invitation or SW-code.");return;}
    setBusy(true);
    try{const {data}=await api.get("/me/business-cards/resolve/",{params:{code:value}});if(!data?.business?.id)throw Error("Business not found.");setPreview(data.business);}
    catch(e){setError(e?.response?.data?.detail||"Unable to verify this business invitation.");}
    finally{setBusy(false);}
  }
  async function saveProvider(){
    if(!preview?.id||busy)return;
    setBusy(true);setError("");
    try{
      const existing=savedProviders.find(p=>String(p.id)===String(preview.id));
      if(existing?.favorite_id){onSelectProvider(existing);}
      else{const {data}=await api.post("/me/favorites/businesses/",{business_id:preview.id});const row={...preview,id:Number(preview.id),favorite_id:data?.id,saved_source:"account",service_keys:(Array.isArray(preview.services_offered)?preview.services_offered:[]).map(v=>v?.key||v?.slug||v?.name||v).filter(Boolean)};onProviderAdded(row);}
      setOpen(false);setPreview(null);setCode("");
    }catch(e){setError(e?.response?.data?.detail||"Could not save this provider. Please retry.");}
    finally{setBusy(false);}
  }
  return <section className="sw-new-request-route sw-request-compact-routing">
    <div className="sw-request-route-toolbar">
      <button type="button" aria-pressed={routeMode==="MARKETPLACE"} onClick={()=>setRouteMode("MARKETPLACE")}>Marketplace</button>
      <button type="button" aria-pressed={routeMode==="SAVED_PROVIDER"} onClick={()=>{setRouteMode("SAVED_PROVIDER");setOpen(true);}}> {selectedProvider&&routeMode==="SAVED_PROVIDER"?selectedProvider.name:"Saved providers"}</button>
      <button type="button" onClick={()=>{setRouteMode("SAVED_PROVIDER");setOpen(true);}}>+ Add provider</button>
    </div>
    {routeMode==="SAVED_PROVIDER"&&!selectedProvider&&<p className="mt-1 text-xs">Choose a saved provider or add one to continue.</p>}
    <dialog ref={ref} aria-label="Saved providers and invitations" onCancel={()=>{if(!busy)setOpen(false);}} className="sw-request-provider-drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-xl overflow-hidden p-0 backdrop:bg-black/60">
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-center justify-between border-b border-white/15 p-4"><h2 className="font-bold">Saved providers</h2><button type="button" disabled={busy} onClick={()=>setOpen(false)}>Close</button></header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {providersLoading?<p role="status">Loading your providers…</p>:providersError?<p role="alert">Could not verify saved providers.</p>:!savedProviders.length?<p>No saved providers yet. Add a business below.</p>:null}
          {savedProviders.map(provider=><button key={provider.id} type="button" className="block w-full rounded-xl border border-white/20 p-3 text-left" onClick={()=>{onSelectProvider(provider);setOpen(false);}}>{provider.name}</button>)}
          <h3 className="pt-2 font-bold">Add a business</h3>
          <button type="button" className="w-full rounded-xl border border-white/20 p-3" disabled={busy} onClick={()=>setScan(true)}>Scan QR code</button>
          <form onSubmit={e=>{e.preventDefault();resolve(code);}} className="space-y-2"><label className="block text-xs" htmlFor="provider-code">Business invitation link or SW-code</label><input id="provider-code" className="w-full rounded-xl border border-white/20 bg-black/20 p-3" value={code} onChange={e=>{setCode(e.target.value);setPreview(null);}} autoComplete="off"/><button type="submit" disabled={busy||!code.trim()} className="w-full rounded-xl border border-white/20 p-3">{busy?"Checking…":"Find business"}</button></form>
          {error&&<p role="alert" className="text-sm text-amber-200">{error}</p>}
          {preview&&<div className="space-y-2 rounded-xl border border-white/20 p-3"><strong>{preview.name}</strong><p className="text-sm">{preview.headline||"Confirm this is the business you want to save."}</p><button type="button" disabled={busy} className="rounded-lg border border-white/25 p-2" onClick={saveProvider}>Save and select provider</button></div>}
          <a href="/customer/rolodex" target="_blank" rel="noreferrer" className="block rounded-xl border border-white/20 p-3">Manage Rolodex</a>
          <a href="/connect" target="_blank" rel="noreferrer" className="block rounded-xl border border-white/20 p-3">View other connections and invitations</a>
        </div>
      </div>
    </dialog>
    <BarcodeScannerModal open={scan} onClose={()=>setScan(false)} onDetected={raw=>{setCode(raw);resolve(raw);}}/>
  </section>;
}

function BottomActions({
  step,
  canContinue,
  selectedService,
  selectedProvider,
  routeMode,
  missing,
  submitting,
  canSubmit,
  navMessage,
  onHome,
  onBack,
  onContinue,
  onSubmit,
}) {
  const isLast = step === STEPS.length - 1;

  return (
    <div className="sw-new-request-bottom-actions fixed inset-x-0 bottom-0 z-50 border-t border-slate-800 bg-[#020617]/95 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 shadow-[0_-18px_45px_rgba(0,0,0,0.45)] backdrop-blur-xl md:sticky md:bottom-3 md:rounded-3xl md:border">
      <div className="mx-auto grid max-w-4xl grid-cols-[auto_auto_1fr] items-center gap-2">
        <button type="button" onClick={onHome} className="min-h-11 rounded-2xl border border-slate-800 bg-slate-950/80 px-3 text-xs font-black text-slate-300">
          Home
        </button>
        <button type="button" onClick={onBack} disabled={step === 0} className="min-h-11 rounded-2xl border border-slate-800 bg-slate-950/80 px-3 text-xs font-black text-slate-300 disabled:opacity-35">
          Back
        </button>
        {!isLast ? (
          <button type="button" onClick={onContinue} data-request-primary="true" data-ready={canContinue} className={cx(
            "min-h-11 rounded-2xl border px-5 text-sm font-black transition",
            canContinue
              ? "border-cyan-400/40 bg-cyan-500 text-black"
              : "border-amber-500/30 bg-amber-500/10 text-amber-100"
          )}>
            Continue
          </button>
        ) : (
          <button type="button" onClick={onSubmit} disabled={submitting} data-request-primary="true" data-ready={canSubmit} className={cx(
            "min-h-11 rounded-2xl border px-5 text-sm font-black transition",
            canSubmit
              ? "border-emerald-400/40 bg-emerald-500 text-black"
              : "border-amber-500/30 bg-amber-500/10 text-amber-100",
            submitting && "opacity-60"
          )}>
            {submitting ? "Creating..." : "Create Ticket"}
          </button>
        )}
      </div>

      <div className="mx-auto mt-2 max-w-4xl">
        {navMessage ? (
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-100">
            {navMessage}
          </div>
        ) : selectedService ? (
          <div className="truncate text-center text-[11px] text-slate-500">
            {routeMode === "SAVED_PROVIDER" && selectedProvider
              ? `Direct to ${selectedProvider.name} - ${selectedService.label}`
              : `${selectedService.verticalLabel} - ${selectedService.label}`}
          </div>
        ) : null}
        {isLast && missing.length ? (
          <div className="mt-1 text-center text-[11px] text-slate-500">
            Missing: {missing.join(", ")}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function UniversalTicketCreator(props) {
  const { user, isAuthed } = useAuth();
  if (!isAuthed || user?.id == null || !String(user.id).trim()) return null;
  const businessId = props.business?.id || props.business?.business_id || "";
  return <AccountScopedTicketCreator key={JSON.stringify([String(user.id), props.mode || MARKETPLACE_MODES.CUSTOMER_MARKETPLACE, String(businessId)])} {...props} />;
}

function AccountScopedTicketCreator({
  mode = MARKETPLACE_MODES.CUSTOMER_MARKETPLACE,
  onCreated = null,
  onCancel = null,
  business = null,
  businessServiceKeys = [],
  title = "",
  subtitle = "",
  initialDetails = "",
  onOpenAvailability = null,
  onListBusiness = null,
  initialSearchQuery = "",
  initialPriority = "",
  initialZip = "",
}) {
  const isBusinessInternal = mode === MARKETPLACE_MODES.BUSINESS_INTERNAL;

  const sessionToken = useRef(getToken());
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const currentSession = () => mounted.current && !!sessionToken.current && getToken() === sessionToken.current;
  const [step, setStep] = useState(0);
  const stageRef = useRef(null);
  const [stageDirection, setStageDirection] = useState("forward");
  const initialProvider = useMemo(() => readRequestProviderPrefill(), []);
  const [localSavedProviders, setLocalSavedProviders] = useState(() => readSavedProviders());
  const [accountSavedProviders, setAccountSavedProviders] = useState([]);
  const [providersLoading,setProvidersLoading]=useState(true),[providersError,setProvidersError]=useState(false);
  const savedProviders = useMemo(() => {
    const seen = new Set();
    return [...accountSavedProviders, ...localSavedProviders].filter((provider) => {
      const key = String(provider?.id || "");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [accountSavedProviders, localSavedProviders]);
  const [routeMode, setRouteModeState] = useState(
    initialProvider ? "SAVED_PROVIDER" : "MARKETPLACE"
  );
  const [selectedProvider, setSelectedProvider] = useState(initialProvider);
  const [navMessage, setNavMessage] = useState("");

  const directProviderServiceKeys = useMemo(() => {
    if (routeMode !== "SAVED_PROVIDER" || !selectedProvider) return [];
    const values =
      selectedProvider.service_keys ||
      selectedProvider.serviceKeys ||
      selectedProvider.services ||
      selectedProvider.selected_services ||
      [];
    return Array.isArray(values)
      ? values.map((item) => String(item?.key || item?.slug || item?.name || item || "")).filter(Boolean)
      : [];
  }, [routeMode, selectedProvider]);

  const visibleServiceKeys = isBusinessInternal
    ? businessServiceKeys
    : routeMode === "SAVED_PROVIDER"
    ? directProviderServiceKeys
    : [];

  const [serviceCategories, setServiceCategories] = useState([]);
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [categoryLoadError, setCategoryLoadError] = useState("");
  const [selectedService, setSelectedService] = useState(null);
  const [priority, setPriority] = useState(() => ({EMERGENCY:"P1",URGENT:"P2",STANDARD:"P3",FLEXIBLE:"P4"}[initialPriority] || "P3"));

  const [fulfillmentType, setFulfillmentType] = useState("");

  const [neededByDate, setNeededByDate] = useState(() => defaultNeededByDate());
  const [preferredTimeWindow, setPreferredTimeWindow] = useState("Flexible");
  const [preferredStartDate, setPreferredStartDate] = useState("");
  const [preferredEndDate, setPreferredEndDate] = useState(() =>
    defaultP4EndDate()
  );

  const [address, setAddress] = useState("");
  const [unit, setUnit] = useState("");
  const [city, setCity] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [serviceZip, setServiceZip] = useState(() => String(initialZip || ""));
  const [accessNotes, setAccessNotes] = useState("");

  const [details, setDetails] = useState(() => String(initialDetails || "").slice(0, 3000));
  const [bestPhone, setBestPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [savedCustomers, setSavedCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [intakeSource, setIntakeSource] = useState("PHONE");
  const [paymentPreference, setPaymentPreference] = useState("quote_first");
  const [contactPreference, setContactPreference] = useState("either");

  const [dynamicIntake, setDynamicIntake] = useState({});
  const [marketplaceAgreement, setMarketplaceAgreement] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const submissionLock = useRef(false);
  // This key belongs to this mounted, account-scoped intake only. Never reuse
  // it across a changed payload or account. Keep uncertain submissions blocked
  // until the backend release and explicit recovery UI are verified.
  const submissionAttempt = useRef(null);
  const submissionUncertain = useRef(false);
  const submissionComplete = useRef(false);
  const [submitErr, setSubmitErr] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setCategoryLoading(true);
    setCategoryLoadError("");
    api.get("/service-categories/")
      .then((response) => {
        if (!active) return;
        const data = response?.data;
        setServiceCategories(
          Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []
        );
      })
      .catch(() => {
        if (active) setCategoryLoadError("Service categories could not be loaded.");
      })
      .finally(() => {
        if (active) setCategoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (isBusinessInternal) return undefined;
    api.get("/me/favorites/businesses/", { timeout: 12000 })
      .then(({ data }) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
        setAccountSavedProviders(list.map((fav) => {
          const biz = fav?.business || {};
          return {
            ...biz,
            id: Number(biz?.id || 0),
            name: biz?.name || "",
            logo_url: biz?.logo_url || "",
            service_keys: Array.isArray(biz?.services_offered) ? biz.services_offered.map(item => item?.key || item?.slug || item?.name || item).filter(Boolean) : [],
            favorite_id: fav?.id,
            saved_source: "account",
          };
        }).filter(row => row.id));
      })
      .catch(() => { if(active)setProvidersError(true); }).finally(()=>{if(active)setProvidersLoading(false);});
    return () => { active = false; };
  }, [isBusinessInternal]);

  useEffect(() => {
    function refreshSavedProviders() {
      setLocalSavedProviders(readSavedProviders());
    }
    window.addEventListener("sw:savedProvidersChanged", refreshSavedProviders);
    return () =>
      window.removeEventListener("sw:savedProvidersChanged", refreshSavedProviders);
  }, []);

  useEffect(() => {
    if (!isBusinessInternal) return undefined;
    const businessId = business?.id || business?.business_id || "";
    const refresh = () => setSavedCustomers(readBusinessCustomers(businessId));
    refresh();
    window.addEventListener("sw:businessCustomersChanged", refresh);
    return () => window.removeEventListener("sw:businessCustomersChanged", refresh);
  }, [business, isBusinessInternal]);

  function scrollFlowTop() {
    window.requestAnimationFrame(() => {
      if (stageRef.current) stageRef.current.scrollTo({ top: 0, behavior: "instant" });
      else window.scrollTo({ top: 0, behavior: "instant" });
    });
  }

  function setRouteMode(nextMode) {
    setRouteModeState(nextMode);
    setNavMessage("");
    if (nextMode === "MARKETPLACE") {
      setSelectedProvider(null);
      setMarketplaceAgreement(false);
    }
  }

  function chooseProvider(provider) {
    setSelectedProvider(provider);
    setSelectedService(null);
    setDynamicIntake({});
    setMarketplaceAgreement(true);
    setNavMessage("");
  }

  async function deleteSavedProvider(providerId) {
    const accountProvider = accountSavedProviders.find(p => Number(p.id) === Number(providerId));
    if (accountProvider?.favorite_id) {
      try {
        await api.delete(`/me/favorites/businesses/${accountProvider.favorite_id}/`);
        setAccountSavedProviders(rows => rows.filter(p => Number(p.id) !== Number(providerId)));
      } catch (error) {
        setNavMessage(error?.response?.data?.detail || "Could not remove saved business from your account.");
        return;
      }
    }
    const next = removeSavedProvider(providerId);
    setLocalSavedProviders(next);
    if (Number(selectedProvider?.id) === Number(providerId)) {
      setSelectedProvider(null);
    }
  }

  function chooseSavedCustomer(customerId) {
    setSelectedCustomerId(customerId);
    const customer = savedCustomers.find(
      (item) => String(item.id) === String(customerId)
    );
    if (!customer) return;
    setCustomerName(customer.name || "");
    setCustomerEmail(customer.email || "");
    setBestPhone(customer.phone || "");
    setAddress(customer.address || "");
    setUnit(customer.unit || "");
    setCity(customer.city || "");
    setStateRegion(customer.state || "");
    setServiceZip(customer.service_zip || "");
    setAccessNotes(customer.access_notes || "");
    setContactPreference(customer.contact_preference || "either");
    setPaymentPreference(customer.payment_preference || "quote_first");
  }

  const leafCategoryIndex = useMemo(
    () => buildLeafCategoryIndex(serviceCategories),
    [serviceCategories]
  );

  const resolvedFulfillmentType = useMemo(
    () => inferFulfillmentType(selectedService, fulfillmentType),
    [selectedService, fulfillmentType]
  );

  const cleanZip = normalizeZip(serviceZip);

  const fullServiceAddress = useMemo(
    () =>
      buildFullServiceAddress({
        address,
        unit,
        city,
        stateRegion,
        serviceZip,
      }),
    [address, unit, city, stateRegion, serviceZip]
  );

  const structuredIntake = useMemo(
    () =>
      buildStructuredIntake({
        mode,
        selectedService,
        dynamicIntake,
        address,
        unit,
        city,
        stateRegion,
        serviceZip,
        accessNotes,
        paymentPreference,
        contactPreference,
        bestPhone,
        priority,
        neededByDate,
        preferredTimeWindow,
        preferredStartDate,
        preferredEndDate,
        fulfillmentType: resolvedFulfillmentType,
        marketplaceAgreement,
        customerName,
        customerEmail,
        intakeSource: isBusinessInternal ? intakeSource : "",
        businessId: business?.id || business?.business_id || "",
        businessName: business?.name || business?.business_name || "",
        directProvider: routeMode === "SAVED_PROVIDER" ? selectedProvider : null,
      }),
    [
      mode,
      selectedService,
      dynamicIntake,
      address,
      unit,
      city,
      stateRegion,
      serviceZip,
      accessNotes,
      paymentPreference,
      contactPreference,
      bestPhone,
      priority,
      neededByDate,
      preferredTimeWindow,
      preferredStartDate,
      preferredEndDate,
      resolvedFulfillmentType,
      marketplaceAgreement,
      customerName,
      customerEmail,
      intakeSource,
      business,
      routeMode,
      selectedProvider,
    ]
  );

  const missing = useMemo(
    () =>
      getMissingSubmitRequirements({
        mode,
        selectedService,
        address,
        city,
        stateRegion,
        serviceZip,
        details,
        priority,
        neededByDate,
        preferredTimeWindow,
        marketplaceAgreement,
        contactPreference,
        customerEmail,
        directProvider: routeMode === "SAVED_PROVIDER" ? selectedProvider : null,
      }),
    [
      mode,
      selectedService,
      address,
      city,
      stateRegion,
      serviceZip,
      details,
      priority,
      neededByDate,
      preferredTimeWindow,
      marketplaceAgreement,
      contactPreference,
      customerEmail,
      routeMode,
      selectedProvider,
    ]
  );

  const canSubmit = canSubmitUniversalTicket({
    mode,
    selectedService,
    address,
    city,
    stateRegion,
    serviceZip,
    details,
    priority,
    neededByDate,
    preferredTimeWindow,
    marketplaceAgreement,
    contactPreference,
    customerEmail,
    directProvider: routeMode === "SAVED_PROVIDER" ? selectedProvider : null,
    submitting: submitting || submissionComplete.current || submissionUncertain.current,
  });

  function canGoTo(nextStep) {
    if (nextStep <= step) return true;
    if (nextStep === 1) return !!selectedService && selectedService?.exactCategoryResolved !== false;
    if (nextStep === 2) return !!selectedService && !!priority;
    if (nextStep === 3) {
      return (
        !!selectedService &&
        !!priority &&
        !!address.trim() &&
        !!city.trim() &&
        !!stateRegion.trim() &&
        !!cleanZip &&
        cleanZip.length >= 5
      );
    }
    if (nextStep === 4) {
      return (
        !!selectedService &&
        !!priority &&
        !!address.trim() &&
        !!city.trim() &&
        !!stateRegion.trim() &&
        !!cleanZip &&
        cleanZip.length >= 5 &&
        !!details.trim()
      );
    }

    return true;
  }

  function canContinueCurrentStep() {
    if (step === 0) {
      if (routeMode === "SAVED_PROVIDER" && !selectedProvider) return false;
      return !!selectedService && selectedService?.exactCategoryResolved !== false;
    }
    if (step === 1) return !!priority;
    if (step === 2) {
      return (
        !!address.trim() &&
        !!city.trim() &&
        !!stateRegion.trim() &&
        !!cleanZip &&
        cleanZip.length >= 5 &&
        !!neededByDate &&
        !!preferredTimeWindow.trim()
      );
    }
    if (step === 3) return !!details.trim();
    return canSubmit;
  }

  function validationMessageForStep() {
    if (step === 0) {
      if (routeMode === "SAVED_PROVIDER" && !selectedProvider) {
        return "Choose a saved provider before continuing.";
      }
      if (!selectedService) {
        return "Choose a service, product, food option, booking, or other need before continuing.";
      }
      if (selectedService?.exactCategoryResolved === false) {
        return "Choose a more specific service that is available in the live service directory.";
      }
    }
    if (step === 1 && !priority) return "Choose the urgency or priority.";
    if (step === 2) {
      const fields = [];
      if (!address.trim()) fields.push("street address");
      if (!city.trim()) fields.push("city");
      if (!stateRegion.trim()) fields.push("state");
      if (!cleanZip || cleanZip.length < 5) fields.push("ZIP");
      if (!neededByDate) fields.push("needed-by date");
      if (!preferredTimeWindow.trim()) fields.push("time window");
      if (fields.length) return `Complete: ${fields.join(", ")}.`;
    }
    if (step === 3 && !details.trim()) {
      return "Add a short description of what you need.";
    }
    if (step === 4 && missing.length) {
      return `Complete: ${missing.join(", ")}.`;
    }
    return "";
  }

  function goToStep(nextStep) {
    setStageDirection(nextStep < step ? "back" : "forward");
    setStep(Math.max(0, Math.min(STEPS.length - 1, nextStep)));
    setNavMessage("");
    scrollFlowTop();
  }

  function setGuardedStep(nextStep) {
    if (nextStep <= step || canGoTo(nextStep)) {
      goToStep(nextStep);
      return;
    }
    setNavMessage(validationMessageForStep());
  }

  function continueFlow() {
    if (!canContinueCurrentStep()) {
      setNavMessage(validationMessageForStep());
      return;
    }
    goToStep(step + 1);
  }

  function backFlow() {
    if (step > 0) goToStep(step - 1);
  }

  function homeFlow() {
    if (typeof onCancel === "function") onCancel();
  }

  function handleServiceSelect(service) {
    const resolvedService = attachResolvedCategory(service, leafCategoryIndex);
    setSelectedService(resolvedService);
    setDynamicIntake({});

    const inferred = inferFulfillmentType(resolvedService, "");
    setFulfillmentType(inferred || FULFILLMENT_TYPES.ONSITE);

    if (resolvedService?.ticketType === "FOOD") {
      setPriority("P2");
      setPaymentPreference("card");
      setPreferredTimeWindow("ASAP");
    } else if (
      resolvedService?.ticketType === "REAL_ESTATE" ||
      resolvedService?.ticketType === "BOOKING"
    ) {
      setPriority("P4");
      setPaymentPreference("quote_first");
      setPreferredTimeWindow("Flexible");
    } else if (resolvedService?.ticketType === "RETAIL") {
      setPriority("P3");
      setPaymentPreference("quote_first");
    }
  }

  async function handleSubmit() {
    if (!currentSession() || !canSubmit || submissionLock.current || submissionComplete.current || submissionUncertain.current) return;
    submissionLock.current = true;

    setSubmitting(true);
    setSubmitErr("");
    setSuccess("");

    const payload = buildServiceRequestPayload({
      details,
      selectedService,
      structuredIntake,
    });

    try {
      const fingerprint = JSON.stringify(payload);
      if (!submissionAttempt.current || submissionAttempt.current.fingerprint !== fingerprint) {
        submissionAttempt.current = {
          fingerprint,
          key: globalThis.crypto?.randomUUID?.() || null,
        };
      }
      const key = submissionAttempt.current.key;
      const res = await api.post("/service-requests/", payload, key ? {
        headers: { "Idempotency-Key": key },
      } : undefined);
      if (!currentSession()) return;
      const createdId = getCreatedId(res.data);
      if (!createdId) {
        submissionUncertain.current = true;
        setSubmitErr("The server response did not confirm a ticket ID. Check your existing requests before starting another request.");
        return;
      }
      submissionComplete.current = true;

      if (isBusinessInternal) {
        const businessId = business?.id || business?.business_id || "";
        const saved = saveBusinessCustomer(businessId, {
          name: customerName,
          email: customerEmail,
          phone: bestPhone,
          address,
          unit,
          city,
          state: stateRegion,
          service_zip: serviceZip,
          access_notes: accessNotes,
          contact_preference: contactPreference,
          payment_preference: paymentPreference,
          last_service: selectedService?.label || "",
          last_ticket_id: createdId,
        });
        if (saved) {
          setSelectedCustomerId(String(saved.id));
          setSavedCustomers(readBusinessCustomers(businessId));
        }
      }

      setSuccess(
        isBusinessInternal
          ? "Business ticket created."
          : "SyncWorks ticket created. We are routing it now."
      );

      if (typeof onCreated === "function") {
        onCreated({ id: createdId, data: res.data, payload, structuredIntake });
      }
    } catch (e) {
      if (!currentSession()) return;
      if (submissionComplete.current || !e?.response || e.response.status >= 500) {
        submissionUncertain.current = true;
        setSubmitErr("We could not confirm the final result. Check your existing requests before starting another request to avoid duplicates.");
        return;
      }
      const data = e?.response?.data;

      const msg =
        data?.detail ||
        data?.service_zip?.[0] ||
        data?.service_address?.[0] ||
        data?.non_field_errors?.[0] ||
        (typeof data === "string" ? data : null) ||
        e?.message ||
        "Error creating ticket.";

      setSubmitErr(msg);
    } finally {
      submissionLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="sw-new-request-root text-slate-100">
      <div className="sw-new-request-frame mx-auto max-w-4xl px-4 py-5 pb-32 md:py-7 md:pb-7">
        <div className="sw-new-request-header mb-5 rounded-[2rem] border border-slate-800 bg-slate-950/55 p-4 shadow-[0_0_40px_rgba(15,23,42,0.45)] md:p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <ModePill mode={mode} />

                {selectedService ? (
                  <div className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300">
                    {selectedService.ticketType || "Ticket"}
                  </div>
                ) : null}
              </div>

              <h1 className="mt-3 text-xl font-black tracking-tight text-white md:text-3xl">
                {title ||
                  (isBusinessInternal
                    ? "Create Business Ticket"
                    : "Create SyncWorks Ticket")}
              </h1>

              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">
                {subtitle ||
                  (isBusinessInternal
                    ? "Create a ticket from your business services when a customer calls in, texts, or walks in."
                    : "Search like a local marketplace. Behind the scenes, everything becomes a trackable SyncWorks ticket.")}
              </p>
            </div>

            <div className="sw-new-request-head-actions">
              {typeof onOpenAvailability === "function" && <button type="button" onClick={() => onOpenAvailability({selectedService, serviceZip, fullServiceAddress})}
                className="sw-new-request-check-availability">Check availability</button>}
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="shrink-0 rounded-2xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-900"
              >
                Cancel
              </button>
            ) : null}
            </div>
          </div>

          <div className="mt-5">
            <RequestStepNav
              step={step}
              setStep={setGuardedStep}
              steps={STEPS}
              canGoTo={canGoTo}
            />
          </div>
        </div>

        {submitErr ? <FormAlert>{submitErr}</FormAlert> : null}

        {success ? (
          <FormAlert type="success">
            {success}
          </FormAlert>
        ) : null}

        <div className="sw-new-request-workspace mt-5 space-y-5 pb-28 md:pb-0" aria-label={`${STEPS[step].label} request step`}>
          <div key={step} className="sw-new-request-stage" data-request-step={STEPS[step].key} data-direction={stageDirection} ref={stageRef}>
          {step === 0 ? (
            <>
              {routeMode === "SAVED_PROVIDER" && selectedProvider ? (
                <div className="rounded-3xl border border-emerald-500/25 bg-emerald-500/10 p-4">
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-200">
                    Direct business booking
                  </div>
                  <div className="mt-1 text-sm font-black text-white">
                    Only services offered by {selectedProvider.name} are shown below.
                  </div>
                  {!directProviderServiceKeys.length ? (
                    <div className="mt-2 text-xs leading-5 text-amber-100">
                      This saved business does not have a structured service list yet. The broader catalog remains available until its Services settings are completed.
                    </div>
                  ) : null}
                </div>
              ) : null}
              {isBusinessInternal ? (
                <section className="rounded-[2rem] border border-indigo-400/20 bg-indigo-500/[0.08] p-4">
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-indigo-200">
                    Request source
                  </div>
                  <div className="mt-1 text-sm font-black text-white">
                    How did this customer contact your business?
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      ["PHONE", "Phone call", "☎"],
                      ["TEXT", "Text message", "✉"],
                      ["EMAIL", "Email", "@"],
                      ["WALK_IN", "Walk-in", "⌂"],
                    ].map(([value, label, icon]) => {
                      const active = intakeSource === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setIntakeSource(value)}
                          className={[
                            "min-h-[64px] rounded-2xl border p-3 text-left transition",
                            active
                              ? "border-indigo-300/40 bg-indigo-400/15 text-indigo-50"
                              : "border-slate-800 bg-slate-950/70 text-slate-400",
                          ].join(" ")}
                        >
                          <div className="text-lg">{icon}</div>
                          <div className="mt-1 text-xs font-black">{label}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 text-xs leading-5 text-slate-400">
                    This ticket stays inside {business?.name || business?.business_name || "your business"} and will not be broadcast to the marketplace.
                  </div>
                </section>
              ) : null}
              <MarketplaceSearchPanel
                initialSearchQuery={initialSearchQuery}
                onListBusiness={onListBusiness}
                onFindBusinesses={typeof onOpenAvailability==="function"?service=>onOpenAvailability({selectedService:service,serviceZip,fullServiceAddress}):null}
                routeChooser={!isBusinessInternal ? (<RequestRouteChooser
                  routeMode={routeMode}
                  setRouteMode={setRouteMode}
                  savedProviders={savedProviders}
                  selectedProvider={selectedProvider}
                  onSelectProvider={chooseProvider}
                  onProviderAdded={provider=>{setAccountSavedProviders(rows=>[provider,...rows.filter(row=>String(row.id)!==String(provider.id))]);chooseProvider(provider);}}
                  providersLoading={providersLoading}
                  providersError={providersError}
                />) : null}
                compact={!isBusinessInternal}
                selectedService={selectedService}
                setSelectedService={handleServiceSelect}
                onConciergeDismiss={onCancel}
                onConciergeSavedProvider={provider => { setRouteMode("SAVED_PROVIDER"); chooseProvider(provider); }}
                conciergeProviders={savedProviders}
                conciergeProvidersLoading={providersLoading}
                onConciergeIntake={({service, summary, urgency, contact, provider, location}) => {
                  setRouteMode(provider ? "SAVED_PROVIDER" : "MARKETPLACE");
                  if (provider) chooseProvider(provider);
                  handleServiceSelect(service);
                  setMarketplaceAgreement(false);
                  if (urgency) setPriority(urgency);
                  if (contact) setContactPreference(contact);
                  setDetails(summary.slice(0, 3000));
                  if (location && !location.manual) {
                    setAddress(location.address_line1 || location.address || "");
                    setUnit(location.address_line2 || location.unit || "");
                    setCity(location.city || "");
                    setStateRegion(location.state || location.stateRegion || "");
                    setServiceZip(location.postal_code || location.serviceZip || "");
                  } else if (location?.manual) {
                    setAddress(""); setUnit(""); setCity(""); setStateRegion(""); setServiceZip("");
                  }
                  goToStep(2);
                }}
                mode={mode}
                allowedServiceKeys={visibleServiceKeys}
                restrictToAllowedServices={
                  isBusinessInternal ||
                  (routeMode === "SAVED_PROVIDER" && directProviderServiceKeys.length > 0)
                }
                providerName={
                  routeMode === "SAVED_PROVIDER" ? selectedProvider?.name || "" : ""
                }
                categoryIndex={leafCategoryIndex}
                categoryLoading={categoryLoading}
                categoryLoadError={categoryLoadError}
              />
            </>
          ) : null}

          {step === 1 ? (
            <RequestPriorityCard
              priority={priority}
              setPriority={setPriority}
              selectedService={selectedService}
              mode={mode}
            />
          ) : null}

          {step === 2 ? (
            <>
              <RequestScheduleCard
                selectedService={selectedService}
                priority={priority}
                neededByDate={neededByDate}
                setNeededByDate={setNeededByDate}
                preferredTimeWindow={preferredTimeWindow}
                setPreferredTimeWindow={setPreferredTimeWindow}
                preferredStartDate={preferredStartDate}
                setPreferredStartDate={setPreferredStartDate}
                preferredEndDate={preferredEndDate}
                setPreferredEndDate={setPreferredEndDate}
                fulfillmentType={resolvedFulfillmentType}
                setFulfillmentType={setFulfillmentType}
                mode={mode}
              />

              <RequestLocationCard
                address={address}
                setAddress={setAddress}
                unit={unit}
                setUnit={setUnit}
                city={city}
                setCity={setCity}
                stateRegion={stateRegion}
                setStateRegion={setStateRegion}
                serviceZip={serviceZip}
                setServiceZip={setServiceZip}
                accessNotes={accessNotes}
                setAccessNotes={setAccessNotes}
                mode={mode}
              />
            </>
          ) : null}

          {step === 3 ? (
            <>
              <DynamicIntakeCard
                selectedService={selectedService}
                dynamicIntake={dynamicIntake}
                setDynamicIntake={setDynamicIntake}
                mode={mode}
              />

              <RequestDetailsCard
                details={details}
                setDetails={setDetails}
                paymentPreference={paymentPreference}
                setPaymentPreference={setPaymentPreference}
                contactPreference={contactPreference}
                setContactPreference={setContactPreference}
                bestPhone={bestPhone}
                setBestPhone={setBestPhone}
                customerName={customerName}
                setCustomerName={setCustomerName}
                customerEmail={customerEmail}
                setCustomerEmail={setCustomerEmail}
                savedCustomers={savedCustomers}
                selectedCustomerId={selectedCustomerId}
                onSelectSavedCustomer={chooseSavedCustomer}
                mode={mode}
              />

              {routeMode !== "SAVED_PROVIDER" ? (
                <MarketplaceAgreementCard
                  marketplaceAgreement={marketplaceAgreement}
                  setMarketplaceAgreement={setMarketplaceAgreement}
                  mode={mode}
                  selectedService={selectedService}
                />
              ) : (
                <div className="rounded-3xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-100">
                  This request will be sent directly to {selectedProvider?.name || "your saved provider"}.
                </div>
              )}
            </>
          ) : null}

          {step === 4 ? (
            <RequestReviewCard
              selectedService={selectedService}
              priority={priority}
              fulfillmentType={resolvedFulfillmentType}
              neededByDate={neededByDate}
              preferredTimeWindow={preferredTimeWindow}
              preferredStartDate={preferredStartDate}
              preferredEndDate={preferredEndDate}
              fullServiceAddress={fullServiceAddress}
              accessNotes={accessNotes}
              details={details}
              bestPhone={contactPreference === "email" ? "" : bestPhone}
              customerEmail={customerEmail}
              contactPreference={contactPreference}
              paymentPreference={paymentPreference}
              dynamicIntake={structuredIntake.dynamic_intake}
              marketplaceAgreement={marketplaceAgreement}
              directProvider={
                routeMode === "SAVED_PROVIDER" ? selectedProvider : null
              }
              mode={mode}
            />
          ) : null}

          </div>
          <BottomActions
            step={step}
            canContinue={canContinueCurrentStep()}
            selectedService={selectedService}
            selectedProvider={selectedProvider}
            routeMode={routeMode}
            missing={missing}
            submitting={submitting}
            canSubmit={canSubmit}
            navMessage={navMessage}
            onHome={homeFlow}
            onBack={backFlow}
            onContinue={continueFlow}
            onSubmit={() => {
              if (!canSubmit) {
                setNavMessage(validationMessageForStep());
                return;
              }
              handleSubmit();
            }}
          />
        </div>
      </div>
    </div>
  );
}