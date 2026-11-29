# Product

<!-- impeccable:product-schema 1 -->

## Platform
web

## Stack
User approved the recommended React + TypeScript client and Python API/LiveKit
worker on 9 October 2026. Deployment target is undecided.

## Users
Customers looking for help on the AugustInnovate website; support staff receiving
complete Jira requests. The supplied assignment also lists manager analytics and
agent-assistance tracks; these are not confirmed as core implementation scope.

## Product Purpose
Resolve questions using a knowledge base, escalate unresolved issues to Jira,
return ticket numbers and let customers check their requests.

## Operating Context
Hackathon challenge, 1–10 October 2026. Dummy data only. Website iframe embedding,
mobile usability, source links, server-side credentials and three-step completion.

## Capabilities and Constraints
User explicitly prioritizes generative voice with search-grounded answers despite
the rubric's preference for minimal LLM use. Use LiveKit for speech and Ollama
for local inference. Jira changes require a reviewed request. UI must feel carefully
designed; code must be readable and maintainable, without false authorship claims.
User chose direct implementation from researched references rather than mockups.

## Evidence on Hand
Read Overview, assignment and Criteria in the supplied workbook; Teams excluded.
Thirty synthetic help articles are in data/articles.json. Ollama has qwen3:8b
installed. LiveKit and Deepgram are configured server-side; Jira targets ACT.
The user supplied the August logo and pinned a LiveKit call-screen screenshot as
the voice UI reference. Live website branding and current rendered layouts could
not be inspected in the browser because access was denied.

## Product Principles
- Show the source and admit when the knowledge base is insufficient.
- Use the same support workflow for typed and spoken questions.
- Let users review externally visible actions.
- Keep text useful when speech or inference is unavailable.
- Label demo content and integration states honestly.

## Current interface direction
The user requested a voice-first experience matching LiveKit's simple call UI:
real audio visualization, explicit Start/End call and microphone controls, with
chat, help, and requests accessible. Keep the draggable website widget and supplied
August logo. Do not imply camera or screen-sharing support.
