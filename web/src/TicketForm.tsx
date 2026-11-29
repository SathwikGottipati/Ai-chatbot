import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Paperclip } from "lucide-react";
import { api, post, type Draft, type Health } from "./api";

export function TicketForm({
  draft,
  onClose,
  onBusyChange,
}: {
  draft: Draft;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [value, setValue] = useState(draft);
  const [requestId] = useState(() => crypto.randomUUID());
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [jiraProject, setJiraProject] = useState<string | null>(null);
  const [jiraMode, setJiraMode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ key: string; mode: string } | null>(
    null,
  );
  const summary = useRef<HTMLInputElement>(null);
  useEffect(() => {
    summary.current?.focus();
    let active = true;
    api<Health>("/health")
      .then((health) => {
        if (active) {
          setJiraMode(health.jira_mode);
          setJiraProject(health.jira_project_key);
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Could not check the ticket connection. Reopen this form to try again.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !jiraMode) return;
    setBusy(true);
    setError("");
    try {
      const ticket = await post<{ key: string; mode: string }>("/tickets", {
        ...value,
        request_id: requestId,
        confirmed: true,
      });
      setCreated(ticket);
      if (file && ticket.mode === "live") {
        const form = new FormData();
        form.append("file", file);
        await api(`/tickets/${ticket.key}/attachments`, {
          method: "POST",
          body: form,
        });
      }
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : "Could not send the request.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (created)
    return (
      <section className="ticket-success" aria-live="polite">
        <Check size={22} />
        <div>
          <h3>{created.key} is ready</h3>
          <p>
            {created.mode === "demo"
              ? "Saved as a demo request. No ticket was sent to Jira."
              : "Your request was sent to the support team."}
          </p>
          <p>Find it in My requests, or ask for its status here.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>
    );

  return (
    <form className="ticket-form" onSubmit={(event) => void submit(event)}>
      <div className="section-heading">
        <div>
          <h3>Review your request</h3>
          <p>
            {jiraMode === "live"
              ? `Sending this request creates a real Jira ticket${jiraProject ? ` in ${jiraProject}` : ""}.`
              : jiraMode === "demo"
                ? "This saves a demo request locally."
                : "Checking the ticket connection…"}
          </p>
        </div>
        <button
          className="text-button"
          type="button"
          onClick={onClose}
          disabled={busy}
        >
          Cancel
        </button>
      </div>
      <label>
        Summary
        <input
          ref={summary}
          required
          minLength={5}
          maxLength={160}
          value={value.summary}
          onChange={(e) => setValue({ ...value, summary: e.target.value })}
        />
      </label>
      <label>
        What happened?
        <textarea
          required
          minLength={10}
          maxLength={8000}
          rows={4}
          value={value.description}
          onChange={(e) => setValue({ ...value, description: e.target.value })}
        />
      </label>
      <div className="field-pair">
        <label>
          Topic
          <select
            value={value.category}
            onChange={(e) => setValue({ ...value, category: e.target.value })}
          >
            {["Account", "Billing", "Integrations", "General"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select
            value={value.priority}
            onChange={(e) => setValue({ ...value, priority: e.target.value })}
          >
            {["Low", "Medium", "High"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      {jiraMode === "live" && (
        <label className="attachment">
          <Paperclip size={17} />{" "}
          {file ? file.name : "Add a screenshot (optional)"}
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              if (chosen && chosen.size > 5 * 1024 * 1024) {
                setError("Choose an image under 5 MB.");
                return;
              }
              setFile(chosen ?? null);
              setError("");
            }}
          />
        </label>
      )}
      <p className="form-note">
        {jiraMode === "live" ? "PNG or JPEG, up to 5 MB. " : ""}Dummy data only.
        Remove passwords and personal details.
      </p>
      {error && (
        <div className="error" role="alert">
          {error}
          <p className="request-reference">Request reference: {requestId}</p>
        </div>
      )}
      <button className="primary" disabled={busy || !jiraMode}>
        {busy ? "Sending request…" : "Send support request"}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
