import asyncio
import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
os.environ.setdefault("ORBIT_VAULT_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")

import app_connections
import main
import research
import library_runtime
import personal
import httpx
import workflows


class StudioTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.enterContext(patch.object(main, "DB", Path(tmp.name) / "workspace.db"))
        self.enterContext(patch.object(main, "discover", AsyncMock(return_value=["model"])))
        self.client = self.enterContext(TestClient(main.app))
        self.agent = self.post("/agents", dict(name="Researcher", role="Researcher", instructions="Check sources",
                                               provider="groq", api_key="fixture", model_id="model"))
        self.uid = self.agent["id"]
        self.docs = f"/agents/{self.uid}/documents"

    def post(self, route, payload):
        response = self.client.post(route, json=payload)
        self.assertTrue(response.is_success, response.text)
        return response.json()

    def run_target(self, target, kind="agent"):
        run = self.post("/runs", {"target": target, "kind": kind, "task": "Find branch code"})
        complete = self.client.get("/runs/" + run["id"]).json()
        self.assertEqual(complete["status"], "completed", complete.get("error"))
        return complete

    def team(self):
        return self.post("/workflows", {"name": "Research", "instructions": "Check findings",
                         "nodes": [{"id": "n", "agent": self.uid, "kind": "agent", "x": 20, "y": 30}], "edges": []})

    def test_private_retrieval_and_remove(self):
        headers = {"content-type": "application/octet-stream"}
        data = b"Sample section. " * 1800 + b"The branch code is MW-711."
        doc = self.client.post(self.docs + "?name=policy.txt", content=data, headers=headers).json()
        self.assertNotIn("MW-711", self.client.get(self.docs).text)
        self.assertNotIn(b"MW-711", main.DB.read_bytes())
        self.assertEqual(self.client.post(self.docs + "?name=policy.txt", content=data, headers=headers).status_code, 409)
        second = self.post("/projects", {"name": "Other"})
        self.assertEqual(self.client.get(self.docs, headers={"X-Mindweave-Project": second["id"]}).status_code, 404)
        with patch.object(main, "generate", AsyncMock(return_value="found")) as solo, \
                patch.object(workflows, "generate", AsyncMock(return_value="found")) as graph:
            self.run_target(self.uid)
            self.run_target(self.team()["id"], "team")
            for mock in (solo, graph):
                passages = json.loads(mock.await_args.args[4])["company_sources"]
                self.assertIn("MW-711", passages[0]["text"])
                self.assertEqual(passages[0]["file"], "policy.txt")
                self.assertLessEqual(len(passages), 12)
        self.post(self.docs + "/" + doc["id"] + "/remove", {})
        self.assertEqual(main.documents(self.uid, "branch code"), [])

    def test_office_extraction(self):
        for filename, path, body in [
            ("doc.docx", "word/document.xml", "<p><r><t>Policy</t></r></p>"),
            ("deck.pptx", "ppt/slides/slide1.xml", "<p><r><t>Policy</t></r></p>"),
            ("data.xlsx", "xl/worksheets/sheet1.xml", '<row r="1"><c r="A1" t="inlineStr"><is><t>Policy</t></is></c></row>'),
        ]:
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as archive:
                archive.writestr(path, "<root>" + body + "</root>")
            self.assertIn("Policy", research.extract(data.getvalue(), filename)[0][0][1])

    def test_gmail_workflow_and_recipient(self):
        with patch.object(app_connections, "inbox", return_value=[{"body": "Appointment"}]) as inbox:
            self.post("/apps/gmail/password", {"account": "test@example.com", "password": "abcd efgh ijkl mnop"})
            inbox.assert_called_with("test@example.com", "abcdefghijklmnop", True)
            self.post("/apps/app-gmail/test", {})
            with patch.object(app_connections, "service", AsyncMock(return_value={"display_phone_number": "Example"})):
                self.post("/apps/whatsapp", {"token": "test", "phone": "123456"})
            self.post(f"/agents/{self.uid}/apps", {"gmail_oauth": True, "whatsapp_recipient": "15555550100"})
            self.assertNotIn("abcdefghijklmnop", self.client.get("/apps").text)
            secret = main.item("agent", self.uid, True)["secret"]
            self.assertEqual(app_connections.whatsapp_destination(main.item, secret)["recipient"], "15555550100")
            with patch.object(workflows, "generate", AsyncMock(return_value="OK")) as gen:
                self.run_target(self.team()["id"], "team")
                self.assertIn("Appointment", gen.await_args.args[4])

    def test_telegram_and_discord_sources(self):
        with patch.object(app_connections, "service", AsyncMock(side_effect=[
            {"result": [{"message": {"chat": {"id": 42}, "text": "selected"}},
                        {"message": {"chat": {"id": 43}, "text": "unrelated"}}]},
            [{"author": {"username": "Writer"}, "content": "Example"}],
        ])):
            self.assertEqual(self.post("/apps/feeds/telegram", {"token": "123:abc", "resource": "42"})["count"], 1)
            self.assertEqual(self.post("/apps/feeds/discord", {"token": "test", "resource": "123456789012"})["count"], 1)

    def test_branch_conditions(self):
        route = workflows.Edge(source="a", target="b", contains="HOLD", condition="excludes")
        self.assertFalse(route.matches("on hold"))
        self.assertTrue(route.matches("ready"))
        route.condition = "equals"
        self.assertTrue(route.matches("hold\n"))
        self.assertFalse(route.matches("on hold"))

    def test_companion_ready_while_worker_is_downloading(self):
        async def check():
            get = AsyncMock(side_effect=[
                httpx.Response(503, json={"database": True, "ready": False, "version": "0.3.3"}),
                httpx.Response(200, json={"auth_enabled": False}),
            ])
            with patch.object(httpx.AsyncClient, "get", get):
                return await library_runtime.healthy()
        self.assertTrue(asyncio.run(check()))

    def test_whatsapp_transport_is_not_a_linked_device(self):
        state = {"connected": True, "data": {"has_session": False, "pairing": True}}
        self.assertFalse(personal.paired(state))
        state["data"]["has_session"] = True
        self.assertTrue(personal.paired(state))
