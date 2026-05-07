"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronRight, X } from "lucide-react";
import { CONCEPTS } from "@/lib/concepts";

interface Props {
  open: boolean;
  onClose: () => void;
}

const SECTIONS: { title: string; keys: string[] }[] = [
  {
    title: "Chart Basics",
    keys:  ["candlestick", "volume", "bid_ask"],
  },
  {
    title: "Technical Indicators",
    keys:  ["sma", "ema", "rsi", "macd", "bollinger_bands"],
  },
  {
    title: "Strategy Concepts",
    keys:  ["backtesting", "paper_trading"],
  },
  {
    title: "Risk Management",
    keys:  ["drawdown", "sharpe_ratio", "win_rate", "position_sizing"],
  },
];

export function LearningPanel({ open, onClose }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-30 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div
        className={`
          fixed right-0 top-0 h-full w-[420px] max-w-[95vw] bg-panel
          border-l border-border z-40 flex flex-col
          transition-transform duration-300 ease-in-out
          ${open ? "translate-x-0" : "translate-x-full"}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-signal/10 flex items-center justify-center">
              <BookOpen size={15} className="text-signal" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-white">Learning Panel</h2>
              <p className="text-xs font-mono text-muted">Trading concepts explained simply</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-border flex items-center justify-center
                       text-muted hover:text-white hover:border-white/20 transition-all"
          >
            <X size={14} />
          </button>
        </div>

        {/* Intro */}
        <div className="px-6 py-4 bg-signal/5 border-b border-border flex-shrink-0">
          <p className="text-xs text-muted leading-relaxed">
            New to trading? This panel explains every concept used in this simulator
            in plain English — no finance degree required. Click any term to expand it.
          </p>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {SECTIONS.map(section => (
            <div key={section.title}>
              <p className="text-[10px] font-mono text-muted uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="h-px flex-1 bg-border" />
                {section.title}
                <span className="h-px flex-1 bg-border" />
              </p>

              <div className="space-y-2">
                {section.keys.map(key => {
                  const concept = CONCEPTS[key];
                  if (!concept) return null;
                  const isOpen = expanded === key;

                  return (
                    <div
                      key={key}
                      className="border border-border rounded-lg overflow-hidden"
                    >
                      <button
                        onClick={() => setExpanded(isOpen ? null : key)}
                        className="w-full text-left px-4 py-3 flex items-center justify-between
                                   hover:bg-surface transition-colors"
                      >
                        <div>
                          <p className="font-display font-medium text-sm text-white">
                            {concept.term}
                          </p>
                          <p className="text-xs text-muted mt-0.5 leading-relaxed">
                            {concept.tagline}
                          </p>
                        </div>
                        {isOpen
                          ? <ChevronDown size={14} className="text-muted flex-shrink-0 ml-2" />
                          : <ChevronRight size={14} className="text-muted flex-shrink-0 ml-2" />
                        }
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 bg-surface/40 border-t border-border">
                          <p className="text-xs text-muted leading-relaxed mt-3">
                            {concept.explanation}
                          </p>
                          {concept.example && (
                            <div className="mt-3 bg-panel rounded-md p-3 border border-border">
                              <p className="text-[10px] font-mono text-signal uppercase tracking-wider mb-1">
                                Example
                              </p>
                              <p className="text-xs font-mono text-muted leading-relaxed">
                                {concept.example}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pb-8" />
        </div>
      </div>
    </>
  );
}
