"""Assemble relocatable native bundles on Linux, using previously verified archives."""
import argparse, hashlib, json, os, plistlib, shutil, subprocess, tarfile, tempfile, zipfile
from pathlib import Path

repo=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
for flag in ('cache','resources','client-dist','work'):parser.add_argument('--'+flag,required=True,type=Path)
parser.add_argument('--prepare',action='store_true')
args=parser.parse_args()
work=args.work;work.mkdir(parents=True,exist_ok=True)
cfg=json.loads((repo/'desktop/runtimes.json').read_text())
out=repo/'public/downloads';out.mkdir(exist_ok=True)
common=work/'common'
ignore=shutil.ignore_patterns('__pycache__','.venv','*.pyc')
if not common.exists():
    common.mkdir();shutil.copytree(args.resources/'app-root',common/'app-root',ignore=shutil.ignore_patterns('client','.venv','__pycache__'));shutil.copytree(args.client_dist,common/'app-root/client/dist')
    shutil.copytree(args.resources/'licenses',common/'licenses')
targets=['linux-x64','mac-arm64','mac-x64']
def unpack(target,component):
    base=work/target/'runtime'/component
    if base.exists():return
    spec=cfg[component]['assets'][target];archive=args.cache/spec['file']
    base.mkdir(parents=True)
    if archive.suffix=='.zip':
        with zipfile.ZipFile(archive) as z:
            binary=next(k for k in z.namelist() if k.endswith('/bun'));(base/'bun').write_bytes(z.read(binary));(base/'bun').chmod(0o755)
    else:
        subprocess.run(['tar','-xf',str(archive),'--strip-components='+str(spec['strip']),'-C',base],check=True)
for t in targets:
    for c in ('uv','python','bun'):unpack(t,c)
uv=work/'linux-x64/runtime/uv/uv'
python=work/'linux-x64/runtime/python/bin/python3'
for t,platform in zip(targets,['x86_64-manylinux_2_28','aarch64-apple-darwin','x86_64-apple-darwin']):
    packages=work/t/'packages'
    if not packages.exists():
        lock=(repo/'backend/requirements.txt').read_text()
        req=work/'requirements-posix.txt';req.write_text(lock)
        subprocess.run([uv,'pip','install','--python',python,'--python-platform',platform,'--only-binary',':all:','--target',packages,'-r',req],check=True)
    if args.prepare:continue
    with tempfile.TemporaryDirectory(dir=work) as tmp:
        stage=Path(tmp);mac=t.startswith('mac')
        app=stage/'Mindweave.app';root=app/'Contents/Resources' if mac else stage/'opt/mindweave'
        root.mkdir(parents=True)
        for src,dest in [(common,root/'engine'),(work/t/'runtime',root/'engine/runtime'),(packages,root/'packages'),(repo/'frontend',root/'frontend'),(repo/'backend',root/'backend')]:
            shutil.copytree(src,dest,symlinks=True,ignore=ignore)
        shutil.copy2(repo/'desktop/launch_posix.py',root)
        shutil.copy2(repo/'integrations/OpenCompany-LICENSE.txt',root/'engine/licenses/OpenCompany-LICENSE.txt')
        if mac:
            launcher=app/'Contents/MacOS/Mindweave';launcher.parent.mkdir()
            launcher.write_text('#!/bin/sh\ncd "$(dirname "$0")/../Resources" || exit 1\nexec ./engine/runtime/python/bin/python3 launch_posix.py "$@"\n');launcher.chmod(0o755)
            (app/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundleName':'Mindweave','CFBundleDisplayName':'Mindweave','CFBundleIdentifier':'com.mindweave.studio','CFBundleExecutable':'Mindweave','CFBundlePackageType':'APPL','CFBundleShortVersionString':'0.2.0','CFBundleVersion':'2','LSMinimumSystemVersion':'11.0'}))
            file='Mindweave-'+t+'.tar.gz'
            subprocess.run(['tar','-czf',stage/file,'-C',stage,'Mindweave.app'],check=True)
        else:
            launcher=root/'mindweave';launcher.write_text('#!/bin/sh\ncd /opt/mindweave || exit 1\nexec ./engine/runtime/python/bin/python3 launch_posix.py "$@"\n');launcher.chmod(0o755)
            entry=stage/'usr/share/applications/mindweave.desktop';entry.parent.mkdir(parents=True);entry.write_text('[Desktop Entry]\nName=Mindweave\nType=Application\nExec=/opt/mindweave/mindweave\nIcon=mindweave\nTerminal=false\nCategories=Office;\n')
            icon=stage/'usr/share/icons/hicolor/32x32/apps';icon.mkdir(parents=True);shutil.copy2(repo/'public/icon-light-32x32.png',icon/'mindweave.png')
            ctrl=stage/'DEBIAN';ctrl.mkdir();(ctrl/'control').write_text('Package: mindweave\nVersion: 0.2.0\nArchitecture: amd64\nMaintainer: Rudraksha Videhi <videhirudraksha@gmail.com>\nDepends: libc6 (>= 2.28), xdg-utils\nDescription: Personal AI workspace and visual workflow editor\n')
            file='Mindweave-linux-x64.deb';subprocess.run(['dpkg-deb','--root-owner-group','-Zgzip','-z2','--build',stage,work/file],check=True)
        shutil.copy2(stage/file if mac else work/file,out/file)
        print('Built',file,flush=True)
