// src/components/customer-health/healthCoachVoice.js
import {
  createHealthCoachSpeech,
  getHealthVoiceOptions,
} from "../../api/customerHealth";

const VOICE_PREFERENCE_KEY = "sw_health_voice_preferences_v1";

const DEFAULT_VOICE_PREFERENCES = {
  provider: "elevenlabs",
  voiceKey: "sync_fitness_coach",
  energy: "high_energy",
  browserFallback: true,
  browserVoicePreference: "australian female",
};

const AUSTRALIAN_HINTS = ["en-au", "australia", "australian", "karen", "lee", "matilda"];
const FEMALE_HINTS = ["female", "woman", "samantha", "victoria", "zira", "karen", "moira", "susan", "aria", "jenny", "siri female"];
const MALE_HINTS = ["male", "man", "david", "mark", "alex", "fred", "daniel", "jorge", "lee", "tom", "siri male"];

let activeAudio = null;
let activeAudioUrl = "";
let activeVoiceRequest = null;
let voiceOptionsPromise = null;
let lastReplayBlob = null;
let lastReplayText = "";

const SILENT_AUDIO_DATA_URL = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

const ELEVENLABS_EVENT_ALIASES = {
  preworkout_briefing: "workout_welcome",
  warmup_complete: "exercise_intro",
  set_start: "set_countdown",
  rest_start: "rest_started",
  rest_cue: "rest_halfway",
  exercise_added: "exercise_swap",
  pain_warning: "pain_response",
  safety_warning: "form_warning",
  workout_debrief: "workout_completed",
  trainer_detail: "exercise_intro",
  movement_setup: "exercise_intro",
  muscle_focus: "exercise_intro",
  form_correction: "form_warning",
  effort_coaching: "mid_set_encouragement",
  workout_rationale: "exercise_intro",
  mid_set_motivation: "mid_set_encouragement",
  mid_set_cue: "mid_set_encouragement",
  exercise_complete: "set_completed",
  progression_feedback: "hold_weight",
  workout_transition: "exercise_intro",
  finish_workout: "workout_completed",
  pr_celebration: "set_completed",
  coach_message: "voice_preview",
  health_home_sync_reply: "voice_preview",
  health_home_sync_replay: "voice_preview",
};

function normalizeElevenLabsEventType(eventType) {
  const key = String(eventType || "voice_preview").trim().toLowerCase();
  const allowed = new Set(["voice_preview","daily_plan_summary","workout_welcome","exercise_intro","set_countdown","mid_set_encouragement","final_reps","set_completed","rest_started","rest_halfway","rest_ending","increase_weight","hold_weight","decrease_weight","form_warning","fatigue_response","pain_response","exercise_swap","workout_completed","recovery_day"]);
  const normalized=ELEVENLABS_EVENT_ALIASES[key] || key;
  return allowed.has(normalized)?normalized:"voice_preview";
}

function requestMusicFriendlyAudioSession() {
  try {
    if (typeof navigator !== "undefined" && navigator.audioSession && "type" in navigator.audioSession) {
      // "ambient" is the music-friendly Web Audio Session mode: coach cues may
      // mix with an existing music session instead of claiming exclusive audio.
      navigator.audioSession.type = "playback";
    }
  } catch {
    // Audio Session is progressive enhancement; playback still works without it.
  }
}

function getSynth() {
  if (typeof window === "undefined") return null;
  if (!("speechSynthesis" in window)) return null;
  return window.speechSynthesis;
}

function readStoredPreferences() {
  if (typeof window === "undefined") return DEFAULT_VOICE_PREFERENCES;
  try {
    const saved = JSON.parse(window.localStorage.getItem(VOICE_PREFERENCE_KEY) || "{}");
    return { ...DEFAULT_VOICE_PREFERENCES, ...(saved && typeof saved === "object" ? saved : {}) };
  } catch {
    return DEFAULT_VOICE_PREFERENCES;
  }
}

export function getHealthVoicePreferences() { return readStoredPreferences(); }

export function saveHealthVoicePreferences(next = {}) {
  const preferences = { ...readStoredPreferences(), ...(next && typeof next === "object" ? next : {}) };
  if (typeof window !== "undefined") window.localStorage.setItem(VOICE_PREFERENCE_KEY, JSON.stringify(preferences));
  return preferences;
}

export async function loadHealthVoiceOptions({ force = false } = {}) {
  if (!force && voiceOptionsPromise) return voiceOptionsPromise;
  voiceOptionsPromise = getHealthVoiceOptions().catch((error) => { voiceOptionsPromise = null; throw error; });
  return voiceOptionsPromise;
}

export function canUseSpeechSynthesis() { return !!getSynth(); }

function releaseActiveAudio() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.removeAttribute("src");
    activeAudio.load();
    activeAudio = null;
  }
  if (activeAudioUrl && typeof URL !== "undefined") {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = "";
  }
}

