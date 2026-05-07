"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Lightbulb, X } from "lucide-react";
import { TUTORIAL_STEPS, TutorialStep } from "@/lib/tutorial";

interface Props {
  currentStepId?: string;
  onStepChange?: (stepId: string) => void;
}

export function TutorialPanel({ currentStepId, onStepChange }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return (
      <button
        onClick={() => setDismissed(false)}
        className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-signal text-white
                   rounded-full px-4 py-2 text-sm font-display font-semibold shadow-lg
                   hover:bg-indigo-500 transition-all"
      >
        <Lightbulb size={14} />
        Tutorial
      </button>
    );
  }

  const step = TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  return (
    <div className="flex flex-col gap-0 rounded-xl border border-signal/30 overflow-hidden shadow-xl shadow-signal/10">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-signal/10 border-b border-signal/20">
        <div className="flex items-center gap-2">
          <Lightbulb size={13} className="text-signal" />
          <span className="text-xs font-mono text-signal uppercase tracking-widest">
            Step {stepIndex + 1} of {TUTORIAL_STEPS.length}
          </span>
        </div>
        <button onClick={() => setDismissed(true)} className="text-muted hover:text-white transition-colors">
          <X size={13} />
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-0.5 bg-border">
        <div
          className="h-full bg-signal transition-all duration-500"
          style={{ width: `${((stepIndex + 1) / TUTORIAL_STEPS.length) * 100}%` }}
        />
      </div>

      {/* Content */}
      <div className="p-4 bg-panel flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="text-2xl flex-shrink-0">{step.emoji}</span>
          <div>
            <h3 className="font-display font-semibold text-sm text-white leading-tight mb-1">
              {step.title}
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              {step.body}
            </p>
          </div>
        </div>

        {step.tip && (
          <div className="flex items-start gap-2 bg-accent/5 border border-accent/20 rounded-lg p-3">
            <span className="text-accent text-xs flex-shrink-0 mt-0.5">💡</span>
            <p className="text-xs text-muted leading-relaxed">
              <span className="text-accent font-semibold">Pro tip: </span>
              {step.tip}
            </p>
          </div>
        )}

        {step.action && !isLast && (
          <p className="text-xs text-signal font-mono">{step.action}</p>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-surface/50">
        <button
          onClick={() => setStepIndex(i => Math.max(0, i - 1))}
          disabled={isFirst}
          className="flex items-center gap-1 text-xs font-mono text-muted hover:text-white
                     disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={13} />
          Back
        </button>

        {/* Dots */}
        <div className="flex gap-1">
          {TUTORIAL_STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setStepIndex(i)}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                i === stepIndex ? "bg-signal w-3" : "bg-border hover:bg-muted"
              }`}
            />
          ))}
        </div>

        <button
          onClick={() => {
            if (isLast) setDismissed(true);
            else setStepIndex(i => i + 1);
          }}
          className="flex items-center gap-1 text-xs font-mono text-signal hover:text-white transition-colors"
        >
          {isLast ? "Done" : "Next"}
          {!isLast && <ChevronRight size={13} />}
        </button>
      </div>
    </div>
  );
}
