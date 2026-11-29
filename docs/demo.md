# Demo and go-live notes

## Five-minute pitch outline

**0:00–0:40 — Problem.** Customers repeat questions already answered in help
articles. When escalation is needed, agents receive incomplete requests. The goal
is fewer unnecessary tickets and better information in the tickets that remain.

**0:40–1:30 — Answer with evidence.** In the interface, ask how to reset
a password, show the approved article link and mark whether it solved the issue.
State that the demo knowledge base is synthetic. Do not claim a measured
deflection rate from synthetic examples.

**1:30–2:30 — Escalation.** Ask an unsupported question. Show the explicit handoff,
review the draft and submit a ticket to the configured Jira sandbox. Display the
actual issue key and inspect the populated fields. If live Jira is unavailable,
say so; a local DEMO key is not a live-integration demonstration.

**2:30–3:15 — Status.** Ask about that ticket and fetch the current Jira status.
Demonstrate that another support session cannot read it simply by guessing a key.

**3:15–4:00 — Voice.** When configured and tested, speak a question, show the source
in the transcript and interrupt playback. Demonstrate the text fallback. Explain
that speech uses the same support workflow and cannot secretly create a ticket.

**4:00–5:00 — Value and architecture.** Explain search-first answering, optional
local summaries, server-side credentials and the iframe deployment. State the
measured results and current limitations honestly. Live integrations and browser verification
must be completed before this script can be demonstrated end to end.

## Before a sandbox demo

- Confirm core challenge tracks and the scoring treatment of speech models.
- Verify the implemented iframe on the actual host after browser access is available.
- Configure the Jira sandbox and validate required field names/IDs.
- Run create, status and screenshot tests against dummy Jira data.
- Configure LiveKit Cloud credentials and start the worker; test actual microphone audio.
- Test desktop/mobile, keyboard/screen reader, blocked microphone and failure states.
- Replace or approve synthetic policies before showing anything as real product help.

## Before public launch

Implement verified customer login/authorization, origin restrictions, shared rate
limiting and abuse controls, attachment scanning, data retention and deletion,
Jira reconciliation, secret rotation, logs without sensitive content, backup and
restore, monitoring and a support owner. Review iframe microphone permissions
and CSP on the actual host. Load-test the speech hardware and define capacity.
No public site has been modified or deployed by this work.
