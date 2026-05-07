/**
 * API client — thin wrapper around fetch() pointing at the FastAPI backend.
 * All types mirror the Pydantic models in backend/app/models/trade.py.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export interface OHLCV {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TradeSignal {
  time: number;
  action: "BUY" | "SELL";
  price: number;
  reason: string;
  quantity: number;
}

export interface IndicatorSeries {
  name: string;
  color: string;
  data: { time: number; value: number }[];
}

export interface PerformanceMetrics {
  total_return_pct: number;
  total_trades: number;
  win_rate_pct: number;
  max_drawdown_pct: number;
  sharpe_ratio: number;
  final_portfolio_value: number;
  starting_capital: number;
  // Expert-mode metrics
  sortino_ratio: number;
  calmar_ratio: number;
  profit_factor: number;
  avg_win_pct: number;
  avg_loss_pct: number;
}

export interface SimulationResult {
  symbol: string;
  strategy_name: string;
  strategy_display_name: string;
  candles: OHLCV[];
  signals: TradeSignal[];
  indicators: IndicatorSeries[];
  metrics: PerformanceMetrics;
  explanation: string;
}

export interface StrategyMeta {
  key: string;
  name: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  params: { key: string; label: string; default: number; min: number; max: number }[];
}

export interface FutureQuote {
  key:        string;
  name:       string;
  ticker:     string;
  price:      number;
  change:     number;
  change_pct: number;
}

export interface SimulationRequest {
  symbol: string;
  strategy: string;
  start_date: string;
  end_date: string;
  starting_capital: number;
  strategy_params: Record<string, number>;
  stop_loss_pct: number;
  position_size_pct: number;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "API error");
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStrategies: (): Promise<{ strategies: StrategyMeta[] }> =>
    apiFetch("/api/strategies"),

  getSymbols: (): Promise<{ symbols: string[] }> =>
    apiFetch("/api/symbols"),

  runSimulation: (req: SimulationRequest): Promise<SimulationResult> =>
    apiFetch("/api/simulate", { method: "POST", body: JSON.stringify(req) }),

  getFutures: (): Promise<{ futures: FutureQuote[] }> =>
    apiFetch("/api/futures"),
};
