"use client";

import { useState, useEffect, useRef, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export interface LiveEvent {
  type: "trade" | "signal" | "status" | "error" | "market" | "heartbeat" | "connected";
  timestamp?: string;
  symbol?: string;
  message?: string;
  data?: Record<string, any>;
}

export interface AccountInfo {
  equity: number;
  cash: number;
  buying_power: number;
  portfolio_value: number;
  day_trade_count: number;
  status: string;
}

export interface Position {
  symbol: string;
  qty: number;
  avg_entry_price: number;
  current_price: number;
  market_value: number;
  unrealized_pl: number;
  unrealized_plpc: number;
  side: string;
}

export interface MarketStatus {
  is_open: boolean;
  next_open: string;
  next_close: string;
}

export function useLiveTrading() {
  const [events, setEvents]           = useState<LiveEvent[]>([]);
  const [account, setAccount]         = useState<AccountInfo | null>(null);
  const [positions, setPositions]     = useState<Position[]>([]);
  const [marketStatus, setMarketStatus] = useState<MarketStatus | null>(null);
  const [engineRunning, setEngineRunning] = useState(false);
  const [connected, setConnected]     = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const pollRef        = useRef<NodeJS.Timeout | null>(null);

  // ── Event log hydration ────────────────────────────────────────────────────
  const fetchEventLog = useCallback(async () => {
    try {
      const res  = await fetch(`${API}/api/live/events`);
      const data = await res.json();
      const log: LiveEvent[] = (data.events ?? []);
      if (log.length > 0) {
        // Backend returns newest-first; keep that order for the feed
        setEvents(log.slice(0, 100));
      }
    } catch {}
  }, []);

  // ── SSE connection ─────────────────────────────────────────────────────────
  const connectSSE = useCallback(() => {
    if (eventSourceRef.current) return;

    const es = new EventSource(`${API}/api/live/stream`);
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnected(true);
      // Hydrate with any events that fired before this connection opened
      fetchEventLog();
    };

    es.onmessage = (e) => {
      try {
        const event: LiveEvent = JSON.parse(e.data);
        if (event.type === "heartbeat") return;
        setEvents(prev => [event, ...prev].slice(0, 100));

        // Auto-refresh account + positions on trade events
        if (event.type === "trade") {
          fetchAccount();
          fetchPositions();
        }
      } catch {}
    };

    es.onerror = () => {
      setConnected(false);
      es.close();
      eventSourceRef.current = null;
      // Reconnect after 3s
      setTimeout(connectSSE, 3000);
    };
  }, [fetchEventLog]);

  const disconnectSSE = useCallback(() => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    setConnected(false);
  }, []);

  // ── Data fetchers ──────────────────────────────────────────────────────────
  const fetchAccount = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/live/account`);
      const data = await res.json();
      if (!data.error) setAccount(data);
    } catch {}
  }, []);

  const fetchPositions = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/live/positions`);
      const data = await res.json();
      setPositions(data.positions ?? []);
    } catch {}
  }, []);

  const fetchMarketStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/live/market`);
      const data = await res.json();
      if (!data.error) setMarketStatus(data);
    } catch {}
  }, []);

  const fetchEngineStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/live/status`);
      const data = await res.json();
      setEngineRunning(data.running ?? false);
    } catch {}
  }, []);

  // ── Actions ────────────────────────────────────────────────────────────────
  const startLive = useCallback(async (symbol: string, strategy: string, params: Record<string, number>, capital: number) => {
    try {
      await fetch(`${API}/api/live/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, strategy, strategy_params: params, capital }),
      });
      setEngineRunning(true);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  const stopLive = useCallback(async () => {
    await fetch(`${API}/api/live/stop`, { method: "POST" });
    setEngineRunning(false);
  }, []);

  const closeAll = useCallback(async () => {
    await fetch(`${API}/api/live/close-all`, { method: "POST" });
    setTimeout(fetchPositions, 1000);
  }, [fetchPositions]);

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  useEffect(() => {
    connectSSE();
    fetchAccount();
    fetchPositions();
    fetchMarketStatus();
    fetchEngineStatus();
    fetchEventLog();

    // Poll account + positions every 30s
    pollRef.current = setInterval(() => {
      fetchAccount();
      fetchPositions();
      fetchMarketStatus();
    }, 30_000);

    return () => {
      disconnectSSE();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const forceCheck = useCallback(async () => {
    try {
      await fetch(`${API}/api/live/force-tick`, { method: "POST" });
    } catch {}
    setTimeout(fetchEventLog, 1500);
  }, [fetchEventLog]);

  return {
    events, account, positions, marketStatus,
    engineRunning, connected, error,
    startLive, stopLive, closeAll,
    refreshAccount: fetchAccount,
    refreshPositions: fetchPositions,
    refreshFeed: fetchEventLog,
    forceCheck,
  };
}
