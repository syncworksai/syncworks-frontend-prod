import React, { useEffect, useState } from "react";

const quote = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = value => value !== null && value !== "" && Number.isFinite(Number(value)) ? quote.format(Number(value)) : "Not verified";
const PERIODS = [7, 30, 90];

/** The only source is the signed-in user's recorded transaction history.
 * No Plaid SDK or account connection is initiated by the view. */
export default function SpendingSummary({ api, getToken }) {
  const [days, setDays] = useState(30);
  const [state, setState] = useState({ loading:true, data:null });
  const [page, setPage] = useState(0);
  useEffect(() => {
    let valid = true;
    const session = getToken();
    setState({loading:true, data:null});
    setPage(0);
    if (!session) { setState({loading:false, data:null}); return () => {valid=false;}; }
    api.get("/personal-finance/transactions/spending-summary/", {params:{days}}).then(response => {
      if (!valid || getToken() !== session) return;
      const data=response?.data;
      if(data?.scope!=="personal_recorded_history"||data.currency!=="USD"||data.days!==days||!Array.isArray(data.daily)||!Array.isArray(data.categories)) {
        setState({loading:false, data:null});
      } else setState({loading:false, data});
    }).catch(() => {if(valid&&getToken()===session)setState({loading:false, data:null});});
    return () => {valid=false;};
  }, [api, getToken, days]);
  const data=state.data;
  const rows=data?.daily?.slice().reverse()||[];
  const pages=Math.max(1,Math.ceil(rows.length/7));
  const selected=Math.min(page,pages-1);
  const recorded=Number(data?.posted_classification_count||0);
  return <section className="space-y-2 rounded-xl border border-white/10 p-3" aria-label="Recorded spending">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-black">Recorded spending</h3>
      <div className="flex gap-1" aria-label="Spending period">{PERIODS.map(period=><button type="button" key={period} aria-pressed={days===period} onClick={()=>setDays(period)} className={`min-h-11 rounded-lg px-2 text-xs ${days===period?"bg-white/[.15] font-bold":"border border-white/10"}`}>{period}d</button>)}</div>
    </div>
    <p className="text-xs leading-5 text-slate-300">Personal posted USD history only. Coverage may be incomplete; figures are not an available-cash or full debt-payoff calculation.</p>
    {state.loading?<p role="status" className="text-xs">Checking your recorded activity…</p>:!data?<p role="status" className="text-xs">Spending history unavailable. No figures verified.</p>:<>
      {recorded===0?<p role="status" className="text-xs">No posted spending history verified in this period. Pending or missing records are not treated as zero spending.</p>:<>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-white/[.06] p-2"><p className="text-[10px]">Gross categorized purchases</p><strong className="text-lg">{money(data.gross_categorized_purchases)}</strong></div>
        <div className="rounded-lg bg-white/[.06] p-2"><p className="text-[10px]">Recorded daily average</p><strong className="text-lg">{money(data.average_daily_purchases)}</strong></div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs"><div>Recorded income: {money(data.recorded_income)}</div><div>Refunds: {money(data.categorized_refunds)}</div><div>Debt payments: {money(data.debt_payments)}</div><div>Transfer activity: {money(data.transfer_activity)}</div></div>
      <h4 className="text-xs font-black">Top spending categories</h4>
      {data.categories.length ? data.categories.slice(0,5).map(row=><div key={row.category} className="flex justify-between gap-3 text-xs"><span>{row.label}</span><strong>{money(row.amount)}</strong></div>):<p className="text-xs">No categorized purchases verified.</p>}
      <h4 className="text-xs font-black">Daily recorded purchases</h4>
      {rows.slice(selected*7,selected*7+7).map(row=><div key={row.date} className="flex justify-between gap-3 text-xs"><span>{row.date}</span><strong>{money(row.amount)}</strong></div>)}
      <nav className="flex items-center justify-between text-xs" aria-label="Daily spending pages"><button type="button" disabled={!selected} className="min-h-11 px-2 disabled:opacity-50" onClick={()=>setPage(selected-1)}>Newer</button><span>{selected+1} / {pages}</span><button type="button" disabled={selected>=pages-1} className="min-h-11 px-2 disabled:opacity-50" onClick={()=>setPage(selected+1)}>Older</button></nav>
      </>}
      <p className="text-xs text-slate-300">Needs review: {data.review_count} ({money(data.review_activity)}). Excluded pending: {data.excluded_pending_count}; non-USD or unknown currency: {data.excluded_non_usd_count}. Transfers and credit-card payments are not counted as purchases.</p>
      <p className="text-xs text-slate-400">Last successful connection sync: {data.last_successful_sync?new Date(data.last_successful_sync).toLocaleDateString():"Not verified"}.</p>
    </>}
  </section>;
}
