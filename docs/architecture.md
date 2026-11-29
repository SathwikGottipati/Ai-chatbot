# Architecture: reliable support with optional local intelligence

## Decision

Use an embedded web client, a single support API, a deterministic search/workflow
core, server-side Jira access, and a separately deployed LiveKit speech worker.
The user chose generative voice with grounded answers despite the rubric tradeoff.
By default no AI is used: answers come from the retrieved article and fixed replies.
Optional AI (any OpenAI-compatible API, or the opencode CLI with tools turned off)
can reword the retrieved source; it cannot execute Jira actions, and the article is
shown if it fails.
This is a workload-specific recommendation, not a measured claim of universally best architecture.

The AI provider is a setting (`AI_PROVIDER=none|openai|opencode`). A local model
served by Ollama works through the OpenAI-compatible option. No model size or
latency winner has been established here; test on the target hardware first.

```mermaid
flowchart TB
    Host[AugustInnovate website] --> Frame[Isolated iframe: text, voice, ticket review]
    Frame -->|HTTPS + session capability| API[Support API]
    Frame <-->|WebRTC audio + structured data| LK[LiveKit room]
    LK <--> Worker[Voice worker: STT → completed-turn hook → TTS]
    Worker -->|Authenticated internal request| API
    API --> Workflow[Validated support workflow]
    Workflow --> Search[BM25 search + coverage and ambiguity gates]
    Search --> KB[30 synthetic help articles]
    Workflow --> DB[(SQLite: sessions, feedback, ticket ledger)]
    Workflow -->|Reviewed ticket / scoped status| Jira[Jira sandbox REST API]
    Search -->|Selected article + question| AI[Optional AI provider]
    AI -->|Checked answer + source ID, or article on failure| API
```

## Three-step customer path

1. Type or speak the issue. The response includes an approved article and its link,
   or explicitly says a reliable answer was not found.
2. If unresolved, review an editable request with summary, description, category
   and priority. Capture any screenshot separately; do not send secrets.
3. Confirm submission; display the real Jira key only after Jira returns it.

The first response may also include the draft so that opening and reviewing it
does not require a second model call. "Did this solve your problem?" records
feedback, not an assumed resolution. A status query only accesses tickets owned
by the current session.

## Retrieval and actions

- BM25 is sufficient as a testable baseline for 30–50 curated articles. Its score
  is not a probability. Coverage and top-result margin gates cause abstention
  rather than confident invention. The current thresholds need held-out tuning.
- Add hybrid embeddings/reranking only if a held-out paraphrase set demonstrates
  meaningful missed-answer improvements without unacceptable false answers.
- Priority defaults to Medium. The user reviews it; urgent wording alone does
  not silently become an operational emergency or SLA promise.
- Creation uses a durable reservation and request ID. Repeated submissions return
  the existing key. An ambiguous network failure blocks automatic retries and
  requires reconciliation using the request label in Jira.
- The model receives no Jira credentials and has no tool-execution authority.
  Read-only suggestions and externally visible actions remain separate.

## Voice

LiveKit supplies transport and interruption handling. A completed-turn hook
calls the shared support service and schedules its answer for speech. A VAD-assisted
STT/TTS cascade is the initial implementation. It supports interruptible speech,
but it is not a trained end-to-end full-duplex speech model.

Speech recognition is selectable: `STT_PROVIDER=livekit` uses LiveKit Inference,
while `STT_PROVIDER=deepgram` uses the LiveKit Deepgram plugin and a server-side
`DEEPGRAM_API_KEY`. The current local configuration uses Deepgram Nova-3.
TTS remains Fish Audio S2.1 Pro through LiveKit Inference. Answers still come
from the grounded support service. No local speech servers are required.
A LiveKit greeting-audio session has been verified; a real microphone conversation
still needs user testing.

Test silence, short pauses, interruption, background voices, network loss,
microphone denial, reconnect and cancellation. Measure end-of-turn to first
audible response, interruption stop time, STT word error rate, and successful
support completion. Report p50 and p95 on the named hardware and network.

## Iframe integration contract

The `/embed` route is a standalone UI; serve it over HTTPS in deployment. Use
`allow="microphone; autoplay"`, a descriptive iframe title, and an origin-specific
host Permissions-Policy. Serve the widget on a separate origin, with a restricted
`frame-ancestors` CSP allowlist. Host CSS must not leak into it.

Use explicit `postMessage` origin and `event.source` validation if resizing or
closing messages are added. Never pass Jira keys, API secrets, or session bearer
tokens in query parameters. Store the session capability in iframe sessionStorage
with graceful handling when third-party storage is unavailable. Do not rely on
third-party cookies. Only request microphone access after a user action.

## Deployment

Deploy the static UI and API behind one HTTPS origin, with `/api` reverse-proxied
to FastAPI. Run the LiveKit worker near the speech inference services. LiveKit
Cloud is the simplest managed transport option; a self-hosted instance adds
TLS, TURN, firewall and operations work. A remote worker cannot reach a developer
laptop's `localhost` AI endpoint. In production, colocate private inference
or use a private network between the services.

The current single-process SQLite design is appropriate for a local hackathon
demo. Before public launch: verified customer authentication, authorization
mapping, shared rate limits, retention/purge policy, attachment scanning, measured
load limits, telemetry redaction, backups and Jira reconciliation must be implemented.
Move to Postgres/shared rate limiting when multiple API replicas are needed.

## Implemented visual direction

A compact support desk, built directly from references as requested: readable
article-led conversation, concise instructions,
visible source links, one clear primary action and an explicit human handoff.
Use real buttons, keyboard access, visible focus, restrained colour, generous
line height, transcript announcements and reduced-motion support. Voice states
must distinguish connecting, listening, speaking, muted and failed. Preserve a
fully usable text path throughout.

Avoid fabricated staff avatars, fake response-time promises, decorative metrics,
gradient orbs and an oversized chatbot landing page. Match the actual site once
its visual branding can be verified. Browser access to AugustInnovate was denied,
so no claim of visual brand fidelity is made.

## Generative-answer boundary

The model receives the question and a single selected article, with a structured
answer/article ID schema. Invalid output, an unrecognized source ID, or a model
network failure falls back to the article text and a visible notice. The schema
validates shape and source identity; it cannot prove sentence-level factual
entailment. Human evaluation of groundedness remains required. Weak retrieval
never invokes generation. No frontier duplex model training or benchmark
performance has been reproduced here.
