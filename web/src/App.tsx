import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronRight,
  FileText,
  MessageCircle,
  AudioLines,
  Minus,
  Plus,
  TicketCheck,
  X,
} from "lucide-react";
import {
  api,
  post,
  type Answer,
  type Article,
  type Draft,
  type Health,
} from "./api";
import { HelpPanel } from "./HelpPanel";
import { RequestsPanel } from "./RequestsPanel";
import { TicketForm } from "./TicketForm";
import { Voice } from "./Voice";
import { WidgetPreview } from "./WidgetPreview";

type View = "voice" | "chat" | "help" | "requests";
type Message = {
  id: string;
  question: string;
  answer: Answer;
  solved?: boolean;
};
const suggestions = [
  "Reset my password",
  "Find an invoice",
  "Fix an integration",
];
const questions = [
  "I forgot my password",
  "How do I download an invoice?",
  "My integration isn’t syncing",
];

// The host page's origin, for postMessage. Hosts that send no referrer
// (Referrer-Policy: no-referrer) must pass it as /embed?parent=https://host.example
function parentOrigin(): string {
  const candidates = [
    new URLSearchParams(location.search).get("parent"),
    document.referrer,
  ];
  for (const value of candidates) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.protocol === "http:")
        return url.origin;
    } catch {
      /* Ignore malformed values and try the next one. */
    }
  }
  return location.origin;
}

export default function App() {
  return location.pathname === "/" ? <WidgetPreview /> : <Messenger />;
}

