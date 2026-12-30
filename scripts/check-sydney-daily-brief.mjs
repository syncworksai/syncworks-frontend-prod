import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {quickBriefIntent,quickTaskIntent} from "../src/components/customer/sydneyQuickTaskIntent.mjs";
test("daily brief intent is exact, bounded and separate from task quick reads",()=>{
 for(const text of ["Daily brief","Give me my daily brief","Sydney, give me my daily brief!", "What’s my daily brief?"])assert.equal(quickBriefIntent(text),true);
 for(const text of ["Give me my daily brief and send it","Add a daily brief to my tasks","Daily brief, then pay bills","daily brief".repeat(30),null])assert.equal(quickBriefIntent(text),false);
 assert.equal(quickTaskIntent("What are my tasks today?"),true);
 assert.equal(quickTaskIntent("Daily brief"),false);
});
test("compact and full personal chat require server brief readiness and verify response kind/owner before display",()=>{
 const compact=fs.readFileSync("src/components/customer/SydneyQuickChat.jsx","utf8");
 const full=fs.readFileSync("src/pages/SyncAssistant.jsx","utf8");
 const api=fs.readFileSync("src/api/syncAi.js","utf8");
 assert.match(compact,/status\?\.quick_brief_ready===true&&briefIntent/);
 assert.match(compact,/briefBlocked=briefIntent&&!briefQuick/);
 assert.match(compact,/String\(r.data\?\.user_id\)!==owner/);
 assert.match(compact,/r.data\?\.reply_kind!=="QUICK_BRIEF"/);
 assert.match(compact,/Give me my daily brief/);
 assert.doesNotMatch(compact,/synthesizeSyncSpeech|geolocation|setInterval/);
 assert.match(full,/quickBrief:access&&data.quick_brief_ready===true/);
 assert.match(full,/if\(briefRequested&&!briefQuick\)/);
 assert.match(full,/String\(result.user_id\)!==account/);
 assert.match(full,/result.reply_kind!=="QUICK_BRIEF"/);
 assert.match(api,/quickTaskIntent\(cleanMessage\)\|\|quickBriefIntent\(cleanMessage\)/);
});
