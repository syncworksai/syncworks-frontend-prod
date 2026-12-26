import test from "node:test";
import assert from "node:assert/strict";
import {createLiveVoiceSession} from "../src/utils/liveVoiceSession.js";

test("explicit consent only; a single connection at a time", async()=>{
  let calls=0, ends=0;
  const s=createLiveVoiceSession({connect:async()=>{calls++;return {end:async()=>{ends++},setMuted:async()=>{}}}});
  assert.equal(await s.start(),false);
  assert.equal(await s.start({consent:"true"}),false);
  assert.equal(calls,0);
  assert.equal(await s.start({consent:true}),true);
  assert.equal(await s.start({consent:true}),false);
  assert.equal(await s.setMuted(true),true);
  assert.equal(s.getState().muted,true);
  await s.end();
  assert.equal(ends,1);
  assert.equal(s.getState().status,"idle");
});

test("end during connection aborts, closes late handle and drops stale transcripts",async()=>{
  let complete, signal, event, ends=0;
  const entries=[];
  const s=createLiveVoiceSession({onTranscript:x=>entries.push(x),connect:options=>{
    ({signal,onTranscript:event}=options);
    return new Promise(resolve=>{complete=resolve});
  }});
  const starting=s.start({consent:true});
  const stopping=s.end();
  assert.equal(signal.aborted,true);
  assert.equal(await s.start({consent:true}),false);
  complete({end:async()=>{ends++},setMuted:async()=>{}});
  assert.equal(await starting,false);
  await stopping;
  event("stale");
  assert.equal(ends,1);
  assert.deepEqual(entries,[]);
  assert.equal(s.getState().status,"idle");
});

test("only connected generation may publish transcripts; disposal prevents restart",async()=>{
  let event;
  const entries=[];
  const s=createLiveVoiceSession({onTranscript:x=>entries.push(x),connect:async options=>{
    event=options.onTranscript;
    return {end:async()=>{},setMuted:async()=>{}};
  }});
  await s.start({consent:true});
  event("current");
  await s.dispose();
  event("stale");
  assert.deepEqual(entries,["current"]);
  assert.equal(await s.start({consent:true}),false);
});

test("failed mute tears down connection",async()=>{
  let ends=0;
  const s=createLiveVoiceSession({connect:async()=>({end:async()=>{ends++},setMuted:async()=>{throw Error("failure")}})});
  await s.start({consent:true});
  assert.equal(await s.setMuted(true),false);
  assert.equal(ends,1);
  assert.equal(s.getState().status,"idle");
});

test("uncertain teardown blocks another session",async()=>{
  const s=createLiveVoiceSession({connect:async()=>({end:async()=>{throw Error("failure")},setMuted:async()=>{}})});
  await s.start({consent:true});
  await s.end();
  assert.equal(s.getState().status,"error");
  assert.equal(await s.start({consent:true}),false);
});

test("provider termination returns lifecycle to idle; mode and correction callbacks are scoped", async()=>{
  let callbacks, ended=0;
  const modes=[], corrections=[];
  const s=createLiveVoiceSession({onMode:m=>modes.push(m),onCorrection:c=>corrections.push(c),
    connect:async opts=>{callbacks=opts;return {end:async()=>{ended++},setMuted:async()=>{}}}});
  await s.start({consent:true});
  callbacks.onMode("speaking");callbacks.onCorrection({original:"old",corrected:"new"});
  callbacks.onTerminal("ended");
  await s.end();
  callbacks.onMode("listening");
  assert.equal(s.getState().status,"idle");
  assert.equal(ended,1);
  assert.deepEqual(modes,["speaking"]);
  assert.deepEqual(corrections,[{original:"old",corrected:"new"}]);
});

test("explicit text turn mutes microphone before delivery",async()=>{
  const events=[];
  const s=createLiveVoiceSession({connect:async()=>({
    end:async()=>{},setMuted:async x=>events.push(["mute",x]),
    sendText:async x=>events.push(["text",x]),
  })});
  await s.start({consent:true});
  assert.equal(await s.sendText("  typed answer  "),true);
  assert.equal(s.getState().muted,true);
  assert.deepEqual(events,[["mute",true],["text","typed answer"]]);
  await s.end();
});
