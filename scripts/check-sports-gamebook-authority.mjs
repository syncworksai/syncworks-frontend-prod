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
  assert.match(page,/key=\{JSON\.stringify\(\[user\.id, groupId, gameId\]\)\}/);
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

test("scorebook and team roster mobile drawers preserve actual authority and existing mutation controls",()=>{
 const page=readFileSync("src/pages/SoftballGameDayAdvanced.jsx","utf8"),manager=readFileSync("src/pages/SportsTeamManagerDashboard.jsx","utf8"),drawer=readFileSync("src/components/sports/SportsPhoneDrawer.jsx","utf8"),nav=readFileSync("src/components/sports/SportsTeamMobileNav.jsx","utf8"),css=readFileSync("src/components/sports/SportsPhoneDrawer.css","utf8");
 for(const [guard,label] of [["canScore && substituteOpen","Live substitution"],["canScore && historicalAddOpen","Add historical plate appearance"],["canScore && editingPlay","Correct Game Book entry"],["canManage && gameEditOpen","Edit completed game"]])assert.ok(page.includes(guard)&&page.includes('label="'+label+'"'));
 assert.match(page,/canScore && gamecastOpen && gamecast/);
 for(const handler of ["saveSubstitution","saveHistoricalAdd","savePlayCorrection","saveGameEdit"])assert.ok(page.includes("onClick={"+handler+"}"));
 assert.match(manager,/SportsPhoneDrawer label=\{title\}/);
 assert.match(manager,/teamInviteOpen && managerView/);assert.match(manager,/mergeSourcePlayer && managerView/);
 assert.match(drawer,/ResponsiveWorkspaceDrawer label=\{label\}/);
 assert.match(drawer,/desktopProps=\{desktopProps\}/);
 assert.match(nav,/ResizeObserver\(measure\)/);assert.match(nav,/--sw-sports-dock-height/);
 assert.match(css,/bottom:var\(--sw-sports-dock-height/);assert.match(css,/overscroll-behavior:contain/);
});

test("Commissioner long action forms use focused phone drawers while retaining existing organization and mutation checks",()=>{
 const page=readFileSync("src/pages/SportsCommissionerDashboard.jsx","utf8"),css=readFileSync("src/pages/SportsCommissionerPhone.css","utf8"),app=readFileSync("src/App.jsx","utf8");
 assert.match(app,/path="\/connect\/sports\/commissioner" element=\{<ProtectedRoute><SportsCommissionerDashboard/);
 assert.match(page,/m.status === "ACTIVE" && \["COMMISSIONER","ADMIN"\].includes\(m.role\)/);
 assert.match(page,/if \(!managedOrganizations.length\) return/);
 assert.match(page,/if\(!phone\)return <Card title=\{title\}/);
 assert.match(page,/WorkspaceDrawer label=\{title\} variant="side" data-commissioner-panel="true"/);
 for(const title of ["Schedule builder","Add Social team/group","Create tournament","Add teams / build","Invite player by email"])assert.ok(page.includes('<ActionCard title="'+title+'"'));
 for(const handler of ["generateSchedule","addTeam","createTournament","addTeamToTournament","buildSelectedTournament","advanceSelectedTournament","sendInvite"])assert.ok(page.includes("onClick={"+handler+"}"));
 assert.match(page,/disabled=\{!invite.team\|\|!invite.email.trim\(\)\|\|busy\}/);
 assert.match(css,/sw-commissioner-form-body\{flex:1;min-height:0;overflow-y:auto/);
 assert.match(css,/sw-commissioner-tabs\{display:grid/);
});
