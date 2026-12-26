// Shared client lifecycle, independent of provider SDK and employee UI.
// No microphone access at construction. Caller supplies authenticated transport.
// No automatic reconnect: user must explicitly start a new authorized session.
export function createLiveVoiceSession({ connect, onState = () => {}, onTranscript = () => {}, onCorrection = () => {}, onMode = () => {} }) {
  let generation = 0, connection = null, pending = null, disposed = false, cleanupFailed = false, ending = null, mutePending = false;
  let state = { status: "idle", muted: false };
  const publish = (patch) => {
    state = { ...state, ...patch };
    if (!disposed) onState({ ...state });
  };
  async function close(handle) {
    if (handle) await handle.end();
  }
  function end() {
    if (ending) return ending;
    ending = finish().finally(() => { ending = null; });
    return ending;
  }
  async function finish() {
    ++generation;
    pending?.abort();
    const old = connection;
    connection = null;
    if (state.status === "idle" && !old && !pending) return;
    publish({ status: "ending", muted: true });
    try {
      await close(old);
      // Wait for late connection resolution and its teardown before restart.
      if (pending) await pending.done;
      if (cleanupFailed) throw new Error("Transport teardown unconfirmed");
      publish({ status: "idle", muted: false });
    } catch {
      cleanupFailed = true;
      publish({ status: "error", muted: true });
    }
  }
  async function start({ consent = false } = {}) {
    if (disposed || cleanupFailed || ending || consent !== true || pending || state.status !== "idle") return false;
    const id = ++generation;
    const abort = new AbortController();
    let resolveDone;
    const done = new Promise(resolve => { resolveDone = resolve; });
    pending = { abort: () => abort.abort(), done };
    publish({ status: "connecting", muted: false });
    try {
      const handle = await connect({
        signal: abort.signal,
        onTranscript: (entry) => {
          if (!disposed && id === generation && state.status === "connected") onTranscript(entry);
        },
        onCorrection: entry => {
          if (!disposed && id === generation && state.status === "connected") onCorrection(entry);
        },
        onMode: mode => {
          if (!disposed && id === generation && state.status === "connected") onMode(mode);
        },
        onTerminal: outcome => {
          if (!disposed && id === generation && state.status === "connected") {
            if (outcome === "unconfirmed") cleanupFailed = true;
            void end();
          }
        },
      });
      if (disposed || id !== generation || abort.signal.aborted) {
        try { await close(handle); } catch { cleanupFailed = true; }
        return false;
      }
      connection = handle;
      publish({ status: "connected", muted: false });
      return true;
    } catch {
      if (id === generation && !disposed) publish({ status: "error", muted: true });
      return false;
    } finally {
      pending = null;
      resolveDone();
    }
  }
  async function setMuted(value) {
    if (mutePending || state.status !== "connected" || typeof value !== "boolean" || !connection) return false;
    const id = generation, handle = connection;
    mutePending = true;
    try {
      await handle.setMuted(value);
      if (id !== generation || disposed) return false;
      publish({ muted: value });
      return true;
    } catch {
      // A failed mute must not leave a potentially active microphone open.
      if (id === generation) await end();
      return false;
    } finally {
      mutePending = false;
    }
  }
  async function sendText(text) {
    if (state.status !== "connected" || !connection || typeof connection.sendText !== "function" ||
        typeof text !== "string" || !text.trim() || text.length > 4000) return false;
    const id = generation, handle = connection;
    // Switching to typing is explicit and must mute the microphone first.
    if (!state.muted && !await setMuted(true)) return false;
    if (id !== generation || disposed || state.status !== "connected") return false;
    try {
      await handle.sendText(text.trim());
      return id === generation && !disposed;
    } catch {
      if (id === generation) await end();
      return false;
    }
  }
  return {
    start, end, setMuted, sendText,
    getState: () => ({ ...state }),
    dispose: async () => { disposed = true; await end(); },
  };
}
