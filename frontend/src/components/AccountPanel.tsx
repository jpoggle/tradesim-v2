"use client";

import { RefreshCw, TrendingUp, TrendingDown, DollarSign, Briefcase } from "lucide-react";
import { CONCEPT_EXPLAINERS } from "@/lib/tutorial";
import type { AccountInfo, Position, MarketStatus } from "@/hooks/useLiveTrading";

interface Props {
  account: AccountInfo | null;
  positions: Position[];
  marketStatus: MarketStatus | null;
  onRefresh: () => void;
  onCloseAll: () => void;
}

function Explainer({ termKey, children }: { termKey: string; children: React.ReactNode }) {
  const info = CONCEPT_EXPLAINERS[termKey];
  if (!info) return <>{children}</>;
  return (
    <span className="group relative cursor-help">
      {children}
      <span className="pointer-events-none absolute bottom-full left-0 mb-2 w-64 z-50
                       bg-panel border border-signal/30 rounded-lg p-3 text-xs text-muted
                       leading-relaxed opacity-0 group-hover:opacity-100 transition-opacity
                       shadow-xl shadow-signal/10">
        <span className="block font-semibold text-white mb-1">{info.title}</span>
        {info.body}
      </span>
    </span>
  );
}

export function AccountPanel({ account, positions, marketStatus, onRefresh, onCloseAll }: Props) {
  const startingCapital = 100_000;
  const totalPL = account ? account.portfolio_value - startingCapital : null;

  return (
    <div className="flex flex-col gap-3">

      {/* Market status badge */}
      {marketStatus && (
        <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-mono ${
          marketStatus.is_open
            ? "bg-bull/10 border border-bull/20 text-bull"
            : "bg-border/30 border border-border text-muted"
        }`}>
          <div className={`w-1.5 h-1.5 rounded-full ${marketStatus.is_open ? "bg-bull animate-pulse" : "bg-muted"}`} />
          {marketStatus.is_open ? "Market Open — Bot is Active" : "Market Closed"}
          {!marketStatus.is_open && (
            <span className="ml-auto text-[10px]">
              Opens {new Date(marketStatus.next_open).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })} ET
            </span>
          )}
        </div>
      )}

      {/* Account summary */}
      <div className="bg-panel border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <DollarSign size={13} className="text-accent" />
            <span className="text-xs font-mono text-muted uppercase tracking-widest">Paper Account</span>
          </div>
          <button onClick={onRefresh} className="text-muted hover:text-white transition-colors">
            <RefreshCw size={12} />
          </button>
        </div>

        {account ? (
          <div className="space-y-3">
            {/* Big equity number */}
            <div>
              <p className="text-[10px] font-mono text-muted mb-0.5">
                <Explainer termKey="equity">Total Equity ⓘ</Explainer>
              </p>
              <p className="font-mono font-bold text-2xl text-white">
                ${account.equity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              {totalPL !== null && (
                <p className={`text-xs font-mono font-semibold mt-0.5 ${totalPL >= 0 ? "text-bull" : "text-bear"}`}>
                  {totalPL >= 0 ? "+" : ""}${totalPL.toFixed(2)} all-time P&L
                  ({((totalPL / startingCapital) * 100).toFixed(2)}%)
                </p>
              )}
            </div>

            {/* Cash + buying power */}
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-surface rounded-lg p-2.5">
                <p className="text-[10px] font-mono text-muted mb-1">Cash</p>
                <p className="font-mono text-sm text-white font-semibold">
                  ${account.cash.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </p>
              </div>
              <div className="bg-surface rounded-lg p-2.5">
                <p className="text-[10px] font-mono text-muted mb-1">
                  <Explainer termKey="buying_power">Buying Power ⓘ</Explainer>
                </p>
                <p className="font-mono text-sm text-white font-semibold">
                  ${account.buying_power.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </p>
              </div>
            </div>

            {/* Day trade count warning */}
            {account.day_trade_count >= 2 && (
              <div className="bg-accent/10 border border-accent/20 rounded-lg p-2.5">
                <p className="text-xs text-accent font-mono">
                  ⚠️ Day trades today: {account.day_trade_count}/3
                </p>
                <p className="text-[10px] text-muted mt-0.5 leading-relaxed">
                  PDT Rule: accounts under $25k are limited to 3 day trades per 5 days.
                  Exceeding this flags your account. Paper trading is exempt, but real trading isn't.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2 animate-pulse">
            <div className="h-7 bg-border rounded w-40" />
            <div className="h-4 bg-border rounded w-24" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-12 bg-border rounded" />
              <div className="h-12 bg-border rounded" />
            </div>
          </div>
        )}
      </div>

      {/* Open positions */}
      <div className="bg-panel border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Briefcase size={13} className="text-accent" />
            <span className="text-xs font-mono text-muted uppercase tracking-widest">
              Open Positions ({positions.length})
            </span>
          </div>
          {positions.length > 0 && (
            <button
              onClick={onCloseAll}
              className="text-[10px] font-mono text-bear hover:text-red-400 border border-bear/30
                         hover:border-bear/60 rounded px-2 py-0.5 transition-all"
            >
              Close All
            </button>
          )}
        </div>

        {positions.length === 0 ? (
          <p className="text-xs text-muted font-mono text-center py-4">
            No open positions
          </p>
        ) : (
          <div className="space-y-2">
            {positions.map(pos => {
              const isUp = pos.unrealized_pl >= 0;
              return (
                <div key={pos.symbol} className={`rounded-lg border p-3 ${
                  isUp ? "border-bull/20 bg-bull/5" : "border-bear/20 bg-bear/5"
                }`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-display font-bold text-sm text-white">{pos.symbol}</span>
                    <span className={`font-mono text-sm font-bold ${isUp ? "text-bull" : "text-bear"}`}>
                      {isUp ? "+" : ""}${pos.unrealized_pl.toFixed(2)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-muted">
                    <div>
                      <span className="block text-border">Qty</span>
                      <span className="text-white">{pos.qty}</span>
                    </div>
                    <div>
                      <span className="block text-border">Entry</span>
                      <span className="text-white">${pos.avg_entry_price.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="block text-border">Now</span>
                      <span className="text-white">${pos.current_price.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="mt-1.5">
                    <p className="text-[10px] text-muted">
                      <Explainer termKey="unrealized_pl">Unrealized P&L ⓘ</Explainer>:{" "}
                      <span className={isUp ? "text-bull" : "text-bear"}>
                        {isUp ? "+" : ""}{pos.unrealized_plpc.toFixed(2)}%
                      </span>
                      {" "}·{" "}
                      <Explainer termKey="market_value">Market value ⓘ</Explainer>:{" "}
                      ${pos.market_value.toFixed(2)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
