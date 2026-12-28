import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/client";
import {PMMonthWorkOrders} from "./PMApprovedCharge";
import {temporaryRentAdjustmentIds, rentReceiptPayer} from "./pmReceiptReviewMath.mjs";
import {correctedRentCarry,monthlyAuditGroups,monthlyBilledSummary,upcomingLeaseMonth,recurringReadinessLabel} from "./pmLedgerCardMath.mjs";

const usd = (v) => Number(v || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
const val = (v) => Number(v || 0);
const rentCategory = (r) => ["RENT", "RENT_TENANT", "RENT_HOUSING"].includes(String(r.category || "").toUpperCase());
const housing = (r) => String(r.category || "").toUpperCase() === "RENT_HOUSING" || String(r.payment_method || "").toUpperCase() === "HOUSING_AUTHORITY";
const escrow = (r) => String(r.category || "").toUpperCase().replaceAll(" ", "_") === "SECURITY_DEPOSIT";
const sign = (r) => ["CHARGE", "ADJUSTMENT"].includes(String(r.entry_type).toUpperCase()) ? 1 : -1;
const textButton = "min-h-9 rounded-md border border-slate-600/80 bg-slate-900/70 px-2 py-1.5 text-[10px] font-bold text-slate-100 hover:border-cyan-400/60";
const monthTitle = (key) => new Date(Number(key.slice(0,4)), Number(key.slice(5,7))-1, 1).toLocaleDateString("en-US", {month: "short", year: "numeric"});
const currentMonth = () => { const d = new Date(); return String(d.getFullYear()) + "-" + String(d.getMonth()+1).padStart(2,"0"); };
const csvCell = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';

function downloadCsv(rows, tenant) {
  const content = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "SyncWorks-" + String(tenant?.full_name || "Tenant").replace(/[^a-z0-9-]/gi,"-") + "-monthly-ledger.csv";
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function Badge({status}) {
  const colors = {
    full: "border-emerald-400/55 bg-emerald-500/20 text-emerald-200",
    late: "border-rose-400/60 bg-rose-500/20 text-rose-100",
    pending: "border-amber-400/50 bg-amber-500/15 text-amber-200",
    review: "border-slate-500/50 bg-slate-500/10 text-slate-300",
  };
  return <span className={"shrink-0 rounded-md border px-1.5 py-1 text-[9px] font-black " + colors[status.id]}>{status.label}</span>;
}

export default function PMMonthlyLedger({
  tenant, workspace, entries = [], allocation, payer, onAddPayment, onEditRent,
  onHousingEvidence, onLateFee, onApprovedCharge, onWaiveFee, onAdvanced, onBillingRules, onLeaseBuilder, onReviewRent,
  onCorrectEntry, onReverseEntry, canCorrectEntry=()=>false, auditOpen=false,
}) {
  const [schedule, setSchedule] = useState(null);
  const [billing, setBilling] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [scheduleError, setScheduleError] = useState(false);
  const [opened, setOpened] = useState("");
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState("ALL");
  const [page,setPage]=useState(0);
  const [focusedMonth,setFocusedMonth]=useState("");
  const [pageSize,setPageSize]=useState(()=>window.innerWidth<768?1:4);
  useEffect(()=>{const resize=()=>setPageSize(window.innerWidth<768?1:4);window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize)},[]);
  useEffect(()=>{setPage(0);setOpened("");setFocusedMonth("")},[search,only,tenant?.id]);
  const tenantId = tenant?.id;
  const workspaceId = workspace?.id;
  useEffect(() => {
    if (!tenantId || !workspaceId) { return; }
    let live = true;
    setSchedule(null); setBilling(null); setScheduleError(false); setFetching(true); setOpened(""); setSearch(""); setOnly("ALL");
    const headers = { "X-PM-Workspace-ID": String(workspaceId) };
    Promise.allSettled([
      api.get("/pm-hub/billing/tenants/" + tenantId + "/simple-schedule/", { headers }),
      api.get("/pm-hub/billing/tenants/" + tenantId + "/lease-builder/", { headers }),
    ]).then(([sched, bill]) => {
      if (!live) return;
      if (sched.status === "fulfilled") setSchedule(sched.value.data?.schedule || null);
      else setScheduleError(true);
      if (bill.status === "fulfilled") setBilling(bill.value.data || null);
      else setScheduleError(true);
    }).finally(() => { if (live) setFetching(false); });
    return () => { live = false; };
  }, [tenantId, workspaceId]);

  const rows = useMemo(() => {
    const rowsByMonth = new Map();
    const ensure = (month) => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
      if (!rowsByMonth.has(month)) rowsByMonth.set(month, {
        month, transactions: [], scheduled: null, rentTenant: 0, rentHousing: 0,
        postedRentCharges: 0, postedFees: 0, tenantReceived: 0, housingReceived: 0,
        unapplied: false, tenantOpen: 0, housingOpen: 0, feeOpen: 0, otherTenantOpen:0, otherHousingOpen:0,
        feeCharged: 0, feeWaived: 0, feeEntries: [], waiverEntries: [],
      });
      return rowsByMonth.get(month);
    };
    for (const item of schedule?.months || []) {
      const row = ensure(item.month);
      if (row) row.scheduled = item;
    }
    const temporaryIds=temporaryRentAdjustmentIds(entries.filter(item=>String(item.tenant)===String(tenantId)));
    for (const item of entries) {
      if (String(item.tenant) !== String(tenantId) || escrow(item)) continue;
      const row = ensure(String(item.entry_date || "").slice(0,7));
      if (!row) continue;
      row.transactions.push(item);
      if (rentCategory(item) && item.entry_type !== "PAYMENT" && !temporaryIds.has(String(item.id))) {
        const amount = val(item.amount) * sign(item);
        if (housing(item)) row.rentHousing += amount;
        else row.rentTenant += amount;
        if (item.entry_type === "CHARGE" || item.entry_type === "ADJUSTMENT") row.postedRentCharges += val(item.amount);
      }
      if (String(item.category || "").toUpperCase() === "LATE_FEE") {
        if (["CHARGE", "ADJUSTMENT"].includes(item.entry_type)) {
          row.postedFees += val(item.amount);
          row.feeCharged += val(item.amount);
          if (item.entry_type === "CHARGE") row.feeEntries.push(item);
        } else if (item.entry_type === "CREDIT" && !String(item.reference || "").startsWith("LATE-WAIVE-")) {
          row.postedFees -= val(item.amount);
        }
      }
      if (rentReceiptPayer(item)==="HOUSING") row.housingReceived += val(item.amount);
      if (rentReceiptPayer(item)==="TENANT") row.tenantReceived += val(item.amount);
    }
    // The waiver is posted on the day it is approved, but it belongs visually
    // to the original month's fee, not the waiver transaction's calendar month.
    const chargeMonths = new Map();
    for (const row of rowsByMonth.values()) {
      for (const fee of row.feeEntries) chargeMonths.set(String(fee.id), row.month);
    }
    for (const item of entries) {
      if (String(item.tenant) !== String(tenantId) || item.entry_type !== "CREDIT" ||
          String(item.category || "").toUpperCase() !== "LATE_FEE") continue;
      const match = /^LATE-WAIVE-(\d+)$/.exec(String(item.reference || ""));
      if (!match) continue;
      const origin = chargeMonths.get(match[1]);
      if (!origin) continue;
      const row = ensure(origin);
      row.feeWaived += val(item.amount);
      row.waiverEntries.push(item);
    }
    ensure(currentMonth());
    const upcoming=upcomingLeaseMonth(billing?.lease,new Date(),billing?.setup?.due_day||payer?.profile?.rent_due_day);
    if(upcoming)ensure(upcoming);
    if (allocation) {
      for (const item of allocation.outstanding || []) {
        const row = ensure(String(item.date || "").slice(0,7));
        if (!row) continue;
        const category = String(item.category || "").toUpperCase();
        if (category === "LATE_FEE") row.feeOpen += val(item.unpaid);
        else if (["RENT", "RENT_TENANT", "RENT_HOUSING"].includes(category)) {
          if (item.payer === "HOUSING") row.housingOpen += val(item.unpaid);
          else row.tenantOpen += val(item.unpaid);
        } else if (category !== "SECURITY_DEPOSIT") {
          if(item.payer==="HOUSING")row.otherHousingOpen+=val(item.unpaid);
          else row.otherTenantOpen+=val(item.unpaid);
        }
      }
    }
    const now = new Date();
    const thisMonth = currentMonth();
    const dueDay = Math.max(1, Math.min(28, Number(payer?.profile?.rent_due_day) || 1));
    const scopedTransactions=entries.filter(item=>String(item.tenant)===String(tenantId)&&!escrow(item));
    const carries=correctedRentCarry(scopedTransactions,[...rowsByMonth.keys()]);
    const auditGroups=monthlyAuditGroups(scopedTransactions);
    return [...rowsByMonth.values()].map((row) => {
      const split = row.scheduled;
      const abated = val(split?.abated ?? (String(split?.source_status || "").includes("ABAT") ? split?.mha : 0));
      const futureDraft=row.month>thisMonth&&!row.transactions.some(item=>rentCategory(item)&&item.entry_type!=="PAYMENT");
      const leaseEstimate = !split && (row.month === thisMonth || row.month===upcoming) && billing?.lease ? billing.lease : null;
      const grossHousing = split ? val(split.mha) : leaseEstimate ? val(leaseEstimate.housing_portion) : null;
      const suggestedHousing = split ? Math.max(0, val(split.mha)-abated) : val(leaseEstimate?.housing_portion);
      const suggestedTenant = split ? val(split.tenant ?? (val(split.rent)-val(split.mha))) : val(leaseEstimate?.tenant_portion);
      const postedRent = row.rentTenant + row.rentHousing;
      const expected = split ? val(split.rent) : leaseEstimate ? val(leaseEstimate.contract_rent) : postedRent;
      const dueDate = new Date(Number(row.month.slice(0,4)), Number(row.month.slice(5,7))-1, dueDay, 23, 59, 59);
      const ready = !!allocation && (row.rentTenant > .005 || row.rentHousing > .005);
      const unpaid = row.tenantOpen + row.housingOpen + row.feeOpen + row.otherTenantOpen + row.otherHousingOpen;
      const billed=monthlyBilledSummary(auditGroups[row.month]);
      const mismatch = !!split && (Math.abs(suggestedTenant - row.rentTenant) > .01 ||
         Math.abs(suggestedHousing - row.rentHousing) > .01);
      let status = { id: "review", label: "Not yet billed" };
      if (fetching || scheduleError || !allocation) status = { id: "review", label: "Verify account" };
      else if(futureDraft&&!ready)status={id:"review",label:billing?.lease?.section8&&String(billing?.setup?.verified_through||"")<row.month?"Upcoming · verify MHA":"Upcoming draft"};
      else if (!ready || mismatch) status = { id: "pending", label: mismatch ? "Review split" : row.month === thisMonth ? "Rent not posted" : "Not billed" };
      else if (unpaid < .005) status = { id: "full", label: "Month charges cleared" };
      else if (now > dueDate && (row.tenantOpen > .005 || row.feeOpen > .005 || row.otherTenantOpen > .005)) status = { id: "late", label: "Past due" };
      else if (row.housingOpen > .005 && row.tenantOpen < .005) status = { id: "pending", label: "MHA pending" };
      else status = { id: "pending", label: "Partially paid" };
      return {
        ...row, ...billed, unpaid, futureDraft, status, dueDate, postedRent, ready, abated, grossHousing, carriedRent:carries[row.month]??0, expected, suggestedTenant, suggestedHousing,
        mismatch, feeBalance: row.feeOpen, rentOutstanding: row.tenantOpen + row.housingOpen,
        payments: row.transactions.filter((item) => rentReceiptPayer(item)!==null).sort((a,b) => String(b.entry_date).localeCompare(String(a.entry_date))),
        cardTransactions:(auditGroups[row.month]||[]).slice().sort((a,b)=>String(a.entry_date).localeCompare(String(b.entry_date))||Number(a.id)-Number(b.id)),
      };
    }).sort((a,b) => b.month.localeCompare(a.month));
  }, [schedule, billing, entries, allocation, payer, tenantId, fetching, scheduleError]);

  const currentRow = rows.find(row => row.month === currentMonth());
  const missingCurrentCharge = !!allocation && !fetching && !!billing?.lease && currentRow && !currentRow.ready;
  const billingInactive = !billing?.setup?.active;
  const assistHorizon = billing?.setup?.verified_through || "";
  const housingNotVerified = !!billing?.lease?.section8 && assistHorizon < currentMonth();
  const filtered = rows.filter((row) => (!search || monthTitle(row.month).toLowerCase().includes(search.toLowerCase()) || row.month.includes(search)) &&
    (only === "ALL" || row.status.id === only));
  const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
  const phone=pageSize===1;
  const preferredMonth=filtered.findIndex(row=>row.month===(focusedMonth||currentMonth()));
  const currentPage=phone&&preferredMonth>=0?preferredMonth:Math.min(page,pages-1);
  const visibleMonths=filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  const selectedMonth=visibleMonths.some(row=>row.month===focusedMonth)?focusedMonth:visibleMonths[0]?.month||"";
  const totals = {
    overdue: rows.filter((row) => row.status.id === "late").length,
    full: rows.filter((row) => row.status.id === "full").length,
    pending: rows.filter((row) => row.status.id === "pending").length,
  };
  const exportRows = [
    ["Month","Status","Contract rent (reference)","Tenant portion (schedule)","Housing portion (schedule)","Abated assistance",
      "Tenant net posted rent","Housing net posted rent","Tenant payments dated this month","Housing payments dated this month",
      "Tenant rent outstanding oldest-first","Housing rent outstanding oldest-first","Carried rent by corrected effective month","Late fees charged","Fees waived","Fees outstanding","Note"],
    ...rows.slice().reverse().map((r) => [
      r.month,r.status.label,r.expected.toFixed(2),r.suggestedTenant.toFixed(2),r.suggestedHousing.toFixed(2),r.abated.toFixed(2),
      r.rentTenant.toFixed(2),r.rentHousing.toFixed(2),r.tenantReceived.toFixed(2),r.housingReceived.toFixed(2),
      r.tenantOpen.toFixed(2),r.housingOpen.toFixed(2),r.carriedRent.toFixed(2),r.feeCharged.toFixed(2),r.feeWaived.toFixed(2),r.feeOpen.toFixed(2),
      r.mismatch ? "Saved split differs from posted charges; verify before correction" : "",
    ]),
    [],
    ["Individual receipts: recorded date","Payer","Amount","Method","Reference","Memo"],
    ...entries.filter((r) => String(r.tenant) === String(tenantId) && r.entry_type === "PAYMENT" && !escrow(r))
      .map((r) => [r.entry_date,housing(r)?"HOUSING":"TENANT",val(r.amount).toFixed(2),r.payment_method,r.reference,r.memo]),
  ];
  return <section className="pm-month-ledger space-y-2" aria-label="Compact monthly tenant rent ledger"><style>{`.pm-month-detail{background:var(--sw-unified-panel,#151d25);border-color:var(--sw-unified-border,#45525c);color:var(--pm-ui-ink,#edf3f6)}.pm-month-ledger article{background:var(--sw-unified-panel,#151d25)}.pm-month-ledger button:disabled{opacity:.4}.pm-month-ledger button:focus-visible{outline:2px solid var(--pm-ui-accent,#aac5ce);outline-offset:2px}`}</style>
    <div className="pm-month-toolbar rounded-xl border border-cyan-500/25 bg-[#07111f] p-2.5 sm:p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pm-month-heading">
          <h2 className="text-base font-black text-white">Monthly ledger</h2>
          <p className="text-[10px] text-slate-400">Charges cleared ≠ whole account paid.</p>
          <p className="text-[10px] text-slate-300">{recurringReadinessLabel(billing,fetching,scheduleError)}</p>
        </div>
      </div>
      <nav aria-label="Rent month pagination" className="pm-month-select mt-2 text-xs">
        <button type="button" aria-label="Newer months" className={textButton} disabled={currentPage===0} onClick={()=>{setOpened("");setFocusedMonth(phone?filtered[currentPage-1]?.month||"":"");setPage(currentPage-1)}}>←</button>
        <select aria-label="Jump to rent month" value={selectedMonth} onChange={event=>{const month=event.target.value;const index=filtered.findIndex(row=>row.month===month);if(index>=0){setOpened("");setFocusedMonth(month);setPage(Math.floor(index/pageSize));}}}>
          {!filtered.length&&<option value="">No matching months</option>}
          {filtered.map(row=><option key={row.month} value={row.month}>{monthTitle(row.month)}</option>)}
        </select>
        <button type="button" aria-label="Older months" className={textButton} disabled={currentPage+1>=pages} onClick={()=>{setOpened("");setFocusedMonth(phone?filtered[currentPage+1]?.month||"":"");setPage(currentPage+1)}}>→</button>
      </nav>
      <p className="pm-month-page-count text-[10px] text-slate-400">Page {currentPage+1} of {pages} · newest first</p>
      <details className="pm-month-filters mt-2"><summary className="min-h-9 cursor-pointer text-xs font-bold text-slate-300">Month filters, status, export and rent settings</summary>
      <div className="mt-2 flex flex-wrap gap-1.5"><button type="button" onClick={()=>downloadCsv(exportRows,tenant)} className={textButton}>Export CSV</button><button type="button" onClick={onAdvanced} className={textButton}>{auditOpen?"Close optional audit":"Open optional audit"}</button></div>
      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        {[
          ["Overdue",totals.overdue,"text-rose-200 border-rose-500/30 bg-rose-500/10"],
          ["Cleared",totals.full,"text-emerald-200 border-emerald-500/30 bg-emerald-500/10"],
          ["Review",totals.pending,"text-amber-200 border-amber-500/30 bg-amber-500/10"],
        ].map(([name,value,tone])=><div key={name} className={"rounded-lg border p-2 "+tone}><div className="text-[10px] font-medium">{name}</div><div className="text-lg font-black">{value}</div></div>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input aria-label="Search rent months" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search month" className="min-h-9 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white sm:max-w-xs" />
        <select aria-label="Filter month status" className="min-h-9 rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs text-white" value={only} onChange={(e)=>setOnly(e.target.value)}>
          <option value="ALL">All months</option><option value="late">Past due</option><option value="full">Month charges cleared</option><option value="pending">Review / pending</option><option value="review">Unverified</option>
        </select>
        <button type="button" className={textButton} onClick={onBillingRules}>Rent settings</button>
      </div>
      <p className="mt-2 text-[10px] text-slate-500">Green = this month’s charges cleared, not necessarily the whole account. Carried rent is cumulative through that month, excludes assistance and fees, and may be paid by later receipts. Payments apply oldest-first.</p>
      </details>
    </div>
    {missingCurrentCharge ? <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3">
      <div className="space-y-1">
        <p className="text-xs font-black text-amber-100">This month has no posted rent charge</p>
        <p className="text-[11px] text-slate-300">Expected from lease: {usd(currentRow.expected)} total · Tenant {usd(currentRow.suggestedTenant)} · Assistance {usd(currentRow.suggestedHousing)}.</p>
        <p className="text-[10px] text-amber-200">{billingInactive ? "Automatic lease billing is not activated. " : ""}{housingNotVerified ? "MHA allocation needs written verification for this month. " : ""}This estimate is not a posted charge or confirmation that MHA paid.</p>
      </div>
      <button className={textButton} type="button" onClick={onLeaseBuilder}>Review & activate billing</button>
    </section> : null}
    {fetching && <p className="text-xs text-slate-400">Checking monthly rent schedule…</p>}
    {scheduleError && <p role="alert" className="rounded-lg border border-amber-500/25 px-3 py-2 text-xs text-amber-200">Monthly schedule could not be loaded. Posted transactions remain visible but color status requires verification.</p>}
    <div className="grid gap-2 lg:grid-cols-2">
      {filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize).map((r) => {
        const active = opened === r.month;
        const boxTone = r.status.id === "late" ? "border-rose-400/55 bg-rose-500/[.075]" :
          r.status.id === "full" ? "border-emerald-400/45 bg-emerald-500/[.065]" :
          r.status.id === "pending" ? "border-amber-400/30 bg-[#091522]" : "border-slate-700 bg-[#07111f]";
        return <article key={r.month} className={"min-w-0 overflow-hidden rounded-xl border p-2.5 transition sm:p-3 " + boxTone}>
          <button type="button" aria-expanded={active} onClick={()=>setOpened(active?"":r.month)}
            className="flex min-h-9 w-full items-center justify-between gap-2 text-left">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-black text-white">{monthTitle(r.month)}</span>
              <Badge status={r.status}/>
            </div>
            <span className="flex shrink-0 items-center gap-2 text-right">
              <span><span className="block text-[9px] text-slate-400">{r.ready ? "Rent" : "Expected rent"}</span><span className="text-sm font-black text-white">{usd(r.expected)}</span></span>
              <span aria-hidden="true" className="text-slate-400">{active ? "⌃" : "⌄"}</span>
            </span>
          </button>
          <div className="mt-2 grid grid-cols-3 gap-1 sm:gap-1.5">
            {[
              [r.ready?"Tenant due":"Tenant expected", r.scheduled || ((r.month === currentMonth()||r.futureDraft) && billing?.lease) ? r.suggestedTenant : r.rentTenant, "text-white"],
              [r.ready?"Assistance due":"Assistance expected", r.scheduled || ((r.month === currentMonth()||r.futureDraft) && billing?.lease) ? r.suggestedHousing : r.rentHousing, "text-fuchsia-200"],
              ["Tenant paid", r.tenantReceived, "text-emerald-200"],
              ["MHA paid", r.housingReceived, "text-emerald-200"],
              ["Fee charged / waived", `${usd(r.feeCharged)} / ${usd(r.feeWaived)}`, "text-amber-200"],
              ["Rent carried through month", r.carriedRent, r.carriedRent>0?"text-rose-200":"text-slate-100"],
              ["Additional charges", r.otherNet, "text-amber-200"],
              ["Month charges open", r.futureDraft?"Not posted":allocation ? r.unpaid : "Unverified", r.futureDraft?"text-amber-200":allocation ? (r.unpaid > .005 ? "text-rose-200" : "text-emerald-200") : "text-amber-200"],
            ].map(([label, amount, tone]) => <div key={label}
              className="min-w-0 rounded-md border border-slate-700/70 bg-black/20 px-1.5 py-1.5 sm:px-2">
              <div className="min-h-[1.8em] whitespace-normal text-[9px] leading-tight text-slate-400">{label}</div>
              <div className={"mt-0.5 truncate text-[11px] font-black tabular-nums sm:text-xs " + tone}>{typeof amount === "string" ? amount : usd(amount)}</div>
            </div>)}
          </div>
          {r.futureDraft?<p className="mt-1.5 text-[10px] text-amber-200">Expected lease month only. No new charge or housing receipt is posted. {billing?.lease?.section8&&String(billing?.setup?.verified_through||"")<r.month?"Verify the next MHA determination before billing.":""}</p>:null}
          {r.feeWaived > .005 ? <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold text-emerald-200">
            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5">Late fee waived: {usd(r.feeWaived)}</span>
            <span className="text-slate-400">Fee still due: {usd(r.feeOpen)}</span>
          </div> : null}
          <div className="mt-2 flex items-center justify-between gap-2 text-[10px]">
            <span className="min-w-0 truncate text-slate-400">
              {r.abated > .005 ? usd(r.abated) + " MHA abated · " : ""}
              {r.housingOpen > .005 ? "MHA outstanding: " + usd(r.housingOpen) : r.housingReceived > 0 ? "Assistance received" : "Payments may cover older rent"}
            </span>
            <span className="shrink-0 text-slate-500">{r.payments.length} receipt{r.payments.length===1?"":"s"}</span>
          </div>
          <div className="pm-month-phone-actions"><button type="button" onClick={()=>onAddPayment(r.month,"TENANT")}>Record payment</button>{onApprovedCharge?<button type="button" onClick={()=>onApprovedCharge(r.month)}>Add approved charge</button>:null}<button type="button" onClick={()=>setOpened(active?"":r.month)}>Details / edit / maintenance</button></div>
          {active ? <div className="pm-month-dialog fixed inset-0 z-[390] flex items-center justify-end bg-black/60 p-2" onMouseDown={e=>{if(e.target===e.currentTarget)setOpened("")}}><section role="dialog" aria-modal="false" aria-label={monthTitle(r.month)+" details"} className="pm-month-detail w-full max-w-xl rounded-2xl border p-3 space-y-2 overflow-auto max-h-[85dvh]"><header className="flex items-center justify-between gap-2"><h3 className="font-bold">{monthTitle(r.month)} details</h3><button type="button" className={textButton} onClick={()=>setOpened("")}>Close ×</button></header>
            {r.futureDraft?<p className="rounded-lg border border-amber-400/30 p-2 text-xs text-amber-200">Draft month only. Review current lease terms and payer allocation before posting. No amount shown here changes the account balance.</p>:null}
            {!r.ready && allocation && r.month === currentMonth() ? <p className="rounded-lg border border-amber-500/30 p-2 text-[10px] text-amber-200">Estimated from current lease. Charges have not posted; the separate tenant payment shown is still recorded and applies oldest-first.</p> : null}
            {r.mismatch && <p className="rounded-lg border border-amber-500/30 p-2 text-[10px] text-amber-200">The saved monthly split differs from posted rent. Review before correcting it. A rent schedule is not a payment receipt.</p>}
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-700/70 p-2 text-[10px]">
              <span className="text-slate-400">Rent open <strong className="text-white">{usd(r.tenantOpen)}</strong></span>
              <span className="text-slate-400">Fee due <strong className="text-amber-200">{usd(r.feeBalance)}</strong></span>
              <span className="text-slate-400">MHA open <strong className="text-fuchsia-200">{usd(r.housingOpen)}</strong></span>
              <span className="text-slate-400">Gross assistance <strong>{r.grossHousing===null?"Not verified":usd(r.grossHousing)}</strong></span>
              <span className="text-slate-400">Abated <strong>{usd(r.abated)}</strong></span>
              <span className="text-slate-400">Carried rent <strong>{usd(r.carriedRent)}</strong></span>
              <span>Gross tenant charges <strong>{usd(r.tenantGross)}</strong></span><span>Gross agency charges <strong>{usd(r.housingGross)}</strong></span><span>Net fees <strong>{usd(r.feesNet)}</strong></span>
              <span>Other charges net <strong>{usd(r.otherNet)}</strong></span><span>Net monthly billed <strong>{usd(r.tenantNet+r.housingNet)}</strong></span><span>Open all charges <strong>{allocation?usd(r.unpaid):"Unverified"}</strong></span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={textButton} onClick={()=>onAddPayment(r.month,"TENANT")}>+ Add payment</button>
              <button type="button" className={textButton} onClick={()=>onReviewRent?onReviewRent(r):onEditRent(r.month)}>Review / correct rent split</button>
              <button type="button" className={textButton} onClick={()=>onEditRent(r.month)}>Edit draft schedule</button>
              {(payer?.profile?.section8 || r.suggestedHousing > 0 || r.rentHousing > 0 || r.abated > 0) ? <>
                <button type="button" className={textButton} onClick={()=>onAddPayment(r.month,"HOUSING")}>+ MHA payment</button>
                <button type="button" className={textButton} onClick={()=>onHousingEvidence(r.month)}>MHA details</button>
              </> : null}
              <button type="button" className={textButton} onClick={()=>onLateFee(r.month)}>Review late fee</button>
              {onApprovedCharge?<button type="button" className={textButton} onClick={()=>{setOpened("");onApprovedCharge(r.month)}}>+ Add approved charge</button>:null}
              
            </div>
            <PMMonthWorkOrders key={tenantId+":"+workspaceId+":"+r.month} tenant={tenant} workspace={workspace} month={r.month}/>
            <div className="space-y-1.5 rounded-lg border border-slate-700 p-2">
              <h4 className="text-xs font-black text-white">All transactions for {monthTitle(r.month)}</h4>
              <p className="text-[10px] text-slate-400">Receipt dates and references remain unchanged. Waiver credits and reversals are attached to their original transaction month, with the actual posted date shown.</p>
              <p className="text-[10px] font-semibold text-amber-200">Fees charged {usd(r.feeCharged)} · waived {usd(r.feeWaived)} · still open {usd(r.feeBalance)}</p>
              {r.cardTransactions.length?r.cardTransactions.map(tx=>{
                const ref=String(tx.reference||"");
                const fee=tx.category==="LATE_FEE"&&tx.entry_type==="CHARGE";
                const waived=r.waiverEntries.some(w=>w.reference==="LATE-WAIVE-"+tx.id);
                const eligible=canCorrectEntry(tx);
                const label=tx.entry_type==="PAYMENT"?(rentReceiptPayer(tx)==="HOUSING"?"Housing assistance receipt":rentReceiptPayer(tx)==="TENANT"?"Tenant rent receipt":"Other receipt"):ref.startsWith("LATE-WAIVE-")?"Fee waiver":ref.startsWith("REVERSAL-")?"Reversal":ref.startsWith("CORRECTION-")?"Corrected "+tx.entry_type:ref.startsWith("OWNER-REPORTED-RENT-ADJUSTMENT-")?"Temporary non-cash credit":tx.category+" · "+tx.entry_type;
                return <article key={tx.id} className="space-y-1 rounded-md border border-slate-700/70 p-2 text-[11px]">
                  <div className="flex justify-between gap-2"><span className="font-bold text-white">{label}</span><strong className={sign(tx)>0?"text-rose-200":"text-emerald-200"}>{sign(tx)>0?"+":"−"}{usd(tx.amount)}</strong></div>
                  <p className="break-words text-slate-400">#{tx.id} · {tx.entry_date}{tx.payment_method?" · "+tx.payment_method:""}{ref?" · "+ref:""}</p>
                  {tx.memo?<p className="break-words text-slate-300">{tx.memo}</p>:null}
                  {/^APPROVED-CHARGE-[a-f0-9]{64}-WO-\d+$/.test(ref)?<p className="text-[10px] text-slate-300">Linked work order #{ref.split("-WO-")[1]}</p>:null}
                  <div className="flex flex-wrap gap-1">
                    {fee&&waived?<span className="text-emerald-200">Waiver recorded</span>:null}
                    {fee&&!waived&&eligible?<button type="button" className={textButton} onClick={()=>onWaiveFee(tx,r.month)}>Waive fee</button>:null}
                    {eligible&&onCorrectEntry?<button type="button" className={textButton} onClick={()=>onCorrectEntry(tx)}>Correct</button>:null}
                    {eligible&&onReverseEntry?<button type="button" className={textButton} onClick={()=>onReverseEntry(tx)}>Reverse</button>:null}
                  </div>
                </article>
              }):<p className="text-[10px] text-slate-400">No dated ledger entries for this month.</p>}
            </div>
            <p className="text-[10px] text-slate-500">Payments apply to the oldest unpaid balance first.</p>
          </section></div> : null}
        </article>;
      })}
    </div>
    {!filtered.length && <div className="rounded-xl border border-dashed border-slate-700 p-4 text-xs text-slate-400">No months match. Clear the month search or choose a different status.</div>}
    <p className="text-[10px] text-slate-500">All monthly transaction cards preserve original entries and audited corrections. Optional raw audit is available for export and reconciliation.</p>
  </section>;
}
