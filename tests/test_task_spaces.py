import asyncio
import os
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

if os.name != "nt":
    os.environ.setdefault("ORBIT_VAULT_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

import main
import workflows
from schedules import due_date


class TaskSpacesTest(unittest.TestCase):
    def test_isolation_archive_and_restoration(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(main, "DB", Path(temp) / "state.db"), \
                patch.object(main, "discover", AsyncMock(return_value=["groq-model-a"])), TestClient(main.app) as client:
            self.assertEqual(client.get("/projects").json()[0]["id"], "default")
            connected = client.post("/connections", json={"provider": "groq", "api_key": "test"}).json()
            req = {"provider": "groq", "connection_id": connected["id"], "name": "Triage",
                   "model_id": "groq-model-a", "instructions": "Summarize notes."}
            other_provider = client.post("/agents", json=dict(req, provider="google"))
            self.assertEqual(other_provider.status_code, 400)
            agent = client.post("/agents", json=req).json()
            project_id = client.post("/projects", json={"name": "New team"}).json()["id"]
            scope = {"X-Mindweave-Project": project_id}
            self.assertEqual(client.get("/workspace", headers=scope).json()["agents"], [])
            hidden = client.post("/agents/archive", headers=scope, json={"ids": [agent["id"]]})
            self.assertEqual(hidden.status_code, 404)
            self.assertTrue(client.post("/agents/archive", json={"ids": [agent["id"]]}).is_success)
            run = client.post("/runs", json={"target": agent["id"], "task": "Check", "kind": "agent"})
            self.assertEqual(run.status_code, 409)
            client.post("/agents/archive", json={"ids": [agent["id"]], "archived": False})
            self.assertFalse(client.get("/workspace").json()["agents"][0]["archived"])

    def test_schedule_timezone_and_creation_boundary(self):
        schedule = {"mode": "daily", "time": "10:00", "zone": "Asia/Kolkata",
                    "saved_at": "2026-12-21T22:00:00+00:00"}
        before = datetime(2026, 12, 22, 4, 29, tzinfo=timezone.utc)
        after = datetime(2026, 12, 22, 4, 31, tzinfo=timezone.utc)
        self.assertIsNone(due_date(schedule, before))
        self.assertEqual(due_date(schedule, after), "2026-12-22")
        self.assertIsNone(due_date(dict(schedule, saved_at=after.isoformat()), after))

    def test_planning_graph_uses_only_selected_agents(self):
        req = main.WorkflowPlan(name="Triage", instructions="Summarize, then review.", agents=["a", "b"])
        agents = [{"id": uid, "name": uid, "provider": "groq", "model_id": "m",
                   "instructions": uid, "secret": {"key": "test"}} for uid in req.agents]
        text = '{"nodes":[{"id":"first","agent":"a"},{"id":"second","agent":"b"}],"edges":[{"source":"first","target":"second"}]}'
        with patch.object(workflows, "generate", AsyncMock(return_value=text)):
            plan = asyncio.run(workflows.plan_graph(req, agents, None))
        self.assertEqual([node.agent for node in workflows.order(plan)], req.agents)
        self.assertLess(plan.nodes[0].x, plan.nodes[1].x)
