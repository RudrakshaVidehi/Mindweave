"""Cache verified Python, uv and Bun release archives for portable builds."""
import concurrent.futures, hashlib, json, subprocess, sys
from pathlib import Path
cfg=json.loads(Path(__file__).with_name("runtimes.json").read_text())
cache=Path(sys.argv[1]);cache.mkdir(parents=True,exist_ok=True)
def fetch(args):
    kind,target=args
    spec=cfg[kind];name=spec["assets"][target]["file"]
    base=spec["base"].format(**spec);check=spec["checksum"]
    manifest=subprocess.check_output(["curl","-fsSL","--retry","3",base+(name+".sha256" if check=="sidecar" else check)],text=True)
    digest=next(row.split()[0] for row in manifest.splitlines() if (check=="sidecar" or row.split()[-1].lstrip("*")==name))
    file=cache/name
    if not file.exists() or hashlib.file_digest(file.open("rb"),"sha256").hexdigest()!=digest:
        subprocess.run(["curl","-fLsS","--retry","3",base+name,"-o",str(file)],check=True)
    assert hashlib.file_digest(file.open("rb"),"sha256").hexdigest()==digest
    print(target,kind,"verified",flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    list(pool.map(fetch,[(k,t) for k in ("python","uv","bun") for t in ("mac-arm64","mac-x64","linux-x64")]))
