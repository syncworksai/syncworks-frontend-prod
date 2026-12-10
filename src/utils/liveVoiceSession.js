// Shared client lifecycle, independent of provider SDK and employee UI.
// No microphone access at construction. Caller supplies authenticated transport.
// No automatic reconnect: user must explicitly start a new authorized session.
export function createLiveVoiceSession({ connect, onState = () => {}, onTranscript = () => {} }) {
  let generation = 0, connection = null, pending = null, disposed = false;
  let state = { status: "idle", muted: false };
  const publish = (patch) => {
    state = { ...state, ...patch };
    if (!disposed) onState({ ...state });
  };
  async function close(handle) {
    if (handle) await handle.end();
  }
  async function end() {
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
      publish({ status: "idle", muted: false });
    } catch {
      publish({ status: "error", muted: true });
    }
  }
  async function start({ consent = false } = {}) {
    if (disposed || consent !== true || pending || state.status !== "idle") return false;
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
      });
      if (disposed || id !== generation || abort.signal.aborted) {
        await close(handle);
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
    if (state.status !== "connected" || typeof value !== "boolean" || !connection) return false;
    const id = generation, handle = connection;
    try {
      await handle.setMuted(value);
      if (id !== generation || disposed) return false;
      publish({ muted: value });
      return true;
    } catch {
      // A failed mute must not leave a potentially active microphone open.
      if (id === generation) await end();
      return false;
    }
  }
  return {
    start, end, setMuted,
    getState: () => ({ ...state }),
    dispose: async () => { disposed = true; await end(); },
  };
}