function primeCoachAudioPlayback(volume = 1) {
  if (typeof Audio === "undefined") return null;
  requestMusicFriendlyAudioSession();
  releaseActiveAudio();
  const audio = new Audio();
  audio.preload = "auto";
  audio.playsInline = true;
  audio.volume = Math.max(0, Math.min(1, Number(volume) || 1));
  audio.src = SILENT_AUDIO_DATA_URL;
  activeAudio = audio;
  const unlockPromise = audio.play();
  if (unlockPromise && typeof unlockPromise.catch === "function") unlockPromise.catch(() => {});
  return audio;
}

function notifyAudioState(state) { if(typeof window!=="undefined") window.dispatchEvent(new CustomEvent("syncfit:audio-state",{detail:state})); }
export function stopCoachVoice() {
  notifyAudioState("idle");
  if (activeVoiceRequest) {
    activeVoiceRequest.abort();
    activeVoiceRequest = null;
  }
  releaseActiveAudio();
  const synth = getSynth();
  if (synth) synth.cancel();
}

export function getAvailableCoachVoices() {
  const synth = getSynth();
  if (!synth) return [];
  return synth.getVoices() || [];
}

function normalize(text) { return String(text || "").trim().toLowerCase(); }

function scoreVoice(voice, preference = "auto") {
  const haystack = `${voice?.name || ""} ${voice?.lang || ""}`.toLowerCase();
  let score = 0;
  if (haystack.includes("en-us")) score += 8;
  if (haystack.includes("en-au")) score += 12;
  if (haystack.includes("en-gb")) score += 5;
  if (haystack.includes("english")) score += 4;
  if (voice?.localService) score += 2;
  const wantsAustralian = preference.includes("australian");
  const wantsFemale = preference.includes("female");
  const wantsMale = preference.includes("male");
  if (wantsAustralian) {
    if (AUSTRALIAN_HINTS.some((hint) => haystack.includes(hint))) score += 30;
    if (!haystack.includes("en-au")) score -= 4;
  }
  if (wantsFemale) {
    if (FEMALE_HINTS.some((hint) => haystack.includes(hint))) score += 20;
    if (MALE_HINTS.some((hint) => haystack.includes(hint))) score -= 8;
  }
  if (wantsMale) {
    if (MALE_HINTS.some((hint) => haystack.includes(hint))) score += 20;
    if (FEMALE_HINTS.some((hint) => haystack.includes(hint))) score -= 8;
  }
  return score;
}

export function pickCoachVoice(preference = "auto") {
  const voices = getAvailableCoachVoices();
  if (!voices.length) return null;
  const wanted = normalize(preference || "auto");
  if (wanted === "auto") {
    return voices.find((voice) => String(voice?.lang || "").toLowerCase().includes("en-au")) ||
      voices.find((voice) => String(voice?.lang || "").toLowerCase().includes("en")) || voices[0];
  }
  return [...voices].sort((a, b) => scoreVoice(b, wanted) - scoreVoice(a, wanted))[0] || voices[0];
}

function speakWithBrowser({ text, voicePreference = "auto", rate = 1, pitch = 1, volume = 1, cancelFirst = true }) {
  const synth = getSynth();
  const cleanText = String(text || "").trim();
  if (!synth || !cleanText) return false;
  try {
    requestMusicFriendlyAudioSession();
    if (cancelFirst) synth.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const selectedVoice = pickCoachVoice(voicePreference);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;
    synth.speak(utterance);
    return true;
  } catch (error) {
    console.error("Browser coach voice error:", error);
    return false;
  }
}

// Keep live voice cues under the server's default 600-character ceiling.
// The complete answer stays visible in chat. Replay uses the same spoken excerpt.
function spokenCoachExcerpt(value) {
  const clean=String(value||"").replace(/\*\*/g,"").replace(/\s+/g," ").trim();
  if(clean.length<=500)return clean;
  const prefix=clean.slice(0,460);
  const boundary=Math.max(prefix.lastIndexOf(". "),prefix.lastIndexOf("! "),prefix.lastIndexOf("? "));
  const end=boundary>100?boundary+1:prefix.lastIndexOf(" ");
  return prefix.slice(0,end>0?end:460).trim().replace(/[,;:]$/,".")+" The rest is in your chat.";
}

function notifyVoiceFailure(error) {
  const status=error?.response?.status;
  const code=error?.coachCode;
  const reason=code|| (error?.name==="NotAllowedError"?"playback_blocked":status?"http_"+status:error?.name==="CanceledError"||error?.name==="AbortError"?"request_timeout":"playback_failed");
  if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent("syncfit:audio-diagnostic",{detail:reason}));
  notifyAudioState("error");
}

