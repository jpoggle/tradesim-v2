"use client";

import { useEffect, useRef } from "react";
import { Wifi, WifiOff, Activity, RefreshCw, Zap } from "lucide-react";
import type { LiveEvent } from "@/hooks/useLiveTrading";

interface Props {
  events: LiveEvent[];
  connected: boolean;
  engineRunning: boolean;
  onRefresh?: () => void;
  onForceCheck?: () => void;
}

const EVENT_STYLES: Record<string, { border: string; bg: string; dot: string; label: string }> = {
  trade:   { border: "border-bull/30",   bg: "bg-bull/5",    dot: "bg-bull",    label: "TRADE" },
  signal:  { border: "border-border",    bg: "bg-surface/50", dot: "bg-muted",  label: "SIGNAL" },
  status:  { border: "border-signal/20", bg: "bg-signal/5",  dot: "bg-signal",  label: "STATUS" },
  error:   { border: "border-bear/30",   bg: "bg-bear/5",    dot: "bg-bear",    label: "ERROR" },
  market:  { border: "border-accent/20", bg: "bg-accent/5",  dot: "bg-accent",  label: "MARKET" },
};

function formatTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
    });
  } catch { return ""; }
}

export function LiveActivityFeed({ events, connected, engineRunning, onRefresh, onForceCheck }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events.length]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2">
          <Activity size={13} className="text-accent" />
          <span className="font-mono text-xs text-muted uppercase tracking-widest">Activity Feed</span>
        </div>
        <div className="flex items-center gap-2">
          {engineRunning && onForceCheck && (
            <button
              onClick={onForceCheck}
              title="Run one strategy check right now"
              className="flex items-center gap-1 text-[10px] font-mono text-accent border border-accent/30 rounded px-1.5 py-0.5 hover:bg-accent/10 transition-colors"
            >
              <Zap size={9} /> Check Now
            </button>
          )}
          {onRefresh && (
            <button onClick={onRefresh} title="Reload feed history" className="text-muted hover:text-white transition-colors">
              <RefreshCw size={11} />
            </button>
          )}
          <div className="flex items-center gap-1.5">
            {connected
              ? <><Wifi size={11} className="text-bull" /><span className="text-[10px] font-mono text-bull">Live</span></>
              : <><WifiOff size={11} className="text-muted" /><span className="text-[10px] font-mono text-muted">Offline</span></>
            }
          </div>
        </div>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {events.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 gap-3 text-center">
            {engineRunning ? (
              <>
                <div className="w-6 h-6 border-2 border-signal border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-muted font-mono">Waiting for first market check...</p>
              </>
            ) : (
              <>
                <div className="w-8 h-8 rounded-lg border border-border flex items-center justify-center">
                  <Activity size={14} className="text-muted" />
                </div>
                <p className="text-xs text-muted">
                  Start live trading to see<br />real-time activity here
                </p>
              </>
            )}
          </div>
        )}

        {/* Events — newest at top */}
        {events.map((event, i) => {
          const style = EVENT_STYLES[event.type] ?? EVENT_STYLES.status;
          const isTrade = event.type === "trade";

          return (
            <div
              key={i}
              className={`rounded-lg border p-3 text-xs ${style.border} ${style.bg} ${
                isTrade ? "ring-1 ring-bull/20" : ""
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${style.dot}`} />
                <span className={`font-mono text-[10px] uppercase tracking-wider ${
                  isTrade ? "text-bull font-semibold" : "text-muted"
                }`}>
                  {style.label}
                </span>
                {event.symbol && (
                  <span className="font-mono text-[10px] text-accent">{event.symbol}</span>
                )}
                <span className="font-mono text-[10px] text-border ml-auto flex-shrink-0">
                  {formatTime(event.timestamp)}
                </span>
              </div>
              <p className="text-muted leading-relaxed">{event.message}</p>

              {/* Show P&L on trade events */}
              {isTrade && event.data?.unrealized_pl !== undefined && (
                <div className={`mt-2 font-mono text-[11px] font-semibold ${
                  event.data.unrealized_pl >= 0 ? "text-bull" : "text-bear"
                }`}>
                  P&L on close: {event.data.unrealized_pl >= 0 ? "+" : ""}${event.data.unrealized_pl.toFixed(2)}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
