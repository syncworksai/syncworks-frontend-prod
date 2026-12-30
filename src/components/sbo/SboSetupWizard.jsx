// src/components/sbo/SboSetupWizard.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {exactServiceLeaves,exactSelectedServiceIds,marketplaceCoverageReady} from "../business/exactServiceSelection.mjs";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import ResponsiveWorkspaceDrawer from "../shell/ResponsiveWorkspaceDrawer";
import {modulePrice,BUSINESS_PLAN_KEYS,BUSINESS_PLAN_REPLACEMENT,BUSINESS_FEE_DISCLOSURE} from "../upgrade/approvedModuleCatalog.mjs";
import "./SboSetupWizardPhone.css";
import {onboardingPhoneValue,serviceSelectionPage} from "./businessOnboardingLayout.mjs";
import {useBusinessOnboardingFocus} from "./useBusinessOnboardingFocus";

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function safeList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.results)) return data.results;
  if (Array.isArray(data.value)) return data.value;
  return [];
}

const STATE_CODE_BY_NAME = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
  "district of columbia": "DC",
};

function normalizeStateCode(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (raw.length === 2) return raw.toUpperCase();

  const lowered = raw.toLowerCase();
  if (STATE_CODE_BY_NAME[lowered]) return STATE_CODE_BY_NAME[lowered];

  return raw.toUpperCase();
}

function setupStorageKey(businessId) {
  return `sw_setup_baseline_v1_${businessId || "no_biz"}`;
}

function categoryId(cat) {
  const raw = cat?.id ?? cat?.pk ?? cat?.value ?? "";
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function categoryParentId(cat) {
  const raw =
    cat?.parent_id ??
    cat?.parent ??
    cat?.parentId ??
    cat?.parent_category ??
    cat?.parentCategory ??
    "";

  if (raw && typeof raw === "object") {
    return categoryId(raw);
  }

  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function categoryKey(cat) {
  return String(cat?.key || cat?.slug || cat?.code || cat?.name || "")
    .trim()
    .toLowerCase();
}

function categoryName(cat) {
  return String(cat?.name || cat?.label || cat?.title || cat?.key || "Service").trim();
}

function categoryPath(cat) {
  return String(cat?.path || cat?.category_path || cat?.full_path || "").trim();
}

function isActiveCategory(cat) {
  if (cat?.is_active === false) return false;
  if (cat?.active === false) return false;
  return true;
}

function extractBusinessServiceIds(biz) {
  const possible = [
    biz?.services_offered,
    biz?.services_offered_ids,
    biz?.service_categories,
    biz?.service_category_ids,
    biz?.selected_services,
    biz?.selectedServices,
  ];

  const ids = [];

  possible.forEach((value) => {
    if (!value) return;

    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (typeof item === "number" || typeof item === "string") {
          const n = Number(item);
          if (Number.isFinite(n) && n > 0) ids.push(n);
          return;
        }

        const n = categoryId(item);
        if (n) ids.push(n);
      });
    }
  });

  return Array.from(new Set(ids));
}

function buildSelectableServiceGroups(categories) {
  const active = safeList(categories).filter(isActiveCategory);
  const byId = new Map();

  active.forEach((cat) => {
    const id = categoryId(cat);
    if (id) byId.set(id, cat);
  });

  const childCount = new Map();

  active.forEach((cat) => {
    const pid = categoryParentId(cat);
    if (!pid) return;
    childCount.set(pid, (childCount.get(pid) || 0) + 1);
  });

  const selectable = exactServiceLeaves(categories);
  return selectable
    .map((cat) => {
      const id = categoryId(cat);
      const pid = categoryParentId(cat);
      const parent = pid ? byId.get(pid) : null;

      return {
        id,
        key: categoryKey(cat),
        name: categoryName(cat),
        path: categoryPath(cat),
        parentName: parent ? categoryName(parent) : "",
        childCount: childCount.get(id) || 0,
      };
    })
    .filter((x) => x.id)
    .sort((a, b) => {
      const ap = a.parentName || "";
      const bp = b.parentName || "";
      if (ap !== bp) return ap.localeCompare(bp);
      return a.name.localeCompare(b.name);
    });
}

function serviceIcon(key, name) {
  const text = `${key || ""} ${name || ""}`.toLowerCase();

  if (text.includes("plumb")) return "🚰";
  if (text.includes("hvac") || text.includes("air")) return "❄️";
  if (text.includes("electric")) return "⚡";
  if (text.includes("tree")) return "🌳";
  if (text.includes("lawn") || text.includes("landscap")) return "🌿";
  if (text.includes("junk") || text.includes("haul")) return "🚚";
  if (text.includes("clean")) return "🧽";
  if (text.includes("handyman")) return "🛠️";
  if (text.includes("roof")) return "🏠";
  if (text.includes("dog") || text.includes("pet")) return "🐶";
  if (text.includes("tutor") || text.includes("education")) return "📚";
  if (text.includes("real")) return "🏡";
  if (text.includes("restaurant") || text.includes("food")) return "🍔";
  if (text.includes("auto") || text.includes("mechanic")) return "🚗";
  if (text.includes("beauty") || text.includes("hair")) return "✨";
  if (text.includes("tech") || text.includes("computer")) return "💻";

  return "🎫";
}

