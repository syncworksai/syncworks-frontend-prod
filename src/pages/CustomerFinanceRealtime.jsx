import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, CreditCard, LoaderCircle, X } from "lucide-react";

import api from "../api/client";
import {useAuth} from "../auth/AuthContext";
import {financeAccess,financeAccountId,financeSessionKey,verifiedLiability} from "./financeEntrySafety.mjs";
import DebtPaymentDrawer from "../components/finance/DebtPaymentDrawer";
import FinanceFormDrawer from "../components/finance/FinanceFormDrawer";
import CustomerFinanceBase from "./CustomerFinanceBase";
import "./FinancePaymentDrawerV36.css";

const FINANCE_API = "/personal-finance";

function money(value) {
  return Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function dateLabel(value) {
  if (!value) return "No payment recorded";
  const date = new Date(`${value}T00:00:00`);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : String(value);
}

export default function CustomerFinanceRealtime() {
  const auth=useAuth();
  const [sessionChanged,setSessionChanged]=useState(false);
  useEffect(()=>{const invalidate=e=>{if(e.key==="sw_token"||e.key===null)setSessionChanged(true);};window.addEventListener("storage",invalidate);return()=>window.removeEventListener("storage",invalidate);},[]);
  const accountId=!sessionChanged&&auth.isAuthed?financeAccountId(auth.user?.id):null;
  if(sessionChanged)return <main role="status" className="p-6">Account changed in another tab. Reload Finance to continue.<button type="button" onClick={()=>window.location.reload()}>Reload</button></main>;
  if(!accountId)return <main role="status" className="p-6">Reconnect to your account to open Finance.</main>;
  const access=financeAccess(auth);
  return <FinanceSession key={financeSessionKey(accountId,access)} access={access}/>;
}
function FinanceSession({access}) {
  const [finance, setFinance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [paymentLiability, setPaymentLiability] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const activeRef=useRef(false),requestRef=useRef(0);
  useEffect(()=>{activeRef.current=true;return()=>{activeRef.current=false;requestRef.current++;};},[]);

  const load = async () => {
    if(!access||!activeRef.current)return;
    const version=++requestRef.current;
    setLoading(true);
    try {
      const response = await api.get(`${FINANCE_API}/dashboard/`);
      if(activeRef.current&&version===requestRef.current)setFinance(response?.data || {});
    } catch {
      if(activeRef.current&&version===requestRef.current)setFinance(null);
    } finally {
      if(activeRef.current&&version===requestRef.current)setLoading(false);
    }
  };

  useEffect(() => { if(access)load(); }, [refreshKey,access]);

  const liabilities = finance?.liabilities || [];
  const cashAccounts = useMemo(
    () => (finance?.accounts || []).filter((item) => ["CHECKING", "SAVINGS"].includes(item.kind) && !item.is_hidden),
    [finance?.accounts],
  );

  const activePaymentLiability = verifiedLiability(access,liabilities,paymentLiability);

  const paymentSaved = async () => {
    await load();
    if(activeRef.current)setRefreshKey((value) => value + 1);
  };

  if(!access)return <CustomerFinanceBase/>;
  return (
    <>
      <CustomerFinanceBase key={refreshKey} mobilePaymentAction={liabilities.length ? (
        <button type="button" className="sw-finance-payment-inline" onClick={() => setPickerOpen(true)} aria-label="Record a debt payment"><CreditCard className="h-4 w-4" /><span className="sw-finance-record-label">Record payment</span></button>
      ) : null} />

      {liabilities.length ? (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="sw-finance-payment-floating fixed bottom-[9.5rem] left-3 z-[68] inline-flex min-h-10 items-center gap-2 rounded-full border border-cyan-300/30 bg-[#062338]/95 px-4 text-xs font-black text-cyan-50 shadow-2xl backdrop-blur sm:bottom-6 sm:left-auto sm:right-6"
          aria-label="Record a debt payment"
        >
          <CreditCard className="h-4 w-4" />
          Record payment
        </button>
      ) : null}

      {pickerOpen ? (
        <FinanceFormDrawer label="Choose a debt payment account" onDismiss={()=>setPickerOpen(false)} kind="payment-picker"
          desktopOuter="sw-finance-payment-backdrop fixed inset-0 z-[94] flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
          desktopInner="sw-finance-payment-sheet max-h-[84vh] w-full max-w-xl overflow-y-auto rounded-t-[1.5rem] border border-cyan-400/20 bg-[#07111f] p-4 sm:rounded-[1.5rem]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[9px] font-black uppercase tracking-[.16em] text-cyan-200">Real-time debt plan</div>
                <h2 className="mt-1 text-lg font-black">Which account did you pay?</h2>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">Record a payment that has already happened. No money is sent. SyncWorks will update the balance, minimum progress, interest estimate and Debt Plan 1 immediately.</p>
              </div>
              <button type="button" onClick={() => setPickerOpen(false)} aria-label="Close debt payment accounts" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10"><X className="h-4 w-4" /></button>
            </div>

            {loading ? <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 p-6 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading debts…</div> : (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {liabilities.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { setPaymentLiability(item); setPickerOpen(false); }}
                    className="rounded-xl border border-white/10 bg-white/[.02] p-3 text-left hover:border-cyan-400/30 hover:bg-cyan-500/[.04]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">{item.name}</div>
                        <div className="mt-1 text-[9px] uppercase text-slate-500">{String(item.kind || "DEBT").replaceAll("_", " ")}{item.apr != null ? ` · ${item.apr}% APR` : ""}</div>
                      </div>
                      <div className="text-right text-sm font-black text-rose-100">{money(item.outstanding_balance)}</div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/5 pt-2 text-[10px] text-slate-500">
                      <span>Min {money(item.minimum_payment ?? item.next_payment_amount)}</span>
                      <span className="inline-flex items-center gap-1">{item.last_payment_date ? <CheckCircle2 className="h-3 w-3 text-emerald-400"/> : null}{item.last_payment_amount ? `${money(item.last_payment_amount)} · ` : ""}{dateLabel(item.last_payment_date)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
        </FinanceFormDrawer>
      ) : null}

      {activePaymentLiability ? (
        <DebtPaymentDrawer
          liability={activePaymentLiability}
          cashAccounts={cashAccounts}
          onClose={() => setPaymentLiability(null)}
          onSaved={paymentSaved}
        />
      ) : null}
    </>
  );
}
