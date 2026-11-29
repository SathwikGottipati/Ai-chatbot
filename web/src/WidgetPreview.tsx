import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, GripHorizontal, MessageCircle, X } from "lucide-react";

import { useFloatingWidget } from "./useFloatingWidget";

export function WidgetPreview() {
  const [open, setOpen] = useState(true);
  const floating = useFloatingWidget(open);
  const frame = useRef<HTMLIFrameElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);

  function close() {
    frame.current?.contentWindow?.postMessage(
      { type: "august:suspend" },
      location.origin,
    );
    setOpen(false);
    launcher.current?.focus();
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== frame.current?.contentWindow
      )
        return;
      if (event.data?.type === "august:close") close();
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  return (
    <div className="preview">
      <header className="preview-header">
        <a className="wordmark" href="/">
          <img
            className="brand-logo"
            src="/august-logo.png"
            alt="August"
            width="140"
            height="40"
          />
        </a>
        <span>Support widget preview</span>
        <a href="/embed" target="_blank" rel="noreferrer">
          Open standalone
          <ArrowUpRight size={15} />
        </a>
      </header>
      <main className="preview-main">
        <h1>A conversation away.</h1>
        <p>Talk to August, type a question, or pick up where you left off.</p>
        <p>
          Move the widget wherever it works for you. Help articles use sample
          data; reviewed requests go to Jira.
        </p>
        <button className="primary" onClick={() => setOpen(true)}>
          Open support
          <MessageCircle size={16} />
        </button>
      </main>
      <div
        className={`widget-dock${floating.dragging ? " is-dragging" : ""}`}
        style={floating.style}
      >
        <p className="sr-only" id="widget-move-help">
          Drag to move. Use arrow keys when focused, Shift for larger steps, or
          Home to reset the position.
        </p>
        <div className="widget-frame" hidden={!open}>
          <button
            type="button"
            className="widget-drag-handle"
            aria-label="Move support widget"
            aria-describedby="widget-move-help"
            title="Drag to move · Arrow keys to reposition"
            {...floating.handlers}
          >
            <GripHorizontal size={18} aria-hidden="true" />
            <span>Move</span>
          </button>
          <iframe
            ref={frame}
            src="/embed"
            title="August support messenger"
            allow="microphone; autoplay"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        </div>
        <button
          className="widget-launcher"
          ref={launcher}
          aria-label={open ? "Close support" : "Open support"}
          aria-expanded={open}
          aria-describedby="widget-move-help"
          {...floating.handlers}
          onClick={(event) => {
            if (event.detail !== 0 && floating.wasDragged()) return;
            if (open) close();
            else setOpen(true);
          }}
        >
          {open ? <X size={23} /> : <MessageCircle size={25} />}
        </button>
      </div>
    </div>
  );
}
