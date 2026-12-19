import asyncio
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"backend"))
import workflows
from fastapi import HTTPException

class WorkflowTest(unittest.TestCase):
    def graph(self):
        return workflows.Graph(name="Inbox",instructions="Triage then summarize",
            nodes=[dict(id=s,kind="agent",agent=s,x=0,y=0) for s in ("triage","billing","support")],
            edges=[dict(source="triage",target="billing",contains="invoice"),dict(source="triage",target="support",contains="complaint")])

    def test_cycle(self):
        g=self.graph()
        g.edges.append(workflows.Edge(source="billing",target="triage"))
        with self.assertRaises(HTTPException):workflows.order(g)

    def test_conditional_handoff(self):
        run={"task":"Process inbox","steps":[]}
        def lookup(kind,uid,secret):
            return dict(name=uid,provider="test",model_id="test",instructions=uid,secret={"key":"demo"})
        stub=AsyncMock(side_effect=["Invoice due","Invoice summarized"])
        with patch.object(workflows,"generate",stub):
            asyncio.run(workflows.run_graph(run,self.graph().model_dump(),lookup,lambda *a:None))
        self.assertEqual(run["result"],"Invoice summarized")
        self.assertEqual([s["agent"] for s in run["steps"]],["triage","billing"])
        self.assertIn("Invoice due",stub.await_args.args[4])
