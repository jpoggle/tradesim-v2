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
  onStrategyChange: (key: string) => void;
  onParamChange: (key: string, value: number) => void;
  onSymbolChange: (s: string) => void;
  onStartDateChange: (s: string) => void;
  onEndDateChange: (s: string) => void;
  onCapitalChange: (n: number) => void;
  onRun: () => void;
  symbols: string[];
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
  startingCapital, loading, onStrategyChange, onParamChange, onSymbolChange,
  onStartDateChange, onEndDateChange, onCapitalChange, onRun, symbols,
}: Props) {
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
          {strategies.map(s => (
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
                <span className={`text-xs font-mono ${DIFFICULTY_COLOR[s.difficulty] ?? "text-muted"}`}>
                  {s.difficulty}
                </span>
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
              <div className="flex justify-between mb-1.5">
                <label className="text-xs font-mono text-muted">{p.label}</label>
                <span className="text-xs font-mono text-accent">
                  {params[p.key] ?? p.default}
                </span>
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

      {/* Educational hint */}
      <div className="flex items-start gap-2 bg-signal/5 border border-signal/20 rounded-lg p-3">
        <GraduationCap size={14} className="text-signal flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted leading-relaxed">
          Hover over any metric or indicator label to see a plain-English explanation.
          Click to pin the card open while you explore the chart.
        </p>
      </div>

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
  "DIA", "IWM", "NQ=F", "ES=F", "YM=F", "RTY=F",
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
          {filtered.map(s => (
            <button
              key={s}
              onMouseDown={() => select(s)}
              className={`w-full px-2.5 py-1.5 text-[11px] font-mono text-left transition-colors ${
                s === value ? "text-accent bg-accent/5" : "text-white hover:bg-surface"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
