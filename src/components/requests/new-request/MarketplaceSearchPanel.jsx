import { requestSubmissionHeaders } from "./requestSubmissionHeaders.js";
// src/components/requests/new-request/MarketplaceSearchPanel.jsx
import React, { useEffect, useRef, useMemo, useState } from "react";
import {
  MARKETPLACE_CATALOG,
  getAccentClasses,
  getPopularServices,
  getServicesForVertical,
  searchMarketplaceServices,
  searchConciergeServices,
  isPassengerRideIntent,
  isAirConditioningIntent,
  conciergeHvacIntent,
  isImmediateDangerIntent,
  cx,
} from "./requestMarketplaceCatalog";
import RidePlanningDraft from "./RidePlanningDraft";
import { attachResolvedCategory } from "./requestCategoryResolver";
import api, { getToken } from "../../../api/client";
import { buildStructuredIntake, buildServiceRequestPayload, getMissingSubmitRequirements } from "./requestPayloadBuilder";
import { loadCustomerRequestProfile } from "../../../hooks/useCustomerRequestPrefill";
import { getBrowserPosition, resolveCurrentLocation } from "../../../api/identity";

function intakeQuestions(service, answers, request = "") {
  const label = [service.label, service.categoryLabel].join(" ").toLowerCase();
  const original=String(request || "").toLowerCase();
  if (service.key === "hvac_maintenance" || service.key === "hvac_filter_change") return ["What type of system needs service?", "When was it last serviced, if you know?"];
  if (/hvac|air condition|cooling|heating|thermostat|ac not/.test(label)) return [
    "Is the thermostat on and set to the desired temperature?",
    /no|off/i.test(answers[0]?.answer || "") ? "Is the thermostat display blank, or does it show a temperature?" : "Is the system blowing warm air, not blowing air, or not turning on?",
    "When did you first notice the problem?"
  ];
  if (/plumb|leak|drain|toilet/.test(label)) return ["Where is the problem located?", "Is water actively leaking or backing up?", "When did the issue start?"];
  if (/electric|outlet|power/.test(label)) return ["What stopped working?", "Is it affecting one room or several areas?", "Have you noticed smoke, sparks or a burning smell?"];
  if (/clean/.test(label)) return ["What type of cleaning do you need?", "How large is the area, and are there any special requirements?"];
  if (/lawn|mow|landscap/.test(label)) return service.key === "lawn_mowing" && /\b(?:mow(?:ed|ing)?|cut)\b/.test(original) ? ["Approximately how large is the yard?"] : ["What work needs to be done?", "Approximately how large is the yard?"];
  if (/detail|car wash/.test(label)) return ["What type of vehicle is it?", "Interior, exterior or both?"];
  if (/groom/.test(label)) return ["What breed and size is your pet?", "Any special handling needs?"];
  return ["Can you tell me a little more about what you need?", "Are there any specific requirements the provider should know?"];
}

