"""Export public library metadata from the pinned OpenCompany source."""
import json
import sys
from pathlib import Path

root = Path(sys.argv[1])
def read(path):
    return json.loads((root / path).read_text(encoding="utf8"))
providers = read("server/config/credential_providers.json")["providers"]
apps = read("server/config/employee_apps.json")["apps"]
starters = read("client/src/features/home/hire/starters.json")
cards = []
for key, entry in providers.items():
    if entry.get("_abstract") or key.startswith("_"):
        continue
    spec = {**providers.get(entry.get("extends"), {}), **entry}
    cards.append({"id":key, "name":spec["name"], "group":spec.get("category_label","Other"),
                  "description":spec.get("description",""), "publisher":spec.get("publisher",""),
                  "apps":[a["name"] for a in apps.values() if a.get("provider_id")==key]})
out = Path(__file__).resolve().parents[1] / "frontend" / "library.json"
out.write_text(json.dumps({"connectors":cards,"plugins":[{"id":s["id"],"name":s["label"],
    "description":s["summary"],"apps":s["apps"],"skills":s["skills"],"job":s["job"]} for s in starters]},
    ensure_ascii=False,indent=2), encoding="utf8")
print(len(cards), "connector cards;", len(starters), "plugins")
