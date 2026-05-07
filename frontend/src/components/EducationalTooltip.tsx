"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { BookOpen, X } from "lucide-react";
import { CONCEPTS } from "@/lib/concepts";

interface Props {
  conceptKey: string;
  children: React.ReactNode;
  position?: "top" | "bottom" | "right";
}

export function EducationalTooltip({ conceptKey, children, position = "top" }: Props) {
  const [open, setOpen]     = useState(false);
  const [pinned, setPinned] = useState(false);
  const [style, setStyle]   = useState<React.CSSProperties>({});
  const ref = useRef<HTMLSpanElement>(null);
  const concept = CONCEPTS[conceptKey];

  const reposition = () => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (position === "top") {
      setStyle({ position: "fixed", top: r.top - 8, left: r.left + r.width / 2, transform: "translateX(-50%) translateY(-100%)" });
    } else if (position === "bottom") {
      setStyle({ position: "fixed", top: r.bottom + 8, left: r.left + r.width / 2, transform: "translateX(-50%)" });
    } else {
      setStyle({ position: "fixed", top: r.top + r.height / 2, left: r.right + 8, transform: "translateY(-50%)" });
    }
  };

  useEffect(() => {
    if (!pinned) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [pinned]);

  if (!concept) return <>{children}</>;

  const handleEnter = () => { if (!pinned) { reposition(); setOpen(true); } };
  const handleLeave = () => { if (!pinned) setOpen(false); };
  const handleClick = () => { reposition(); const next = !pinned; setPinned(next); setOpen(next); };

  const tooltip = (open || pinned) ? (
    <div
      className="z-[9999] w-72 pointer-events-auto tooltip-animate"
      style={style}
      onMouseEnter={() => !pinned && setOpen(true)}
      onMouseLeave={() => !pinned && setOpen(false)}
    >
      {position === "top" && (
        <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-panel border-r border-b border-border" />
      )}
      {position === "bottom" && (
        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-panel border-l border-t border-border" />
      )}

      <div className="bg-panel border border-border rounded-lg p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="text-xs font-mono text-accent uppercase tracking-wider mb-0.5">Concept</p>
            <h4 className="font-display font-semibold text-sm text-white leading-tight">{concept.term}</h4>
          </div>
          {pinned && (
            <button
              onClick={(e) => { e.stopPropagation(); setPinned(false); setOpen(false); }}
              className="text-muted hover:text-white transition-colors flex-shrink-0"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <p className="text-accent text-xs font-medium mb-2 leading-relaxed">{concept.tagline}</p>
        <p className="text-muted text-xs leading-relaxed">{concept.explanation}</p>

        {concept.example && (
          <div className="mt-3 bg-surface rounded-md p-2.5 border border-border">
            <p className="text-xs font-mono text-signal leading-relaxed">
              <span className="text-muted">Example: </span>{concept.example}
            </p>
          </div>
        )}

        <p className="mt-2 text-xs text-border">
          {pinned ? "Click outside to close" : "Click to pin this card"}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <span
      ref={ref}
      className="relative inline-flex items-center gap-1 cursor-help"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={handleClick}
    >
      {children}
      <BookOpen size={11} className="text-accent opacity-60 hover:opacity-100 transition-opacity flex-shrink-0" />
      {typeof document !== "undefined" && tooltip ? createPortal(tooltip, document.body) : null}
    </span>
  );
}
