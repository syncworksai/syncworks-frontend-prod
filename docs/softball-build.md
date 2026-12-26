# SyncWorks Softball build checklist

Updated December 24, 2026. Checkmarks record implemented work in this branch. Check production separately before calling an item live.

## 1. Play a three-inning exhibition

- [x] Keep solo derby, pass-the-phone cup, batting side, editor, full screen, camera switching and 2D fallback.
- [x] Open Game mode → 3 innings · vs CPU → Start new round. You are home. Throw to ten CPU hitters and bat through your ten-player lineup.
- [x] Give the pitcher Inside, Middle, Outside and Wide locations with three arcs. Use a 1–1 starting count, one courtesy foul at two strikes, four balls for a walk and three strikes for an out.
- [x] Score singles, doubles, triples, homers, force advances on walks, inning totals, three outs, skipped final home half, walk-offs, ties and rematches.
- [x] Show base occupancy and who is batting. Preserve the original play in replay and prevent duplicate scoring.
- [ ] Test real iPhone portrait and landscape, including the safe area, rotation, rematch and field visibility. Reproduce any new screenshot issue before adjusting the layout.
- [x] Show the line score when sides change and at the end. Tap **Box score** between pitches or after the final out for both batting orders, at-bats, runs, hits, RBI, walks and strikeouts. An en dash means upcoming and X means the home half was skipped. The final box score stays visible until rematch or exit.
- [ ] On iPhone, check the Box score button in both orientations, scroll to both team totals, close the sheet and replay a hit. Confirm the totals stay unchanged.
- [x] Let CPU hitters recognize consecutive throws to the same lane and arc. Cap the advantage after two repeats and reset on a change or new half. Show a mix-up hint. Keep the bat still on takes and use the CPU swing style for flight and replay.
- [ ] Tune pitch recognition and difficulty from human gameplay. Check that the CPU cannot win reliably with a repeated pitch type.
- [x] Pause between pitches. Signed-in players get one versioned exhibition save per account on this browser and site. Game mode → Resume exhibition restores the last completed pitch, including the count, courtesy foul, CPU pitch recognition, runners, batting order and box score. An interrupted pitch and replay animation are excluded. Finishing clears the save. Use Discard saved game → Confirm discard to start over. Solo and cup are separate. Guests and unavailable storage use session play.
- [ ] On iPhone, pause with runners on, go Home, return on the same preview URL and resume. Compare both batting tables and the count. Rotate, finish, then verify a rematch starts empty.

## 2. Improve visual realism

- [x] Add eight distant defenders alongside the pitcher and render existing runners in the 3D park. Show base and defender markers in 2D.
- [x] Animate the closest defender toward the landing point and existing runners along the base paths. Add field texture and illuminated stadium ribbons. Keep the outfield board synchronized with inning and score.
- [ ] Replace the distance-based out heuristic with tested catch timing, grounders, bounces, throws, force plays and a visible runner leaving the batter’s box. The current game advances runners automatically and does not model tags or double plays.
- [x] Track the 3D throwing hand through an original underhand sweep and release at 14% of the pitch clock. Preserve the plate crossing at 100% for all three arcs.
- [ ] Improve player anatomy and motion with original rigged player meshes, glove position, hip rotation and planted feet. Retain the current lower-cost model as a fallback.
- [ ] Refine camera cuts for fielding, ball landing and replay. Check foul lines and readable uniforms from both sides.
- [ ] Measure actual frame times on phone and desktop. Test reduced shadows and resolution on slower phones before enabling automatic quality changes.
- [ ] Compare new screenshots against the founder's composition and sports broadcast realism goals. Use original assets or clearly licensed free assets with attribution.

## 3. Connect real-world statistics

- [x] Review existing scorebook data paths. SoftballGameDayAdvanced.jsx uses getPlateAppearances(gameId) and getPlayerCard(playerId) in src/api/sports.js. Corrections, undo and reopening are supported by the existing interface.
- [x] Prototype stable identity, separate roster links, seasons, divisions, rule sets, finalization and revisions in scripts/softball-sandbox.sql. This is a disposable SQLite model, not a production migration.
- [x] Test same-name players on different teams, duplicate revisions, corrections, voids, withdrawals of roster confirmation and reopened games in memory.
- [ ] Inspect actual backend identifiers, existing tables, authorization, verification and revision guarantees. Reuse canonical records. Confirm one plate appearance per event and deduplicate cross-team records. No joins on names.
- [ ] Provide opt-in for linking a claimed roster entry. Require team authorization, handle disputes and make public cards separately optional. Remove withdrawn data from ratings, caches and leaderboards. Keep photos separately permissioned.
- [ ] Build a read-only server adapter for authorized finalized, verified results. Use stable IDs for each game and appearance. Resolve latest revision before filtering. Exclude voids, demos, virtual games and self-reported entries. Recompute after edits, role changes and reopening. Never trust client-supplied verification flags.
- [ ] Build a private player card showing sample size, classification, season, recent games, rating components and correction history. Test access separation with synthetic teams before enabling real accounts.

## 4. Rate performance fairly

- [x] Prototype a batting index in src/games/softballRating.mjs using synthetic data only. Count hits per at-bat, extra bases per at-bat and times reaching via hit or walk per supported plate appearance. Errors and fielder's choices count as hitless at-bats. Sacrifice flies count in the reach denominator. Walks do not count as at-bats.
- [x] Use provisional assumptions of 45% contact, 30% extra-base power and 25% reaching base. Blend each rate with 30 baseline opportunities. No rating before 10 appearances or without at-bats. Flag 10–49 as provisional and 50+ as established for the prototype only.
- [x] Withhold overall until all components have established, comparable evidence. Example weights are 50% batting, 25% fielding, 15% running and 10% arm. An 80 bat, 72 glove, 70 running and 65 arm yield 75 OVR. This is an illustrative formula.
- [ ] Validate each component against held-out games from the same season, division and rule set. Calibrate scale and thresholds, inspect small-sample stability and adjust for park dimensions and home-run caps. Never infer speed from triples alone or arm strength from assists alone.
- [ ] Define verified fielding opportunities, catch outcomes, throw accuracy and timed running trials. Leave missing attributes unrated. Publish the model version and evidence for each score.
- [ ] Separate authentic roster exhibitions from balanced ranked play. Keep purchases and advertising out of competitive ratings.

