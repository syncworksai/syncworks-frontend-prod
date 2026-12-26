import React, { useEffect, useRef, useState } from "react";
import { coachingSandboxEnabled, readCheckpoint, writeCheckpoint, deleteCheckpoint } from "../../api/coachingCheckpoint";

// Optional text checkpoint only. No voice, model evaluation or chat-history
// mutation. Unmount on owner/conversation change; never cache private content.
export default function SydneyCoachingCheckpoint() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [consent, setConsent] = useState(false);
  const [goal, setGoal] = useState("");
  const [answer, setAnswer] = useState("");
  const [correcting, setCorrecting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const current = useRef(null);
  useEffect(() => () => { current.current?.abort(); current.current = null; }, []);
  if (!coachingSandboxEnabled()) return null;

  async function run(operation, apply) {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setNotice("");
    try {
      const result = await operation(controller.signal);
      if (!controller.signal.aborted && current.current === controller) apply(result);
    } catch (error) {
      if (!controller.signal.aborted && current.current === controller) {
        setNotice(error?.response?.status === 409
          ? "Saved progress changed. Reload before continuing."
          : "Coaching checkpoint unavailable. Your existing Sydney chat is unchanged.");
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        setBusy(false);
      }
    }
  }
  function refresh() {
    return run(readCheckpoint, result => {
      setData(result);
      setAnswer("");
      setCorrecting(false);
      setConfirmDelete(false);
    });
  }
  function close() {
    current.current?.abort();
    current.current = null;
    setOpen(false); setBusy(false); setData(null); setNotice("");
    setConsent(false); setGoal(""); setAnswer(""); setCorrecting(false); setConfirmDelete(false);
  }
  const practice = data?.practice;
  const last = practice?.attempts?.[practice.attempts.length - 1];
  const ref = practice && {practice_id: practice.practice_id, revision: practice.revision};
  function save(payload) {
    return run(signal => writeCheckpoint(payload, signal), result => {
      setData(previous => ({...previous, practice: result.practice}));
      setAnswer(""); setCorrecting(false); setConfirmDelete(false);
    });
  }

  return <section className="sw-ai-brief-story" aria-label="Optional interview coaching checkpoint">
    {!open ? <button type="button" className="sw-ai-review-nav"
      onClick={() => {setOpen(true); void refresh();}}>Interview practice · sandbox</button> :
      <>
        <div className="sw-ai-action-row">
          <strong>Interview practice · sandbox</strong>
          <button type="button" onClick={close}>Return to chat</button>
        </div>
        <small>Text-only checkpoint. Use fictional practice details. Live voice and AI feedback are not connected.</small>
        {busy && <p role="status">Working…</p>}
        {notice && <p role="alert">{notice}</p>}
        <button type="button" disabled={busy} onClick={refresh}>Reload saved progress</button>
        {data && !practice && <>
          <label>Practice goal<input value={goal} maxLength={500} disabled={busy} onChange={e=>setGoal(e.target.value)}/></label>
          <label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/>
            Save this practice goal, answer and future assessments to my sandbox account. I can delete the saved checkpoint.</label>
          <button type="button" disabled={busy || !data.memory_writes_enabled || !consent || !goal.trim()}
            onClick={()=>save({action:"begin", consent:data.consent_version, category:"interview", goal:goal.trim(),
              question:"Describe a fictional example of leading a team through a difficult change."})}>Start saved practice</button>
        </>}
        {practice && <>
          <p><strong>{practice.goal}</strong> · {practice.stage.replaceAll("_"," ")}</p>
          <p>{practice.question}</p>
          {last && <div><small>Latest saved answer</small><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{last.answer}</p>
            {last.assessment ? <p>Saved content assessment: {last.assessment.score}/100</p> : <p>Awaiting evaluation — no score yet.</p>}
            <button type="button" disabled={busy || !data.memory_writes_enabled}
              onClick={()=>{setCorrecting(true);setAnswer(last.answer);}}>Correct latest answer</button></div>}
          {(!last || correcting || (last.assessment && practice.stage !== "complete")) &&
            <><label>{correcting?"Correct your answer":"Your answer"}
              <textarea value={answer} maxLength={4000} rows={3} disabled={busy} onChange={e=>setAnswer(e.target.value)}/></label>
              <button type="button" disabled={busy || !data.memory_writes_enabled || !answer.trim()}
                onClick={()=>save(correcting?{action:"correct",...ref,attempt_id:last.attempt_id,answer:answer.trim()}:
                  {action:"answer",...ref,answer:answer.trim()})}>{correcting?"Save correction":"Save answer"}</button></>}
          {!confirmDelete ? <button type="button" disabled={busy} onClick={()=>setConfirmDelete(true)}>Delete saved practice</button> :
            <div><p>Delete this saved coaching checkpoint and its answers?</p>
              <button type="button" disabled={busy} onClick={()=>run(signal=>deleteCheckpoint(ref,signal),()=>{
                setData(previous=>({...previous,practice:null}));setConsent(false);setGoal("");setAnswer("");setCorrecting(false);setConfirmDelete(false);
              })}>Confirm deletion</button>
              <button type="button" disabled={busy} onClick={()=>setConfirmDelete(false)}>Cancel</button></div>}
        </>}
        {data && !data.memory_writes_enabled && <p>New memory writes are disabled. Existing saved progress can still be reviewed or deleted.</p>}
      </>}
  </section>;
}
