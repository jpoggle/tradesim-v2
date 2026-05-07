"use client";

import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import type { TradeSignal } from "@/lib/api";

interface Props {
  signals: TradeSignal[];
  symbol: string;
}

export function SignalLog({ signals, symbol }: Props) {
  if (signals.length === 0) {
    return (
      <div className="flex items-center justify-center h-24 text-muted text-xs font-mono">
        No signals yet — run a simulation to see trade log
      </div>
    );
  }

  return (
    <div className="space-y-1 max-h-52 overflow-y-auto">
      {signals.map((sig, i) => {
        const date = new Date(sig.time * 1000).toLocaleDateString("en-US", {
          month: "short", day: "numeric", year: "numeric",
        });
        const isBuy = sig.action === "BUY";

        return (
          <div
            key={i}
            className={`flex items-start gap-3 rounded-md px-3 py-2.5 border text-xs ${
              isBuy
                ? "bg-bull/5 border-bull/20"
                : "bg-bear/5 border-bear/20"
            }`}
          >
            {/* Action badge */}
            <div className={`flex items-center gap-1 font-mono font-semibold flex-shrink-0 mt-0.5 ${
              isBuy ? "text-bull" : "text-bear"
            }`}>
              {isBuy
                ? <ArrowUpRight size={12} />
                : <ArrowDownRight size={12} />
              }
              {sig.action}
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-white font-medium">${sig.price.toFixed(2)}</span>
                <span className="text-muted">{symbol}</span>
                <span className="text-border">·</span>
                <span className="text-muted font-mono">{date}</span>
              </div>
              <p className="text-muted mt-0.5 leading-relaxed line-clamp-2">
                {sig.reason}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
