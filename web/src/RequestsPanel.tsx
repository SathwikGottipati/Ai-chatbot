import { ArrowRight, RefreshCw, TicketCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, type Ticket } from "./api";

export function RequestsPanel({
  onChat,
  onError,
}: {
  onChat: () => void;
  onError: (error: string) => void;
}) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [busy, setBusy] = useState(true);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function load() {
    setBusy(true);
    try {
      setTickets(await api<Ticket[]>("/tickets"));
    } catch (error) {
      onError(
        error instanceof Error ? error.message : "Could not load requests.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
    heading.current?.focus();
  }, []);

  async function check(key: string) {
    setChecking(key);
    try {
      const ticket = await api<{ status: string }>(`/tickets/${key}`);
      setStatuses((previous) => ({ ...previous, [key]: ticket.status }));
    } catch (error) {
      onError(
        error instanceof Error ? error.message : "Could not check status.",
      );
    } finally {
      setChecking(null);
    }
  }

  return (
    <section className="requests-panel">
      <div className="panel-heading">
        <h2 ref={heading} tabIndex={-1}>
          Your requests
        </h2>
        <button
          className="icon-button"
          aria-label="Refresh requests"
          onClick={() => void load()}
          disabled={busy}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {busy && (
        <p className="empty-copy" role="status">
          Loading requests…
        </p>
      )}
      {!busy && tickets.length === 0 && (
        <div className="empty-state">
          <TicketCheck size={30} strokeWidth={1.5} />
          <h3>No requests yet</h3>
          <p>If you need more help, we’ll put a request together in chat.</p>
          <button className="secondary" onClick={onChat}>
            Start a conversation
            <ArrowRight size={15} />
          </button>
        </div>
      )}
      <div className="request-list">
        {tickets.map((ticket) => (
          <article key={ticket.id}>
            <div className="request-meta">
              <strong>{ticket.issue_key || "Needs review"}</strong>
              <span className="ticket-status" role="status">
                {statuses[ticket.issue_key ?? ""] ||
                  (ticket.state === "created" ? "Submitted" : "Needs review")}
              </span>
            </div>
            <h3>{ticket.payload.summary}</h3>
            <p>{ticket.payload.description}</p>
            <div className="request-bottom">
              <time dateTime={new Date(ticket.created * 1000).toISOString()}>
                {new Date(ticket.created * 1000).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </time>
              {ticket.issue_key && (
                <button
                  className="text-button"
                  disabled={checking === ticket.issue_key}
                  onClick={() => void check(ticket.issue_key!)}
                >
                  {checking === ticket.issue_key ? "Checking…" : "Check status"}
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
            {!ticket.issue_key && (
              <p className="request-reference">
                Reference: {ticket.request_id}
              </p>
            )}
          </article>
        ))}
      </div>
      {tickets.length > 0 && (
        <p className="form-note">
          These requests belong to your current browser session.
        </p>
      )}
    </section>
  );
}
