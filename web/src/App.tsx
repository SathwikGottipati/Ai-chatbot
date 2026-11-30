import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  AudioLines,
  Check,
  MessageCircle,
  Minus,
  RotateCcw,
  Settings as SettingsIcon,
  SquarePen,
  TicketCheck,
  X,
} from "lucide-react";
import { api, post, type Answer, type Draft, type Health } from "./api";
import { RequestsPanel } from "./RequestsPanel";
import { SettingsPanel, usePrefs } from "./Settings";
import { TicketForm } from "./TicketForm";
import { Voice } from "./Voice";
import { WidgetPreview } from "./WidgetPreview";

type View = "chat" | "voice" | "requests";
type Message = {
  id: string;
  question: string;
  answer: Answer;
  solved?: boolean;
};

const suggestions = [
  "I forgot my password",
  "How do I download an invoice?",
  "My integration isn’t syncing",
];

// Hosts that send no referrer must pass their origin as /embed?parent=https://host.example
function parentOrigin() {
  for (const value of [
    new URLSearchParams(location.search).get("parent"),
    document.referrer,
  ]) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.protocol === "http:")
        return url.origin;
    } catch {
      // Not a valid URL, try the next one.
    }
  }
  return location.origin;
}

export default function App() {
  return location.pathname === "/" ? <WidgetPreview /> : <Messenger />;
}

