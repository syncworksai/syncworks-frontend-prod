import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,statSync} from "node:fs";
import {SYDNEY_PORTRAIT,resolveSydneyPortrait} from "../src/components/sync/sydneyPortrait.mjs";
test("known Sydney legacy photo paths map to approved asset only for Sydney",()=>{
 for(const p of ["/jarvis-avatars/victoria.jpeg","/jarvis-avatars/Victoria.png","/jarvis-avatars/newvictoria.png"]){
  assert.equal(resolveSydneyPortrait("executive-female",p),SYDNEY_PORTRAIT);
  assert.equal(resolveSydneyPortrait("executive-assistant",p),p);
  assert.equal(resolveSydneyPortrait("property-female",p),p);
 }
 assert.equal(resolveSydneyPortrait("executive-female","/uploads/custom-sydney.webp"),"/uploads/custom-sydney.webp");
 assert.equal(resolveSydneyPortrait("executive-female","https://example.invalid/jarvis-avatars/Victoria.png"),"https://example.invalid/jarvis-avatars/Victoria.png");
 assert.equal(resolveSydneyPortrait("executive-female",null),null);
 assert.ok(statSync("public"+SYDNEY_PORTRAIT).size>1000);
});
test("Sydney default paths use canonical approved asset, and only legacy server-photo precedence is overridden",()=>{
 const avatar=readFileSync("src/components/sync/JarvisAvatar.jsx","utf8");
 const roster=readFileSync("src/components/sync/pilotAgentRoster.js","utf8");
 const page=readFileSync("src/pages/SyncAssistant.jsx","utf8");
 assert.match(avatar,/id:"executive-female".*photo:SYDNEY_PORTRAIT/);
 assert.match(roster,/id: "executive-female".*photo: SYDNEY_PORTRAIT/);
 assert.match(roster,/id: "executive-assistant".*photo: "\/jarvis-avatars\/christy2.png"/);
 assert.match(roster,/id: "property-female".*photo: "\/jarvis-avatars\/Sarah.png"/);
 assert.match(page,/resolveSydneyPortrait\(avatar.id,entry.photo \|\| getAvatarPhotoForUser\(avatar, user\)\)/);
 assert.match(avatar,/photo!==SYDNEY_PORTRAIT/);
});