## Verification

Run `node --test scripts/check-softball.mjs scripts/check-softball-match.mjs` and `python3 scripts/check-softball-sandbox.py`. On this branch 33 Node tests and the SQLite checks passed. A seeded test reconciled runs, RBI, inning totals and lineup order over 1,000 synthetic exhibitions. Targeted checks covered a forced walk, a non-HR walk-off, a walk-off grand slam, skipped halves and lineup wrap. A simulated DOM checked the score sheet before and after replay and rematch. Additional local simulations covered a win, six-half tie, rematch, replay, derby, team cup and 3D fallback with a stub renderer. Geometry simulation does not establish iPhone performance or visual fidelity.

Save verification reconstructed the full match after every non-final pitch in 50 seeded exhibitions and checked final cleanup. A simulated UI paused, left mid-pitch, remounted, resumed and confirmed discard. Other checks covered guest isolation, separate synthetic accounts, stale-tab writes, corrupt and unsupported saves, blocked reads and quota errors. The local play log contains no names and caps at 4,096 pitches. Storage failures can leave an older checkpoint.

Seed 42, 1,000 CPU batting halves per strategy and arc. Repeating a single in-zone pitch averaged 4.24–4.85 runs before tuning and 3.37–3.62 after. Cycling middle, outside and inside now averaged 2.56 across the three arcs. Repeating Wide still gave up 12.94–14.76 runs per half, including walks. These are synthetic scoring checks, not human win rates. Test both pitching and batting on iPhone before accepting difficulty. The release test sampled 21 held-ball positions per lane and arc. The stub renderer completed 10,928 frames.

Check the latest commit's CI, deployment, any overlapping changes and outstanding founder instructions before release. Do not write to the real scorebook during these tests.

## 5. Adult slow-pitch community preview

- [x] Give Games separate illustrated Softball and Card Room shortcuts. Open /connect/softball from Games or Teams & Clubs. Reuse existing team memberships, club dashboard, league setup, group chat and member tabs.
- [x] Add a synthetic bracket, team record, lineup, tendency example and practice book. Assign or hand off one game to a demo fan, coach or league scorer. Preserve scorer attribution per play. Undo recomputes the remaining team HR allowance and QAB. Leaving clears this trial.
- [x] Test the proposed men's QAB model with node --test scripts/check-softball*.mjs. 36 checks passed including 3 new rubric tests. Local Chromium component tests at 320×650, 390×844 and 844×390 checked image loading, handoff, undo, HR limit and penalties. Actual iPhone, signed-in routing and real multi-device access remain unverified.
- [ ] Confirm A/B/C values, productive outs, last-inning strategy and association-specific HR rules. Keep these trial scores separate from verified rankings. Add versioned recomputation on scorebook edits.
- [ ] Add server-authorized, expiring game-only scoring invitations, acceptance, exclusive handoff, audit and coach review. Never grant fans team manager access. Connect live brackets, record, lineup and stats.
- [ ] Reuse one claimed player ID across associations with claim links, duplicate review and separate class histories. Add opt-in public individual rankings, state/league/association filters, spray charts, reviewed book and CSV import, and team finances. Define pitching and defensive metrics separately. Model paid coaching and ad-free tier costs against an 80% margin target before launch.
- [ ] Keep paid raffles and prize payments disabled pending legal, platform and payment approval.

## 6. SYNCSPORTS pilot • December 25, 2026

- [x] Phase 1. Apps → SYNCSPORTS → My Sports → Men’s Slow-Pitch. Keep Teams & leagues accessible, scope the player card to the selected team and use the existing player center. Include next game, AVG, OBP, SLG, OPS, H, HR, RBI and runs with all/league/tournament splits. Current team metadata distinguishes softball only. Do not infer sex or division from membership.
- [ ] Verify division mapping, real shell and mobile safe areas with isolated accounts. Add optional sports selection as new sports become available.
- [ ] Phase 2. Reuse Team & roster for existing players and managers. Verify matching, disputed claims, role separation and substitutions with synthetic accounts before expanding claims.
- [x] Phase 3. Add practice batting rates and player hit totals. Derive stats after each undo from the scored rows, treating excess homers as outs. Retain scorer attribution.
- [ ] Confirm QAB values with founder. Review production scorer permissions, game revisions and corrected team/player rollups before enabling official QAB.
- [x] Game. Add exhibition rates and fair-contact charts for both sides to Box score. Rebuild from existing saves without changing their format. Fix landscape and full-screen canvas intercepting Box score.
- [ ] Later phases. Complete the real stat categories, verified player development, competition and community workflows, then opt-in rating integration and additional sports. Keep game data out of real records.
- [x] Local checks. 38 Node tests plus SQLite. Chromium at 320×650, 390×844, 844×390 and 1440×900 with mocked APIs, header and league manager. Covered group filtering, split/team switches, practice HR limit and undo, resumed exhibition, repeated chart opening and full-screen box score.
- [ ] Release. Check CI and preview at the candidate commit, signed-in route behavior, physical iPhone and deployment scope. Initial UI publishing approval does not cover shipping a combined game update.
