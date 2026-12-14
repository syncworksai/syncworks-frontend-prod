// Build-only browser SDK integration smoke entry. Not mounted in app.
import { Conversation } from "@elevenlabs/client";
import { createElevenLabsTransport } from "../src/utils/elevenLabsVoiceTransport.js";
export const createSandboxVoiceConnection = requestCredential =>
  createElevenLabsTransport({Conversation, requestCredential});
