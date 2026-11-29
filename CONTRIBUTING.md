# Working on August Support

Keep domain decisions in the Python support service. The browser presents state
and collects reviewed input; it must not contain Jira credentials, unrestricted
JQL, or model prompts with tool authority. The voice worker calls the same service.

Use small named functions, explicit types at network boundaries, native HTML
controls, and comments that explain non-obvious decisions. Avoid speculative
abstractions, catch-all success responses and fake integration results. Format
Python with Ruff and TypeScript/CSS with Prettier. Commit the dependency locks.

Tests should protect behavior: source selection and abstention, model failure,
ownership checks, idempotent external writes, and uncertainty after network loss.
Do not confuse a schema-valid model answer with a factually verified answer.

Run `make check` before handing off a change. For UI changes, also check desktop
and mobile, keyboard focus, long content and failure states when browser access
is available. Record unavailable checks explicitly. Do not use alternate browser
automation to bypass a denied browser action.

Only use synthetic data in this hackathon project. Generated code has been
reviewed and tested as stated; do not misrepresent its authorship.
