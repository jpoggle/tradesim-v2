"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Zap, BarChart3, Power, Square, AlertTriangle, X,
  ChevronLeft, ChevronRight, TrendingUp, TrendingDown,
  BookOpen, Activity, Gauge,
} from "lucide-react";
import { TradingChart }     from "./TradingChart";
import { StrategyPanel }    from "./StrategyPanel";
import { MetricsBar }       from "./MetricsBar";
import { TutorialPanel }    from "./TutorialPanel";
import { LiveActivityFeed } from "./LiveActivityFeed";
import { AccountPanel }     from "./AccountPanel";
import { TradeModal }       from "./TradeModal";
import { NewsPanel }        from "./NewsPanel";
import { useSimulation }    from "@/hooks/useSimulation";
import { useLiveTrading }   from "@/hooks/useLiveTrading";
import { FuturesBar }       from "./FuturesBar";
import { SessionsBar }      from "./SessionsBar";

type Mode = "backtest" | "live";

// ── Drag-to-resize handle ─────────────────────────────────────────────────────
function ResizeHandle({ onDrag }: { onDrag: (dx: number) => void }) {
  const dragging = useRef(false);
  const lastX    = useRef(0);

  const onMouseDown = (e: React.MouseEvent) => {
    dragging.current = true;
    lastX.current    = e.clientX;
    e.preventDefault();

    const onMove = (ev: MouseEvent) => {
      if (!dragging.current) return;
      onDrag(ev.clientX - lastX.current);
      lastX.current = ev.clientX;
    };
    const onUp = () => { dragging.current = false; window.removeEventListener("mousemove", onMove); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp, { once: true });
  };

  return (
    <div
      onMouseDown={onMouseDown}
      className="w-1 flex-shrink-0 cursor-col-resize bg-border hover:bg-accent/50 transition-colors group relative"
    >
      <div className="absolute inset-y-0 -left-1 -right-1" />
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export function Dashboard() {
  const [mode, setMode]             = useState<Mode>("backtest");
  const [leftOpen, setLeftOpen]     = useState(true);
  const [rightOpen, setRightOpen]   = useState(true);
  const [leftW, setLeftW]           = useState(240);
  const [rightW, setRightW]         = useState(280);
  const [showTutorial, setShowTutorial]     = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [rightTab, setRightTab]             = useState<"trades" | "news">("trades");
  const [expertMode, setExpertMode] = useState(false);
  useEffect(() => {
    try { setExpertMode(localStorage.getItem("tradesim_expert") === "true"); } catch {}
  }, []);

  const toggleExpert = () => setExpertMode(prev => {
    const next = !prev;
    try { localStorage.setItem("tradesim_expert", String(next)); } catch {}
    // If switching back to beginner while an Advanced strategy is selected, reset to SMA
    if (!next) {
      const strat = sim.strategies.find(s => s.key === sim.selectedStrategy);
      if (strat?.difficulty === "Advanced") sim.handleStrategyChange("sma_crossover");
    }
    return next;
  });

  const sim  = useSimulation();
  const live = useLiveTrading();

  const hasResult = !!sim.result;
  const metrics   = sim.result?.metrics ?? null;

  const switchToLive = () => {
    setMode("live");
    setRightOpen(true);
    if (!live.engineRunning) {
      live.startLive(sim.symbol, sim.selectedStrategy, sim.params, sim.startingCapital);
    }
  };
  const stopLive = () => { live.stopLive(); setMode("backtest"); };

  // Clamp sidebar widths
  const clampLeft  = (w: number) => Math.max(180, Math.min(380, w));
  const clampRight = (w: number) => Math.max(220, Math.min(420, w));

  const pnl = metrics ? metrics.final_portfolio_value - metrics.starting_capital : 0;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-surface text-white select-none">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-3 px-4 py-2 border-b border-border flex-shrink-0 bg-panel/60">
        {/* Brand */}
        <div className="flex items-center gap-2 mr-2">
          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${live.engineRunning ? "bg-bull animate-pulse" : "bg-muted"}`} />
          <span className="font-display font-bold text-sm tracking-tight">TradeSim</span>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center bg-surface border border-border rounded-lg p-0.5">
          <button
            onClick={() => { setMode("backtest"); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
              mode === "backtest" ? "bg-panel text-white shadow-sm" : "text-muted hover:text-white"
            }`}
          >
            <BarChart3 size={11} /> Backtest
          </button>
          <button
            onClick={mode === "live" ? stopLive : switchToLive}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-all ${
              mode === "live" ? "bg-bear/90 text-white" : "text-muted hover:text-bull"
            }`}
          >
            {mode === "live"
              ? <><Square size={11} /> Stop Live</>
              : <><Power size={11} /> Go Live</>}
          </button>
        </div>

        {/* Portfolio strip (after backtest) */}
        {hasResult && metrics && mode === "backtest" && (
          <div className="flex items-center gap-3 px-3 py-1 bg-surface border border-border rounded-lg text-xs font-mono flex-shrink-0">
            <span className="text-muted">Portfolio</span>
            <span className="font-bold text-white">${metrics.final_portfolio_value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            <span className={`font-bold flex items-center gap-1 ${pnl >= 0 ? "text-bull" : "text-bear"}`}>
              {pnl >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {pnl >= 0 ? "+" : ""}{metrics.total_return_pct.toFixed(2)}%
              <span className="font-normal opacity-70">({pnl >= 0 ? "+" : ""}${pnl.toFixed(0)})</span>
            </span>
            <span className="text-border">·</span>
            <span className="text-muted">{metrics.total_trades} trades · {metrics.win_rate_pct.toFixed(0)}% wins</span>
          </div>
        )}

        {/* Live badge */}
        {live.engineRunning && (
          <div className="flex items-center gap-1.5 bg-bull/10 border border-bull/30 rounded-full px-2.5 py-1 flex-shrink-0">
            <div className="w-1.5 h-1.5 rounded-full bg-bull animate-pulse" />
            <span className="font-mono text-[11px] text-bull">Live · Alpaca Paper</span>
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={toggleExpert}
            title={expertMode ? "Switch to Beginner mode" : "Switch to Expert mode"}
            className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg border transition-all ${
              expertMode
                ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                : "border-border text-muted hover:border-amber-500/30 hover:text-amber-400"
            }`}
          >
            <Gauge size={11} /> {expertMode ? "Expert" : "Expert Mode"}
          </button>
          <button
            onClick={() => setShowTutorial(v => !v)}
            className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg border transition-all ${
              showTutorial
                ? "border-signal/40 bg-signal/10 text-signal"
                : "border-border text-muted hover:border-signal/30 hover:text-signal"
            }`}
          >
            <BookOpen size={11} /> Tutorial
          </button>
        </div>
      </header>

      {/* ── Futures strip ──────────────────────────────────────────────────── */}
      <FuturesBar onSymbolSelect={sim.handleSymbolChange} />
      <SessionsBar />

      {/* ── Error banner ───────────────────────────────────────────────────── */}
      {sim.error && (
        <div className="flex items-center gap-2 px-4 py-2 bg-bear/10 border-b border-bear/30 flex-shrink-0">
          <AlertTriangle size={12} className="text-bear flex-shrink-0" />
          <p className="text-bear text-xs font-mono flex-1">{sim.error}</p>
          <button onClick={sim.dismissError}><X size={12} className="text-bear" /></button>
        </div>
      )}

      {/* ── Main row ───────────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* Left sidebar */}
        {leftOpen && (
          <aside
            className="flex-shrink-0 border-r border-border overflow-y-auto px-3 py-3 flex flex-col gap-3"
            style={{ width: leftW }}
          >
            <StrategyPanel
              strategies={sim.strategies}
              selectedStrategy={sim.selectedStrategy}
              params={sim.params}
              symbol={sim.symbol}
              startDate={sim.startDate}
              endDate={sim.endDate}
              startingCapital={sim.startingCapital}
              loading={sim.loading}
              symbols={sim.symbols}
              expertMode={expertMode}
              stopLossPct={sim.stopLossPct}
              positionSizePct={sim.positionSizePct}
              onStrategyChange={sim.handleStrategyChange}
              onParamChange={sim.handleParamChange}
              onSymbolChange={sim.handleSymbolChange}
              onStartDateChange={sim.handleStartDateChange}
              onEndDateChange={sim.handleEndDateChange}
              onCapitalChange={sim.handleCapitalChange}
              onStopLossChange={sim.handleStopLossChange}
              onPositionSizeChange={sim.handlePositionSizeChange}
              onRun={sim.runSimulation}
            />
            {mode === "backtest" && hasResult && (
              <button
                onClick={switchToLive}
                className="w-full rounded-lg py-2.5 text-sm font-display font-semibold
                           bg-bull text-surface hover:bg-emerald-400 active:scale-[0.98]
                           flex items-center justify-center gap-2 transition-all"
              >
                <Power size={13} /> Go Live with This Strategy
              </button>
            )}
          </aside>
        )}

        {/* Left drag handle + collapse toggle */}
        <div className="flex flex-col flex-shrink-0 relative">
          {leftOpen && (
            <ResizeHandle onDrag={dx => setLeftW(w => clampLeft(w + dx))} />
          )}
          <button
            onClick={() => setLeftOpen(v => !v)}
            title={leftOpen ? "Collapse strategy panel" : "Expand strategy panel"}
            className="absolute top-1/2 -translate-y-1/2 -right-3 z-20
                       w-5 h-8 bg-panel border border-border rounded-r-md
                       flex items-center justify-center
                       text-muted hover:text-white hover:bg-surface transition-all"
          >
            {leftOpen ? <ChevronLeft size={10} /> : <ChevronRight size={10} />}
          </button>
        </div>

        {/* ── Center: Chart ─────────────────────────────────────────────────── */}
        <main className="flex-1 flex flex-col overflow-hidden min-w-0">

          {/* Chart header bar */}
          {hasResult && (
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-border flex-shrink-0 bg-panel/30">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-bold text-white">{sim.result!.symbol}</span>
                <span className="text-border text-xs">·</span>
                <span className="text-muted text-xs font-mono truncate">{sim.result!.strategy_display_name}</span>
                {mode === "live" && (
                  <span className="text-[10px] font-mono bg-bull/10 text-bull border border-bull/20 rounded-full px-1.5 py-0.5 flex-shrink-0">
                    LIVE
                  </span>
                )}
              </div>
              <span className="text-xs text-muted font-mono flex-shrink-0 ml-2">
                {sim.result!.signals.length} signal{sim.result!.signals.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}

          {/* Chart area */}
          <div className="flex-1 min-h-0 relative">
            <TradingChart result={sim.result} loading={sim.loading} />

            {/* How-to empty state overlay */}
            {!sim.loading && !hasResult && (
              <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                <div className="max-w-xs w-full mx-6 pointer-events-auto">
                  <div className="bg-panel/95 border border-border rounded-2xl p-6 shadow-2xl text-center">
                    <div className="w-14 h-14 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center mx-auto mb-4">
                      <span className="text-3xl">📈</span>
                    </div>
                    <h2 className="font-display font-bold text-base text-white mb-1">Run Your First Backtest</h2>
                    <p className="text-muted text-xs leading-relaxed mb-4">
                      Test a strategy on historical data — no real money involved.
                    </p>

                    <div className="text-left space-y-2 mb-4">
                      {[
                        ["1", "Choose a stock", "AAPL, TSLA, NVDA… (top-left)"],
                        ["2", "Pick a strategy", "Start with SMA Crossover (Beginner)"],
                        ["3", "Click Run Simulation", "Results appear in seconds"],
                      ].map(([n, title, desc]) => (
                        <div key={n} className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-accent/20 text-accent text-[10px] font-mono font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                            {n}
                          </span>
                          <div>
                            <span className="text-white text-xs font-semibold">{title}</span>
                            <span className="text-muted text-xs"> — {desc}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={sim.runSimulation}
                      disabled={sim.loading}
                      className="w-full rounded-xl py-2.5 bg-accent text-surface font-display font-bold text-sm
                                 hover:bg-amber-400 active:scale-[0.98] transition-all"
                    >
                      ▶  Run Simulation
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Metrics bar */}
          <div className="border-t border-border px-3 py-2.5 flex-shrink-0 bg-panel/30">
            <MetricsBar
              metrics={metrics}
              expertMode={expertMode}
              onCardClick={hasResult ? () => setShowTradeModal(true) : undefined}
            />
          </div>
        </main>

        {/* Right drag handle + collapse toggle */}
        <div className="flex flex-col flex-shrink-0 relative">
          {rightOpen && (
            <ResizeHandle onDrag={dx => setRightW(w => clampRight(w - dx))} />
          )}
          <button
            onClick={() => setRightOpen(v => !v)}
            title={rightOpen ? "Collapse right panel" : "Expand right panel"}
            className="absolute top-1/2 -translate-y-1/2 -left-3 z-20
                       w-5 h-8 bg-panel border border-border rounded-l-md
                       flex items-center justify-center
                       text-muted hover:text-white hover:bg-surface transition-all"
          >
            {rightOpen ? <ChevronRight size={10} /> : <ChevronLeft size={10} />}
          </button>
        </div>

        {/* Right sidebar */}
        {rightOpen && (
          <aside
            className="flex-shrink-0 border-l border-border flex flex-col overflow-hidden"
            style={{ width: rightW }}
          >
            {mode === "live" ? (
              // ── Live mode: account + feed ──────────────────────────────────
              <div className="flex flex-col h-full overflow-hidden">
                <div className="flex-shrink-0 overflow-y-auto border-b border-border p-3" style={{ maxHeight: "55%" }}>
                  <AccountPanel
                    account={live.account}
                    positions={live.positions}
                    marketStatus={live.marketStatus}
                    onRefresh={live.refreshAccount}
                    onCloseAll={live.closeAll}
                  />
                </div>
                <div className="flex-1 min-h-0">
                  <LiveActivityFeed
                    events={live.events}
                    connected={live.connected}
                    engineRunning={live.engineRunning}
                    onRefresh={live.refreshFeed}
                    onForceCheck={live.forceCheck}
                  />
                </div>
              </div>
            ) : (
              // ── Backtest mode: trades + news tabs ─────────────────────────
              <div className="flex flex-col h-full overflow-hidden">
                {/* Tab header */}
                <div className="px-3 py-2.5 border-b border-border flex-shrink-0 bg-panel/30">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap size={12} className="text-accent" />
                    <div className="flex items-center bg-surface border border-border rounded-md p-0.5 ml-auto">
                      <button
                        onClick={() => setRightTab("trades")}
                        className={`px-2.5 py-1 rounded text-[10px] font-mono transition-all ${
                          rightTab === "trades" ? "bg-panel text-white shadow-sm" : "text-muted hover:text-white"
                        }`}
                      >
                        Trades
                      </button>
                      <button
                        onClick={() => setRightTab("news")}
                        className={`px-2.5 py-1 rounded text-[10px] font-mono transition-all ${
                          rightTab === "news" ? "bg-panel text-white shadow-sm" : "text-muted hover:text-white"
                        }`}
                      >
                        News
                      </button>
                    </div>
                  </div>
                  {rightTab === "trades" && hasResult && metrics && (
                    <div className="flex items-center gap-2 text-xs font-mono flex-wrap">
                      <span className={`font-bold ${metrics.total_return_pct >= 0 ? "text-bull" : "text-bear"}`}>
                        {metrics.total_return_pct >= 0 ? "+" : ""}{metrics.total_return_pct.toFixed(2)}% return
                      </span>
                      <span className="text-border">·</span>
                      <span className="text-muted">{metrics.total_trades} trades</span>
                      <span className="text-border">·</span>
                      <span className="text-muted">{metrics.win_rate_pct.toFixed(0)}% wins</span>
                    </div>
                  )}
                </div>

                {/* Trades tab */}
                {rightTab === "trades" && (
                  <>
                    <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                      {!hasResult && (
                        <div className="flex flex-col items-center justify-center h-40 text-center gap-2 px-4">
                          <Activity size={20} className="text-border" />
                          <p className="text-muted text-xs font-mono leading-relaxed">
                            Run a backtest to see every trade the algorithm would have made, with plain-English explanations.
                          </p>
                        </div>
                      )}
                      {(sim.result?.signals ?? []).map((sig, i) => {
                        const isBuy = sig.action === "BUY";
                        const date  = new Date(sig.time * 1000).toLocaleDateString("en-US", {
                          month: "short", day: "numeric", year: "2-digit",
                        });
                        return (
                          <div
                            key={i}
                            className={`rounded-lg border p-2.5 text-xs ${
                              isBuy ? "border-bull/20 bg-bull/5" : "border-bear/20 bg-bear/5"
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`font-mono font-bold text-[11px] flex-shrink-0 ${isBuy ? "text-bull" : "text-bear"}`}>
                                {isBuy ? "▲ BUY" : "▼ SELL"}
                              </span>
                              <span className="font-mono text-white font-semibold">${sig.price.toFixed(2)}</span>
                              <span className="text-muted text-[10px] ml-auto flex-shrink-0">{date}</span>
                            </div>
                            <p className="text-muted leading-relaxed text-[11px]">{sig.reason}</p>
                          </div>
                        );
                      })}
                      {hasResult && sim.result!.signals.length === 0 && (
                        <p className="text-center text-muted text-xs font-mono py-8">No signals generated for this period</p>
                      )}
                    </div>
                    <div className="border-t border-border px-3 py-2 flex-shrink-0">
                      <p className="text-[9px] text-border font-mono">
                        ⚠ Past performance ≠ future results. Not financial advice.
                      </p>
                    </div>
                  </>
                )}

                {/* News tab */}
                {rightTab === "news" && (
                  <div className="flex-1 min-h-0">
                    <NewsPanel symbol={sim.symbol} />
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* ── Trade detail modal ────────────────────────────────────────────── */}
      {showTradeModal && sim.result && (
        <TradeModal result={sim.result} onClose={() => setShowTradeModal(false)} />
      )}

      {/* ── Tutorial modal ─────────────────────────────────────────────────── */}
      {showTutorial && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowTutorial(false)}
          />
          <div className="fixed top-16 right-4 z-50 w-96 max-w-[calc(100vw-2rem)]">
            <TutorialPanel />
          </div>
        </>
      )}
    </div>
  );
}
