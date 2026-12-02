import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import PiperTaskWorkroom from "../../pages/PiperTaskWorkroom";
import { PIPER_PROFILE } from "../../pages/piperProfile";
import "../../pages/FreelanceUpworkDesk.css";
import "../../pages/FreelanceUpworkPipeline.css";

/** Persistent specialist drawer; the Sync Assistant launcher owns its visibility.
 * Piper is a founder-pilot internal assistant, not authenticated to Upwork.
 */
export default function PiperTaskDock({ open, onClose, theme = "modern" }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/80 p-2 sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label="Piper — Freelance Operations" className="sw-piper-dock sw-upwork-stage sw-upwork-pipeline flex min-h-0 w-full max-w-5xl flex-col gap-2 overflow-hidden rounded-2xl border shadow-2xl" data-upwork-theme={theme} style={{height:"min(82dvh,800px)",maxHeight:"82dvh",padding:"14px"}}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b sw-pipe-line pb-2">
          <div className="flex items-center gap-2">
            <img src={PIPER_PROFILE.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-full border-2 border-white/30 object-cover object-top sm:h-16 sm:w-16"/>
            <div><h2 className="text-sm font-bold">Piper · Freelance Operations</h2><p className="text-[11px] sw-pipe-muted">Available across SyncWorks · Reports to Sydney</p></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Piper" className="sw-pipe-control rounded-lg border p-2"><X size={19}/></button>
        </div>
        <PiperTaskWorkroom compact/>
      </section>
    </div>,
    document.body
  );
}
