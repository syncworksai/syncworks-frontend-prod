import React, { useEffect, useState } from "react";
import api from "../api/client";
import { PIPER_PROFILE } from "./piperProfile";
import { Bot, CheckCircle2, ExternalLink, MessageSquareText, ShieldAlert, X } from "lucide-react";

// An internal UI preview. SyncWorks does not yet have Upwork OAuth access.
// Message contents remain in React memory and are NEVER sent to the triage API.
const INITIAL_DRAFT = "Hi,\n\nThanks for the update. I'd like to clarify the next steps and confirm the final terms before proceeding.\n\nThanks,\nJacob";

export default function SydneyFreelanceUpdates() {
  const [clientName, setClientName] = useState("");
  const [clientMessage, setClientMessage] = useState("");
  const [stage, setStage] = useState("idle");
  const [reply, setReply] = useState(INITIAL_DRAFT);
  const [triage, setTriage] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [handoffs, setHandoffs] = useState([]);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [handoffStatus, setHandoffStatus] = useState("");
  const refreshHandoffs = async () => {
    try {
      const { data } = await api.get("/sync-ai/freelance/pilot/piper-handoffs/");
      setHandoffs(data.handoffs || []);
      setHandoffStatus("");
    } catch {
      setHandoffStatus("Piper's internal handoff queue is not available on this deployment.");
    }
  };
  useEffect(() => { refreshHandoffs(); }, []);
  const handoffToSydney = async () => {
    if (!clientName.trim() || !clientMessage.trim()) return;
    setHandoffBusy(true);
    try {
      // Only metadata is persisted. The message and draft stay in browser memory.
      const { data } = await api.post("/sync-ai/freelance/pilot/piper-handoffs/", {
        client_label: clientName.trim(), kind: "CLIENT_REPLY",
      });
      setHandoffs(old => [data.handoff, ...old]);
      setHandoffStatus("Saved to Sydney's internal review queue. No client reply was sent.");
    } catch (error) {
      setHandoffStatus(error?.response?.data?.detail || "Could not save Sydney handoff.");
    } finally { setHandoffBusy(false); }
  };
  const decideHandoff = async (handoff, decision) => {
    setHandoffBusy(true);
    try {
      const { data } = await api.post(`/sync-ai/freelance/pilot/piper-handoffs/${handoff.id}/`, { decision });
      setHandoffs(data.handoffs || []);
      setHandoffStatus("Internal review status updated; no external action taken.");
    } catch { setHandoffStatus("Could not update the handoff."); }
    finally { setHandoffBusy(false); }
  };

  const reset = () => {
    setClientName(""); setClientMessage(""); setStage("idle");
    setReply(INITIAL_DRAFT); setTriage(null); setError(""); setCopied(false);
  };

  const prepare = async () => {
    if (!clientName.trim() || !clientMessage.trim()) {
      setError("Enter the client's name and the message you received first.");
      return;
    }
    setError(""); setTriage(null);
    // No message body, client name, raw identifiers, or personal details reach the backend.
    // Server-side scoring is an advisory check; the user can still review a draft offline.
    try {
      const { data } = await api.post("/sync-ai/freelance/pilot/sydney-action-triage/", {
        events: [{ event_id: "manual-client-reply", kind: "CLIENT_REPLY", needs_reply: true }]
      });
      setTriage(data?.ranked?.[0] || null);
    } catch {
      setError("Piper's backend review is not deployed yet. You can still edit a private draft, but nothing is connected or sent.");
    }
    setReply(INITIAL_DRAFT);
    setStage("review");
    setCopied(false);
  };

  const copyDraft = async () => {
    if (!reply.trim()) { setError("Add your response before copying it."); return; }
    try {
      await navigator.clipboard.writeText(reply);
      setCopied(true); setError("");
    } catch {
      setError("Clipboard access is unavailable. Select and copy the draft manually.");
    }
  };

  return (
    <section className="sw-pipe-card rounded-2xl flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-4" aria-label="Piper freelance client update approval preview">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img src={PIPER_PROFILE.imageUrl} alt="Piper · Freelance Operations Specialist" className="h-12 w-12 shrink-0 rounded-full border sw-pipe-line object-cover object-top" />
          <div>
            <h2 className="text-sm font-semibold">Piper · Freelance Operations</h2>
            <p className="text-[11px] sw-pipe-muted">Reports to Sydney · Chief of Staff</p>
          </div>
        </div>
        <span className="sw-pipe-connection rounded-lg border sw-pipe-line px-2 py-1 text-[11px]">Manual preview · Upwork not connected</span>
      </header>
      <p className="text-xs sw-pipe-muted">Paste a client message to preview Piper’s workflow. Piper reports important updates to Sydney, but live Upwork synchronization and voice playback are not connected yet.</p>
      <form className="flex min-h-0 flex-1 flex-col gap-2" onSubmit={event => { event.preventDefault(); prepare(); }}>
        <label className="text-xs font-semibold" htmlFor="sydney-client-name">Client name</label>
        <input id="sydney-client-name" autoComplete="off" maxLength={80} value={clientName} onChange={event => {setClientName(event.target.value);setStage("idle");}}
          placeholder="e.g., Muhammad" className="sw-pipe-control w-full rounded-xl border px-3 py-2 text-sm" />
        <label className="text-xs font-semibold" htmlFor="sydney-client-message">Message received</label>
        <textarea id="sydney-client-message" value={clientMessage} maxLength={4000} onChange={event => {setClientMessage(event.target.value);setStage("idle");}}
          placeholder="Paste the verified client message here" rows={3} className="sw-pipe-control min-h-0 max-h-28 w-full resize-none rounded-xl border px-3 py-2 text-xs" />
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="sw-pipe-primary rounded-xl px-3 py-2 text-xs font-semibold">Review client update</button>
          <button type="button" onClick={reset} className="sw-pipe-control rounded-xl border px-3 py-2 text-xs">Clear</button>
          <a href="https://www.upwork.com/ab/messages/" target="_blank" rel="noopener noreferrer" className="sw-pipe-control rounded-xl border px-3 py-2 text-xs">Open Upwork <ExternalLink size={12} className="inline" /></a>
        </div>
      </form>
      {error && <p className="text-xs sw-pipe-warning" role="status">{error}</p>}
      <section className="sw-pipe-control rounded-xl border p-3" aria-label="Sydney internal handoff queue">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold">Sydney's internal review queue</h3>
          <button type="button" onClick={refreshHandoffs} className="sw-pipe-control rounded-lg border px-2 py-1 text-xs">Refresh</button>
        </div>
        <p className="mt-1 text-[11px] sw-pipe-muted">Piper's manual handoffs only, not automatically collected Upwork messages. Private message bodies are not stored.</p>
        {handoffStatus && <p className="mt-2 text-xs sw-pipe-accent" role="status">{handoffStatus}</p>}
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {handoffs.length === 0 && <p className="text-xs sw-pipe-muted">No handoffs saved yet.</p>}
          {handoffs.slice(0,4).map(item => <div key={item.id} className="sw-pipe-card rounded-lg border sw-pipe-line p-2">
            <p className="text-xs font-semibold">Piper → Sydney · {item.client_label}</p>
            <p className="text-[11px] sw-pipe-muted">{item.kind.replaceAll("_"," ")} · {item.status.replaceAll("_"," ")}</p>
            <p className="mt-1 text-[11px] sw-pipe-muted">{item.next_action}</p>
            {item.status === "NEEDS_REVIEW" && <div className="mt-2 flex gap-2">
              <button type="button" disabled={handoffBusy} className="sw-pipe-control rounded-md border px-2 py-1 text-xs" onClick={()=>decideHandoff(item,"REVIEWED")}>Mark reviewed</button>
              <button type="button" disabled={handoffBusy} className="sw-pipe-control rounded-md border px-2 py-1 text-xs" onClick={()=>decideHandoff(item,"ARCHIVED")}>Archive</button>
            </div>}
          </div>)}
        </div>
      </section>
      {stage === "review" && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center sw-pipe-overlay p-3" role="presentation" onMouseDown={event => {if(event.target===event.currentTarget)setStage("idle");}}>
          <aside role="dialog" aria-modal="true" aria-label="Piper client response review" className="sw-pipe-modal sw-pipe-line w-full max-w-lg rounded-2xl border p-4 shadow-2xl" style={{maxHeight:"85dvh",overflow:"auto"}}>
            <header className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2"><MessageSquareText size={18}/><strong className="text-sm">Piper's review for Sydney · {clientName.trim()}</strong></div>
              <button type="button" className="sw-pipe-control rounded-lg border p-1" onClick={()=>setStage("idle")} aria-label="Close reply review"><X size={18}/></button>
            </header>
            <p className="mt-2 text-[11px] sw-pipe-muted">User-pasted message · not authenticated Upwork data</p>
            <blockquote className="sw-pipe-control mt-2 whitespace-pre-wrap rounded-xl border px-3 py-2 text-xs">{clientMessage}</blockquote>
            <p className="mt-3 text-xs font-semibold">Would you like me to respond?</p>
            <p className="mt-1 text-xs sw-pipe-muted">This is a starter reply, not an AI-generated interpretation of the message. Edit it to match the client's actual request.</p>
            {triage?.warnings?.length > 0 && <p className="mt-2 text-xs sw-pipe-warning"><ShieldAlert size={13} className="inline"/> {triage.warnings.join(" ")}</p>}
            <label htmlFor="sydney-reply-draft" className="mt-3 block text-xs font-semibold">Editable draft — never auto-sent</label>
            <textarea id="sydney-reply-draft" rows={5} maxLength={6000} value={reply} onChange={event=>{setReply(event.target.value);setCopied(false);}}
              className="sw-pipe-control mt-2 w-full resize-y rounded-xl border px-3 py-2 text-xs"/>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={handoffBusy} onClick={handoffToSydney} className="sw-pipe-control rounded-lg border px-3 py-2 text-xs disabled:opacity-50">Send update to Sydney's queue</button>
              <button type="button" onClick={copyDraft} disabled={!reply.trim()} className="sw-pipe-primary rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50">{copied?"Copied":"Approve text & copy"}</button>
              <a href="https://www.upwork.com/ab/messages/" target="_blank" rel="noopener noreferrer" className="sw-pipe-control rounded-lg border px-3 py-2 text-xs">Paste in Upwork <ExternalLink size={12} className="inline"/></a>
              <button type="button" onClick={()=>setStage("idle")} className="sw-pipe-control rounded-lg border px-3 py-2 text-xs">Later</button>
            </div>
            <p className="mt-3 flex items-start gap-2 text-[11px] sw-pipe-muted"><CheckCircle2 size={15} className="shrink-0"/> The Sydney handoff saves an internal metadata-only record. No Connects spent, Upwork message sent, or contract accepted. Copying is not a send approval.</p>
          </aside>
        </div>
      )}
    </section>
  );
}
