import React, { useEffect, useRef, useState } from "react";
import api from "../api/client";
import { Bot, CheckCircle2, ClipboardList, ExternalLink, MessageCircle, Send, ShieldAlert, Volume2, VolumeX, Mic, MicOff } from "lucide-react";
import { PIPER_PROFILE } from "./piperProfile";

const TYPES = [
  ["CLIENT_REPLY", "Draft a client reply"], ["PROPOSAL_DRAFT", "Prepare a proposal"],
  ["JOB_RESEARCH", "Research a job"], ["CONTRACT_REVIEW", "Review contract terms"],
  ["DELIVERY_QA", "Check deliverable quality"],
];
const ROOT = "/sync-ai/freelance/pilot/";

export default function PiperTaskWorkroom({ compact = false }) {
  const [tasks, setTasks] = useState([]);
  const [panel, setPanel] = useState("assign");
  const [selected, setSelected] = useState("");
  const [title, setTitle] = useState("");
  const [client, setClient] = useState("");
  const [kind, setKind] = useState("CLIENT_REPLY");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [dialogue, setDialogue] = useState([]);
  const [note, setNote] = useState("");
  const [approvedBrief, setApprovedBrief] = useState("");
  const [briefLoaded, setBriefLoaded] = useState(false);
  const [briefStatus, setBriefStatus] = useState("");
  const [briefSaving, setBriefSaving] = useState(false);
  const [savedBrief, setSavedBrief] = useState("");
  const [briefEditorOpen, setBriefEditorOpen] = useState(false);
  const selectedRef = useRef("");
  const briefEditRevision = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const audioRef = useRef(null);
  const audioUrlRef = useRef("");
  const playbackRun = useRef(0);
  const recognizerRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [micNotice, setMicNotice] = useState("");
  const [voiceNotice, setVoiceNotice] = useState("");
  const browserSpeechAvailable = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const stopVoice = () => {
    playbackRun.current += 1;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = ""; audioRef.current = null; }
    if (audioUrlRef.current) { URL.revokeObjectURL(audioUrlRef.current); audioUrlRef.current = ""; }
    if (browserSpeechAvailable) window.speechSynthesis.cancel();
    setSpeaking(false); setAudioLoading(false);
  };
  useEffect(() => () => {
    playbackRun.current += 1;
    if (audioRef.current) audioRef.current.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (browserSpeechAvailable) window.speechSynthesis.cancel();
  }, []);
  const browserFallback = (text, detail) => {
    if (!browserSpeechAvailable) { setVoiceNotice(detail + " No browser voice is available."); return; }
    const spoken = new window.SpeechSynthesisUtterance(text);
    spoken.rate = 0.91;
    spoken.onend = () => setSpeaking(false);
    spoken.onerror = () => {setSpeaking(false);setVoiceNotice("Browser speech failed. Check device audio settings.");};
    setVoiceNotice(detail + " Playing browser fallback, not Piper's ElevenLabs voice.");
    setSpeaking(true);
    window.speechSynthesis.speak(spoken);
  };
  const speakPreview = async (text) => {
    if (speaking || audioLoading) {stopVoice();return;}
    stopVoice();
    const myRun = playbackRun.current;
    const spokenText = text.trim().slice(0,300);
    setVoiceNotice("Preparing Piper's ElevenLabs voice…");
    setAudioLoading(true);
    try {
      const response = await api.post("/sync-ai/voice/synthesize/", {
        role: "founder_piper", text: spokenText,
      }, { responseType: "blob", timeout: 90000 });
      if (myRun !== playbackRun.current) return;
      if (!response.data?.size || !response.data.type?.startsWith("audio/")) throw new Error("No playable audio");
      const url = URL.createObjectURL(response.data);
      audioUrlRef.current = url;
      const player = new Audio(url);
      audioRef.current = player;
      player.onended = () => { if(myRun===playbackRun.current) stopVoice(); };
      player.onerror = () => { if(myRun===playbackRun.current){stopVoice();setVoiceNotice("The audio was returned but could not be played.");} };
      await player.play();
      if(myRun===playbackRun.current){setSpeaking(true);setVoiceNotice("Playing Piper's selected ElevenLabs voice.");}
    } catch (error) {
      if (myRun !== playbackRun.current) return;
      stopVoice();
      const status = error?.response?.status;
      if(status === 503 || status === 502 || !status) {
        browserFallback(spokenText, "ElevenLabs voice is unavailable.");
      } else {
        setVoiceNotice("Piper voice request failed (HTTP " + status + "). No fallback was started.");
      }
    } finally {
      if(myRun===playbackRun.current) setAudioLoading(false);
    }
  };
  useEffect(() => () => { if(recognizerRef.current) recognizerRef.current.stop(); }, []);
  const toggleMicrophone = () => {
    if(listening){recognizerRef.current?.stop();setListening(false);return;}
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!Recognition){setMicNotice("Speech input is unavailable in this browser. Type your request instead.");return;}
    const recognizer = new Recognition();
    recognizerRef.current = recognizer;
    recognizer.lang = "en-US";
    recognizer.interimResults = false;
    recognizer.continuous = false;
    recognizer.onresult = event => {
      const spoken = Array.from(event.results).map(x=>x[0]?.transcript || "").join(" ").trim();
      if(spoken) setQuestion(previous => [previous, spoken].filter(Boolean).join(" ").slice(0,1600));
      setMicNotice("Dictation added to the message box. Review it before sending.");
    };
    recognizer.onerror = event => {setMicNotice("Microphone error ("+event.error+"). Try typing instead.");setListening(false);};
    recognizer.onend = () => setListening(false);
    try{recognizer.start();setListening(true);setMicNotice("Listening now. Your words will not be sent automatically.");}
    catch{setListening(false);setMicNotice("Could not start microphone. Check browser permissions.");}
  };
  const active = tasks.find(t => t.id === selected) || null;
  useEffect(() => {
    selectedRef.current = selected;
    briefEditRevision.current += 1;
    let cancelled = false;
    setApprovedBrief(""); setSavedBrief(""); setBriefLoaded(false); setBriefStatus(""); setBriefEditorOpen(false);
    if (!selected) return () => { cancelled = true; };
    api.get(ROOT + "piper-tasks/" + selected + "/approved-brief/")
      .then(({ data }) => { if (!cancelled) { setApprovedBrief(data.brief || ""); setSavedBrief(data.brief || ""); setBriefLoaded(true); } })
      .catch(() => { if (!cancelled) { setBriefLoaded(false); setBriefStatus("Approved task memory is not available on the backend yet."); } });
    return () => { cancelled = true; };
  }, [selected]);
  const saveApprovedBrief = async () => {
    if (!selected || !briefLoaded || briefSaving || approvedBrief === savedBrief) return;
    const savingTaskId = selected;
    const savingRevision = briefEditRevision.current;
    setBriefSaving(true); setBriefStatus("");
    try {
      const { data } = await api.put(ROOT + "piper-tasks/" + savingTaskId + "/approved-brief/", { brief: approvedBrief });
      if (selectedRef.current === savingTaskId) {
        // Do not overwrite edits made while the save request was in flight.
        if (savingRevision === briefEditRevision.current) setApprovedBrief(data.brief || "");
        setSavedBrief(data.brief || "");
        setBriefStatus(savingRevision === briefEditRevision.current
          ? "Approved task brief saved. Piper can use it next time you talk about this task."
          : "Previous version saved. You still have unsaved changes.");
      }
    } catch (e) { if (selectedRef.current === savingTaskId) setBriefStatus(e.response?.data?.detail || "Could not save the approved task brief."); }
    finally { setBriefSaving(false); }
  };


  const clearApprovedBrief = () => {
    if (!briefLoaded || briefSaving) return;
    // Only changes the editor. Persisting the clear still requires an explicit save.
    briefEditRevision.current += 1;
    setApprovedBrief("");
    setBriefStatus("Context cleared in editor. Select Save approved context to apply.");
  };

  const load = async () => {
    try {
      const { data } = await api.get(ROOT + "piper-tasks/");
      setTasks(data.tasks || []);
      setSelected(current => current || data.tasks?.[0]?.id || "");
    } catch { setError("Piper's task workroom is not deployed or access is unavailable."); }
  };
  useEffect(() => { load(); }, []);
  const create = async (e) => {
    e.preventDefault(); if (!title.trim() || !client.trim()) return;
    setBusy(true); setError("");
    try {
      const { data } = await api.post(ROOT + "piper-tasks/", {
        title: title.trim(), client_label: client.trim(), kind,
      });
      setTasks(old => [data.task, ...old]); setSelected(data.task.id); setPanel("talk");
      setTitle(""); setClient(""); setAnswer(""); setDialogue([]); setStatus("Internal task created. No external work has been executed.");
    } catch (e) {setError(e.response?.data?.detail || "Could not create task.");}
    finally {setBusy(false);}
  };
  const changeStatus = async (next) => {
    if (!active) return;
    setBusy(true); setError("");
    try {
      const { data } = await api.post(ROOT + "piper-tasks/" + active.id + "/", {
        status: next, ...(next === "COMPLETED" ? { note: note.trim() } : {}),
      });
      setTasks(data.tasks || []);
      setStatus(next === "COMPLETED"
        ? "Owner-confirmed completion recorded and reported to Sydney's internal review queue."
        : "Internal task updated; no external action taken.");
      setNote("");
    } catch (e) {setError(e.response?.data?.detail || "Could not update task.");}
    finally {setBusy(false);}
  };
  const ask = async (e) => {
    e.preventDefault(); if (!active || !question.trim()) return;
    setBusy(true); setError("");
    const asked = question.trim();
    try {
      const { data } = await api.post(ROOT + "piper-task-ask/", { task_id: active.id, message: asked, history: dialogue.slice(-6).map(turn=>({role:turn.role,text:turn.text.slice(0,350)})) });
      setAnswer(data.message || "No answer returned.");
      setDialogue(old=>[...old.slice(-6),{role:"user",text:asked},{role:"assistant",text:data.message || "No answer returned."}]);
      setQuestion("");
      setStatus("Piper prepared internal guidance only. No action was performed.");
    } catch (e) {setError(e.response?.data?.detail || "Piper's AI assistance is unavailable or disabled.");}
    finally {setBusy(false);}
  };

  return <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" aria-label="Piper task workroom">
    {!compact && <header className="sw-pipe-card rounded-2xl p-2 flex items-center gap-3">
      <img src={PIPER_PROFILE.imageUrl} alt="Piper" className="h-14 w-14 shrink-0 rounded-full border sw-pipe-line object-cover object-top"/>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold">Talk to Piper · Freelance Operations</h2>
        <p className="text-[11px] sw-pipe-muted">Works on internal tasks · Reports completion to Sydney for review</p>
        <p className="text-[11px] sw-pipe-warning">Founder pilot · Not connected to Upwork · AI chat may be disabled</p>
      </div>
      <button type="button" className="sw-pipe-control rounded-lg border px-3 py-2 text-xs" onClick={load}>Refresh</button>
    </header>}
    <div role="tablist" aria-label="Piper workroom views" className="flex shrink-0 gap-2">
      <button type="button" role="tab" aria-selected={panel==="assign"} onClick={()=>setPanel("assign")} className={"sw-pipe-control rounded-lg border px-3 py-2 text-xs "+(panel==="assign"?"font-bold sw-pipe-active-border":"")}>Tasks & progress</button>
      <button type="button" role="tab" aria-selected={panel==="talk"} onClick={()=>setPanel("talk")} className={"sw-pipe-control rounded-lg border px-3 py-2 text-xs "+(panel==="talk"?"font-bold sw-pipe-active-border":"")}>Ask Piper</button>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
      {panel==="assign" && <form onSubmit={create} className="sw-pipe-card rounded-xl p-3 flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        <h3 className="text-xs font-semibold"><ClipboardList size={14} className="inline"/> Assign Piper a task</h3>
        <label htmlFor="piper-task-kind" className="text-xs">Task type</label>
        <select id="piper-task-kind" value={kind} onChange={e=>setKind(e.target.value)} className="sw-pipe-control rounded-lg border px-2 py-2 text-xs">
          {TYPES.map(([id,label])=><option value={id} key={id}>{label}</option>)}
        </select>
        <input aria-label="Client name" className="sw-pipe-control rounded-lg border px-2 py-2 text-xs" maxLength={80} placeholder="Client name" value={client} onChange={e=>setClient(e.target.value)}/>
        <input aria-label="Task title" className="sw-pipe-control rounded-lg border px-2 py-2 text-xs" maxLength={160} placeholder="What should Piper work on?" value={title} onChange={e=>setTitle(e.target.value)}/>
        <button disabled={busy || !client.trim() || !title.trim()} type="submit" className="sw-pipe-primary rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50">Create internal task</button>
        <label className="mt-2 text-xs font-semibold" htmlFor="piper-task-selector">Your tasks</label>
        <select id="piper-task-selector" className="sw-pipe-control rounded-lg border px-2 py-2 text-xs" value={selected} onChange={e=>{setSelected(e.target.value);setAnswer("");setDialogue([]);setNote("");}}>
          <option value="">Select a task</option>
          {tasks.slice(0,50).map(t=><option key={t.id} value={t.id}>{t.title} — {t.status}</option>)}
        </select>
        {active && <div className="sw-pipe-control min-h-0 overflow-y-auto rounded-lg border p-2">
          <button type="button" aria-expanded={briefEditorOpen} aria-controls="piper-memory-editor" onClick={()=>setBriefEditorOpen(open=>!open)} className="sw-pipe-control mb-2 rounded-lg border px-3 py-1 text-xs">Saved task context {!briefLoaded ? "• Unavailable" : approvedBrief !== savedBrief ? "• Unsaved changes" : approvedBrief ? "• Added" : "• Empty"} · {briefEditorOpen ? "Hide" : "Edit"}</button>
          {briefEditorOpen && <div id="piper-memory-editor" className="mb-2 rounded-lg border sw-pipe-line p-2">
            <label htmlFor="piper-approved-brief" className="block text-xs font-semibold">Owner-approved context</label>
            <p className="text-[11px] sw-pipe-muted">Only save information Piper may use again. Never include passwords or client secrets. Clearing stops future use; prior audit entries remain.</p>
            <textarea id="piper-approved-brief" rows={2} maxLength={1000} value={approvedBrief} onChange={e=>{briefEditRevision.current += 1;setApprovedBrief(e.target.value);}} disabled={!briefLoaded || briefSaving} className="sw-pipe-control mt-1 w-full resize-none rounded-lg border px-2 py-2 text-xs" placeholder={briefLoaded?"Write a short task brief...":"Task memory is not enabled yet."}/>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={saveApprovedBrief} disabled={!briefLoaded || briefSaving || approvedBrief === savedBrief} className="sw-pipe-control rounded-lg border px-3 py-1 text-xs disabled:opacity-50">{briefSaving?"Saving...":"Save approved context"}</button>
              <button type="button" onClick={clearApprovedBrief} disabled={!briefLoaded || briefSaving || !approvedBrief} className="sw-pipe-control rounded-lg border px-3 py-1 text-xs disabled:opacity-50">Clear editor</button>
            </div>
            {briefLoaded && approvedBrief !== savedBrief && <p role="status" className="text-[11px] sw-pipe-warning">Unsaved changes: saving updates Piper’s future task context. Switching tasks discards unsaved edits.</p>}
          </div>}
          {briefStatus && <p role="status" className="text-[11px] sw-pipe-muted">{briefStatus}</p>}
          <p className="text-xs font-semibold">{active.title}</p>
          <p className="text-[11px] sw-pipe-muted">{active.client_label} · {active.status.replaceAll("_"," ")} · {active.assigned_to}</p>
          {active.status !== "COMPLETED" && active.status !== "CANCELLED" && <>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={()=>changeStatus("IN_PROGRESS")} className="sw-pipe-control rounded-lg border px-2 py-1 text-xs">Working</button>
              <button type="button" disabled={busy} onClick={()=>changeStatus("AWAITING_APPROVAL")} className="sw-pipe-control rounded-lg border px-2 py-1 text-xs">Needs approval</button>
            </div>
            <label className="mt-2 block text-xs" htmlFor="piper-complete-note">Completion evidence (owner-confirmed)</label>
            <textarea id="piper-complete-note" rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)} className="sw-pipe-control mt-1 w-full resize-none rounded-lg border px-2 py-2 text-xs" placeholder="What was actually finished?"/>
            <button type="button" disabled={busy || note.trim().length<12} onClick={()=>changeStatus("COMPLETED")} className="sw-pipe-primary mt-1 rounded-lg px-3 py-2 text-xs disabled:opacity-50"><CheckCircle2 size={13} className="inline"/> Confirm completed and report to Sydney</button>
          </>}
        </div>}
      </form>}
      {panel==="talk" && <form onSubmit={ask} className="sw-pipe-card rounded-xl p-3 flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        <h3 className="text-xs font-semibold"><MessageCircle size={14} className="inline"/> Speak with Piper about this task</h3>
        <p className="text-[11px] sw-pipe-muted">Piper uses her selected ElevenLabs voice when the server is configured. Task-specific AI is controlled separately to protect the pilot budget.</p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={()=>speaking||audioLoading?stopVoice():speakPreview("Hello, I'm Piper, your Freelance Operations specialist. I help organize tasks, prepare work for review, and report completed internal tasks to Sydney. My live Upwork access is not enabled yet.")} className="sw-pipe-control rounded-lg border px-3 py-2 text-xs disabled:opacity-50">
            {speaking?<VolumeX size={14} className="inline"/>:<Volume2 size={14} className="inline"/>} {audioLoading?"Cancel loading":speaking?"Stop voice":"Hear Piper introduction"}
          </button>
          {answer && <button type="button" onClick={()=>speakPreview(answer)} className="sw-pipe-control rounded-lg border px-3 py-2 text-xs"><Volume2 size={14} className="inline"/> Read answer aloud</button>}
        </div>
        {voiceNotice && <p role="status" className="text-[11px] sw-pipe-muted">{voiceNotice}</p>}
        <button type="button" onClick={toggleMicrophone} className="sw-pipe-control self-start rounded-lg border px-3 py-2 text-xs">
          {listening?<MicOff size={14} className="inline"/>:<Mic size={14} className="inline"/>} {listening?"Stop listening":"Push to talk"}
        </button>
        {micNotice && <p role="status" className="text-[11px] sw-pipe-muted">{micNotice}</p>}
        <textarea rows={4} maxLength={1600} aria-label="Message Piper" value={question} onChange={e=>setQuestion(e.target.value)} placeholder={active?"What can you prepare for this task?":"Create and select a task to get started."} disabled={!active} className="sw-pipe-control w-full resize-none rounded-lg border px-3 py-2 text-xs"/>
        <button disabled={busy || !active || !question.trim()} type="submit" className="sw-pipe-primary rounded-lg px-3 py-2 text-xs disabled:opacity-50"><Send size={13} className="inline"/> Ask Piper</button>
        <p className="text-[11px] sw-pipe-muted">AI assistance may be unavailable until the founder pilot feature flag is enabled. Messages are not sent to Upwork.</p>
        {dialogue.length>0 && <div className="sw-pipe-control min-h-0 flex-1 overflow-y-auto rounded-lg border p-3 text-xs" aria-label="Piper conversation history" aria-live="polite">
          {dialogue.map((turn,index)=><div key={index} className={"mb-2 rounded-lg border px-3 py-2 whitespace-pre-wrap "+(turn.role==="assistant"?"sw-pipe-line":"border-transparent")}>
            <strong>{turn.role==="assistant"?"Piper":"You"}</strong>
            <p className="mt-1">{turn.text}</p>
            {turn.role==="assistant" && <button type="button" onClick={()=>speakPreview(turn.text)} className="sw-pipe-control mt-2 rounded-lg border px-2 py-1 text-xs"><Volume2 size={13} className="inline"/> Listen</button>}
          </div>)}
        </div>}
        <a href="https://www.upwork.com/ab/messages/" target="_blank" rel="noopener noreferrer" className="sw-pipe-control self-start rounded-lg border px-3 py-2 text-xs">Open Upwork <ExternalLink size={13} className="inline"/></a>
        <p className="mt-auto text-[11px] sw-pipe-muted"><ShieldAlert size={13} className="inline"/> Piper cannot send proposals or messages or verify delivery until authorized integration exists. Complete status is always owner-confirmed.</p>
      </form>}
    </div>
    {(error || status) && <p role="status" className={"rounded-xl px-3 py-2 text-xs border sw-pipe-line " + (error?"sw-pipe-warning":"sw-pipe-accent")}>{error || status}</p>}
  </section>;
}
