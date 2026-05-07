"use client";

import { createPortal } from "react-dom";
import { X, TrendingUp, TrendingDown } from "lucide-react";
import type { SimulationResult } from "@/lib/api";

interface Props {
  result: SimulationResult;
  onClose: () => void;
}

export function TradeModal({ result, onClose }: Props) {
  const { signals, metrics, symbol, strategy_display_name } = result;
  const pnl = metrics.final_portfolio_value - metrics.starting_capital;

  const modal = (
    <>
      <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-panel border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col pointer-events-auto">

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
            <div>
              <h2 className="font-display font-bold text-white text-base">{symbol} — All Backtest Trades</h2>
              <p className="text-muted text-xs font-mono mt-0.5">{strategy_display_name}</p>
            </div>
            <div className="flex items-center gap-5 mr-3">
              <div className="text-right">
                <p className="text-[10px] text-muted font-mono">Return</p>
                <p className={`font-mono font-bold text-sm ${metrics.total_return_pct >= 0 ? "text-bull" : "text-bear"}`}>
                  {metrics.total_return_pct >= 0 ? "+" : ""}{metrics.total_return_pct.toFixed(2)}%
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-muted font-mono">P&amp;L</p>
                <p className={`font-mono font-bold text-sm ${pnl >= 0 ? "text-bull" : "text-bear"}`}>
                  {pnl >= 0 ? "+" : ""}${Math.abs(pnl).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-muted font-mono">Trades</p>
                <p className="font-mono font-bold text-sm text-white">{metrics.total_trades}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-muted font-mono">Win Rate</p>
                <p className={`font-mono font-bold text-sm ${metrics.win_rate_pct >= 50 ? "text-bull" : "text-bear"}`}>
                  {metrics.win_rate_pct.toFixed(0)}%
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-muted hover:text-white transition-colors">
              <X size={16} />
            </button>
          </div>

          {/* Trade list */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {signals.length === 0 && (
              <div className="text-center py-16 text-muted text-sm font-mono">
                No trades were generated for this period.
              </div>
            )}
            {signals.map((sig, i) => {
              const isBuy = sig.action === "BUY";
              const date = new Date(sig.time * 1000).toLocaleDateString("en-US", {
                weekday: "short", year: "numeric", month: "short", day: "numeric",
              });
              const total = sig.price * sig.quantity;
              return (
                <div
                  key={i}
                  className={`rounded-xl border p-3.5 ${isBuy ? "border-bull/25 bg-bull/5" : "border-bear/25 bg-bear/5"}`}
                >
                  <div className="flex items-start justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className={`flex items-center gap-1 font-mono font-bold text-xs flex-shrink-0 ${isBuy ? "text-bull" : "text-bear"}`}>
                        {isBuy ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                        {sig.action}
                      </span>
                      <span className="font-mono text-white font-semibold">${sig.price.toFixed(2)}</span>
                      <span className="text-muted text-xs font-mono">
                        {sig.quantity} shares · ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })} total
                      </span>
                    </div>
                    <span className="text-muted text-[11px] font-mono flex-shrink-0">{date}</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">{sig.reason}</p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border px-5 py-3 flex-shrink-0">
            <p className="text-[10px] text-border font-mono">
              ⚠ Backtest results only. Past performance does not guarantee future returns. Not financial advice.
            </p>
          </div>
        </div>
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}
