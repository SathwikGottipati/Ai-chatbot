# Requirements grounded in the workbook

Source: [Hackathon Challenge 2026](https://docs.google.com/spreadsheets/d/1nYX6suMUITy-iR3fbvpQZRSJFxU7Vbx-OWNbKxq1rgs/edit?gid=1587858506).
Read Overview A1:Z80, assignment A1:Z100 and Criteria A1:Z100 on 9 October 2026.
Teams was not read. Source cells were not edited.

## Core requirements

| Requirement | Current status |
|---|---|
| Search the knowledge base and cite an article | API implemented; 30 synthetic articles |
| Handoff when an answer is uncertain | Implemented with draft |
| Jira summary, description, issue type and priority | REST adapter implemented, not live-tested |
| Screenshots | Validated PNG/JPEG upload endpoint; live Jira required |
| Return the Jira key and current status | Implemented; session ownership enforced |
| No credentials in the website | Server-side configuration; frontend uses authenticated API calls |
| Website iframe | Architecture specified; client implemented; rendered verification blocked |
| Voice / speech | LiveKit worker imports; end-to-end audio unverified |
| Ollama / SLM | Grounded answer and optional summary adapters; grounded answer inference smoke-tested |
| Mobile and accessible interface | Responsive CSS and accessible controls implemented; runtime review blocked |
| Resolution feedback | Session-scoped API implemented |
| 500 dummy historical tickets | Not seeded; unnecessary for the core demo, needed for analytics |
| Architecture diagram | Included in architecture.md |
| Five-minute pitch / go-live note | Included in demo.md |

## Assignment tracks beyond the core

The assignment lists seven challenge tracks; it does not clearly state whether
one team must implement all seven. This build prioritizes knowledge support,
ticket creation and ticket status. Category suggestion and summaries provide
limited supporting functionality, not complete implementations of smart triage
or an agent helper inside Jira.

Not implemented: duplicate open-ticket similarity search, automatic assignment,
SLA risk scoring, comments or closing tickets from chat, a Jira-embedded helper,
knowledge-gap article drafting, manager natural-language analytics/charts,
scheduled email or Slack delivery. These need explicit scope and the historical
dummy ticket dataset. No email or Slack messages have been sent.

## Judging implications

- No LLM: 25 points. Small tasks only: 20. Search-first generated answers: 15.
  LLM for all answers: 10. A local model is still a language model.
- The user explicitly selected generative voice and search-grounded answers.
  The resulting design most closely matches the 15-point search-first category;
  judges decide. Rules-only operation is still configurable.
- Speech recognizers and synthesizers are learned models. Confirm how judges
  classify them under the wording "Minimum or no LLM use"; do not claim that
  speech makes the submission automatically eligible for 25 points.
- Main go-live row allocates 20 points, but the detailed go-live table specifies
  10 within one week and 5 within two weeks. This is an unresolved source inconsistency.
- Ease of use asks for an answer or ticket in three steps or fewer, simple words,
  human handoff and mobile support. Look-and-feel must match the host website.
- Dummy data only. Included articles are authored demo material, not verified
  product policies. No real customer or personal data should be entered.
