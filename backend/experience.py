"""Bounded, editable episodic memory stored in the agent's own workspace database."""
import re
import sqlite3
from contextlib import closing, contextmanager

from fastapi import HTTPException

LIMIT = 40
STOP = set("a an and as at be by for from how i in is it me my of on or please that the this to with you your".split())


@contextmanager
def connect(path):
    with closing(sqlite3.connect(path, timeout=15)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("CREATE TABLE IF NOT EXISTS learning_settings(agent TEXT PRIMARY KEY, enabled INTEGER NOT NULL)")
        db.execute("""CREATE TABLE IF NOT EXISTS experience(
            id INTEGER PRIMARY KEY, agent TEXT NOT NULL, run TEXT NOT NULL, step INTEGER NOT NULL,
            task TEXT NOT NULL, example TEXT NOT NULL, rating TEXT NOT NULL DEFAULT 'unrated',
            note TEXT NOT NULL DEFAULT '', UNIQUE(agent,run,step))""")
        db.execute("CREATE INDEX IF NOT EXISTS experience_agent ON experience(agent,id)")
        yield db


def enabled(db, agent):
    row = db.execute("SELECT enabled FROM learning_settings WHERE agent=?", (agent,)).fetchone()
    return row is None or bool(row[0])


def snapshot(path, agent):
    with connect(path) as db:
        rows = db.execute("SELECT id,task,example,rating,note FROM experience WHERE agent=? ORDER BY id DESC", (agent,))
        return {"enabled": enabled(db, agent), "entries": [dict(r) for r in rows]}


def settings(path, agent, active):
    with connect(path) as db:
        db.execute("INSERT OR REPLACE INTO learning_settings VALUES(?,?)", (agent, active))


def remember(db, run):
    for index, step in enumerate(run["steps"]):
        agent = step.get("author_id")
        if not agent or not enabled(db, agent):
            continue
        db.execute("""INSERT OR IGNORE INTO experience(agent,run,step,task,example) VALUES(?,?,?,?,?)""",
                   (agent, run["id"], index, run["task"][:600], step["output"][:1200]))
        db.execute("""DELETE FROM experience WHERE agent=? AND id NOT IN (
            SELECT id FROM experience WHERE agent=? ORDER BY (note!='' OR rating='helpful') DESC,id DESC LIMIT ?)""",
                   (agent, agent, LIMIT))


def review(path, agent, eid, rating, note):
    with connect(path) as db:
        if not db.execute("UPDATE experience SET rating=?,note=? WHERE agent=? AND id=?",
                          (rating, note.strip(), agent, eid)).rowcount:
            raise HTTPException(404, "Experience no longer exists.")


def forget(path, agent, eid):
    with connect(path) as db:
        db.execute("DELETE FROM experience WHERE agent=? AND id=?", (agent, eid))


def tokens(text):
    return set(re.findall(r"[^\W_]+", text.casefold())) - STOP


def recall(path, agent, task):
    memory = snapshot(path, agent)
    if not memory["enabled"]:
        return []
    query = tokens(task)
    ranked = []
    for entry in memory["entries"]:
        words = tokens(entry["task"])
        overlap = len(query & words)
        note = entry["note"]
        if not (overlap or note) or (entry["rating"] == "revise" and not note):
            continue
        score = overlap / max(1, len(query | words))
        rank = (bool(overlap), score, bool(note), entry["rating"] == "helpful", entry["id"])
        example = {"earlier_task": entry["task"], "user_feedback": note, "rating": entry["rating"]}
        if overlap and entry["rating"] != "revise":
            example["previous_answer_excerpt"] = entry["example"]
        ranked.append((rank, example))
    return [value for _, value in sorted(ranked, key=lambda pair: pair[0], reverse=True)[:3]]
