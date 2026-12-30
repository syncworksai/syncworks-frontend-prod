import test from "node:test";
import assert from "node:assert/strict";
import {createElevenLabsTransport} from "../src/utils/elevenLabsVoiceTransport.js";
import {createLiveVoiceSession} from "../src/utils/liveVoiceSession.js";

const credential = {token:"synthetic-token", conversation_id:"conv_synthetic"};
const makeHandle = (overrides={}) => ({
  getId:()=>credential.conversation_id, endSession:async()=>{},
  setMicMuted:async()=>{}, sendUserMessage:async()=>{}, ...overrides,
});

test("server token only, SDK control mapping and stale callback suppression",async()=>{
  let options, muted, sent, ended=0;
  const messages=[], modes=[], corrections=[];
  const controller=new AbortController();
  const connect=createElevenLabsTransport({requestCredential:async()=>credential,
    Conversation:{startSession:async config=>{options=config;return makeHandle({
      setMicMuted:async x=>{muted=x}, sendUserMessage:async x=>{sent=x},
      endSession:async()=>{ended++},
    })}}});
  const handle=await connect({signal:controller.signal,onTranscript:x=>messages.push(x),
    onMode:x=>modes.push(x),onCorrection:x=>corrections.push(x)});
  assert.equal(options.conversationToken,credential.token);
  assert.equal(options.connectionType,"webrtc");
  assert.equal("agentId" in options,false);
  assert.equal(await options.onMCPToolApprovalRequest({}),false);
  options.onMessage({role:"user",message:"Synthetic answer"});
  options.onModeChange({mode:"speaking"});
  options.onAgentResponseCorrection({original_agent_response:"old",corrected_agent_response:"new"});
  await handle.setMuted(true); await handle.sendText(" next ");
  assert.equal(muted,true); assert.equal(sent,"next");
  await handle.end(); options.onMessage({role:"user",message:"stale"});
  assert.equal(ended,1);
  assert.deepEqual(messages,[{role:"user",text:"Synthetic answer"}]);
  assert.deepEqual(modes,["speaking"]);
  assert.deepEqual(corrections,[{original:"old",corrected:"new"}]);
});

test("shared lease blocks replacement until late startup ends",async()=>{
  let resolveStart, entered, ends=0;
  const enteredPromise=new Promise(r=>{entered=r});
  const connect=createElevenLabsTransport({requestCredential:async()=>credential,
    Conversation:{startSession:()=>{entered();return new Promise(r=>{resolveStart=r})}}});
  const controller=new AbortController();
  const pending=connect({signal:controller.signal});
  await enteredPromise;
  controller.abort();
  await assert.rejects(connect({signal:new AbortController().signal}));
  resolveStart(makeHandle({endSession:async()=>{ends++}}));
  await assert.rejects(pending);
  assert.equal(ends,1);
});

test("cancel before credential arrival never starts SDK",async()=>{
  let resolveCredential, calls=0;
  const connect=createElevenLabsTransport({requestCredential:()=>new Promise(r=>{resolveCredential=r}),
    Conversation:{startSession:async()=>{calls++;return makeHandle()}}});
  const controller=new AbortController();
  const pending=connect({signal:controller.signal});
  controller.abort(); resolveCredential(credential);
  await assert.rejects(pending);
  assert.equal(calls,0);
});

test("mismatched conversation is closed before returning handle",async()=>{
  let ends=0;
  const connect=createElevenLabsTransport({requestCredential:async()=>credential,
    Conversation:{startSession:async()=>makeHandle({getId:()=>"conv_other",endSession:async()=>{ends++}})}});
  await assert.rejects(connect({signal:new AbortController().signal}));
  assert.equal(ends,1);
});

test("adapter composes with explicit-consent lifecycle and does not start automatically",async()=>{
  let starts=0,ends=0;
  const connect=createElevenLabsTransport({requestCredential:async()=>credential,
    Conversation:{startSession:async()=>{starts++;return makeHandle({endSession:async()=>{ends++}})}}});
  const session=createLiveVoiceSession({connect});
  assert.equal(await session.start(),false);
  assert.equal(starts,0);
  assert.equal(await session.start({consent:true}),true);
  assert.equal(await session.setMuted(true),true);
  await session.dispose();
  assert.equal(ends,1);
});

test("provider disconnect suppresses stale events and closes once",async()=>{
  let options,ends=0,finish;
  const terminal=new Promise(r=>{finish=r});
  const connect=createElevenLabsTransport({requestCredential:async()=>credential,
    Conversation:{startSession:async config=>{options=config;return makeHandle({endSession:async()=>{ends++}})}}});
  const handle=await connect({signal:new AbortController().signal,onTerminal:finish});
  options.onDisconnect();
  assert.equal(await terminal,"ended");
  await handle.end();
  assert.equal(ends,1);
});

test("uncertain SDK startup failure quarantines runtime rather than retrying",async()=>{
  let starts=0;
  const connect=createElevenLabsTransport({requestCredential:async()=>credential,
    Conversation:{startSession:async()=>{starts++;throw Error("synthetic SDK failure")}}});
  await assert.rejects(connect({signal:new AbortController().signal}));
  await assert.rejects(connect({signal:new AbortController().signal}));
  assert.equal(starts,1);
});
