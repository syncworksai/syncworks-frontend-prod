"""Exercise the player identity and scorebook prototype without any real database."""
import sqlite3
from pathlib import Path

db = sqlite3.connect(':memory:')
db.executescript(Path(__file__).with_name('softball-sandbox.sql').read_text())
db.executescript("""
INSERT INTO player VALUES ('p1','Ace',1),('p2','Ace',0);
INSERT INTO roster_link VALUES ('a','s','10','p1',1),('b','s','10','p2',1);
INSERT INTO scorebook_game VALUES ('g1','a','s','D','demo',1),('g2','b','s','D','demo',1);
INSERT INTO appearance_revision VALUES
 ('g1','1',1,'a','s','10','HR','scorer',0),
 ('g2','1',1,'b','s','10','HR','scorer',0);
""")

def rows():
    return db.execute('SELECT player_id,outcome FROM rating_input ORDER BY player_id').fetchall()

def edit(revision, verified_by, voided):
    db.execute("INSERT INTO appearance_revision VALUES ('g1','1',?,'a','s','10','2B',?,?)",
               (revision, verified_by, voided))

assert rows() == [('p1','HR')]
edit(2, None, 0)
assert rows() == []
edit(3, 'scorer', 0)
assert rows() == [('p1','2B')]
try:
    edit(3, 'scorer', 0)
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError('Accepted duplicate revision')
db.execute("UPDATE scorebook_game SET finalized=0 WHERE id='g1'")
assert rows() == []
db.execute("UPDATE scorebook_game SET finalized=1 WHERE id='g1'")
edit(4, 'scorer', 1)
assert rows() == []
db.execute("UPDATE player SET stats_opt_in=1 WHERE id='p2'")
assert rows() == [('p2','HR')]
db.execute("UPDATE roster_link SET confirmed=0 WHERE team_id='b'")
assert rows() == []
db.close()
print('Roster identity, consent, verification, revision, duplicate, reopen and void checks passed')
