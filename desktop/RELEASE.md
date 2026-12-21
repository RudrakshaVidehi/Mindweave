# Desktop release

Build from the repo root. All packages are written to `public/downloads/`. The landing page links to the versioned GitHub release. Windows opens the Studio inside a native WebView2 window. The earlier macOS and Linux downloads open the private local workspace in a browser.

## Integration resources

Use the redistributable resource tree from OpenCompany desktop 0.3.3. Your tree needs `app-root/`, `runtime/`, and `licenses/`. For the client, use an isolated OpenCompany checkout at `1bd25afbbb50a0761318728010f874c61adbaa5b`. Apply `python integrations/patch_client.py PATH_TO_OPENCOMPANY/client` once, then run `bun install --frozen-lockfile` in that checkout and `bun run build` in its `client` directory.

## Windows x64

Build on Windows with Python and NSIS 3.

```powershell
py desktop/build.py --resources C:/build/OpenCompany-desktop/resources --client-dist C:/build/OpenCompany/client/dist --makensis C:/tools/NSIS/makensis.exe
```

The graphical installer uses the current user's AppData folder. The setup components page offers a preselected desktop shortcut. Start Menu shortcuts also launch and quit the studio. Windows needs the Microsoft Evergreen WebView2 Runtime. Use the optional `--stage` build argument to retain the packaged payload for launcher testing. The advanced integration library may download locked dependencies on first use with progress in the browser. Uninstall from Installed apps. User data is retained.

## macOS and Linux

Build on Linux or WSL with Python, curl, tar, and dpkg-deb.

```sh
python3 desktop/fetch.py "$HOME/mindweave-cache"
python3 desktop/build_posix.py --cache "$HOME/mindweave-cache" --work "$HOME/mindweave-build" \
  --resources /build/OpenCompany-desktop/resources --client-dist /build/OpenCompany/client/dist
```

This produces an amd64 Debian package plus macOS app archives for Intel and Apple silicon. Use a new work directory after replacing the pinned resources or lockfile. Test both macOS architectures on Macs before advertising support as verified. Sign the Windows installer with the publisher's Authenticode certificate and sign and notarize the macOS apps with the publisher's Developer ID before broad distribution.

## Publish

Generate SHA-256 checksums from the final signed or unsigned binaries and upload the four packages plus `SHA256SUMS.txt` to the release. Set the website release version in `lib/brand.ts`. `NEXT_PUBLIC_DOWNLOAD_URL` can override the Windows URL and `NEXT_PUBLIC_SOURCE_URL` can override the repository link. For the GitHub Pages project site, set `MINDWEAVE_PAGES=1` before building and publish the generated `out/` directory.
