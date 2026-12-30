// Browser SDK boundary. No SDK import, mic activation, storage or network at
// module load. The caller must supply a sandbox-authenticated credential broker.
// One lease per JS runtime; the backend must enforce cross-tab/account limits.
let lease = null;

export function createElevenLabsTransport({ Conversation, requestCredential }) {
  if (typeof Conversation?.startSession !== "function" || typeof requestCredential !== "function") {
    throw new Error("Voice transport unavailable.");
  }

  return async function connect({ signal, onTranscript = () => {}, onMode = () => {},
                                  onCorrection = () => {}, onTerminal = () => {} }) {
    if (!signal || signal.aborted || lease) throw new Error("Voice connection unavailable.");
    const owner = {};
    lease = owner;
    let handle = null, ready = false, stopped = false, invoked = false, closing = null;
    const release = () => { if (lease === owner) lease = null; };
    const active = () => ready && !stopped && !signal.aborted && lease === owner;
    const end = () => {
      stopped = true;
      if (closing) return closing;
      if (!handle) return Promise.resolve(); // pending SDK start must still settle
      closing = (async () => {
        try {
          await handle.endSession();
          release();
        } catch {
          // Unknown mic/room state: quarantine this runtime; do not retry.
          throw new Error("Voice teardown unconfirmed.");
        } finally {
          signal.removeEventListener("abort", abort);
        }
      })();
      return closing;
    };
    const abort = () => { void end().catch(() => {}); };
    const terminate = () => {
      if (stopped) return;
      stopped = true;
      if (ready) {
        void end().then(() => onTerminal("ended"), () => onTerminal("unconfirmed")).catch(() => {});
      }
    };
    signal.addEventListener("abort", abort, {once: true});
    try {
      const credential = await requestCredential({signal});
      if (signal.aborted || stopped) throw new Error("Voice start cancelled.");
      if (typeof credential?.token !== "string" || !credential.token.trim() ||
          typeof credential?.conversation_id !== "string" ||
          !/^conv_[A-Za-z0-9_-]{1,120}$/.test(credential.conversation_id)) {
        throw new Error("Invalid voice credential.");
      }
      invoked = true;
      handle = await Conversation.startSession({
        conversationToken: credential.token,
        connectionType: "webrtc",
        onMessage: event => {
          if (active() && typeof event?.message === "string") {
            const role = event.role ?? event.source;
            if (role === "user" || role === "agent" || role === "ai") {
              onTranscript({role: role === "user" ? "user" : "agent", text: event.message});
            }
          }
        },
        onAgentResponseCorrection: event => {
          if (active() && typeof event?.original_agent_response === "string" &&
              typeof event?.corrected_agent_response === "string") {
            onCorrection({original: event.original_agent_response, corrected: event.corrected_agent_response});
          }
        },
        onModeChange: event => {
          if (active() && ["listening", "speaking"].includes(event?.mode)) onMode(event.mode);
        },
        onDisconnect: terminate,
        onError: terminate,
        onMCPToolApprovalRequest: async () => false,
      });
      if (signal.aborted || stopped || handle.getId() !== credential.conversation_id) {
        await end();
        throw new Error("Voice connection cancelled or mismatched.");
      }
      ready = true;
      return {
        end,
        setMuted: async value => {
          if (!active() || typeof value !== "boolean") throw new Error("Voice not active.");
          await handle.setMicMuted(value);
        },
        sendText: async text => {
          if (!active() || typeof text !== "string" || !text.trim() || text.length > 4000) {
            throw new Error("Invalid voice text turn.");
          }
          await handle.sendUserMessage(text.trim());
        },
      };
    } catch {
      if (handle) {
        try { await end(); } catch { /* quarantine: do not release lease */ }
      } else if (!invoked) {
        // No SDK microphone request was made. Server claim may still be held.
        release();
      }
      // An SDK startup rejection with no handle cannot confirm teardown.
      signal.removeEventListener("abort", abort);
      throw new Error("Voice connection unavailable; continue in text.");
    }
  };
}
