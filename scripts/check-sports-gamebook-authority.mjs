import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {gameBookAuthority} from "../src/utils/gameBookAuthority.mjs";

test("Game Book roles are server-authorized and fail closed",()=>{
  for(const game of [null,{}, {role:"MANAGER"}, {can_manage:"false",can_score:"true"}, {can_manage:1,can_score:1}]) {
    assert.deepEqual(gameBookAuthority(game),{canManage:false,canScore:false});
  }
  assert.deepEqual(gameBookAuthority({can_manage:false,can_score:true}), {canManage:false,canScore:true});
  assert.deepEqual(gameBookAuthority({can_manage:true,can_score:true}), {canManage:true,canScore:true});
  assert.deepEqual(gameBookAuthority({can_manage:true,can_score:false}), {canManage:true,canScore:false});
});

test("real Game Book route resets account and game state and never re-grants revoked permissions",()=>{
  const page=readFileSync("src/pages/SoftballGameDayAdvanced.jsx","utf8");
  assert.match(page,/key=\{JSON\.stringify\(\[user\.id, groupId, gameId\]\)\}\}/);
  assert.match(page,/gameBookAuthority\(game\)/);
  assert.match(page,/gameBookAuthority\(gameData\)/);
  assert.match(page,/const version = \+\+refreshVersion\.current/);
  assert.match(page,/if \(!isCurrent\(\)\) return/);
  assert.match(page,/if \(isCurrent\(\)\) \{\s+setGame\(null\)/);
  assert.doesNotMatch(page,/getMemberships|myMembership/);
  assert.match(page,/canManage && gameEditOpen/);
  assert.match(page,/canScore && editingPlay/);
  assert.match(page,/canScore && historicalAddOpen/);
  assert.match(page,/canScore && substituteOpen/);
});