function Messenger() {
  const [view, setView] = useState<View>("voice");
  const [articles, setArticles] = useState<Article[]>([]);
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [voiceEpoch, setVoiceEpoch] = useState(0);
  // AI wording is shown only when the server has an AI provider turned on.
  const [aiOn, setAiOn] = useState(false);
  const assistant = aiOn ? "AI assistant" : "support assistant";
  const [isFrame] = useState(() => window.parent !== window);
  const scrollArea = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const submission = useRef(false);
  const latestInput = useRef("");
  latestInput.current = input;

  function close() {
    setVoiceEpoch((epoch) => epoch + 1);
    if (isFrame) {
      window.parent.postMessage({ type: "august:close" }, parentOrigin());
    }
  }

  useEffect(() => {
    let active = true;
    void api<Health>("/health")
      .then((health) => {
        if (active)
          setAiOn(!!health.ai_provider && health.ai_provider !== "none");
      })
      .catch(() => {
        /* Keep the safer non-AI wording if health can't be checked. */
      });
    void api<Article[]>("/articles")
      .then((items) => {
        if (!active) return;
        setArticles(items);
        const slug = location.pathname.match(/^\/articles\/(kb-\d+)$/)?.[1];
        if (slug) {
          setActiveArticle(items.find((item) => item.id === slug) ?? null);
          setView("help");
        }
      })
      .catch((issue) => {
        if (active) setError(issue.message);
      });
    function receive(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== parentOrigin())
        return;
      if (event.data?.type === "august:suspend")
        setVoiceEpoch((epoch) => epoch + 1);
    }
    window.addEventListener("message", receive);
    return () => {
      active = false;
      window.removeEventListener("message", receive);
    };
  }, []);

  useEffect(() => {
    if (view === "chat" && !draft) {
      const area = scrollArea.current;
      if (area) area.scrollTop = area.scrollHeight;
    }
  }, [messages, pending, draft, view]);

  function navigate(next: View) {
    if (formBusy) return;
    setView(next);
    setActiveArticle(null);
    setError("");
  }

  async function ask(text: string) {
    if (!text.trim() || submission.current) return;
    submission.current = true;
    setPending(text.trim());
    setError("");
    setInput((current) => (current === text ? "" : current));
    try {
      const answer = await post<Answer>("/chat", { text: text.trim() });
      setMessages((previous) => [
        ...previous,
        { id: crypto.randomUUID(), question: text.trim(), answer },
      ]);
    } catch (issue) {
      setError(
        issue instanceof Error
          ? issue.message
          : "Your message couldn’t be sent. Please try again.",
      );
      if (!latestInput.current) setInput(text);
    } finally {
      setPending("");
      submission.current = false;
    }
  }

  async function feedback(message: Message, solved: boolean) {
    try {
      await post("/feedback", { answer_id: message.answer.answer_id, solved });
      setMessages((previous) =>
        previous.map((item) =>
          item.id === message.id ? { ...item, solved } : item,
        ),
      );
      if (!solved && message.answer.draft) setDraft(message.answer.draft);
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : "Feedback was not saved.",
      );
    }
  }

  function openArticle(article: Article) {
    setActiveArticle(article);
    setView("help");
  }
  // Leaves the support request form and discards the draft (form Cancel/Back only).
  function backToChat() {
    setDraft(null);
    setView("chat");
    requestAnimationFrame(() => composer.current?.focus());
  }
  // Switches to chat but keeps any half-filled support request.
  function showChat() {
    if (formBusy) return;
    setView("chat");
    setActiveArticle(null);
    requestAnimationFrame(() => composer.current?.focus());
  }

  return (
    <div
      className="messenger"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isFrame) close();
      }}
    >
      <header className="messenger-header">
        {draft && view === "chat" ? (
          <button
            className="icon-button"
            aria-label="Back to chat"
            onClick={backToChat}
            disabled={formBusy}
          >
            <ArrowLeft size={19} />
          </button>
        ) : null}
        <div className="messenger-identity">
          <h1>
            {draft && view === "chat" ? (
              "Support request"
            ) : (
              <img
                className="brand-logo"
                src="/august-logo.png"
                alt="August support"
                width="140"
                height="40"
              />
            )}
          </h1>
          <p>Support, in your own words.</p>
        </div>
        <div className="header-actions">
          {view === "chat" && messages.length > 0 && !draft && (
            <button
              className="icon-button"
              aria-label="New conversation"
              disabled={!!pending}
              onClick={() => {
                setMessages([]);
                setInput("");
                setError("");
                setVoiceEpoch((epoch) => epoch + 1);
                composer.current?.focus();
              }}
            >
              <Plus size={18} />
            </button>
          )}
          {isFrame && (
            <button
              className="icon-button"
              aria-label="Minimize support"
              onClick={close}
            >
              <Minus size={20} />
            </button>
          )}
        </div>
      </header>
      <nav className="messenger-nav" aria-label="Support sections">
        {(
          [
            ["voice", AudioLines, "Voice"],
            ["chat", MessageCircle, "Chat"],
            ["help", BookOpen, "Help"],
            ["requests", TicketCheck, "Requests"],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            aria-current={view === id ? "page" : undefined}
            className={view === id ? "active" : ""}
            disabled={formBusy}
            onClick={() => navigate(id)}
          >
            <Icon size={19} strokeWidth={1.7} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button
            className="icon-button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <Voice
        key={voiceEpoch}
        compact={view !== "voice"}
        onChat={showChat}
        onVoice={() => navigate("voice")}
        onError={setError}
        onAnswer={(question, answer) =>
          setMessages((previous) => [
            ...previous,
            { id: crypto.randomUUID(), question, answer },
          ])
        }
      />
      <div
        className="messenger-content"
        ref={scrollArea}
        hidden={view === "voice"}
      >
        {view === "chat" && !draft && (
          <div className="chat-content">
            <p className="conversation-date">Today</p>
            <div className="greeting">
              <p>Hi, I’m August’s {assistant}.</p>
              <p>What can I help you with?</p>
            </div>
            {messages.length === 0 && !pending && (
              <div className="suggestions" aria-label="Suggested questions">
                {suggestions.map((label, index) => (
                  <button
                    key={label}
                    onClick={() => void ask(questions[index])}
                  >
                    {label}
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            )}
            <div
              className="transcript"
              role="log"
              aria-label="Conversation"
              aria-live="polite"
              aria-relevant="additions"
            >
              {messages.map((message) => (
                <div className="exchange" key={message.id}>
                  <div className="message user-message">
                    <span className="sr-only">You: </span>
                    {message.question}
                  </div>
                  <div className="assistant-message">
                    <div className="message-label">August · {assistant}</div>
                    <div className="message answer-message">
                      <p>{message.answer.text}</p>
                      {message.answer.notice && (
                        <p className="message-note">{message.answer.notice}</p>
                      )}
                      {message.answer.articles.length > 0 && (
                        <div className="sources">
                          <span>
                            {message.answer.kind === "answer"
                              ? "Source"
                              : "Related articles"}
                          </span>
                          {message.answer.articles
                            .slice(0, message.answer.kind === "answer" ? 1 : 2)
                            .map((article) => (
                              <button
                                key={article.id}
                                onClick={() => openArticle(article)}
                              >
                                <FileText size={14} />
                                <span>{article.title}</span>
                                <ArrowRight size={14} />
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                    {message.answer.kind === "answer" &&
                      message.solved === undefined && (
                        <div className="feedback">
                          <span>Did that help?</span>
                          <button onClick={() => void feedback(message, true)}>
                            Yes, thanks
                          </button>
                          <button onClick={() => void feedback(message, false)}>
                            Not yet
                          </button>
                        </div>
                      )}
                    {message.solved === true && (
                      <p className="resolved">
                        <Check size={13} />
                        Marked as helpful
                      </p>
                    )}
                    {message.answer.kind === "handoff" &&
                      message.answer.draft && (
                        <button
                          className="handoff-button"
                          onClick={() => setDraft(message.answer.draft!)}
                        >
                          Review a support request
                          <ArrowRight size={14} />
                        </button>
                      )}
                  </div>
                </div>
              ))}
              {pending && (
                <div className="exchange">
                  <div className="message user-message">{pending}</div>
                  <div className="pending-message" role="status">
                    <span className="typing-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    Checking the help articles
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {view === "chat" && draft && (
          <TicketForm
            draft={draft}
            onClose={backToChat}
            onBusyChange={setFormBusy}
          />
        )}
        {view === "help" && (
          <HelpPanel
            articles={articles}
            article={activeArticle}
            onArticle={setActiveArticle}
            onAsk={(text) => {
              setInput(text);
              navigate("chat");
              requestAnimationFrame(() => composer.current?.focus());
            }}
          />
        )}
        {view === "requests" && (
          <RequestsPanel onChat={showChat} onError={setError} />
        )}
      </div>

      {view === "chat" && !draft && (
        <div className="compose-area">
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(input);
            }}
          >
            <label htmlFor="question" className="sr-only">
              Your message
            </label>
            <textarea
              id="question"
              ref={composer}
              rows={2}
              maxLength={2000}
              value={input}
              placeholder="Write a message…"
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  void ask(input);
                }
              }}
            />
            <div className="compose-actions">
              <button
                className="voice-start"
                type="button"
                onClick={() => navigate("voice")}
              >
                <AudioLines size={17} />
                Switch to voice
              </button>
              <button
                className="send-button"
                aria-label="Send message"
                disabled={!!pending || !input.trim()}
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </form>
          <p className="ai-notice">
            {aiOn
              ? "AI answers can make mistakes. Check the linked sources."
              : "Answers come from our help articles. Check the linked sources."}
          </p>
        </div>
      )}

      <div className="demo-label">
        {aiOn ? "AI assistant" : "Support assistant"} · Sample help articles
      </div>
    </div>
  );
}
