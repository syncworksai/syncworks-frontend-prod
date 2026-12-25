-- SQLite proof of concept. Run only in memory with synthetic fixtures.
PRAGMA foreign_keys = ON;
CREATE TABLE player (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  stats_opt_in INTEGER NOT NULL DEFAULT 0 CHECK(stats_opt_in IN (0,1))
);
CREATE TABLE roster_link (
  team_id TEXT NOT NULL, season TEXT NOT NULL, roster_player TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES player(id),
  confirmed INTEGER NOT NULL DEFAULT 0 CHECK(confirmed IN (0,1)),
  PRIMARY KEY(team_id, season, roster_player),
  UNIQUE(team_id, season, player_id)
);
CREATE TABLE scorebook_game (
  id TEXT PRIMARY KEY NOT NULL, team_id TEXT NOT NULL, season TEXT NOT NULL,
  division TEXT NOT NULL, ruleset TEXT NOT NULL, finalized INTEGER NOT NULL DEFAULT 0,
  UNIQUE(id,team_id,season)
);
CREATE TABLE appearance_revision (
  game_id TEXT NOT NULL, appearance_id TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>0),
  team_id TEXT NOT NULL, season TEXT NOT NULL, roster_player TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN ('1B','2B','3B','HR','OUT','K','BB','SF','ROE','FC')),
  verified_by TEXT, voided INTEGER NOT NULL DEFAULT 0 CHECK(voided IN (0,1)),
  PRIMARY KEY(game_id,appearance_id,revision),
  FOREIGN KEY(game_id,team_id,season) REFERENCES scorebook_game(id,team_id,season),
  FOREIGN KEY(team_id,season,roster_player) REFERENCES roster_link(team_id,season,roster_player)
);
-- Select latest first. A void or unverified edit must suppress the earlier result.
CREATE VIEW rating_input AS
WITH latest AS (
  SELECT a.*, ROW_NUMBER() OVER (
    PARTITION BY game_id,appearance_id ORDER BY revision DESC
  ) AS rn FROM appearance_revision a
)
SELECT p.id AS player_id, g.id AS game_id, a.appearance_id, a.revision, a.outcome,
       g.division, g.ruleset, g.season, g.team_id
FROM latest a
JOIN scorebook_game g ON g.id=a.game_id
JOIN roster_link l ON l.team_id=g.team_id AND l.season=g.season AND l.roster_player=a.roster_player
JOIN player p ON p.id=l.player_id
WHERE a.rn=1 AND a.voided=0 AND length(trim(a.verified_by))>0 AND g.finalized=1
  AND l.confirmed=1 AND p.stats_opt_in=1;
