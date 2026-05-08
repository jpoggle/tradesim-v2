"use client";

import { useEffect, useState } from "react";

interface Session {
  key: string;
  name: string;
  is_open: boolean;
  local_time: string;
  tz: string;
}

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

const SESSION_COLORS: Record<string, string> = {
  sydney:   "text-blue-400",
  tokyo:    "text-pink-400",
  london:   "text-purple-400",
  new_york: "text-bull",
  futures:  "text-accent",
};

export function SessionsBar() {
  const [sessions, setSessions] = useState<Session[]>([]);

  const load = async () => {
    try {
      const res = await fetch(`${API}/api/sessions`);
      const data = await res.json();
      setSessions(data.sessions ?? []);
    } catch {}
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);

  if (sessions.length === 0) return null;

  return (
    <div className="flex items-center gap-4 px-4 py-1 border-b border-border bg-surface/60 flex-shrink-0 overflow-x-auto">
      <span className="text-[9px] font-mono text-border uppercase tracking-widest flex-shrink-0">
        Sessions
      </span>
      {sessions.map(s => {
        const color = SESSION_COLORS[s.key] ?? "text-muted";
        const dotColor = color.replace("text-", "bg-");
        return (
          <div key={s.key} className="flex items-center gap-1.5 flex-shrink-0">
            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
              s.is_open ? `${dotColor} animate-pulse` : "bg-border"
            }`} />
            <span className={`text-[10px] font-mono ${s.is_open ? color : "text-border"}`}>
              {s.name}
            </span>
            <span className="text-[10px] font-mono text-border">
              {s.local_time} {s.tz}
            </span>
          </div>
        );
      })}
    </div>
  );
}
