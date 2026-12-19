import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import experience


class ExperienceTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.db = Path(temp.name) / "workspace.db"

    def complete(self, run_id=1):
        run = {"id": str(run_id), "task": "Summarize invoice due dates", "steps": [
            {"author_id": "billing", "output": "Example answer"},
            {"agent": "Read Gmail", "output": "Mailbox rows"}]}
        with experience.connect(self.db) as conn:
            experience.remember(conn, run)

    def test_feedback_changes_next_prompt(self):
        self.complete()
        self.complete()
        entries = experience.snapshot(self.db, "billing")["entries"]
        self.assertEqual(len(entries), 1)
        self.assertIn("previous_answer_excerpt", experience.recall(self.db, "billing", "Invoice for Friday")[0])
        self.assertFalse(experience.recall(self.db, "sales", "invoice"))
        self.assertFalse(experience.recall(self.db, "billing", "weather tomorrow"))
        eid = entries[0]["id"]
        experience.review(self.db, "billing", eid, "revise", "Put the due date first.")
        recalled = experience.recall(self.db, "billing", "Next invoice")[0]
        self.assertEqual(recalled["user_feedback"], "Put the due date first.")
        self.assertNotIn("previous_answer_excerpt", recalled)
        experience.settings(self.db, "billing", False)
        self.complete(2)
        self.assertFalse(experience.recall(self.db, "billing", "invoice"))
        self.assertEqual(len(experience.snapshot(self.db, "billing")["entries"]), 1)
        experience.forget(self.db, "billing", eid)
        self.assertFalse(experience.snapshot(self.db, "billing")["entries"])

    def test_bounded_storage(self):
        for i in range(experience.LIMIT + 2):
            self.complete(i)
        self.assertEqual(len(experience.snapshot(self.db, "billing")["entries"]), experience.LIMIT)
