# Mindweave

Mindweave is a desktop and self-hosted workspace for AI specialists. Create an agent, connect a model, assign a task, and combine specialists into visual workflows that pass results from one step to the next.

[Website](https://rudrakshavidehi.github.io/Mindweave/) · [Desktop downloads](https://github.com/RudrakshaVidehi/Mindweave/releases/latest)

## Install

| Platform | Package | Start |
| --- | --- | --- |
| Windows x64 | `Mindweave-Setup-x64.exe` | Finish the installer or open Mindweave from Start. |
| macOS Apple silicon | `Mindweave-mac-arm64.tar.gz` | Extract with Archive Utility, place Mindweave in Applications, and open it. |
| macOS Intel | `Mindweave-mac-x64.tar.gz` | Extract with Archive Utility, place Mindweave in Applications, and open it. |
| Debian / Ubuntu x64 | `Mindweave-linux-x64.deb` | Install with your package manager and open Mindweave from Applications. |

Check downloads against `SHA256SUMS.txt` in the release. Windows 0.3.0 includes a desktop shortcut selected by default and runs Studio in a native WebView2 window. The macOS and Linux 0.2.0 downloads open the local workspace in the browser. The desktop integration engine prepares its own dependencies in the background on first use. These builds are distributed without publisher signing. macOS may block the app under Gatekeeper. See [build and signing information](desktop/RELEASE.md).

## Use the workspace

1. Create an agent and choose a specialist jelly avatar, a model, and instructions. Connect a provider with your own key. Model discovery depends on that provider and account.
2. Select the agent in the sidebar, enter a task, and run it. Expand the history for the result. If you enabled Gmail on that agent, the five latest inbox messages can be included in its model context. If you enabled WhatsApp Business on that agent, a solo assignment sends its answer to the configured recipient.
3. Open **Experience** on an agent. It saves up to 40 excerpts from successful runs. Mark examples helpful or leave a correction. Future tasks can include up to three relevant examples or corrections in model context. You can pause learning and forget individual examples. This applies to solo assignments and model steps in workflows. The base model and connector permissions stay fixed.
4. Click **Combine agents**, write the overall prompt, and add nodes. Connect **Output** to **Input**. An optional text condition runs the handoff when that text appears in the upstream output. The builder supports agent tasks, context merges, Gmail reads, WhatsApp sends, and built-in plugin routines. Runs produce step outputs and a final result.
5. Open **Library** for the companion integration workspace, which lists additional OpenCompany connectors and plugins. It has its own connection and account setup. Adding a card from that catalog does not create a node in Mindweave.
6. Open your profile to edit the workspace display name, contact email, bio, and avatar. On hosted installations, the sign-in email belongs to your account.

### Task spaces, schedules and diagrams

- **New task** creates a separate task space with an empty agent list. Switch between saved spaces in the sidebar. The diagram editor also keeps an unsaved draft in the current app profile.
- Select **Manage** to archive or restore agents. Replace archived agents in a saved workflow before running it again.
- Choose **Every day**, local time, a time zone and a task in an agent's Schedule. Schedules run while the app or hosted studio is running. A missed daily run can start later the same local day after the service comes back online.
- In **Combine agents**, set a master prompt and choose which agents the planner can use. Generate a diagram and review it before saving. Add agent, model, merge, Gmail, WhatsApp or plugin steps. Drag outputs to inputs or click the ports in sequence. Set a provider and model independently for any Model step.
- **Refresh models** reloads the selected provider's own catalog using its saved connection.

### Gmail and WhatsApp

Open **Connect Gmail or WhatsApp** in the sidebar. After connecting an account, enable it in an agent's **Connected apps** panel.

For Gmail, enable Gmail API in Google Cloud and create an OAuth client. Use **Desktop app** credentials on desktop. In hosted mode use a **Web application** client with `https://YOUR-STUDIO-DOMAIN/apps/gmail/callback` authorized. Paste the client JSON in the app and complete consent in the browser. Gmail uses read-only scope and loads the five latest inbox messages. If your OAuth consent screen is in testing mode, make the Gmail account a tester. Google Workspace administrators may also need to authorize the app. App-password IMAP remains available for accounts that allow it.

For WhatsApp, use a Meta WhatsApp Business Cloud API number and access token. To receive text messages, connect on an HTTPS-hosted Studio and add the Meta app secret in Mindweave. Register the displayed callback URL and verification token in Meta, then subscribe to **messages**. Mindweave validates the callback signature and separates incoming messages by workspace connection. For outgoing WhatsApp steps, set a recipient on the agent and add **Send WhatsApp** explicitly. The standard Meta messaging-window rules apply.

The desktop service runs on loopback. Closing its browser tab leaves the service active. Prompt and output history stays in the workspace database. Data included in a model or connector request is processed by that service.

## Run from source

Use Python 3.12+ and uv. On Windows:

```powershell
uv venv backend/.venv --python 3.12
uv pip install --python backend/.venv/Scripts/python.exe -r backend/requirements.txt
.\backend\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend
```

On macOS or Linux:

```sh
uv venv backend/.venv --python 3.12
uv pip install --python backend/.venv/bin/python -r backend/requirements.txt
# Generate once and keep this key private and stable across restarts.
export ORBIT_VAULT_KEY="$(backend/.venv/bin/python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())')"
backend/.venv/bin/python -m uvicorn main:app --app-dir backend
```

Open [the workspace](http://127.0.0.1:8000) or [API docs](http://127.0.0.1:8000/docs). For the marketing site, use Node.js 24 and pnpm, run `pnpm install --frozen-lockfile` and `pnpm dev`, then open [the site](http://localhost:3000).

## Self-host over HTTPS

Point two DNS names at a Docker host. Set `SITE_DOMAIN` and `STUDIO_DOMAIN` to those hostnames and set `VAULT_KEY` to the output of `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`. Keep the key and workspace volume backed up together. Run `docker compose up -d --build`. Caddy serves the landing page and studio over HTTPS on the configured domains. Sign up at the studio domain to create a private workspace.

The included deployment uses one FastAPI worker with SQLite and in-process runs. Keep the workspace volume attached. Restarts mark active runs interrupted. The hosted studio uses cloud model endpoints. The optional advanced connector workspace requires a separately hosted integration service with its own sign-in and access controls. Set `INTEGRATION_URL` to its HTTPS address if deployed. Gmail and WhatsApp built-in steps use their provider credentials directly.

## Repository layout

| Directory | Purpose |
| --- | --- |
| `app/`, `components/`, `lib/` | Next.js landing site and jelly artwork |
| `frontend/` | Studio, workflows, profiles, and experience UI |
| `backend/` | Agent execution, accounts, connectors, and SQLite persistence |
| `desktop/` | Packaging for Windows, macOS, and Linux |
| `deploy/` | Container and reverse-proxy setup |
| `integrations/` | Advanced catalog bridge and upstream license |
| `tests/` | Workflow, experience, and hosted smoke checks |

With the studio dependencies installed, run `python -m unittest discover -s tests` and `python tests/hosted_smoke.py` from the project root.

Mindweave packages the MIT-licensed OpenCompany integration engine. Provider icons are from LobeHub Icons. Their notices are in [integrations](integrations/OpenCompany-LICENSE.txt) and [frontend/icons](frontend/icons/).