async function playElevenLabsSpeech({ text, eventType, energy, voiceKey, volume, cancelFirst }) {
  if (cancelFirst) stopCoachVoice();
  requestMusicFriendlyAudioSession();
  const playbackAudio = primeCoachAudioPlayback(volume);
  const request = new AbortController();
  activeVoiceRequest = request;
  notifyAudioState("loading");
  try {
    const timeout = setTimeout(() => request.abort(), 25000);
    const result = await createHealthCoachSpeech({
      text: spokenCoachExcerpt(text),
      eventType: normalizeElevenLabsEventType(eventType),
      energy: energy === "controlled" ? "balanced" : energy,
      voiceKey,
      signal: request.signal,
    }).finally(() => clearTimeout(timeout));
    if (activeVoiceRequest !== request || request.signal.aborted) return false;
    if (activeAudioUrl && typeof URL !== "undefined") {
      URL.revokeObjectURL(activeAudioUrl);
      activeAudioUrl = "";
    }
    if (!result.blob?.size || !String(result.contentType||result.blob.type||"").startsWith("audio/")) throw new Error("Invalid coach audio response");
    lastReplayBlob = result.blob;
    lastReplayText = text;
    activeAudioUrl = URL.createObjectURL(result.blob);
    const audio = playbackAudio || new Audio();
    activeAudio = audio;
    audio.pause();
    audio.src = activeAudioUrl;
    audio.preload = "auto";
    audio.playsInline = true;
    audio.volume = Math.max(0, Math.min(1, Number(volume) || 1));
    audio.addEventListener("ended", () => { if(activeAudio===audio){releaseActiveAudio();notifyAudioState("idle");} }, { once: true });
    audio.addEventListener("error", () => { if(activeAudio===audio)notifyAudioState("error"); }, { once: true });
    audio.load();
    requestMusicFriendlyAudioSession();
    await audio.play();
    if(activeVoiceRequest !== request) return false;
    activeVoiceRequest = null;
    notifyAudioState("playing");
    return true;
  } catch (error) {
    if(activeVoiceRequest !== request) return false;
    activeVoiceRequest = null;
    notifyAudioState("idle");
    if (error?.name === "CanceledError" || error?.name === "AbortError") { releaseActiveAudio(); notifyVoiceFailure(error); return false; }
    releaseActiveAudio();
    throw error;
  }
}

export function speakCoachText({
  text,
  audioMode = "essential",
  voicePreference = "auto",
  rate = 1,
  pitch = 1,
  volume = 1,
  cancelFirst = true,
  eventType = "voice_preview",
  provider,
  voiceKey,
  energy,
  browserFallback,
}) {
  const cleanText = String(text || "").trim();
  if (!cleanText || audioMode === "off") return false;
  requestMusicFriendlyAudioSession();
  const preferences = getHealthVoicePreferences();
  const selectedProvider = provider || preferences.provider;
  const selectedVoiceKey = voiceKey || preferences.voiceKey;
  const selectedEnergy = energy || preferences.energy;
  const allowBrowserFallback = browserFallback ?? preferences.browserFallback;
  const fallbackVoicePreference = voicePreference === "auto" ? preferences.browserVoicePreference || "australian female" : voicePreference;
  if (selectedProvider !== "elevenlabs") {
    return speakWithBrowser({ text: cleanText, voicePreference: fallbackVoicePreference, rate, pitch, volume, cancelFirst });
  }
  playElevenLabsSpeech({ text: cleanText, eventType, energy: selectedEnergy, voiceKey: selectedVoiceKey, volume, cancelFirst }).catch((error) => {
    console.warn(
      allowBrowserFallback
        ? "ElevenLabs coach voice unavailable; using Australian female browser fallback."
        : "ElevenLabs personal trainer voice unavailable; browser fallback is disabled for Trainer Mode.",
      error
    );
    notifyVoiceFailure(error);
    if (allowBrowserFallback) {
      speakWithBrowser({ text: cleanText, voicePreference: fallbackVoicePreference, rate, pitch, volume, cancelFirst: false });
    }
  });
  return true;
}

export function previewHealthCoachVoice({ energy = "high_energy", voiceKey = "sync_fitness_coach" } = {}) {
  return speakCoachText({
    text: "There it is. Stay controlled, keep your form strong, and finish this set with confidence.",
    eventType: "voice_preview",
    energy,
    voiceKey,
    voicePreference: "australian female",
    cancelFirst: true,
  });
}

export function buildExerciseIntroSpeech(knowledge = {}) {
  const name = knowledge?.name || "Exercise";
  const shortCue = knowledge?.short_cue || "";
  const feelCue = knowledge?.feel_cue || "";
  const warning = knowledge?.correction_cue || knowledge?.coach_warning || "";
  return [name, shortCue, feelCue, warning].filter(Boolean).join(". ");
}

export function replayLatestCoachAudio(text) {
  if (!lastReplayBlob || text !== lastReplayText || typeof Audio === "undefined") return false;
  stopCoachVoice();
  requestMusicFriendlyAudioSession();
  activeAudioUrl = URL.createObjectURL(lastReplayBlob);
  const audio = new Audio(activeAudioUrl);
  activeAudio = audio;
  audio.playsInline = true;
  audio.addEventListener("ended",()=>{if(activeAudio===audio){releaseActiveAudio();notifyAudioState("idle");}},{once:true});
  audio.addEventListener("error",()=>{if(activeAudio===audio)notifyAudioState("error");},{once:true});
  audio.play().then(()=>{if(activeAudio===audio)notifyAudioState("playing");}).catch(error=>{if(activeAudio===audio)notifyVoiceFailure(error);});
  return true;
}
