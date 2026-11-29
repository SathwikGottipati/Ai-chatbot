import { ArrowLeft, ArrowRight, FileText, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Article } from "./api";

export function HelpPanel({
  articles,
  article,
  onArticle,
  onAsk,
}: {
  articles: Article[];
  article: Article | null;
  onArticle: (article: Article | null) => void;
  onAsk: (text: string) => void;
}) {
  const [query, setQuery] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [article]);
  const results = articles.filter((item) =>
    `${item.title} ${item.body}`.toLowerCase().includes(query.toLowerCase()),
  );

  if (article)
    return (
      <section className="help-detail">
        <button
          className="text-button back-button"
          onClick={() => onArticle(null)}
        >
          <ArrowLeft size={16} />
          All articles
        </button>
        <h2 ref={heading} tabIndex={-1}>
          {article.title}
        </h2>
        <p className="article-meta">{article.category} · Demo article</p>
        <p className="article-body">{article.body}</p>
        <div className="article-next">
          <p>Need help with this?</p>
          <button
            className="secondary"
            onClick={() => onAsk(`I need help with: ${article.title}`)}
          >
            Ask in chat
            <ArrowRight size={15} />
          </button>
        </div>
      </section>
    );

  return (
    <section className="help-panel">
      <h2 ref={heading} tabIndex={-1}>
        Help articles
      </h2>
      <label className="search-field">
        <Search size={17} />
        <input
          aria-label="Search help articles"
          placeholder="Search for an answer"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="article-list">
        {results.map((item) => (
          <button key={item.id} onClick={() => onArticle(item)}>
            <FileText size={17} />
            <span>
              <strong>{item.title}</strong>
              <small>{item.category}</small>
            </span>
            <ArrowRight size={15} />
          </button>
        ))}
      </div>
      {articles.length === 0 && (
        <p className="empty-copy">
          The help library isn’t available yet. You can still try asking in
          chat.
        </p>
      )}
      {articles.length > 0 && results.length === 0 && (
        <div className="empty-state">
          <h3>No matching articles</h3>
          <p>Try different words, or ask us in chat.</p>
          <button className="secondary" onClick={() => onAsk(query)}>
            Ask in chat
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </section>
  );
}
