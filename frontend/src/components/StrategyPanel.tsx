"use client";

import { useState, useEffect, useRef } from "react";
import { Info, Zap, GraduationCap, Search } from "lucide-react";
import { EducationalTooltip } from "./EducationalTooltip";
import type { StrategyMeta } from "@/lib/api";

interface Props {
  strategies: StrategyMeta[];
  selectedStrategy: string;
  params: Record<string, number>;
  symbol: string;
  startDate: string;
  endDate: string;
  startingCapital: number;
  loading: boolean;
  symbols: string[];
  expertMode: boolean;
  stopLossPct: number;
  positionSizePct: number;
  onStrategyChange: (key: string) => void;
  onParamChange: (key: string, value: number) => void;
  onSymbolChange: (s: string) => void;
  onStartDateChange: (s: string) => void;
  onEndDateChange: (s: string) => void;
  onCapitalChange: (n: number) => void;
  onStopLossChange: (n: number) => void;
  onPositionSizeChange: (n: number) => void;
  onRun: () => void;
}

const DIFFICULTY_COLOR: Record<string, string> = {
  Beginner:     "text-bull",
  Intermediate: "text-accent",
  Advanced:     "text-bear",
};

// Maps strategy key → concept key for the learning tooltip
const STRATEGY_CONCEPTS: Record<string, string> = {
  sma_crossover:  "sma",
  rsi_reversion:  "rsi",
  macd_crossover: "macd",
};