function StepPill({ active, done, children, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active?"step":undefined}
      className={cx(
        "rounded-2xl border px-3 py-2 text-xs font-semibold transition",
        active
          ? "border-fuchsia-400/60 bg-fuchsia-500/18 text-fuchsia-100 shadow-[0_0_24px_rgba(217,70,239,0.22)]"
          : done
          ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
          : "border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-900/60"
      )}
    >
      {children}
    </button>
  );
}

function Card({ title, subtitle, children }) {
  return (
    <div className="rounded-[2rem] border border-fuchsia-500/30 bg-slate-950/60 p-5 shadow-[0_0_40px_rgba(76,29,149,0.18)]">
      <div>
        <div className="text-sm font-black text-slate-100">{title}</div>
        {subtitle ? (
          <div className="mt-1 text-xs leading-5 text-slate-400">{subtitle}</div>
        ) : null}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Input({ label, value, onChange, placeholder = "", type = "text", inputMode }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs text-slate-300">{label}</div>
      <input
        value={value}
        type={type}
        inputMode={inputMode}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-fuchsia-500/50 focus:ring-2 focus:ring-fuchsia-500/10"
      />
    </label>
  );
}

function Select({ label, value, onChange, options = [] }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs text-slate-300">{label}</div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-fuchsia-500/50 focus:ring-2 focus:ring-fuchsia-500/10"
      >
        {options.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-slate-950 text-slate-100"
          >
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function OptionalSetupDetails({phone,title,children}){
 return phone?<details className="sw-setup-optional"><summary>{title}</summary><div>{children}</div></details>:<>{children}</>;
}

function Toggle({ label, checked, onChange, hint = "" }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cx(
        "w-full rounded-2xl border px-4 py-3 text-left transition",
        checked
          ? "border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/15 via-purple-500/14 to-cyan-500/10 text-fuchsia-50 shadow-[0_0_22px_rgba(217,70,239,0.18)]"
          : "border-slate-800 bg-slate-950/70 text-slate-100 hover:bg-slate-900/70"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">{label}</div>
          {hint ? (
            <div className="mt-1 text-[11px] text-slate-400">{hint}</div>
          ) : null}
        </div>
        <div className="text-[11px] font-black uppercase tracking-[0.14em]">
          {checked ? "ON" : "OFF"}
        </div>
      </div>
    </button>
  );
}

export default function SboSetupWizard({
  open,
  onClose,
  businessId,
  business,
  categories,
  onSaveBusiness,
  onDone,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [planPromo, setPlanPromo] = useState("");
  const [jarvisAutomate, setJarvisAutomate] = useState(false);
  const [featureInterests, setFeatureInterests] = useState([]);
  const [customerFlow, setCustomerFlow] = useState("service");
  const [sameEmail, setSameEmail] = useState(false);
  const [sameName, setSameName] = useState(false);
  const [sameAddress, setSameAddress] = useState(false);
  const [orderMethod, setOrderMethod] = useState("pickup");
  const [contactPreference, setContactPreference] = useState("inbox");
  const steps = useMemo(
    () => [
      { key: "basics", label: "1. Business Basics" },
      { key: "area", label: "2. Service Area" },
      { key: "services", label: "3. Services" },
      { key: "finish", label: "4. Plan Review" },
    ],
    []
  );

  const [step, setStep] = useState(0);
  const [planChoice,setPlanChoice]=useState("SBO");
  const bodyRef=useRef(null);
  useBusinessOnboardingFocus(bodyRef,open);
  const progressKey=user?.id&&businessId?`sw_business_setup_progress_v2:${user.id}:${businessId}`:null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [success, setSuccess] = useState("");

  const [name, setName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [headline, setHeadline] = useState("");
  const [servicesText, setServicesText] = useState("");

  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [baseZip, setBaseZip] = useState("");
  const [radius, setRadius] = useState("25");
  const [businessPresenceMode, setBusinessPresenceMode] = useState("");
  const [acceptsMarketplace, setAcceptsMarketplace] = useState(false);

  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceGroup,setServiceGroup]=useState("");
  const [servicePage,setServicePage]=useState(0);


  const serviceRows = useMemo(
    () => buildSelectableServiceGroups(categories),
    [categories]
  );

  const selectedServiceSet = useMemo(
    () => new Set((selectedServiceIds || []).map(Number).filter(Boolean)),
    [selectedServiceIds]
  );

  const exactIds=useMemo(()=>exactSelectedServiceIds(categories,selectedServiceIds),[categories,selectedServiceIds]);
  const localMarketplaceReady=marketplaceCoverageReady({city,state:normalizeStateCode(state),zip:baseZip,radius,presence:businessPresenceMode,exactIds});

  const filteredServiceRows = useMemo(() => {
    const q = String(serviceQuery || "").trim().toLowerCase();
    if (!q) return serviceRows;

    return serviceRows.filter((row) =>
      [row.name, row.key, row.path, row.parentName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [serviceQuery, serviceRows]);

  useEffect(() => {
    if (!open) return;

    let local = {};
    try {
      local = JSON.parse(localStorage.getItem(setupStorageKey(businessId)) || "{}");
    } catch {
      local = {};
    }

    let progress={};
    try{if(progressKey)progress=JSON.parse(localStorage.getItem(progressKey)||"{}");}catch{}
    setStep(Number.isInteger(progress.step)?Math.min(3,Math.max(0,progress.step)):0);
    setPlanChoice(BUSINESS_PLAN_KEYS.includes(progress.planChoice)?progress.planChoice:"SBO");
    setBillingCycle(local.billingCycle || "monthly");
    setPlanPromo(local.planPromo || "");
    setJarvisAutomate(!!local.jarvisAutomate);
    setFeatureInterests(Array.isArray(local.featureInterests) ? local.featureInterests : []);
    setSaving(false);
    setError("");
    setWarning("");
    setSuccess("");

    setCustomerFlow(local.customerFlow || "service");
    setSameEmail(!!local.sameEmail);
    setSameName(!!local.sameName);
    setSameAddress(false);
    setOrderMethod(local.orderMethod || "pickup");
    setContactPreference(local.contactPreference || "inbox");
    setName(business?.name ?? "");
    setBusinessEmail(business?.business_email ?? "");
    setOwnerName(business?.owner_name ?? "");
    setPhone(onboardingPhoneValue(business?.phone));
    setWebsite(business?.website ?? "");
    setHeadline(business?.headline ?? "");
    setServicesText(business?.services_text ?? "");

    setAddress(business?.address ?? "");
    setCity(business?.city ?? "");
    setState(business?.state ?? "");
    setBaseZip(business?.base_zip ?? "");
    setRadius(
      String(
        business?.service_radius_miles ??
          business?.effective_service_radius_miles ??
          25
      )
    );
    setBusinessPresenceMode(
      business?.business_presence_mode ?? ""
    );
    setAcceptsMarketplace(
      !!business?.accepts_marketplace_tickets
    );

    const businessServiceIds = extractBusinessServiceIds(business);
    const localServices = Array.isArray(local.selectedServices)
      ? local.selectedServices.map(Number).filter(Boolean)
      : [];
    setSelectedServiceIds(businessServiceIds);

  }, [open, businessId, progressKey]);
  useEffect(()=>{bodyRef.current?.scrollTo({top:0,behavior:"instant"});},[step]);
  useEffect(()=>{setServicePage(0)},[serviceQuery,serviceGroup]);

  if (!open) return null;

  function persistProgress(next){try{if(progressKey)localStorage.setItem(progressKey,JSON.stringify({step:next,planChoice}));}catch{}}
  function persistLocal() {
    const payload = {
      name,
      billingCycle,
      planPromo,
      jarvisAutomate,
      featureInterests,
      customerFlow,
      sameEmail,
      sameName,
      sameAddress,
      orderMethod,
      contactPreference,
      businessEmail,
      ownerName,
      phone:onboardingPhoneValue(phone),
      website,
      headline,
      servicesText,
      address,
      city,
      state,
      baseZip,
      radius,
      businessPresenceMode,
      acceptsMarketplace,
      selectedServices: selectedServiceIds,
      updatedAt: new Date().toISOString(),
    };

    try{if(businessId)localStorage.setItem(setupStorageKey(businessId), JSON.stringify(payload));}catch{}
  }

  function toggleService(id) {
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) return;

    setSelectedServiceIds((prev) => {
      const next = new Set((prev || []).map(Number).filter(Boolean));
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return Array.from(next);
    });
  }

  async function saveBusinessStep(payload, successMessage) {
    if (typeof onSaveBusiness !== "function") {
      persistLocal();
      setSuccess(successMessage || "");
      return true;
    }

    setSaving(true);
    setError("");
    setWarning("");
    setSuccess("");

    try {
      await onSaveBusiness(payload);
      persistLocal();
      setSuccess(successMessage || "Saved.");
      return true;
    } catch (e) {
      const detail =
        e?.response?.data?.detail ||
        JSON.stringify(e?.response?.data || {}) ||
        e?.message ||
        "Save failed.";
      setError(detail);
      return false;
    } finally {
      setSaving(false);
    }
  }

  function basicsPayload() {
    return {
      name,
      business_email: businessEmail,
      owner_name: ownerName,
      phone:onboardingPhoneValue(phone),
      website,
      headline,
      services_text: servicesText,
    };
  }

  function areaPayload() {
    return {
      address,
      city,
      state: normalizeStateCode(state),
      base_zip: baseZip,
      service_radius_miles: Number(radius || 0),
      business_presence_mode: businessPresenceMode,
      accepts_marketplace_tickets: !!acceptsMarketplace && localMarketplaceReady,
    };
  }

  function servicesPayload() {
    return {
      services_offered: selectedServiceIds,
    };
  }

  async function saveCurrentStep(currentStep) {
    if (currentStep === 0) {
      return saveBusinessStep(basicsPayload(), "Business basics saved.");
    }

    if (currentStep === 1) {
      return saveBusinessStep(areaPayload(), "Service area saved.");
    }

    if (currentStep === 2) {
      if (!exactIds.length && !serviceRows.length) { persistLocal(); setWarning("Service categories are unavailable. You may finish the profile, but marketplace matching remains inactive until offerings are selected."); return true; }
      return saveBusinessStep(servicesPayload(), "Offerings saved.");
    }

    return true;
  }

  async function handleNext() {
    const ok = await saveCurrentStep(step);
    if (!ok) return;
    const next=Math.min(steps.length-1,step+1);persistProgress(next);setStep(next);
  }

  async function handleFinish() {
    if (!name.trim()) {
      setError("Enter your business name first.");
      setStep(0);
      return;
    }
    if (!city.trim() || !/^\d{5}$/.test(baseZip.trim()) || !normalizeStateCode(state) || (businessPresenceMode !== "online" && Number(radius || 0) <= 0)) {
      setError("Finish your city, state, five-digit ZIP, and service area before activating.");
      setStep(1);
      return;
    }
    if (acceptsMarketplace && !localMarketplaceReady && serviceRows.length > 0) {
      setError("Choose an exact service and supported local coverage, or turn off Marketplace before completing setup.");
      setStep(2);
      return;
    }

    const combinedPayload = {
      ...basicsPayload(),
      ...areaPayload(),
      ...servicesPayload(),
    };

    const ok = await saveBusinessStep(
      combinedPayload,
      "Setup saved successfully."
    );

    if (!ok) return;

    persistLocal();
    persistProgress(3);

    if (typeof onDone === "function") {
      await Promise.resolve(onDone());
    }

    onClose?.();
    navigate("/customer/plans",{state:{businessPlanReview:planChoice}});
  }

  const canNext =
    step === 0
      ? !!name.trim()
      : step === 1
      ? !!city.trim() && /^\d{5}$/.test(baseZip.trim()) && !!normalizeStateCode(state).trim() && (businessPresenceMode === "online" || Number(radius || 0) > 0)
      : step === 2
      ? (!acceptsMarketplace || localMarketplaceReady || serviceRows.length === 0)
      : true;

  return (
    <ResponsiveWorkspaceDrawer label="Set up your business" variant="side" onDismiss={()=>{if(!saving)onClose?.()}} drawerProps={{"data-sbo-setup-flow":true}} desktopProps={{className:"fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 px-4 py-6 backdrop-blur-sm"}}>{phoneLayout=><div data-flow-content={phoneLayout?true:undefined} data-sbo-desktop-setup={!phoneLayout?"true":undefined} className="sw-sbo-setup-screen max-h-[92vh] w-full max-w-5xl overflow-auto rounded-[2.25rem] border border-fuchsia-500/25 bg-[#020617] shadow-[0_0_80px_rgba(76,29,149,0.35)]">
        <header className="sw-sbo-setup-head sticky top-0 z-10 border-b border-slate-800 bg-[#020617]/95 px-6 py-5 backdrop-blur-xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-3xl font-black tracking-tight text-white">
                Set Up Your Business
              </div>
              <div className="sw-sbo-setup-intro mt-1 text-sm text-slate-400">
                Four guided steps: tell us about your business, where you work, what you offer, and review the setup. We'll explain why each answer matters.
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-900"
            >
              Close
            </button>
          </div>

          {phoneLayout?<p className="sw-setup-progress" aria-live="polite">Step {step+1} of 4 · {steps[step].label.replace(/^\d+\. /,"")}</p>:<div className="sw-sbo-setup-steps mt-5 flex flex-wrap gap-2">
            {steps.map((x, idx) => (
              <StepPill
                key={x.key}
                active={step === idx}
                done={idx < step}
                disabled={saving||idx>step}
                onClick={() => {if(!saving&&idx<=step){setStep(idx);persistProgress(idx);}}}
              >
                {x.label}
              </StepPill>
            ))}
          </div>}
        </header>

        <div ref={bodyRef} className="sw-sbo-setup-body px-6 py-5 space-y-4">
          {error ? (
            <div className="rounded-2xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-100">
              {error}
            </div>
          ) : null}

          {warning ? (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              {warning}
            </div>
          ) : null}

          {success ? (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              {success}
            </div>
          ) : null}

          {phoneLayout&&<div className="sw-setup-guide-message"><b>Sydney · Setup guide</b><h3>{["Let’s confirm your company details.","Where and how will you serve customers?","What services should customers find?","Which tools fit your business?"][step]}</h3><p>{["Your saved name and contact information are already here. Check them, then tell me how your customers work with you.","Accurate coverage helps match nearby requests. Your address and Marketplace choices remain yours to review.","Choose your actual service groups so requests match what you can do.","Review the selected plan and pricing. Nothing is purchased during setup."][step]}</p></div>}
          {step === 0 ? (
            <Card
              title="Business Basics"
              subtitle="Start with the core identity customers and SyncWorks use."
            >
              <OptionalSetupDetails phone={phoneLayout} title={`Customer workflow: ${({service:"Services",lead:"Inquiries",order:"Orders",mixed:"Mixed"})[customerFlow]}`}>
              <div className="mb-5 rounded-2xl border border-sky-400/25 bg-[#0b1c30] p-4">
                <p className="text-sm font-bold text-white">How do customers interact with your business?</p>
                <p className="mt-1 text-sm text-slate-300">This helps SyncWorks recommend the right requests, tools and dashboard. You can change it later.</p>
                <div className="mt-3 grid gap-2">
                  {[
                    ["service","Customers request services or appointments"],
                    ["lead","Customers inquire before purchasing or signing up"],
                    ["order","Customers place orders or purchase products"],
                    ["mixed","My business uses a combination"]
                  ].map(([key,label]) => <label key={key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-950/60 px-3 py-3 text-sm text-slate-100"><input type="radio" name="businessCustomerFlow" checked={customerFlow===key} onChange={()=>setCustomerFlow(key)} className="h-4 w-4 accent-[#168BFF]"/>{label}</label>)}
                </div>
                <div className="mt-3 rounded-xl border border-teal-400/25 bg-teal-400/5 p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-200">Recommended workflow</p>
                  <p className="mt-1 text-sm font-semibold text-white">{({service:"Request → Schedule → Complete → Invoice",lead:"Lead → Qualify → Consult → Convert",order:"Order → Confirm → Fulfill → Payment",mixed:"Lead, service and order workflows"})[customerFlow]}</p>
                  <p className="mt-1 text-xs text-slate-300">This is a setup preference; advanced routing and order fulfillment need separate activation.</p>
                </div>
              </div></OptionalSetupDetails>
              <OptionalSetupDetails phone={phoneLayout} title="Reuse my profile details">
              <div className="mb-4 flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={sameEmail} onChange={e=>{setSameEmail(e.target.checked);if(e.target.checked)setBusinessEmail(user?.email||"");}}/>Use my personal account email for business contact</label>
                <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={sameName} onChange={e=>{setSameName(e.target.checked);if(e.target.checked)setOwnerName([user?.first_name,user?.last_name].filter(Boolean).join(" ")||user?.name||"");}}/>Use my profile name as business contact</label>
              </div></OptionalSetupDetails>
              {phoneLayout&&name&&businessEmail&&<div className="sw-setup-saved-summary"><strong>{name}</strong><span>{businessEmail}</span><span>{ownerName||"Contact name not entered"} · {phone||"Phone not entered"}</span></div>}
              <OptionalSetupDetails phone={phoneLayout&&!!name&&!!businessEmail} title="Edit saved company contact"><div className="sw-setup-contact-grid grid gap-3 md:grid-cols-2">
                <Input
                  label="Business Name"
                  value={name}
                  onChange={setName}
                  placeholder="Acme Plumbing"
                />
                <Input
                  label="Business Contact Email"
                  value={businessEmail}
                  onChange={setBusinessEmail}
                  placeholder="office@yourbusiness.com"
                />
                <Input
                  label="Owner / Contact Name"
                  value={ownerName}
                  onChange={setOwnerName}
                  placeholder="Business contact"
                />
                <Input
                  label="Phone (optional)"
                  type="tel"
                  value={phone}
                  onChange={setPhone}
                  placeholder="334-555-1212"
                />
              </div></OptionalSetupDetails><OptionalSetupDetails phone={phoneLayout} title="Website, headline & service summary"><div className="grid gap-3 md:grid-cols-2">
                <Input
                  label="Website"
                  value={website}
                  onChange={setWebsite}
                  placeholder="https://yourbusiness.com"
                />
                <Input
                  label="Headline"
                  value={headline}
                  onChange={setHeadline}
                  placeholder="Fast, reliable service"
                />
              </div>

              <div className="mt-3">
                <label className="block">
                  <div className="mb-1 text-xs text-slate-300">Services Summary</div>
                  <textarea
                    value={servicesText}
                    onChange={(e) => setServicesText(e.target.value)}
                    placeholder="Repairs, installs, diagnostics, recurring service..."
                    rows={4}
                    className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-fuchsia-500/50 focus:ring-2 focus:ring-fuchsia-500/10"
                  />
                </label>
              </div></OptionalSetupDetails>
            </Card>
          ) : null}

          {step === 1 ? (
            <Card
              title="Service Area"
              subtitle="Where do you operate, and do you want marketplace jobs turned on?"
            >
              <div className="sw-setup-area-grid grid gap-3 md:grid-cols-2">
                <Input
                  label="Street Address"
                  value={address}
                  onChange={setAddress}
                  placeholder="123 Main St"
                />
                <Input
                  label="City"
                  value={city}
                  onChange={setCity}
                  placeholder="City"
                />
                <Input
                  label="State"
                  value={state}
                  onChange={setState}
                  placeholder="AL"
                />
                <Input
                  label="Base ZIP"
                  inputMode="numeric"
                  value={baseZip}
                  onChange={setBaseZip}
                  placeholder="ZIP code"
                />
                <Input
                  label="Radius (miles)"
                  value={radius}
                  onChange={setRadius}
                  type="number"
                  placeholder="25"
                />
                <Select
                  label="Business Type"
                  value={businessPresenceMode}
                  onChange={setBusinessPresenceMode}
                  options={[
                    { value: "", label: "Select business type…" },
                    { value: "online", label: "Online / Remote" },
                    { value: "in_person", label: "In Person" },
                    { value: "on_site", label: "On-Site Service" },
                    { value: "hybrid", label: "Hybrid" },
                  ]}
                />
              </div>

              <OptionalSetupDetails phone={phoneLayout} title="Reuse saved address"><div className="mb-4 rounded-2xl border border-sky-400/20 bg-sky-500/5 p-4">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-100"><input type="checkbox" checked={sameAddress} onChange={e=>{setSameAddress(e.target.checked);if(e.target.checked){setAddress(user?.address||user?.street_address||"");setCity(user?.city||"");setState(user?.state||"");setBaseZip(user?.zip||user?.zip_code||"");}}}/>Use my personal profile address</label>
                <p className="mt-1 text-xs text-slate-300">Only reuse fields already saved in your profile; check them before saving. For online businesses, this address is for account setup and should not automatically be displayed publicly.</p>
              </div></OptionalSetupDetails>
              {(customerFlow==="order"||customerFlow==="mixed") ? <div className="mb-4 rounded-2xl border border-violet-400/25 bg-violet-400/5 p-4">
                <p className="text-sm font-bold text-white">How will customers receive orders?</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">{[["pickup","In-store pickup"],["delivery","Local delivery"],["shipping","Shipping"],["arranged","Arrange with customer"]].map(([key,label])=><label key={key} className="flex items-center gap-2 text-sm text-slate-200"><input type="radio" name="orderMethod" checked={orderMethod===key} onChange={()=>setOrderMethod(key)}/>{label}</label>)}</div>
                <p className="mt-2 text-xs text-slate-300">Your preference is saved for future order setup. Shipping and delivery integrations are not enabled by choosing an option.</p>
              </div> : null}
              {(customerFlow==="lead"||customerFlow==="mixed") ? <div className="mb-4 rounded-2xl border border-teal-400/25 bg-teal-400/5 p-4"><p className="text-sm font-bold text-white">Where should new inquiries go first?</p><select value={contactPreference} onChange={e=>setContactPreference(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-3 text-sm text-white"><option value="inbox">Business inbox</option><option value="consultation">Consultation request queue</option></select><p className="mt-2 text-xs text-slate-300">This is a saved preference. Automated lead routing will be enabled when the relevant workflow is available.</p></div> : null}
              <div className="mt-4">
                <Toggle
                  label="Accept Marketplace Tickets"
                  checked={acceptsMarketplace}
                  onChange={setAcceptsMarketplace}
                  hint="Optional. If OFF, you will not receive new open Marketplace requests. This does not publish your business profile."
                />
              </div>

              {phoneLayout&&<p className="sw-setup-marketplace-note">Receive eligible requests only if enabled. Review and accept or decline; public listing and payments are separate.</p>}
              <OptionalSetupDetails phone={phoneLayout} title="How Marketplace works"><div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
                <h3 className="text-sm font-bold">How Marketplace works</h3>
                <ol className="mt-2 grid gap-1 text-xs leading-5 text-slate-300">
                  <li>1. A customer requests work; eligible businesses are matched by service and location.</li>
                  <li>2. Review the details, then accept or decline. Accepting can create a job for scheduling, completion and invoicing.</li>
                  <li>3. Payments are separate and remain subject to processor and fee verification.</li>
                </ol>
                <p className="mt-2 text-xs text-slate-300">Leads Only lets you review eligible requests; Full Business adds CRM and job-management tools. {BUSINESS_PLAN_REPLACEMENT} {BUSINESS_FEE_DISCLOSURE}</p>
                <p className="mt-2 text-xs text-amber-200">Your selection above is permission to receive eligible requests, not permission to publish a public profile. Confirm public visibility and verified offerings in Business Settings before publication. Leave off or change later if you do not want Marketplace requests.</p>
              </div></OptionalSetupDetails>
              <div className="sw-setup-state-note mt-3 rounded-2xl border border-fuchsia-500/20 bg-fuchsia-500/5 p-3 text-xs text-slate-300">
                State names like <span className="font-semibold text-white">Alabama</span> will now automatically save as{" "}
                <span className="font-semibold text-fuchsia-200">AL</span>.
              </div>
            </Card>
          ) : null}

          {step === 2 ? (
            phoneLayout?<Card title="What you offer" subtitle="Select each exact service your business provides; groups are only for browsing.">
              <div className="sw-service-picker">
                <label><span>Browse category</span><select value={serviceGroup} onChange={e=>{setServiceGroup(e.target.value);setServiceQuery("");}} aria-label="Browse service category"><option value="">Choose a category</option>{[...new Set(serviceRows.map(row=>row.parentName||"Other services"))].sort().map(group=><option key={group} value={group}>{group}</option>)}</select></label>
                <label><span>Or search all services</span><input type="search" value={serviceQuery} onChange={e=>setServiceQuery(e.target.value)} placeholder="Search services" aria-label="Search exact services"/></label>
                <details className="sw-setup-optional"><summary>{exactIds.length} exact selected · Review selections</summary><div>{serviceRows.filter(row=>selectedServiceSet.has(row.id)).map(row=><button type="button" key={row.id} className="sw-service-row" onClick={()=>toggleService(row.id)}><span>{row.name}</span><b>Remove</b></button>)}{exactIds.length===0&&<p>No exact services selected.</p>}{selectedServiceIds.some(id=>!serviceRows.some(row=>row.id===Number(id)))&&<p>Existing broad or unavailable selections are retained but do not qualify for Marketplace.</p>}</div></details>
                {(()=>{const result=serviceSelectionPage(serviceRows,serviceQuery,serviceGroup,servicePage);return <>
                  {!serviceRows.length?<p role="status">Service directory unavailable. Matching remains inactive until offerings are selected.</p>:!result.active?<p role="status">Choose a category or enter a service name to browse.</p>:<>
                    <div className="sw-service-result-status" role="status">{result.total} {serviceQuery.trim()?"matches":"exact services"}{result.total? ` · Page ${result.page+1} of ${result.pages}`:""}</div>
                    <div className="sw-service-results">{result.rows.map(row=><button type="button" key={row.id} aria-pressed={selectedServiceSet.has(row.id)} className="sw-service-row" onClick={()=>toggleService(row.id)}><span><strong>{row.name}</strong><small>{row.parentName||"Service group"}{row.childCount?` · ${row.childCount} sub-services`:""}</small></span><b>{selectedServiceSet.has(row.id)?"✓ Selected":"Select"}</b></button>)}</div>
                    {!result.total&&<p>No exact services matched. Try a different search.</p>}
                    {result.pages>1&&<div className="sw-service-pages"><button type="button" disabled={result.page===0} onClick={()=>setServicePage(result.page-1)}>Previous</button><button type="button" disabled={result.page>=result.pages-1} onClick={()=>setServicePage(result.page+1)}>Next results</button></div>}
                  </>}
                </>})()}
              </div>
            </Card>:            <Card
              title="What you offer"
              subtitle="Search and select exact services used for local Marketplace matching."
            >
              <div className="rounded-3xl border border-fuchsia-500/30 bg-gradient-to-br from-fuchsia-500/10 via-purple-500/8 to-cyan-500/8 p-4">
                <div className="text-sm font-black text-fuchsia-100">
                  Service types offered
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  Select each exact service your business provides; groups are only for browsing.
                </div>

                <div className="mt-4 rounded-2xl border border-fuchsia-500/30 bg-slate-950/75 p-2 shadow-[0_0_24px_rgba(217,70,239,0.12)]">
                  <div className="flex items-center gap-2">
                    <input
                      value={serviceQuery}
                      onChange={(e) => setServiceQuery(e.target.value)}
                      placeholder="Search plumbing, tree, tutoring, dog grooming..."
                      className="h-11 w-full bg-transparent px-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
                    />
                    {serviceQuery ? (
                      <button
                        type="button"
                        onClick={() => setServiceQuery("")}
                        className="rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-500/15"
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-fuchsia-500/30 bg-slate-950/70 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] text-fuchsia-200">
                    Selected service types
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedServiceIds.length ? (
                      serviceRows
                        .filter((row) => selectedServiceSet.has(row.id))
                        .map((row) => (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => toggleService(row.id)}
                            className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/20 to-purple-500/20 px-3 py-2 text-xs font-semibold text-fuchsia-50 shadow-[0_0_18px_rgba(217,70,239,0.18)]"
                          >
                            {row.name}
                            <span className="text-fuchsia-200">×</span>
                          </button>
                        ))
                    ) : (
                      <div className="text-sm text-slate-500">No services selected yet.</div>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-4">
                  <div className="text-sm font-black text-cyan-100">Best matches</div>
                  <div className="mt-3 grid gap-3">
                    {filteredServiceRows.length ? (
                      filteredServiceRows.slice(0, 24).map((row) => {
                        const active = selectedServiceSet.has(row.id);

                        return (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => toggleService(row.id)}
                            className={cx(
                              "rounded-3xl border p-4 text-left transition",
                              active
                                ? "border-fuchsia-400/55 bg-gradient-to-r from-fuchsia-500/18 via-purple-500/18 to-cyan-500/12 text-fuchsia-50 shadow-[0_0_30px_rgba(217,70,239,0.22)]"
                                : "border-slate-800 bg-slate-950/65 text-slate-200 hover:border-fuchsia-500/35 hover:bg-slate-900/70"
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-3">
                                  <div className="text-2xl">{serviceIcon(row.key, row.name)}</div>
                                  <div>
                                    <div className="text-lg font-black text-white">
                                      {row.name}
                                    </div>
                                    <div className="mt-1 text-sm text-slate-300">
                                      {row.parentName ? `${row.parentName} • ` : ""}
                                      {row.childCount ? `${row.childCount} sub-services` : "Exact service"}
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <span
                                className={cx(
                                  "shrink-0 rounded-full border px-3 py-2 text-xs font-black",
                                  active
                                    ? "border-fuchsia-300 bg-fuchsia-400/20 text-fuchsia-50"
                                    : "border-slate-700 bg-slate-900 text-slate-400"
                                )}
                              >
                                {active ? "Selected" : "Select"}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
                        No exact services matched your search.
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-fuchsia-500/25 bg-slate-950/60 p-4">
                  <div className="text-xl font-black text-slate-100">Simple rule</div>
                  <div className="mt-2 text-sm leading-6 text-slate-300">
                    Select only services you actually offer. Example: choose <span className="font-semibold text-fuchsia-200">Fix leaking pipe</span> if that is a service you provide; selecting a group alone does not authorize every task.
                  </div>
                </div>
              </div>
            </Card>
          ) : null}

          {step === 3 ? (
            <Card title="Review your business plan" subtitle="Confirm your setup and review a plan estimate. Nothing is purchased here.">
              <div className="sw-setup-review grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-sky-400/25 bg-slate-950/70 p-4">
                  <h3 className="text-lg font-bold text-white">Your business</h3>
                  <p className="mt-2 text-sm text-slate-200">{name}</p>
                  <p className="mt-1 text-sm text-slate-300">{city}, {normalizeStateCode(state)} · {baseZip}</p>
                  <p className="mt-2 text-sm text-slate-300">Customer workflow: {customerFlow === "lead" ? "Leads and consultations" : customerFlow === "order" ? "Orders and products" : customerFlow === "mixed" ? "Mixed business" : "Services and appointments"}</p>
                  <p className="mt-1 text-sm text-slate-300">{exactIds.length} exact Marketplace service(s) selected</p>
                  {!localMarketplaceReady ? <p className="mt-3 rounded-lg border border-amber-400/25 p-3 text-sm text-amber-200">Marketplace is not ready: choose exact services and supported local coverage. Your profile can still be saved without Marketplace access.</p> : <p className="mt-3 text-xs text-slate-300">Service selections and coverage are ready for review; matching still requires verified eligibility. No provider availability is guaranteed.</p>}
                </div>
                <div className="rounded-2xl border border-sky-400/25 bg-[#091b2b] p-4">
                  <h3 className="text-lg font-bold text-white">Choose what you need</h3>
                  <p className="mt-2 text-xs text-slate-300">Planning preference only. Paid checkout and trial eligibility are pending verification.</p>
                  <div className="grid gap-2 mt-3">{[["LEADS","Leads Only","Receive and review eligible customer requests."],["SBO","Full Business · Metered","CRM and Leads; business-paid 1% eligible collected pre-tax service subtotal, capped at $50."],["SBO_FLAT","Full Business · Flat","CRM and Leads; no additional 1% transaction fee."]].map(([key,label,detail])=><label key={key} className="rounded-xl border border-slate-700 p-3 flex items-start gap-2"><input type="radio" name="business-plan-review" checked={planChoice===key} onChange={()=>setPlanChoice(key)}/><span><strong>{label} · {modulePrice(key)}</strong><small className="block text-slate-400">{detail}</small></span></label>)}</div>
                  <p className="mt-3 text-xs text-amber-200">No subscription, trial, payment or Marketplace publication occurs here. Payment processing and business contact verification are separate. Review available plans after saving.</p>
                  <OptionalSetupDetails phone={phoneLayout} title="Business settings & billing details"><p className="mt-2 text-xs text-slate-300">Business hours and additional settings remain available in Business Settings. Promotional codes are handled only in the final verified billing flow.</p></OptionalSetupDetails>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <footer className="sw-sbo-setup-foot sticky bottom-0 z-10 border-t border-slate-800 bg-[#020617]/96 px-6 py-5 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {const previous=Math.max(0,step-1);setStep(previous);persistProgress(previous);}}
              disabled={step === 0 || saving}
              className="rounded-2xl border border-slate-800 bg-slate-950/70 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Back
            </button>

            <div className="flex items-center gap-3">
              {!phoneLayout&&<button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-2xl border border-slate-800 bg-slate-950/70 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-900 disabled:opacity-50"
              >
                Cancel
              </button>}

              {step < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={!canNext || saving}
                  className="rounded-2xl border border-cyan-400/40 bg-cyan-500/85 px-5 py-3 text-sm font-black text-black transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Next"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={saving}
                  className="rounded-2xl border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-5 py-3 text-sm font-black text-black transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Saving…" : phoneLayout?"See plans":"Save & review plans"}
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>}</ResponsiveWorkspaceDrawer>
  );
}