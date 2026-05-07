"use client";

import { useState, useEffect, useCallback } from "react";
import { Newspaper, RefreshCw, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface NewsArticle {
  id: string | number;
  headline: string;
  summary: string;
  url: string;
  published_at: string;
  source: string;
  sentiment: "positive" | "negative" | "neutral";
  symbols: string[];
}

interface Props {
  symbol: string;
}

export function NewsPanel({ symbol }: Props) {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`/api/news?symbol=${encodeURIComponent(symbol)}&limit=10`);
      const data = await res.json();
      setArticles(data.articles ?? []);
    } catch {
      setError("Could not load news");
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => { load(); }, [load]);

  const pos = articles.filter(a => a.sentiment === "positive").length;
  const neg = articles.filter(a => a.sentiment === "negative").length;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-border flex-shrink-0 bg-panel/30">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <Newspaper size={12} className="text-accent" />
            <span className="font-mono text-[11px] text-muted uppercase tracking-widest">
              News · {symbol}
            </span>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="p-1 rounded text-muted hover:text-white transition-colors"
            title="Refresh news"
          >
            <RefreshCw size={10} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
        {articles.length > 0 && (
          <div className="flex items-center gap-2 text-[10px] font-mono">
            <span className="text-bull">{pos} positive</span>
            <span className="text-border">·</span>
            <span className="text-bear">{neg} negative</span>
            <span className="text-border">·</span>
            <span className="text-muted">{articles.length - pos - neg} neutral</span>
          </div>
        )}
      </div>

      {/* Articles */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {loading && articles.length === 0 && (
          <>
            {[1, 2, 3].map(i => (
              <div key={i} className="rounded-lg bg-panel border border-border p-2.5 h-16 animate-pulse" />
            ))}
          </>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center h-40 text-center gap-2 px-4">
            <Newspaper size={20} className="text-border" />
            <p className="text-bear text-xs font-mono">{error}</p>
            <button onClick={load} className="text-accent text-xs font-mono underline">Retry</button>
          </div>
        )}

        {!loading && !error && articles.length === 0 && (
          <div className="flex flex-col items-center justify-center h-40 text-center gap-2 px-4">
            <Newspaper size={20} className="text-border" />
            <p className="text-muted text-xs font-mono">No recent news found for {symbol}</p>
          </div>
        )}

        {articles.map(article => {
          const SentIcon =
            article.sentiment === "positive" ? TrendingUp :
            article.sentiment === "negative" ? TrendingDown : Minus;
          const sentColor =
            article.sentiment === "positive" ? "text-bull" :
            article.sentiment === "negative" ? "text-bear" : "text-muted";
          const cardClass =
            article.sentiment === "positive" ? "border-bull/20 bg-bull/5" :
            article.sentiment === "negative" ? "border-bear/20 bg-bear/5" :
            "border-border bg-panel";
          const dateStr = article.published_at
            ? new Date(article.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
            : "";

          return (
            <a
              key={article.id}
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`block rounded-lg border p-2.5 text-xs transition-opacity hover:opacity-75 ${cardClass}`}
            >
              <div className="flex items-start gap-1.5 mb-1">
                <SentIcon size={10} className={`${sentColor} flex-shrink-0 mt-0.5`} />
                <p className="text-white font-medium leading-snug text-[11px]">{article.headline}</p>
              </div>
              <div className="flex items-center gap-2">
                {article.source && <span className="text-border text-[9px] font-mono">{article.source}</span>}
                {dateStr && <><span className="text-border">·</span><span className="text-border text-[9px] font-mono">{dateStr}</span></>}
              </div>
            </a>
          );
        })}
      </div>

      <div className="border-t border-border px-3 py-2 flex-shrink-0">
        <p className="text-[9px] text-border font-mono">
          Sentiment estimated automatically · Not investment advice
        </p>
      </div>
    </div>
  );
}