export function StrategyPanel({
  strategies, selectedStrategy, params, symbol, startDate, endDate,
  startingCapital, loading, symbols, expertMode,
  stopLossPct, positionSizePct,
  onStrategyChange, onParamChange, onSymbolChange,
  onStartDateChange, onEndDateChange, onCapitalChange,
  onStopLossChange, onPositionSizeChange, onRun,
}: Props) {
  const visibleStrategies = expertMode
    ? strategies
    : strategies.filter(s => s.difficulty !== "Advanced");
  const active = strategies.find(s => s.key === selectedStrategy);

  return (
    <aside className="flex flex-col gap-4 h-full overflow-y-auto">

      {/* Header */}
      <div className="flex items-center gap-2 pb-3 border-b border-border">
        <div className="w-7 h-7 rounded-md bg-accent/10 flex items-center justify-center">
          <Zap size={14} className="text-accent" />
        </div>
        <div>
          <p className="font-display font-semibold text-sm text-white">Strategy Lab</p>
          <p className="text-xs text-muted font-mono">configure & simulate</p>
        </div>
      </div>

      {/* Symbol + Date range */}
      <div className="space-y-3">
        <SectionLabel>Market Settings</SectionLabel>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Symbol">
            <SymbolSearch value={symbol} symbols={symbols} onChange={onSymbolChange} />
          </Field>
          <Field label="Capital">
            <input
              type="number"
              value={startingCapital}
              onChange={e => onCapitalChange(Number(e.target.value))}
              min={1000}
              step={1000}
              className="input-field"
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Start Date">
            <input
              type="date"
              value={startDate}
              onChange={e => onStartDateChange(e.target.value)}
              className="input-field"
            />
          </Field>
          <Field label="End Date">
            <input
              type="date"
              value={endDate}
              onChange={e => onEndDateChange(e.target.value)}
              className="input-field"
            />
          </Field>
        </div>
      </div>

      {/* Strategy selector */}
      <div className="space-y-2">
        <SectionLabel>Strategy</SectionLabel>
        <div className="space-y-2">
          {visibleStrategies.map(s => (
            <button
              key={s.key}
              onClick={() => onStrategyChange(s.key)}
              className={`w-full text-left rounded-lg border p-3 transition-all ${
                selectedStrategy === s.key
                  ? "border-accent/50 bg-accent/5"
                  : "border-border hover:border-border/80 hover:bg-panel"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-display font-semibold text-sm text-white">{s.name}</span>
                {!expertMode && (
                  <span className={`text-xs font-mono ${DIFFICULTY_COLOR[s.difficulty] ?? "text-muted"}`}>
                    {s.difficulty}
                  </span>
                )}
                {expertMode && s.difficulty === "Advanced" && (
                  <span className="text-[10px] font-mono text-amber-400 border border-amber-500/30 rounded px-1.5 py-0.5">
                    Expert
                  </span>
                )}
              </div>
              <p className="text-xs text-muted leading-relaxed">{s.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic params for active strategy */}
      {active && active.params.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <SectionLabel>Parameters</SectionLabel>
            {STRATEGY_CONCEPTS[selectedStrategy] && (
              <EducationalTooltip conceptKey={STRATEGY_CONCEPTS[selectedStrategy]} position="right">
                <span className="flex items-center gap-1 text-xs text-muted cursor-help">
                  <Info size={11} />
                  How this works
                </span>
              </EducationalTooltip>
            )}
          </div>

          {active.params.map(p => (
            <div key={p.key}>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-mono text-muted">{p.label}</label>
                {expertMode ? (
                  <input
                    type="number"
                    min={p.min}
                    max={p.max}
                    value={params[p.key] ?? p.default}
                    onChange={e => {
                      const v = Number(e.target.value);
                      if (v >= p.min && v <= p.max) onParamChange(p.key, v);
                    }}
                    className="w-14 text-xs font-mono text-accent bg-surface border border-border rounded px-1.5 py-0.5 text-right focus:border-accent outline-none"
                  />
                ) : (
                  <span className="text-xs font-mono text-accent">
                    {params[p.key] ?? p.default}
                  </span>
                )}
              </div>
              <input
                type="range"
                min={p.min}
                max={p.max}
                value={params[p.key] ?? p.default}
                onChange={e => onParamChange(p.key, Number(e.target.value))}
                className="w-full accent-amber-400 h-1 rounded-full cursor-pointer"
              />
              <div className="flex justify-between mt-0.5">
                <span className="text-[10px] font-mono text-border">{p.min}</span>
                <span className="text-[10px] font-mono text-border">{p.max}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Expert: Risk Controls */}
      {expertMode && (
        <div className="space-y-3">
          <SectionLabel>Risk Controls</SectionLabel>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-mono text-muted">
                Stop-Loss {stopLossPct === 0 && <span className="text-border">(off)</span>}
              </label>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={stopLossPct}
                onChange={e => onStopLossChange(Number(e.target.value))}
                className="w-14 text-xs font-mono text-bear bg-surface border border-border rounded px-1.5 py-0.5 text-right focus:border-bear outline-none"
              />
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={stopLossPct}
              onChange={e => onStopLossChange(Number(e.target.value))}
              className="w-full h-1 rounded-full cursor-pointer"
              style={{ accentColor: "#ef4444" }}
            />
            <div className="flex justify-between mt-0.5">
              <span className="text-[10px] font-mono text-border">0% (off)</span>
              <span className="text-[10px] font-mono text-border">20%</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-mono text-muted">Position Size</label>
              <input
                type="number"
                min={10}
                max={100}
                step={5}
                value={positionSizePct}
                onChange={e => onPositionSizeChange(Number(e.target.value))}
                className="w-14 text-xs font-mono text-bull bg-surface border border-border rounded px-1.5 py-0.5 text-right focus:border-bull outline-none"
              />
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={positionSizePct}
              onChange={e => onPositionSizeChange(Number(e.target.value))}
              className="w-full h-1 rounded-full cursor-pointer"
              style={{ accentColor: "#10b981" }}
            />
            <div className="flex justify-between mt-0.5">
              <span className="text-[10px] font-mono text-border">10%</span>
              <span className="text-[10px] font-mono text-border">100%</span>
            </div>
          </div>
        </div>
      )}

      {/* Educational hint (beginner only) */}
      {!expertMode && (
        <div className="flex items-start gap-2 bg-signal/5 border border-signal/20 rounded-lg p-3">
          <GraduationCap size={14} className="text-signal flex-shrink-0 mt-0.5" />
          <p className="text-xs text-muted leading-relaxed">
            Hover over any metric or indicator label to see a plain-English explanation.
            Click to pin the card open while you explore the chart.
          </p>
        </div>
      )}

      {/* Run button */}
      <button
        onClick={onRun}
        disabled={loading}
        className={`w-full rounded-lg py-3 font-display font-semibold text-sm transition-all ${
          loading
            ? "bg-border text-muted cursor-not-allowed"
            : "bg-accent text-surface hover:bg-amber-400 active:scale-[0.98]"
        }`}
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-3.5 h-3.5 border-2 border-muted border-t-transparent rounded-full animate-spin" />
            Running...
          </span>
        ) : (
          "▶  Run Simulation"
        )}
      </button>

      <style jsx>{`
        .input-field {
          width: 100%;
          background: #0d1117;
          border: 1px solid #21262d;
          border-radius: 6px;
          padding: 6px 8px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          color: #e6edf3;
          outline: none;
          transition: border-color 0.15s;
        }
        .input-field:focus {
          border-color: #f59e0b;
        }
        select.input-field option {
          background: #161b22;
        }
      `}</style>
    </aside>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-mono text-muted uppercase tracking-widest">
      {children}
    </p>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[10px] font-mono text-muted uppercase tracking-wider mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

const EXTRA_SYMBOLS = [
  "META", "NFLX", "AMD", "INTC", "V", "JPM", "BAC", "GS",
  "XOM", "CVX", "BABA", "UBER", "COIN", "PLTR", "GLD", "SLV",
  "DIA", "IWM",
  // Futures (signals from real futures, executed via ETF proxy)
  "NQ", "ES", "YM", "RTY", "MNQ", "MES", "GC", "SI", "CL",
];

function SymbolSearch({
  value, symbols, onChange,
}: {
  value: string;
  symbols: string[];
  onChange: (s: string) => void;
}) {
  const [query, setQuery]   = useState("");
  const [open, setOpen]     = useState(false);
  const containerRef        = useRef<HTMLDivElement>(null);

  const allSymbols = Array.from(new Set([...symbols, ...EXTRA_SYMBOLS])).sort();
  const filtered   = query
    ? allSymbols.filter(s => s.toLowerCase().includes(query.toLowerCase()))
    : allSymbols;

  const select = (s: string) => {
    onChange(s.toUpperCase());
    setQuery("");
    setOpen(false);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search size={10} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (e.key === "Enter" && query.trim()) select(query.trim());
            if (e.key === "Escape") { setOpen(false); setQuery(""); }
          }}
          placeholder={value}
          className="input-field w-full pl-6"
        />
      </div>
      {open && (
        <div className="absolute top-full mt-0.5 left-0 right-0 bg-panel border border-border rounded-md shadow-xl z-50 max-h-44 overflow-y-auto">
          {filtered.length === 0 && query && (
            <button
              onMouseDown={() => select(query.trim())}
              className="w-full px-2.5 py-1.5 text-[11px] font-mono text-left text-accent hover:bg-surface"
            >
              Use &ldquo;{query.toUpperCase()}&rdquo;
            </button>
          )}
          {filtered.map(s => {
            const isFut = ["NQ","ES","YM","RTY","MNQ","MES","GC","SI","CL"].includes(s);
            return (
              <button
                key={s}
                onMouseDown={() => select(s)}
                className={`w-full px-2.5 py-1.5 text-[11px] font-mono text-left transition-colors flex items-center justify-between ${
                  s === value ? "text-accent bg-accent/5" : "text-white hover:bg-surface"
                }`}
              >
                <span>{s}</span>
                {isFut && (
                  <span className="text-[9px] text-signal/70 border border-signal/30 rounded px-1">FUT</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
