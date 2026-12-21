"""Build the Windows x64 installer from a redistributable OpenCompany desktop resource tree."""
import argparse
import json
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument("--resources",required=True,type=Path,help="OpenCompany 0.3.3 desktop resources")
parser.add_argument("--client-dist",required=True,type=Path,help="Pinned OpenCompany client built with integrations/patch_client.py")
parser.add_argument("--makensis",required=True,type=Path)
parser.add_argument("--stage", type=Path, help="Keep a copy of the assembled payload for launcher testing.")
args=parser.parse_args()
repo=Path(__file__).resolve().parents[1]
out=repo/"public/downloads"
out.mkdir(parents=True,exist_ok=True)
if json.loads((args.resources/"app-root/package.json").read_text())["version"]!="0.3.3":
    raise SystemExit("Expected OpenCompany 0.3.3 resources.")
with tempfile.TemporaryDirectory(prefix="mindweave-build-") as tmp:
    work=Path(tmp)
    payload=work/"payload"
    ignore=shutil.ignore_patterns("__pycache__", "*.pyc", ".venv", ".git")
    shutil.copytree(repo/"backend",payload/"backend",ignore=ignore)
    shutil.copytree(repo/"frontend",payload/"frontend")
    for name in ["runtime","licenses"]:
        shutil.copytree(args.resources/name,payload/"engine"/name,ignore=ignore)
    (payload/"engine/app-root").mkdir(parents=True,exist_ok=True)
    for entry in (args.resources/"app-root").iterdir():
        target=payload/"engine/app-root"/entry.name
        if entry.name=="client":
            shutil.copytree(args.client_dist,target/"dist")
        elif entry.is_dir():
            shutil.copytree(entry,target,ignore=ignore)
        else:
            shutil.copy2(entry,target)
    shutil.copy2(repo/"desktop/launch.pyw",payload)
    shutil.copy2(repo/"integrations/OpenCompany-LICENSE.txt",payload/"engine/licenses/OpenCompany-LICENSE.txt")
    # Store the website's PNG mark as a Windows ICO image.
    image=(repo/"public/icon-light-32x32.png").read_bytes()
    width,height=struct.unpack(">II",image[16:24])
    (payload/"app.ico").write_bytes(struct.pack("<HHHBBBBHHII",0,1,1,width%256,height%256,0,0,1,32,len(image),22)+image)
    runtime=payload/"engine/runtime"
    subprocess.run([runtime/"uv/uv.exe","pip","install","--python",runtime/"python/python.exe",
                    "--target",payload/"packages","-r",repo/"backend/requirements.txt",
                    "-r",repo/"desktop/requirements-win.txt"],check=True)
    if args.stage:
        shutil.copytree(payload, args.stage)
    # Delete only files installed by this build during uninstall.
    entries=sorted(payload.rglob("*"), key=lambda path:len(path.parts), reverse=True)
    commands=[]
    for entry in entries:
        rel=str(entry.relative_to(payload)).replace("$","$$")
        commands.append(('RMDir' if entry.is_dir() else 'Delete')+' "$INSTDIR\\'+rel+'"')
    manifest=work/"installed.nsh"
    manifest.write_text("\n".join(commands),encoding="utf-8-sig")
    binary="Mindweave-Setup-x64.exe"
    subprocess.run([args.makensis,"/V2",f"/DPAYLOAD={payload}",f"/DFILELIST={manifest}",
                    f"/DOUTPUT={work/binary}",repo/"desktop/setup.nsi"],check=True)
    shutil.copy2(work/binary,out/(binary+".part"))
    (out/(binary+".part")).replace(out/binary)
print("Built",out/binary)
