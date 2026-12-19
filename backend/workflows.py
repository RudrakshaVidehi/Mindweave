"""Validate and execute saved workflow graphs in dependency order."""
import json
import asyncio
from collections import deque
from pathlib import Path
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field
from connectors import inbox, whatsapp
from providers import generate

PLUGINS={p["id"]:p for p in json.loads((Path(__file__).resolve().parents[1]/"frontend/library.json").read_text(encoding="utf8"))["plugins"]}
class Node(BaseModel):
    id: str=Field(min_length=1,max_length=100)
    kind: Literal["agent","join","gmail","whatsapp","plugin"]
    agent: str=""
    plugin: str=""
    x: float=Field(ge=0,le=4000)
    y: float=Field(ge=0,le=4000)

class Edge(BaseModel):
    source: str
    target: str
    contains: str=Field(default="",max_length=160)

class Graph(BaseModel):
    name: str=Field(min_length=1,max_length=80)
    instructions: str=Field(min_length=1,max_length=16000)
    nodes: list[Node]=Field(min_length=1,max_length=64)
    edges: list[Edge]=Field(max_length=200)

def order(graph):
    nodes={n.id:n for n in graph.nodes}
    if len(nodes)!=len(graph.nodes): raise HTTPException(422,"Each node needs its own ID.")
    counts=dict.fromkeys(nodes,0); children={k:[] for k in nodes}
    for e in graph.edges:
        if e.source not in nodes or e.target not in nodes or e.target in children[e.source]:
            raise HTTPException(422,"Invalid or duplicate connection.")
        children[e.source].append(e.target);counts[e.target]+=1
    ready=deque(k for k,v in counts.items() if v==0)
    sorted_nodes=[]
    while ready:
        k=ready.popleft(); sorted_nodes.append(nodes[k])
        for dest in children[k]:
            counts[dest]-=1
            if counts[dest]==0:ready.append(dest)
    if len(sorted_nodes)!=len(nodes):raise HTTPException(422,"Remove the cycle to run this workflow.")
    return sorted_nodes

def validate(graph, lookup):
    agents=[]
    for node in order(graph):
        if node.kind=="join":continue
        agent=lookup("agent",node.agent)
        if node.agent not in agents:agents.append(node.agent)
        if node.kind=="plugin" and node.plugin not in PLUGINS:raise HTTPException(422,"Unknown plugin.")
        needs={"gmail":"Gmail","whatsapp":"WhatsApp"}.get(node.kind)
        if needs and needs not in agent["connectors"]:raise HTTPException(422,f"{agent['name']} needs a connected {needs} account.")
    if not agents:raise HTTPException(422,"Add an agent to this workflow.")
    return agents

async def run_graph(run, graph, lookup, save, recall=None):
    values={};used=set()
    async def ask(agent,secret,context,extra=""):
        if secret.get("connection_id"):
            c=lookup("connection",secret["connection_id"],True)
            secret.update(c["secret"],base_url=c["base_url"])
        if recall:
            context["past_experience"] = recall(agent["id"],run["task"])
            extra += "\nUse prior examples as reference only. Apply relevant user corrections and verify current facts."
        return await generate(agent["provider"],secret["key"],agent["model_id"],
            agent["instructions"]+"\n"+extra,json.dumps(context,ensure_ascii=False),base_url=secret.get("base_url",""))
    try:
        graph=Graph.model_validate(graph)
        lead=None
        for node in order(graph):
            incoming=[e for e in graph.edges if e.target==node.id]
            active=[e for e in incoming if e.source in values and e.contains.casefold() in values[e.source].casefold()]
            if incoming and not active:continue
            used.update(e.source for e in active)
            inputs=[values[e.source] for e in active]
            ctx={"overall_prompt":graph.instructions,"assignment":run["task"],"upstream_outputs":inputs}
            text="\n\n".join(inputs) or run["task"]
            if node.kind=="join": label="Merge context"
            else:
                agent=lookup("agent",node.agent,True);secret=agent["secret"]
                lead=lead or (agent,secret)
                label=agent["name"]
                if node.kind=="gmail":
                    label+=" / Gmail";text=json.dumps(await asyncio.to_thread(inbox,*secret["gmail"]),ensure_ascii=False)
                elif node.kind=="whatsapp":
                    label+=" / WhatsApp";await whatsapp(secret["whatsapp"],text)
                else:
                    extra=""
                    if node.kind=="plugin":
                        plugin=PLUGINS[node.plugin];extra=plugin["job"];label+=" / "+plugin["name"]
                        if node.plugin=="inbox-assistant":
                            if "gmail" not in secret:raise HTTPException(400,"Connect Gmail to the inbox plugin's agent.")
                            ctx["inbox"]=await asyncio.to_thread(inbox,*secret["gmail"])
                    text=await ask(agent,secret,ctx,extra)
            values[node.id]=text
            step={"agent":label,"node":node.id,"output":text}
            if node.kind in ("agent","plugin"):step["author_id"]=node.agent
            run["steps"].append(step)
            save("run",run)
        final=[s for k,s in values.items() if k not in used]
        run["result"]=final[0] if len(final)==1 else await ask(*lead,{"assignment":run["task"],"overall_prompt":graph.instructions,"branch_results":final},"Combine the branch results into a single final answer.") if lead else "\n\n".join(final)
        run["status"]="completed"
    except Exception as exc:
        run.update(status="failed",error=exc.detail if isinstance(exc,HTTPException) else "Workflow execution failed. Check the provider and connector settings.")
    save("run",run)
