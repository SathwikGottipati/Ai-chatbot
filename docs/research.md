# Research review — 9 October 2026

This is a focused review of recent, relevant arXiv papers and official integration
documentation. It is not an exhaustive reading of all arXiv publications.
Architecture choices below are engineering inferences; no paper proves this
implementation is the best customer-support system.

| Source | Relevant evidence | Decision and limitation |
|---|---|---|
| [Small Language Models are the Future of Agentic AI](https://arxiv.org/html/2506.02153v3), 2025 | Position paper argues that repetitive, bounded agent tasks can suit smaller models. | Use local inference for bounded source-based phrasing and summaries; this is a position, not a benchmark of our workload. |
| [Qwen3 Technical Report](https://arxiv.org/abs/2505.09388), 2025 | Describes dense/MoE models and thinking/non-thinking operation. | Installed Qwen3 8B is a baseline; use non-thinking answers and summaries. Evaluate a smaller candidate before selecting by size alone. |
| [Qwen3-ASR Technical Report](https://arxiv.org/html/2601.21337v1), January 2026 | Describes 0.6B/1.7B recognition models and multilingual evaluation. | Evaluate as an STT alternative. Reported batch throughput/TTFT is not browser-to-audio latency. |
| [Qwen3-TTS Technical Report](https://arxiv.org/html/2601.15621v1), January 2026 | Describes streaming speech generation and two tokenizers. | Keep TTS replaceable; test intelligibility and first-audio time on the target host. No voice cloning is needed. |
| [Full-Duplex Interaction: HumDial Challenge](https://arxiv.org/html/2604.21406v1), April 2026 | Evaluates interruptions, overlap and turn negotiation. | Test interaction behavior separately from word accuracy; a fast response alone is insufficient. |
| [Survey of Full-Duplex Spoken Dialogue Systems](https://arxiv.org/html/2606.19453v1), June 2026 | Distinguishes architectural levels, interaction types and conversation states; notes gaps between potential and observed behavior. | Distinguish LiveKit barge-in from learned full-duplex speech. Expose clear voice states in the UI. |
| [AdaptDuplex](https://arxiv.org/html/2609.29217v1), September 2026 | Explores adaptive windows, explicit interaction decisions and nonblocking external reasoning. | Useful direction for future turn control. The paper uses Qwen3-Omni and substantial training; it is not a small drop-in Ollama backend. Its benchmark latencies are not hardware-matched. |

## Official implementation sources

- [LiveKit Ollama plugin](https://docs.livekit.io/agents/models/llm/ollama/):
  confirms local-model integration through the OpenAI-compatible plugin. The
  implementation calls Ollama directly for grounded answers and optional summaries.
- [LiveKit pipeline nodes](https://docs.livekit.io/agents/logic/nodes/): a completed-turn hook can schedule explicit speech. Our hook calls the shared
  support service, which uses retrieval followed by Ollama phrasing. The installed
  SDK skips response generation without an LLM, so the hook explicitly schedules
  `session.say` and raises `StopResponse` to avoid automatic generation.
- [LiveKit turn handling](https://docs.livekit.io/agents/logic/turns/): ground
  interruption and endpointing configuration in the installed SDK version.
- [LiveKit Inference](https://docs.livekit.io/agents/models/inference/):
  managed STT and TTS using the same LiveKit project credentials. The worker uses
  this path to avoid provisioning separate speech services.
- [Ollama chat API](https://docs.ollama.com/api/chat): direct local answer and summary calls,
  bounded generation, no browser access to the inference endpoint.
- [Jira REST v3](https://developer.atlassian.com/cloud/jira/platform/rest/v3/)
  and [attachments](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/):
  server-side issue operations and separate screenshot upload.
- [Intercom's Messenger accessibility work](https://www.intercom.com/blog/messenger-accessibility/):
  a human-authored engineering reference for semantics, keyboard controls, live
  announcements and contrast. Adopt the principles without copying its branding.

## Validation needed before claiming performance

Use held-out paraphrases, ambiguous topics, unsupported requests and malicious
instructions. Score correct article selection, wrong confident answers, handoff
quality, citation correctness, ticket-field completeness and task completion.
Track confirmed resolution separately from answer delivery.

The current 20-question retrieval set is a small synthetic smoke/regression set;
it is not an independent benchmark. Add a held-out evaluator-authored set.
For voice, include multiple speakers/accents, background speech, interruptions,
pauses and packet loss. Compare on identical hardware with warm/cold runs and
report p50/p95, memory and cost. For summaries, measure factual omissions and
unsupported additions. No measured latency or quality superiority is claimed.