function Messenger() {
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [voiceKey, setVoiceKey] = useState(0);
  const [health, setHealth] = useState<Health | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [prefs, setPrefs] = usePrefs();
  const [isFrame] = useState(() => window.parent !== window);

  const scrollArea = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);

  const aiOn = !!health?.ai_provider && health.ai_provider !== "none";
  const voiceOn = !!health?.voice_configured;
  const lastMessage = messages[messages.length - 1];

  useEffect(() => {
    api<Health>("/health")
      .then(setHealth)
      .catch(() => {
        // Chat still works without health info; voice just stays hidden.
      });

    function receive(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== parentOrigin())
        return;
      if (event.data?.type === "august:suspend") setVoiceKey((key) => key + 1);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    const area = scrollArea.current;
    if (view === "chat" && !draft && area)
      area.scrollTo({ top: area.scrollHeight, behavior: "smooth" });
  }, [messages, pending, draft, view]);

  function focusComposer() {
    requestAnimationFrame(() => composer.current?.focus());
  }

  function close() {
    setVoiceKey((key) => key + 1);
    if (isFrame)
      window.parent.postMessage({ type: "august:close" }, parentOrigin());
  }

  function navigate(next: View) {
    if (formBusy) return;
    setView(next);
    setError("");
    if (next === "chat") focusComposer();
  }

  function newChat() {
    if (pending) return;
    setMessages([]);
    setInput("");
    setError("");
    setDraft(null);
    setVoiceKey((key) => key + 1);
    focusComposer();
  }

  function addMessage(question: string, answer: Answer) {
    setMessages((list) => [
      ...list,
      { id: crypto.randomUUID(), question, answer },
    ]);
  }

  async function ask(text: string) {
    const question = text.trim();
    if (!question || sending.current) return;
    sending.current = true;
    setPending(question);
    setInput("");
    setError("");
    try {
      addMessage(question, await post<Answer>("/chat", { text: question }));
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : "Message not sent. Try again.",
      );
      setInput((current) => current || question);
    } finally {
      setPending("");
      sending.current = false;
    }
  }

  async function feedback(message: Message, solved: boolean) {
    try {
      await post("/feedback", { answer_id: message.answer.answer_id, solved });
      setMessages((list) =>
        list.map((item) =>
          item.id === message.id ? { ...item, solved } : item,
        ),
      );
      if (!solved && message.answer.draft) setDraft(message.answer.draft);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Feedback not saved.");
    }
  }

  function closeTicket() {
    setDraft(null);
    focusComposer();
  }

  const tabs = [
    ["chat", MessageCircle, "Chat"],
    ...(voiceOn ? [["voice", AudioLines, "Voice"] as const] : []),
    ["requests", TicketCheck, "Requests"],
  ] as const;

  return (
    <div
      className="messenger"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        if (showSettings) setShowSettings(false);
        else if (isFrame) close();
      }}
    >
      <header className="messenger-header">
        {draft && view === "chat" ? (
          <>
            <button
              className="icon-button"
              aria-label="Back to chat"
              onClick={closeTicket}
              disabled={formBusy}
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="header-title">Support request</h1>
          </>
        ) : (
          <div className="brand">
            <img src="/august-logo.png" alt="August support" />
            <span>
              <span className="online-dot" />
              We usually reply instantly
            </span>
          </div>
        )}
        <div className="header-actions">
          {view === "chat" && messages.length > 0 && !draft && (
            <button
              className="icon-button"
              aria-label="New chat"
              title="New chat"
              disabled={!!pending}
              onClick={newChat}
            >
              <SquarePen size={17} />
            </button>
          )}
          <button
            className="icon-button"
            aria-label="Settings"
            title="Settings"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((open) => !open)}
          >
            <SettingsIcon size={17} />
          </button>
          {isFrame && (
            <button
              className="icon-button"
              aria-label="Minimise"
              title="Minimise"
              onClick={close}
            >
              <Minus size={18} />
            </button>
          )}
        </div>
        {showSettings && (
          <SettingsPanel
            prefs={prefs}
            onChange={setPrefs}
            onClose={() => setShowSettings(false)}
          />
        )}
      </header>

      <nav className="tabs" aria-label="Support sections">
        {tabs.map(([id, Icon, label]) => (
          <button
            key={id}
            aria-current={view === id ? "page" : undefined}
            disabled={formBusy}
            onClick={() => navigate(id)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button
            className="icon-button"
            aria-label="Dismiss"
            onClick={() => setError("")}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {voiceOn && (
        <Voice
          key={voiceKey}
          compact={view !== "voice"}
          onChat={() => navigate("chat")}
          onRequest={(next) => {
            setDraft(next);
            navigate("chat");
          }}
          onVoice={() => navigate("voice")}
          onError={setError}
          onAnswer={addMessage}
        />
      )}

      <div className="content" ref={scrollArea} hidden={view === "voice"}>
        {view === "chat" && draft && (
          <TicketForm
            draft={draft}
            onClose={closeTicket}
            onBusyChange={setFormBusy}
          />
        )}

        {view === "chat" && !draft && (
          <div className="chat" role="log" aria-live="polite">
            <div className="bubble bot">
              Hi! I’m Pooja from August support. What can I help you with today?
            </div>

            {messages.length === 0 && !pending && (
              <div className="chips">
                {suggestions.map((text) => (
                  <button key={text} onClick={() => void ask(text)}>
                    {text}
                  </button>
                ))}
              </div>
            )}

            {messages.map((message) => (
              <ChatTurn
                key={message.id}
                message={message}
                onFeedback={(solved) => void feedback(message, solved)}
                onContact={() => setDraft(message.answer.draft!)}
              />
            ))}

            {pending && (
              <>
                <div className="bubble user">{pending}</div>
                <div className="bubble bot typing" role="status">
                  <span className="sr-only">Typing</span>
                  <i />
                  <i />
                  <i />
                </div>
              </>
            )}

            {lastMessage && !pending && (
              <div className="chat-end">
                <span>
                  {lastMessage.solved
                    ? "Glad we could help."
                    : "Have another question? Just type it below."}
                </span>
                <button className="secondary" onClick={newChat}>
                  <RotateCcw size={14} />
                  Start a new chat
                </button>
              </div>
            )}
          </div>
        )}

        {view === "requests" && (
          <RequestsPanel onChat={() => navigate("chat")} onError={setError} />
        )}
      </div>

      {view === "chat" && !draft && (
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
            rows={1}
            maxLength={2000}
            value={input}
            placeholder="Type your message…"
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
          <button
            className="send-button"
            aria-label="Send message"
            disabled={!!pending || !input.trim()}
          >
            <ArrowUp size={17} />
          </button>
        </form>
      )}

      {aiOn && view === "chat" && !draft && (
        <p className="footnote">AI answers can make mistakes.</p>
      )}
    </div>
  );
}

function ChatTurn({
  message,
  onFeedback,
  onContact,
}: {
  message: Message;
  onFeedback: (solved: boolean) => void;
  onContact: () => void;
}) {
  const { answer, solved } = message;
  const title = answer.kind === "answer" ? answer.articles[0]?.title : null;

  return (
    <>
      <div className="bubble user">{message.question}</div>
      <div className="bubble bot">
        {title && <strong className="answer-title">{title}</strong>}
        {answer.text}
        {answer.notice && (
          <small className="answer-note">{answer.notice}</small>
        )}
      </div>

      {answer.kind === "answer" && solved === undefined && (
        <div className="feedback">
          <span>Did this help?</span>
          <button onClick={() => onFeedback(true)}>Yes</button>
          <button onClick={() => onFeedback(false)}>No</button>
        </div>
      )}
      {solved === true && (
        <p className="feedback done">
          <Check size={13} />
          Thanks for letting us know
        </p>
      )}
      {answer.kind === "handoff" && answer.draft && (
        <button className="primary contact" onClick={onContact}>
          Raise a support request
        </button>
      )}
    </>
  );
}