function ServiceChip({ service, active, onClick }) {
  const exact = service?.exactCategoryResolved !== false;
  return (
    <button
      type="button"
      onClick={() => exact && onClick(service)}
      disabled={!exact}
      aria-pressed={active}
      className={cx(
        "group rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? getAccentClasses(service.verticalAccent, true)
          : "border-slate-800 bg-slate-950/65 text-slate-200 hover:border-cyan-500/30 hover:bg-slate-900/70"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-base">{service.verticalIcon}</span>
            <div className="truncate text-sm font-black text-slate-50">
              {service.label}
            </div>
          </div>

          <div className="mt-1 truncate text-[11px] text-slate-400">
            {service.verticalShortLabel || service.verticalLabel} •{" "}
            {service.categoryLabel}
          </div>
        </div>

        <span
          className={cx(
            "shrink-0 rounded-full border px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em]",
            active
              ? "border-white/25 bg-white/15 text-white"
              : "border-slate-700 bg-slate-900 text-slate-500 group-hover:text-slate-300"
          )}
        >
          {!exact ? "Unavailable" : active ? "Picked" : "Pick"}
        </span>
      </div>
    </button>
  );
}

function VerticalCard({ vertical, active, onClick }) {
  return (
    <button
      type="button"
      onClick={() => onClick(vertical)}
      className={cx(
        "rounded-3xl border p-4 text-left transition",
        active
          ? getAccentClasses(vertical.accent, true)
          : "border-slate-800 bg-slate-950/55 text-slate-200 hover:border-cyan-500/30 hover:bg-slate-900/70"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-2xl">{vertical.icon}</div>
          <div className="mt-2 text-sm font-black text-slate-50">
            {vertical.shortLabel || vertical.label}
          </div>
          <div className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
            {vertical.description}
          </div>
        </div>

        <div className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-black text-slate-300">
          {(vertical.categories || []).reduce(
            (acc, cat) => acc + (cat.services || []).length,
            0
          )}
        </div>
      </div>
    </button>
  );
}

export default function MarketplaceSearchPanel({
  selectedService,
  setSelectedService,
  mode = "CUSTOMER_MARKETPLACE",
  allowedServiceKeys = [],
  restrictToAllowedServices = false,
  providerName = "",
  categoryIndex = null,
  categoryLoading = false,
  categoryLoadError = "",
  onNext = null,
  initialSearchQuery = "",
  compact = false,
  routeChooser = null,
  onFindBusinesses = null,
  onListBusiness = null,
  onConciergeIntake = null,
  conciergeProviders = [],
  conciergeProvidersLoading = false,
  onConciergeDismiss = null,
  onConciergeSavedProvider = null,
}) {
  const [query, setQuery] = useState(() => String(initialSearchQuery || ""));
  const [selectedVerticalKey, setSelectedVerticalKey] = useState("");
  const [showCategories, setShowCategories] = useState(false);
  const categoryDialog = useRef(null);
  const conciergeDialog = useRef(null);
  const [conciergeText, setConciergeText] = useState("");
  const [showRolodex, setShowRolodex] = useState(false);
  const [sentMessage, setSentMessage] = useState("");
  const [rideDraftRevision,setRideDraftRevision]=useState(0);
  const [namedBusiness, setNamedBusiness] = useState("");
  const normalizeBusiness = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const businessNeedle = normalizeBusiness(namedBusiness);
  const exactBusinesses = businessNeedle ? conciergeProviders.filter(row => normalizeBusiness(row.name) === businessNeedle) : [];
  const namedMatches = exactBusinesses.length ? exactBusinesses : businessNeedle.length >= 4 ? conciergeProviders.filter(row => normalizeBusiness(row.name).startsWith(businessNeedle + " ")) : [];
  const [matchCorrection, setMatchCorrection] = useState(false);
  const deliberateHandoff = useRef(false);
  function closeConciergeForHandoff() { deliberateHandoff.current = true; conciergeDialog.current?.close(); }
  function handleConciergeClose() { setRideDraftRevision(value=>value+1); if (deliberateHandoff.current) { deliberateHandoff.current = false; return; } onConciergeDismiss?.(); }
  function sendOnEnter(event) { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }
  const [conciergeNeeds, setConciergeNeeds] = useState([]);
  const [activeNeed, setActiveNeed] = useState(0);
  const [intakeService, setIntakeService] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [reply, setReply] = useState("");
  const [notes, setNotes] = useState("");
  const [review, setReview] = useState(false);
  const [manualAddress, setManualAddress] = useState({address:"",unit:"",city:"",stateRegion:"",serviceZip:""});
  const [dueDate, setDueDate] = useState("");
  const [timeWindow, setTimeWindow] = useState("Flexible");
  const [contactValue, setContactValue] = useState("");
  const [submitState, setSubmitState] = useState("");
  const [submitError, setSubmitError] = useState("");
  const submitLock = useRef(false);
  const submissionAttempt = useRef(null);
  const terminal = useRef(false);
  const session = useRef(getToken());
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const currentSession = () => alive.current && !!session.current && getToken() === session.current;
  const [urgency, setUrgency] = useState("");
  const [contact, setContact] = useState("");
  const [providerChoice, setProviderChoice] = useState("");
  const [thinking, setThinking] = useState(false);
  const [locationProfile, setLocationProfile] = useState(null);
  const [locationStatus, setLocationStatus] = useState("idle");
  const [chosenLocation, setChosenLocation] = useState(null);
  const [locationError, setLocationError] = useState("");
  const locationVersion = useRef(0);
  function openConcierge() {
    conciergeDialog.current?.showModal();
    const version = ++locationVersion.current;
    setLocationStatus("loading");
    loadCustomerRequestProfile({force:true}).then(profile => {
      if (locationVersion.current !== version) return;
      setLocationProfile(profile);
      setLocationStatus(profile ? "ready" : "unavailable");
    }).catch(() => { if (locationVersion.current === version) setLocationStatus("unavailable"); });
  }
  async function chooseCurrentLocation() {
    const version = ++locationVersion.current;
    setLocationError(""); setLocationStatus("locating");
    try {
      const point = await getBrowserPosition();
      const result = await resolveCurrentLocation(point.latitude, point.longitude);
      if (version !== locationVersion.current) return;
      if (!result?.available || !result?.address_line1) throw Error("Could not resolve a street address.");
      setChosenLocation(result); setLocationStatus("ready");
    } catch {
      if (version !== locationVersion.current) return;
      setLocationStatus("ready"); setLocationError("Current location unavailable. Choose a saved address or enter one at review.");
    }
  }
  function chooseLocation(location) {
    ++locationVersion.current;
    setChosenLocation(location); setLocationStatus("ready"); setLocationError("");
  }
  const timer = useRef(null);
  useEffect(() => () => { clearTimeout(timer.current); locationVersion.current += 1; }, []);
  const questions = intakeService ? intakeQuestions(intakeService, answers, conciergeNeeds[activeNeed]) : [];
  const question = questions[answers.length];
  const demandEvents = useRef(new Map());
  function recordSelectedDemand(service) {
    if (!service?.categoryId || !globalThis.crypto?.randomUUID) return;
    const key = String(activeNeed) + ":" + String(service.categoryId);
    const eventId = demandEvents.current.get(key) || globalThis.crypto.randomUUID();
    demandEvents.current.set(key, eventId);
    // A selection is an intent signal, not a ticket or a delivered lead.
    api.post("/concierge/demand/", {event_id:eventId, category_id:service.categoryId})
      .catch(() => { /* Analytics must never block customer service. */ });
  }
  function startIntake(service, record = false) {
    if (record) recordSelectedDemand(service);
    clearTimeout(timer.current);
    setReview(false); setDueDate(""); setTimeWindow("Flexible"); setContactValue(""); setManualAddress({address:"",unit:"",city:"",stateRegion:"",serviceZip:""}); setSubmitError("");
    setIntakeService(service); setAnswers([]); setReply(""); setNotes(""); setUrgency(""); setContact(""); setProviderChoice(""); setChosenLocation(null); setThinking(false);
  }
  function answerQuestion(value) {
    if (!question || thinking || !value.trim()) return;
    setReply(""); setThinking(true);
    const next = [...answers, { question, answer: value.trim().slice(0, 250) }];
    timer.current = setTimeout(() => { setAnswers(next); setThinking(false); }, 350);
  }
  function finishIntake() {
    if (!urgency || !contact || !providerChoice || !chosenLocation || terminal.current) return;
    setContactValue(value => value || (contact === "email" ? locationProfile?.email || "" : locationProfile?.phone || ""));
    if (!dueDate) { const date = new Date(); date.setDate(date.getDate() + ({P1:0,P2:1,P3:7,P4:14}[urgency] ?? 2)); setDueDate([date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-")); }
    setReview(true);
  }
  const provider = conciergeProviders.find(row => String(row.id) === providerChoice);
  const reviewAddress = chosenLocation?.manual ? manualAddress : {
    address: chosenLocation?.address_line1 || chosenLocation?.address || "",
    unit: chosenLocation?.address_line2 || chosenLocation?.unit || "",
    city: chosenLocation?.city || "",
    stateRegion: chosenLocation?.state || chosenLocation?.stateRegion || "",
    serviceZip: chosenLocation?.postal_code || chosenLocation?.serviceZip || "",
  };
  const summary = ["Customer request: " + (conciergeNeeds[activeNeed] || intakeService?.label || ""), ...answers.map(row => row.question + " " + row.answer), notes.trim() ? "Additional notes: " + notes.trim() : ""].filter(Boolean).join("\n");
  async function submitConcierge() {
    if (submitLock.current || terminal.current || !review) return;
    if (!currentSession()) { setSubmitError("Your session changed. Reopen Concierge before submitting."); return; }
    if (!intakeService?.categoryId || intakeService.exactCategoryResolved === false || (providerChoice !== "MARKETPLACE" && !provider)) { setSubmitError("Confirm a valid service and provider."); return; }
    const args = { selectedService:intakeService, ...reviewAddress, details:summary, priority:urgency, neededByDate:dueDate, preferredTimeWindow:timeWindow, marketplaceAgreement:true, directProvider:provider || null, contactPreference:contact, customerEmail:contact === "email" ? contactValue.trim() : "" };
    const missing = getMissingSubmitRequirements(args);
    if (missing.length) { setSubmitError("Please confirm: " + missing.join(", ")); return; }
    if (contact !== "email" && contactValue.replace(/\D/g,"").length < 7) { setSubmitError("Enter your contact phone number."); return; }
    if (contact === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue.trim())) { setSubmitError("Enter a valid contact email."); return; }
    submitLock.current = true; setSubmitState("sending"); setSubmitError("");
    try {
      const structuredIntake = buildStructuredIntake({...args, dynamicIntake:{}, contactPreference:contact, bestPhone:contact === "email" ? "" : contactValue, customerEmail:contact === "email" ? contactValue.trim() : "", paymentPreference:"quote_first"});
      const payload = buildServiceRequestPayload({details:summary, selectedService:intakeService, structuredIntake});
      const response = await api.post("/service-requests/", payload, requestSubmissionHeaders(submissionAttempt,payload));
      if (!currentSession()) return;
      const id = response?.data?.ticket_id || response?.data?.ticket?.id || "";
      const validTicketId = /^[1-9]\d*$/.test(String(id));
      terminal.current = true;
      if (!validTicketId) { setSubmitState("uncertain"); setSubmitError("Submission could not be confirmed. Check your requests before trying again."); return; }
      setSubmitState("success"); setSubmitError(""); setReceiptId(String(id));
    } catch (error) {
      if (!currentSession()) return;
      if (!error?.response || error.response.status >= 500) { terminal.current = true; setSubmitState("uncertain"); setSubmitError("Submission could not be confirmed. Check your requests before trying again."); }
      else { setSubmitState(""); setSubmitError("Request was not accepted. Review your details and try again."); }
    } finally { submitLock.current = false; }
  }
  const [receiptId, setReceiptId] = useState("");
  useEffect(() => {
    if (submitState !== "success" || !receiptId) return;
    const timerId = window.setTimeout(() => { if (currentSession()) conciergeDialog.current?.close(); }, 1800);
    return () => window.clearTimeout(timerId);
  }, [submitState, receiptId]);
  const conciergeEnabled = compact && mode !== "BUSINESS_INTERNAL" && !restrictToAllowedServices;
  // Only presentation: keep the native modal and composer in the keyboard-safe
  // mobile visual viewport. No location/profile loads or action calls here.
  useEffect(() => {
    if (!conciergeEnabled) return;
    const dialog=conciergeDialog.current, viewport=window.visualViewport;
    if (!dialog || !viewport) return;
    const update=()=>{
      if(window.innerWidth>767){dialog.style.removeProperty("--sw-concierge-vv-height");dialog.style.removeProperty("--sw-concierge-vv-bottom");return;}
      dialog.style.setProperty("--sw-concierge-vv-height",Math.max(0,viewport.height)+"px");
      dialog.style.setProperty("--sw-concierge-vv-bottom",Math.max(0,window.innerHeight-viewport.offsetTop-viewport.height)+"px");
    };
    update();
    viewport.addEventListener("resize",update);viewport.addEventListener("scroll",update);window.addEventListener("resize",update);
    return()=>{viewport.removeEventListener("resize",update);viewport.removeEventListener("scroll",update);window.removeEventListener("resize",update);dialog.style.removeProperty("--sw-concierge-vv-height");dialog.style.removeProperty("--sw-concierge-vv-bottom");};
  },[conciergeEnabled]);
  const autoOpened = useRef(false);
  useEffect(() => {
    if (!conciergeEnabled || autoOpened.current || !new URLSearchParams(window.location.search).has("concierge")) return;
    const dialog = conciergeDialog.current;
    if (dialog && !dialog.open) { openConcierge(); autoOpened.current = true; }
  }, [conciergeEnabled]);
  function discoverNeeds(event) {
    event.preventDefault();
    if (!conciergeText.trim() || categoryLoading) return;
    setRideDraftRevision(value=>value+1); setSentMessage(conciergeText.trim()); setShowRolodex(false); setMatchCorrection(false);
    const named = !isPassengerRideIntent(conciergeText) && !isImmediateDangerIntent(conciergeText) && conciergeText.trim().match(/^(?:please\s+)?(?:schedule|shceudle|scheudle|shedule|book|create|open|submit|request)\b.*?\bwith\s+(.+?)\s*[.!?]?$/i);
    setNamedBusiness(named ? named[1].trim().replace(/^[\"“\']|[\"”\']$/g, "") : "");
    const needs = conciergeText.trim().split(/(?:[;\n]+|,\s*|\s+and\s+|\s+also\s+)/i).map(value => value.trim()).filter(Boolean).slice(0, 5);
    clearTimeout(timer.current); setThinking(false); setIntakeService(null); setAnswers([]); setNotes("");
    demandEvents.current.clear();
    setConciergeNeeds(named ? [] : needs); setConciergeText("");
    setActiveNeed(0);
  }
  useEffect(()=>{const dialog=categoryDialog.current;if(!dialog)return;if(showCategories&&!dialog.open)dialog.showModal();else if(!showCategories&&dialog.open)dialog.close();},[showCategories]);

  const isBusinessInternal = mode === "BUSINESS_INTERNAL";

  const allowedSet = useMemo(() => {
    return new Set((allowedServiceKeys || []).map(String).filter(Boolean));
  }, [allowedServiceKeys]);

  const verticals = useMemo(() => {
    if (!restrictToAllowedServices || !allowedSet.size) return MARKETPLACE_CATALOG;

    return MARKETPLACE_CATALOG.map((vertical) => {
      const categories = (vertical.categories || [])
        .map((category) => {
          const services = (category.services || []).filter((service) => {
            return (
              allowedSet.has(service.key) ||
              allowedSet.has(category.key) ||
              allowedSet.has(vertical.key) ||
              allowedSet.has(service.label)
            );
          });

          return services.length ? { ...category, services } : null;
        })
        .filter(Boolean);

      return categories.length ? { ...vertical, categories } : null;
    }).filter(Boolean);
  }, [allowedSet, restrictToAllowedServices]);

  const resultRows = useMemo(() => {
    let rows = [];

    if (query.trim()) {
      rows = searchMarketplaceServices(query, 50);
    } else if (selectedVerticalKey) {
      rows = getServicesForVertical(selectedVerticalKey);
    } else {
      rows = getPopularServices();
    }

    if (restrictToAllowedServices && allowedSet.size) {
      rows = rows.filter((service) => {
        return (
          allowedSet.has(service.key) ||
          allowedSet.has(service.categoryKey) ||
          allowedSet.has(service.verticalKey) ||
          allowedSet.has(service.label)
        );
      });
    }

    return rows;
  }, [allowedSet, query, restrictToAllowedServices, selectedVerticalKey]);

  const resolvedRows = useMemo(
    () => resultRows.map((service) => attachResolvedCategory(service, categoryIndex)),
    [resultRows, categoryIndex]
  );

  const conciergeMatches = useMemo(() => {
    const need = conciergeNeeds[activeNeed];
    if (!need || isPassengerRideIntent(need)) return [];
    return searchConciergeServices(need, 50).map(service => attachResolvedCategory(service, categoryIndex)).filter(service => service.exactCategoryResolved !== false && service.categoryId).slice(0, 4);
  }, [conciergeNeeds, activeNeed, categoryIndex]);
  useEffect(() => {
    if (intakeService || namedBusiness || categoryLoading || matchCorrection || conciergeNeeds.length !== 1) return;
    const need = conciergeNeeds[0] || "";
    const clearAC = conciergeHvacIntent(need)==="PROBLEM";
    const candidate = clearAC ? conciergeMatches.find(service => service.key === "hvac_ac_not_cooling") : conciergeMatches.length === 1 ? conciergeMatches[0] : null;
    if (candidate) startIntake(candidate, true);
  }, [conciergeMatches, conciergeNeeds, namedBusiness, categoryLoading, intakeService, matchCorrection]);
  const selectedId = selectedService?.key || "";

  function pickService(service) {
    setSelectedService(service);
  }

  return (
    <div className={compact ? "sw-marketplace-compact space-y-3" : "space-y-4"}>
      <section className="sw-request-search-panel relative overflow-hidden rounded-[2rem] border border-cyan-500/20 bg-slate-950/55 p-5 shadow-[0_0_70px_rgba(34,211,238,0.10)] md:p-6">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-cyan-500/14 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-fuchsia-500/12 blur-3xl" />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-cyan-100">
            {isBusinessInternal
              ? "Business Ticket Creator"
              : restrictToAllowedServices
              ? "Direct Business Booking"
              : "Local Marketplace"}
          </div>

          <h1 className="mt-4 text-2xl font-black tracking-tight text-white md:text-4xl">
            {isBusinessInternal
              ? "Create a ticket from your services."
              : restrictToAllowedServices
              ? `Book with ${providerName || "this business"}.`
              : "What do you need today?"}
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
            {isBusinessInternal
              ? "Use this when a customer called in, texted, emailed, or walked in. This ticket stays inside your business and is never broadcast to the marketplace."
              : restrictToAllowedServices
              ? `Choose only from services offered by ${providerName || "this saved business"}. This request goes directly to that business.`
              : "Search services, products, food, bookings, real estate, auto, and more. SyncWorks turns every need into a trackable ticket."}
          </p>

          {conciergeEnabled && <button type="button" aria-haspopup="dialog" onClick={openConcierge} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-current/20 px-3 py-2 text-left text-inherit"><img src="/brands/syncworks-metallic-s-desktop.webp" alt="" className="h-12 w-12 shrink-0 rounded-lg object-contain" /><span className="min-w-0 flex-1"><strong className="block text-sm">Need Someone?</strong><span className="block text-xs opacity-80">Describe what you need. I’ll help find the right service.</span></span><span aria-hidden="true">›</span></button>}
          <div className="sw-request-search-input mt-5 rounded-3xl border border-slate-800 bg-slate-950/80 p-2 shadow-inner">
            <div className="flex items-center gap-2">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-100">
                🔎
              </div>

              <input
                aria-label="Search marketplace services"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim()) setSelectedVerticalKey("");
                }}
                placeholder={
                  isBusinessInternal
                    ? "Search your services..."
                    : restrictToAllowedServices
                    ? `Search ${providerName || "this business"} services...`
                    : "Tell us what you need — e.g. I need my car detailed"
                }
                className="h-12 min-w-0 flex-1 bg-transparent px-1 text-sm font-semibold text-slate-100 placeholder:text-slate-600 outline-none"
              />

              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="rounded-2xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          {routeChooser ? <div className="sw-marketplace-inline-route">{routeChooser}</div> : null}
          {compact && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="text-slate-300">Describe your need or select a service below.</span>{typeof onFindBusinesses==="function"&&selectedService?.categoryId&&<button type="button" className="rounded-lg border border-white/20 px-3 py-2 font-semibold" onClick={()=>onFindBusinesses(selectedService)}>Find available businesses</button>}</div>}

          {selectedService ? (
            <div className="mt-4 flex flex-col gap-3 rounded-3xl border border-emerald-500/25 bg-emerald-500/10 p-4 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-200">
                  Selected
                </div>
                <div className="mt-1 text-sm font-black text-white">
                  {selectedService.verticalIcon} {selectedService.label}
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {selectedService.verticalLabel} • {selectedService.categoryLabel} •{" "}
                  {selectedService.ticketType || "TICKET"}
                </div>
              </div>

              {onNext ? (
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex h-11 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500 px-4 text-sm font-black text-black transition hover:bg-emerald-400"
                >
                  Continue
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {conciergeEnabled && <dialog ref={conciergeDialog} onClose={handleConciergeClose} onCancel={e=>{if(submitState === "sending")e.preventDefault();}} aria-label="SyncWorks Concierge" data-concierge-stage={!sentMessage&&!showRolodex&&!intakeService?"welcome":"active"} className="sw-concierge-chat fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-lg overflow-hidden rounded-l-2xl border border-current/20 bg-[Canvas] p-0 text-[CanvasText] backdrop:bg-black/60"><div className="flex h-full min-h-0 flex-col"><header className="flex shrink-0 items-center gap-3 border-b border-current/15 p-3"><img src="/brands/syncworks-metallic-s-desktop.webp" alt="" className="h-14 w-14 shrink-0 rounded-lg object-contain" /><div className="flex-1 min-w-0"><h2 className="font-bold">Concierge</h2><p className="text-xs opacity-80">Service discovery assistant</p></div><button type="button" aria-label="Close Concierge" disabled={submitState === "sending"} onClick={() => conciergeDialog.current?.close()} className="rounded-lg border border-current/20 px-3 py-2">✕</button></header><div className="sw-concierge-current min-h-0 flex-1 space-y-2 overflow-y-auto p-3">{!sentMessage && <p className="sw-concierge-greeting rounded-xl border border-current/15 p-3 text-sm">Hi! What can I help you with today?</p>}<div className="sw-concierge-destinations flex flex-wrap gap-2"><button type="button" disabled={!!submitState} onClick={()=>setShowRolodex(value=>!value)} aria-expanded={showRolodex} className="rounded-lg border border-current/25 px-3 py-2 text-xs font-bold"><svg className="sw-concierge-choice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h4M3 12h4M3 17h4M9 16c0-4 7-4 7 0"/><circle cx="12.5" cy="9" r="2"/></svg>Rolodex</button><button type="button" disabled={!!submitState} onClick={closeConciergeForHandoff} className="rounded-lg border border-current/25 px-3 py-2 text-xs"><svg className="sw-concierge-choice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>Marketplace</button></div>{showRolodex && <div className="space-y-2 rounded-xl border border-current/20 p-3"><p className="text-sm">Who would you like to schedule with?</p>{conciergeProvidersLoading ? <p role="status" className="text-xs">Loading your businesses…</p> : conciergeProviders.length ? conciergeProviders.map(row=><button type="button" key={row.id} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm" onClick={()=>{if(submitLock.current || terminal.current || !onConciergeSavedProvider)return;onConciergeSavedProvider(row);closeConciergeForHandoff();}}>{row.name || "Saved business"}</button>) : <p className="text-xs">No saved businesses are available. You can browse the marketplace instead.</p>}</div>}{sentMessage && <p className="ml-8 rounded-xl border border-current/15 bg-current/5 p-3 text-sm">{sentMessage}</p>}{namedBusiness && <div aria-live="polite" className="space-y-2 rounded-xl border border-current/20 p-3">{conciergeProvidersLoading ? <p className="text-sm">Checking your saved businesses…</p> : namedMatches.length ? <><p className="text-sm">I found a matching saved business. Would you like to schedule with them?</p>{namedMatches.map(row=><button key={row.id} type="button" className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm" onClick={()=>{if(!onConciergeSavedProvider)return;onConciergeSavedProvider(row);closeConciergeForHandoff();}}>{row.name}</button>)}</> : <><p className="text-sm">I couldn’t find an exact saved match for {namedBusiness}. Tell me what service you need and I can help prepare a marketplace request, or browse the directory.</p><button type="button" onClick={()=>{setNamedBusiness("");setShowRolodex(true);}} className="rounded-lg border border-current/25 p-2 text-xs">Check my businesses</button><button type="button" onClick={closeConciergeForHandoff} className="ml-2 rounded-lg border border-current/25 p-2 text-xs">Browse marketplace</button></>}</div>}{conciergeNeeds.length > 0 && !intakeService && <div aria-live="polite" className="space-y-2"><p className="text-xs opacity-80">{isPassengerRideIntent(conciergeNeeds[activeNeed]) ? "Nothing is sent from this planning draft." : "I’ll help narrow that down. Which of these sounds right? Nothing is sent until you confirm your request."}</p>{conciergeNeeds.length > 1 && <div className="flex flex-wrap gap-2">{conciergeNeeds.map((need, index) => <button key={index} type="button" aria-pressed={activeNeed === index} onClick={() => {clearTimeout(timer.current);setThinking(false);setIntakeService(null);setAnswers([]);setActiveNeed(index);}} className={cx("rounded-lg border border-current/25 px-2 py-1 text-xs", activeNeed === index && "font-bold underline")}>{need}</button>)}</div>}{isImmediateDangerIntent(conciergeNeeds[activeNeed]) ? <p role="alert" className="rounded-xl border border-current/30 p-3 text-sm">This sounds like a possible immediate safety hazard. If there is a fire, smoke, escaping gas or danger, move away and contact local emergency services or the relevant utility from a safe place. Concierge is not emergency dispatch. No request has been sent.</p> : isPassengerRideIntent(conciergeNeeds[activeNeed]) ? <RidePlanningDraft key={rideDraftRevision+":"+activeNeed} savedProviders={conciergeProviders}/> : categoryLoading ? <p className="text-sm">Loading service directory…</p> : conciergeMatches.length ? conciergeMatches.map(service => <button key={service.key} type="button" className="block w-full rounded-xl border border-current/20 p-3 text-left text-sm" onClick={() => startIntake(service, true)}><strong>{service.label}</strong><span className="block text-xs opacity-80">{service.categoryLabel} · Select to continue</span></button>) : <div className="space-y-2"><p className="text-sm">{categoryLoadError || !categoryIndex ? "I understand your request, but the service directory is temporarily unavailable. I cannot safely confirm a service or send a ticket yet." : conciergeHvacIntent(conciergeNeeds[activeNeed]) === "INSTALL" ? "It sounds like you need AC installation or replacement. I cannot verify an installation category in Concierge yet. You can browse the service directory, but I will not send an AC repair request for an installation." : isAirConditioningIntent(conciergeNeeds[activeNeed]) ? "That sounds like heating and air conditioning service. Is it a repair, maintenance or replacement? I don’t have a verified exact service match yet." : "I understand what you’re looking for. I don’t have a verified service match yet. Could you tell me a little more about it?"}</p><button type="button" onClick={closeConciergeForHandoff} className="rounded-lg border border-current/25 px-2 py-1 text-xs">Browse service directory</button></div>}</div>}{intakeService && <section className="space-y-3 rounded-xl border border-current/20 p-3" aria-label="Guided service questions"><div className="flex items-center justify-between gap-2"><h3 className="font-bold text-sm">I can help with {intakeService.label.toLowerCase()}.</h3><button type="button" disabled={!!submitState} onClick={()=>{clearTimeout(timer.current);setThinking(false);setMatchCorrection(true);setIntakeService(null);}} className="shrink-0 text-xs underline">Change</button></div>{answers.slice(-1).map((row,index)=><div key={index} className="space-y-1"><p className="text-xs opacity-80">{row.question}</p><p className="ml-6 rounded-xl border border-current/15 p-2 text-sm">{row.answer}</p></div>)}{thinking ? <p role="status" className="motion-safe:animate-pulse text-sm">Concierge is preparing the next question •••</p> : question ? <form onSubmit={event=>{event.preventDefault();answerQuestion(reply);}} className="space-y-2"><p className="rounded-xl border border-current/15 p-3 text-sm">{question}</p><input aria-label="Your answer" value={reply} onChange={event=>setReply(event.target.value)} maxLength={250} className="w-full min-w-0 rounded-lg border border-current/25 bg-transparent p-2 text-base"/><div className="flex flex-wrap gap-2"><button type="submit" disabled={!reply.trim()} className="rounded-lg border border-current/25 px-3 py-2 text-sm">Send ↑</button><button type="button" onClick={()=>answerQuestion("Not sure")} className="rounded-lg border border-current/25 px-3 py-2 text-sm">Not sure</button></div></form> : !urgency ? <div className="space-y-2"><p className="text-sm">How soon do you need someone? For immediate danger call emergency services; this is not emergency dispatch.</p>{[["P1","Service now"],["P2","Today or tomorrow"],["P3","This week"],["P4","Flexible / scheduled"]].map(([value,label])=><button key={value} type="button" onClick={()=>setUrgency(value)} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">{label}</button>)}</div> : !chosenLocation ? <div className="space-y-2"><p className="text-sm">Where do you need the service?</p>{locationStatus === "loading" && <p role="status" className="text-xs">Loading saved addresses…</p>}{(locationProfile?.homeLocation || locationProfile?.defaultServiceLocation || (locationProfile?.address ? locationProfile : null)) && <button type="button" onClick={()=>chooseLocation(locationProfile.homeLocation || locationProfile.defaultServiceLocation || locationProfile)} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">Use saved Home / default address <span className="block text-xs opacity-80">{(locationProfile.homeLocation || locationProfile.defaultServiceLocation)?.address_line1 || locationProfile.address}</span></button>}{(locationProfile?.savedLocations || []).filter(row=>row.kind!=="HOME" && row.address_line1).map(row=><button key={row.id} type="button" onClick={()=>chooseLocation(row)} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">{row.label || row.formatted_address || "Saved place"}<span className="block text-xs opacity-80">{row.address_line1}, {row.city}</span></button>)}<button type="button" disabled={locationStatus==="locating"} onClick={chooseCurrentLocation} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">{locationStatus==="locating"?"Finding your location…":"Use current location"}</button><button type="button" onClick={()=>chooseLocation({manual:true})} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">Enter a different address</button>{locationError && <p role="alert" className="text-xs">{locationError}</p>}</div> : !providerChoice ? <div className="space-y-2"><p className="text-sm">Would you like to request a saved business or search the marketplace?</p><button type="button" onClick={()=>setProviderChoice("MARKETPLACE")} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">Find someone new</button>{conciergeProvidersLoading && <p className="text-xs">Loading saved businesses…</p>}{conciergeProviders.filter(row=>Array.isArray(row.service_keys)&&row.service_keys.some(key=>[intakeService.key,intakeService.categoryKey,intakeService.verticalKey,intakeService.label].map(String).includes(String(key)))).map(row=><button key={row.id} type="button" onClick={()=>setProviderChoice(String(row.id))} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">{row.name}</button>)}<p className="text-xs">Only saved businesses with matching advertised service keys appear here. You can browse all saved providers separately.</p></div> : !contact ? <div className="space-y-2"><p className="text-sm">How should the provider contact you?</p>{[["call","Call"],["text","Text"],["email","Email only"],["either","Call or text"]].map(([value,label])=><button key={value} type="button" onClick={()=>setContact(value)} className="block w-full rounded-lg border border-current/25 p-2 text-left text-sm">{label}</button>)}<p className="text-xs">Confirm your contact details before submitting. This records your preference; it does not automatically send an email or text.</p></div> : review ? <div className="space-y-2 min-w-0" aria-label="Confirm request">{submitState === "success" ? <><p role="status">Request submitted. Ticket #{receiptId}. Returning to your dashboard…</p><button type="button" onClick={()=>conciergeDialog.current?.close()} className="w-full rounded-lg border border-current/30 p-3 font-bold">Done — return to dashboard</button></> : <><h3 className="font-bold">Confirm your request</h3><p className="text-sm break-words">{intakeService.label} · {provider?.name || "Marketplace"}</p><p className="text-sm whitespace-pre-wrap break-words">{summary}</p>{chosenLocation?.manual || !reviewAddress.address || !reviewAddress.city || !reviewAddress.stateRegion || !reviewAddress.serviceZip ? <div className="grid gap-2">{[["address","Street address"],["unit","Unit (optional)"],["city","City"],["stateRegion","State"],["serviceZip","ZIP"]].map(([key,label])=><label key={key} className="text-xs">{label}<input value={manualAddress[key]} onChange={e=>{setChosenLocation({manual:true});setManualAddress(old=>({...old,...reviewAddress,[key]:e.target.value}));}} className="block w-full min-w-0 rounded-lg border border-current/25 bg-transparent p-2 text-base"/></label>)}</div> : <p className="text-sm break-words">{reviewAddress.address}, {reviewAddress.city}, {reviewAddress.stateRegion} {reviewAddress.serviceZip} <button type="button" onClick={()=>{setManualAddress(reviewAddress);setChosenLocation({manual:true});}} className="underline">Edit</button></p>}<label className="block text-xs">Needed by<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} className="block w-full min-w-0 rounded-lg border border-current/25 bg-transparent p-2 text-base"/></label><label className="block text-xs">Preferred time<select value={timeWindow} onChange={e=>setTimeWindow(e.target.value)} className="block w-full min-w-0 rounded-lg border border-current/25 bg-[Canvas] p-2 text-base">{["Flexible","ASAP","Morning","Afternoon","Evening","After 5 PM","Weekend"].map(v=><option key={v}>{v}</option>)}</select></label><label className="block text-xs">{contact === "email" ? "Contact email" : "Contact phone"}<input value={contactValue} type={contact === "email" ? "email" : "tel"} onChange={e=>setContactValue(e.target.value)} className="block w-full min-w-0 rounded-lg border border-current/25 bg-transparent p-2 text-base"/></label><p className="text-xs">Submitting shares the necessary request and contact information with the selected provider or eligible marketplace providers under SyncWorks access rules. No payment or appointment is confirmed.</p>{submitError && <p role="alert" className="text-sm">{submitError}</p>}<button type="button" disabled={!!submitState} onClick={submitConcierge} className="w-full rounded-lg border border-current/30 p-3 font-bold disabled:opacity-50">{submitState === "sending" ? "Submitting…" : "Submit Request"}</button><button type="button" disabled={!!submitState} onClick={()=>setReview(false)} className="text-sm underline">Back to notes</button></>}</div> : <div className="space-y-2"><label className="block text-sm font-semibold">Anything else the provider should know?<textarea value={notes} onChange={event=>setNotes(event.target.value)} maxLength={600} rows={3} placeholder="Optional notes" className="mt-2 w-full rounded-lg border border-current/25 bg-transparent p-2 text-sm"/></label><p className="text-xs">Your answers and notes will be added to the editable ticket. Confirm location, schedule, contact details and disclosure before sending.</p><button type="button" onClick={finishIntake} className="rounded-lg border border-current/30 px-3 py-2 font-bold text-sm">Review request</button></div>}</section>}</div>{!intakeService && <form onSubmit={discoverNeeds} className="sw-concierge-composer flex items-end gap-2"><textarea aria-label="Describe your service needs" value={conciergeText} onChange={event => setConciergeText(event.target.value)} onKeyDown={sendOnEnter} maxLength={600} rows={1} placeholder="Tell me what you need…" className="min-w-0 flex-1 resize-none rounded-xl border border-current/25 bg-transparent p-3 text-base" /><button type="submit" disabled={!conciergeText.trim() || categoryLoading} className="rounded-lg border border-current/30 px-3 py-2 text-sm font-bold disabled:opacity-50" aria-label="Send message">↑</button></form>}</div></dialog>}
      {!isBusinessInternal && typeof onListBusiness === "function" && (
        <div className="sw-marketplace-business-cta flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/[.06] px-3 py-2">
          {!compact && <span className="text-xs text-slate-300"><strong className="text-white">Own a business?</strong> Get listed to receive local requests.</span>}
          <button type="button" onClick={onListBusiness} className="shrink-0 rounded-lg border border-cyan-400/40 px-3 py-2 text-xs font-black text-cyan-100">List your business</button>
        </div>
      )}

      {categoryLoading && !compact ? (
        <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-sm text-cyan-100">
          Loading the live service directory...
        </div>
      ) : categoryLoadError ? (
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-3 text-sm text-rose-100">
          {categoryLoadError}
        </div>
      ) : null}

      <section className={cx("sw-marketplace-categories rounded-3xl border border-slate-800 bg-slate-950/45 p-4 md:p-5", false)}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-black text-slate-100">
              Browse by category
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Most common categories are easy to tap on mobile.
            </div>
          </div>

          {selectedVerticalKey ? (
            <button
              type="button"
              onClick={() => setSelectedVerticalKey("")}
              className="rounded-2xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:bg-slate-900"
            >
              Popular
            </button>
          ) : null}
        </div>

        {compact && <div className="sw-request-quick-categories" role="group" aria-label="Quick categories">
          {verticals.slice(0,7).map(v=><button key={v.key} type="button" aria-pressed={selectedVerticalKey===v.key} onClick={()=>{setQuery("");setSelectedVerticalKey(current=>current===v.key?"":v.key);}}><span className="sw-request-category-icon" aria-hidden="true">{v.icon}</span><span>{v.shortLabel||v.label}</span></button>)}
          <button type="button" aria-haspopup="dialog" aria-expanded={showCategories} onClick={()=>setShowCategories(true)}><span className="sw-request-category-icon" aria-hidden="true">☷</span><span>All categories</span></button>
        </div>}
        {compact ? <dialog ref={categoryDialog} onCancel={()=>setShowCategories(false)} onClose={()=>setShowCategories(false)} aria-label="Browse service categories" className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-xl overflow-hidden rounded-l-2xl border border-white/20 bg-[#17212b] p-0 text-slate-100 backdrop:bg-black/60">
          <div className="flex h-full min-h-0 flex-col">
            <header className="flex shrink-0 items-center justify-between border-b border-white/15 p-4"><h2 className="font-bold">Browse categories</h2><button type="button" autoFocus className="rounded-lg border border-white/20 px-3 py-2" aria-label="Close categories" onClick={()=>setShowCategories(false)}>✕</button></header>
            <div className="min-h-0 flex-1 overflow-y-auto p-3"><div className="sw-marketplace-category-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {verticals.map((vertical) => (
            <VerticalCard
              key={vertical.key}
              vertical={vertical}
              active={selectedVerticalKey === vertical.key}
              onClick={() => {
                setQuery("");
                setSelectedVerticalKey((current) =>
                  current === vertical.key ? "" : vertical.key
                );
                if (compact) setShowCategories(false);
              }}
            />
          ))}
        </div></div>
          </div>
        </dialog> : <div className="sw-marketplace-category-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {verticals.map((vertical) => (
            <VerticalCard
              key={vertical.key}
              vertical={vertical}
              active={selectedVerticalKey === vertical.key}
              onClick={() => {
                setQuery("");
                setSelectedVerticalKey((current) =>
                  current === vertical.key ? "" : vertical.key
                );
                if (compact) setShowCategories(false);
              }}
            />
          ))}
        </div>}

      </section>

      <section className="sw-marketplace-results rounded-3xl border border-slate-800 bg-slate-950/45 p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-black text-slate-100">
              {query.trim()
                ? "Search results"
                : selectedVerticalKey
                ? "Available options"
                : "Popular services"}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Pick the closest service, product, meal, booking, or request. You can add details next.
            </div>
          </div>

          <div className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-[11px] font-black text-slate-300">
            {resolvedRows.length} option{resolvedRows.length === 1 ? "" : "s"}
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {resolvedRows.length ? (
            resolvedRows.map((service) => (
              <ServiceChip
                key={service.key}
                service={service}
                active={selectedId === service.key}
                onClick={pickService}
              />
            ))
          ) : (
            <div className="rounded-3xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-100 md:col-span-2">
              No matching services found. Choose “Something Else” or try a
              broader search like “tree,” “cleaning,” “tutoring,” “restaurant,”
              or “real estate.”
            </div>
          )}
        </div>
      </section>
    </div>
  );
}