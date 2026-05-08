"use client";

import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { api, FutureQuote } from "@/lib/api";

interface Props {
  onSymbolSelect?: (symbol: string) => void;
}

export function FuturesBar({ onSymbolSelect }: Props) {
  const [futures, setFutures] = useState<FutureQuote[]>([]);

  const load = async () => {
    try {
      const data = await api.getFutures();
      setFutures(data.futures ?? []);
    } catch {}
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 60_000);
    return () => clearInterval(interval);
  }, []);

  if (futures.length === 0) return null;

  return (
    <div className="flex items-center gap-3 px-4 py-1.5 border-b border-border bg-panel/40 flex-shrink-0">
      <span className="text-[9px] font-mono text-border uppercase tracking-widest flex-shrink-0">
        Futures
      </span>
      <div className="flex items-center gap-5 overflow-x-auto">
        {futures.map(f => {
          const isPos = f.change >= 0;
          const clickable = !!onSymbolSelect;
          return (
            <button
              key={f.key}
              onClick={() => onSymbolSelect?.(f.key)}
              disabled={!clickable}
              title={clickable ? `Trade ${f.key} futures` : undefined}
              className={`flex items-center gap-1.5 flex-shrink-0 rounded px-1.5 py-0.5 transition-colors ${
                clickable ? "hover:bg-signal/10 cursor-pointer" : "cursor-default"
              }`}
            >
              <span className="text-[10px] font-mono text-muted">{f.key}</span>
              <span className="text-[11px] font-mono font-semibold text-white">
                {f.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className={`flex items-center gap-0.5 text-[10px] font-mono ${isPos ? "text-bull" : "text-bear"}`}>
                {isPos ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                {isPos ? "+" : ""}{f.change_pct.toFixed(2)}%
              </span>
            </button>
          );
        })}
      </div>
      <span className="text-[9px] font-mono text-border ml-auto flex-shrink-0">~15 min delay</span>
    </div>
  );
}
