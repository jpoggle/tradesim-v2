"use client";

import { useState, useEffect, useCallback } from "react";
import { api, SimulationResult, StrategyMeta } from "@/lib/api";

interface SimState {
  result:          SimulationResult | null;
  strategies:      StrategyMeta[];
  symbols:         string[];
  loading:         boolean;
  error:           string | null;
  // Controls
  selectedStrategy: string;
  params:           Record<string, number>;
  symbol:           string;
  startDate:        string;
  endDate:          string;
  startingCapital:  number;
  // Expert risk controls
  stopLossPct:      number;
  positionSizePct:  number;
}

const DEFAULT_STATE: Omit<SimState, "strategies" | "symbols"> = {
  result:           null,
  loading:          false,
  error:            null,
  selectedStrategy: "sma_crossover",
  params:           {},
  symbol:           "AAPL",
  startDate:        "2023-01-01",
  endDate:          "2023-12-31",
  startingCapital:  10000,
  stopLossPct:      0,
  positionSizePct:  100,
};

export function useSimulation() {
  const [state, setState] = useState<SimState>({
    ...DEFAULT_STATE,
    strategies: [],
    symbols: ["AAPL", "MSFT", "TSLA", "NVDA", "AMZN", "GOOGL", "SPY", "QQQ"],
  });

  // Merge partial updates
  const update = useCallback((patch: Partial<SimState>) => {
    setState(prev => ({ ...prev, ...patch }));
  }, []);

  // Load strategies + symbols from the API on mount
  useEffect(() => {
    (async () => {
      try {
        const [stratRes, symRes] = await Promise.all([
          api.getStrategies(),
          api.getSymbols(),
        ]);
        update({
          strategies: stratRes.strategies,
          symbols:    symRes.symbols,
        });
      } catch (e) {
        // Backend might not be running yet — use fallback metadata baked into client
        console.warn("Backend unavailable, using fallback metadata");
      }
    })();
  }, [update]);

  // When strategy changes, reset params to their defaults
  const handleStrategyChange = useCallback((key: string) => {
    const strat = state.strategies.find(s => s.key === key);
    const defaults: Record<string, number> = {};
    strat?.params.forEach(p => { defaults[p.key] = p.default; });
    update({ selectedStrategy: key, params: defaults, result: null });
  }, [state.strategies, update]);

  // Run simulation
  const runSimulation = useCallback(async () => {
    update({ loading: true, error: null });
    try {
      const result = await api.runSimulation({
        symbol:            state.symbol,
        strategy:          state.selectedStrategy,
        start_date:        state.startDate,
        end_date:          state.endDate,
        starting_capital:  state.startingCapital,
        strategy_params:   state.params,
        stop_loss_pct:     state.stopLossPct,
        position_size_pct: state.positionSizePct,
      });
      update({ result, loading: false });
    } catch (err: any) {
      update({ loading: false, error: err.message ?? "Simulation failed" });
    }
  }, [state, update]);

  return {
    ...state,
    handleStrategyChange,
    handleParamChange: (key: string, value: number) =>
      update({ params: { ...state.params, [key]: value } }),
    handleSymbolChange:    (s: string) => update({ symbol: s }),
    handleStartDateChange: (s: string) => update({ startDate: s }),
    handleEndDateChange:   (s: string) => update({ endDate: s }),
    handleCapitalChange:   (n: number) => update({ startingCapital: n }),
    handleStopLossChange:  (n: number) => update({ stopLossPct: n }),
    handlePositionSizeChange: (n: number) => update({ positionSizePct: n }),
    runSimulation,
    dismissError: () => update({ error: null }),
  };
}
