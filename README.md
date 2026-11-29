# August Support

Search-first support for the AugustInnovate hackathon. The reference workbook's
Overview, assignment and Criteria tabs were read; the Teams tab was excluded.
All included help content is synthetic and is not a statement of AugustInnovate policy.

## Current implementation

The Python API provides article search with source links, conservative handoff,
reviewed ticket creation, session-scoped ticket status, feedback, fixed replies for
common messages, optional AI wording of article answers, optional summaries, and a LiveKit voice-worker integration. Jira supports explicit
local demo mode and live REST API mode. Live mode never falls back to fake tickets.

The React/TypeScript frontend includes conversation, article library, request review/status,
a voice-first call stage with LiveKit’s BarVisualizer, microphone selection, mute,
and transcript access, plus a standalone iframe route. Calls remain connected
while switching between Voice, Chat, Help, and Requests. The host preview has a draggable
widget and launcher, saved positioning, keyboard movement (arrows, Shift + arrows,
Home to reset), and viewport bounds. Closing it preserves the conversation and ends voice capture.
A LiveKit greeting-audio session was smoke-tested.
Jira ACT permissions and Task fields were checked; creating an actual Jira ticket,
microphone/audio round trips, rendered browser layouts and deployment are **not verified**. Browser access was denied; no workaround was used.
Neither a research result nor a successful unit test is a production-readiness claim.

## How to run it (step by step)

Works out of the box with **no AI keys, no Jira and no voice keys**. Answers come
from the help articles, and support requests are saved locally as demo tickets.

### What you need first (one time only)

| Tool | Check if you have it | How to install |
|---|---|---|
| Git | `git --version` | https://git-scm.com/downloads |
| uv (runs Python 3.12 for you) | `uv --version` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Node.js 20 or newer | `node --version` | https://nodejs.org (pick "LTS") |

You do **not** need to install Python yourself. uv downloads Python 3.12 on its own.

### Step 1: Get the code

```sh
git clone https://github.com/SathwikGottipati/Ai-chatbot.git
cd Ai-chatbot
```

### Step 2: Create your settings file

```sh
cp backend/.env.example backend/.env
```

Leave it as it is for now. The defaults are: no AI, demo tickets, voice off.
Never upload `backend/.env`. It is already in `.gitignore`.

### Step 3: Install everything (one time only)

```sh
make setup
```

No `make` on your computer? Run these two lines instead:

```sh
cd backend && uv sync --extra dev --extra voice --python 3.12 && cd ..
cd web && npm ci && cd ..
```

### Step 4: Start the backend (Terminal 1)

```sh
make api
```

Wait until you see `Application startup complete`. Keep this terminal open.
To check it is working, open http://127.0.0.1:8000/api/health in your browser.
You should see `"status": "ok"`.

Without `make`: `cd backend && uv run uvicorn support.api:create_app --factory --reload --host 127.0.0.1 --port 8000`

### Step 5: Start the website (Terminal 2)

Open a **new** terminal window, go to the `Ai-chatbot` folder, then run:

```sh
make web
```

Without `make`: `cd web && npm run dev`

### Step 6: Open it and try it

Open **http://127.0.0.1:5173** in your browser and click the chat button.
Try typing:

- `hi`
- `I forgot my password`
- `How do I download an invoice?`
- `talk to a human` (opens a support request form)

Other pages: `/embed` is the chat widget on its own, and
`/embed-example.html` shows how a website puts the widget in an iframe.

### Step 7: Stop it

Press `Ctrl + C` in both terminals.

### Run the tests (optional)

```sh
make check
```

This runs the backend tests, the code checker and the website build.

### Common problems

| Problem | Fix |
|---|---|
| `uv: command not found` | Close and reopen the terminal after installing uv. |
| `address already in use` on port 8000 or 5173 | Something else is using that port. Stop it, or restart your computer. |
| Website shows "Failed to fetch" or errors | The backend (Step 4) is not running. Start it first. |
| "Your support session has expired" | Refresh the page. |
| "Voice isn't configured yet" | Normal. Voice needs LiveKit keys (see **LiveKit** below). Chat still works. |
| `npm ci` fails | Delete `web/node_modules` and run `npm ci` again. Check `node --version` is 20 or newer. |

### Optional extras (all set in `backend/.env`, restart the backend after changes)

- **AI wording:** see **AI (optional)** below.
- **Real Jira tickets:** see **Jira** below.
- **Voice:** see **LiveKit** below. It needs a third terminal.

### For developers

The API explorer is at http://127.0.0.1:8000/docs. Create a session using
`POST /api/sessions`, then send its token as `Authorization: Bearer <token>`.
Tokens expire after 24 hours. They are bearer capabilities for this demo, not
customer identity verification. Keep a session token out of URLs and logs.
The dev server proxies `/api` to the Python service. LiveKit is lazy-loaded when
voice is opened. All fonts are self-hosted.

## Integrations

**Jira:** Set `JIRA_MODE=live` and configure the sandbox URL, email, API token,
project key, issue type and optional component in `backend/.env`. Ensure the
project supports Low/Medium/High priority names. Validate project field metadata
before a demo; required custom fields need an explicit mapping. Never put Jira
credentials into browser code. Screenshot uploads accept PNG/JPEG under 5 MB;
demo mode explicitly reports that uploads need Jira.

**AI (optional):** No AI key is needed. With `AI_PROVIDER=none` (default) the bot
answers from the help articles and gives fixed replies to common messages
(greetings, thanks, "who are you", "talk to a human"). To reword answers with AI,
set `AI_PROVIDER=openai` with `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` for any
OpenAI-compatible API (OpenCode Zen, OpenRouter, Groq, or local Ollama at
`http://localhost:11434/v1`), or `AI_PROVIDER=opencode` to use the opencode CLI
on this machine. The opencode agent runs with all tools turned off. If AI fails or
times out, the help article is shown instead. AI also powers the optional
summary endpoint, whose output must be reviewed.

**Embedding:** `FRAME_ANCESTORS` lists the sites allowed to embed the widget; it
is sent by the API and by the Vite dev/preview server. If you host the built
files elsewhere, send `Content-Security-Policy: frame-ancestors <same value>`
there too. Hosts that send no referrer must load `/embed?parent=<host origin>`.

**LiveKit:** Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`
in `backend/.env` using your LiveKit Cloud project. Spoken replies use LiveKit
Inference. Speech recognition defaults to LiveKit Inference; set
`STT_PROVIDER=deepgram`, `DEEPGRAM_API_KEY`, and `DEEPGRAM_MODEL=nova-3` to use
your own Deepgram account instead. The local configuration uses that Deepgram path.
No separate local speech servers are required. The internal worker credential
is derived server-side, with an optional `VOICE_SERVICE_SECRET` override.
From `backend/`, run:

```sh
uv run python -m support.voice download-files
uv run python -m support.voice dev
```

The API signs short-lived, room-specific participant tokens and dispatches the
named worker. The worker calls the same support service as typed chat and publishes
structured answers on `support.answer`. Voice does not submit tickets: the user
reviews the draft in the interface. Service configuration does not prove
worker availability; the frontend must handle connection failure and timeout.

## Design and architecture

- [Architecture and decisions](docs/architecture.md)
- [Research review and limitations](docs/research.md)
- [Requirements and delivery status](docs/requirements.md)
- [Demo and go-live checklist](docs/demo.md)

Research date: 9 October 2026. This is a focused review of relevant recent papers,
not an exhaustive survey of every paper on arXiv.
