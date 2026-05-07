"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts";
import type { SimulationResult } from "@/lib/api";

interface Props {
  result: SimulationResult | null;
  loading: boolean;
}

/**
 * TradingView Lightweight Chart component.
 *
 * Renders:
 *  1. Candlestick chart (OHLCV data)
 *  2. Indicator overlay lines (SMA, EMA, MACD, etc.)
 *  3. BUY markers (green triangles below candles)
 *  4. SELL markers (red triangles above candles)
 *  5. Volume histogram at the bottom
 */
export function TradingChart({ result, loading }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef     = useRef<IChartApi | null>(null);
  // Track every added series so we can remove them all before the next render
  const seriesRef    = useRef<ISeriesApi<any>[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;

    // Create chart with dark terminal theme
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#0d1117" },
        textColor:  "#8b949e",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize:   11,
      },
      grid: {
        vertLines: { color: "#21262d", style: 1 },
        horzLines: { color: "#21262d", style: 1 },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "#f59e0b", width: 1, style: 3, labelBackgroundColor: "#161b22" },
        horzLine: { color: "#f59e0b", width: 1, style: 3, labelBackgroundColor: "#161b22" },
      },
      rightPriceScale: {
        borderColor:   "#21262d",
        scaleMargins:  { top: 0.1, bottom: 0.2 },
      },
      timeScale: {
        borderColor:       "#21262d",
        timeVisible:       true,
        secondsVisible:    false,
        barSpacing:        8,
        fixLeftEdge:       true,
        lockVisibleTimeRangeOnResize: true,
      },
      handleScroll:     true,
      handleScale:      true,
      width:  containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    });

    chartRef.current = chart;

    // Resize observer — chart tracks container size
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      chart.applyOptions({ width, height });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // Update data when simulation result changes
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !result) return;

    // Remove all series from the previous simulation run
    seriesRef.current.forEach(s => { try { chart.removeSeries(s); } catch {} });
    seriesRef.current = [];

    // ── 1. Candlestick series ─────────────────────────────────────────────────
    const candleSeries = chart.addCandlestickSeries({
      upColor:          "#10b981",
      downColor:        "#ef4444",
      borderUpColor:    "#10b981",
      borderDownColor:  "#ef4444",
      wickUpColor:      "#10b981",
      wickDownColor:    "#ef4444",
    });
    candleSeries.setData(result.candles as any);
    seriesRef.current.push(candleSeries);

    // ── 2. Indicator overlay lines ───────────────────────────────────────────
    result.indicators.forEach(ind => {
      if (ind.name === "Histogram") {
        const histSeries = chart.addHistogramSeries({
          color:        ind.color,
          priceScaleId: "histogram",
          priceFormat:  { type: "price", precision: 4 },
        } as any);
        chart.priceScale("histogram").applyOptions({
          scaleMargins: { top: 0.8, bottom: 0 },
        });
        histSeries.setData(ind.data as any);
        seriesRef.current.push(histSeries);
      } else if (ind.name.startsWith("Stoch")) {
        // Stochastic oscillator lives on its own 0-100 sub-scale
        const oscSeries = chart.addLineSeries({
          color:                  ind.color,
          lineWidth:              1.5,
          priceScaleId:           "oscillator",
          priceLineVisible:       false,
          crosshairMarkerVisible: false,
          lastValueVisible:       true,
        } as any);
        chart.priceScale("oscillator").applyOptions({
          scaleMargins: { top: 0.78, bottom: 0 },
        });
        oscSeries.setData(ind.data as any);
        seriesRef.current.push(oscSeries);
      } else {
        const lineSeries = chart.addLineSeries({
          color:                  ind.color,
          lineWidth:              1.5,
          priceLineVisible:       false,
          crosshairMarkerVisible: false,
          lastValueVisible:       true,
        } as any);
        lineSeries.setData(ind.data as any);
        seriesRef.current.push(lineSeries);
      }
    });

    // ── 3. Trade signal markers ───────────────────────────────────────────────
    if (result.signals.length > 0) {
      const markers = result.signals.map(sig => ({
        time:     sig.time,
        position: sig.action === "BUY" ? "belowBar" : "aboveBar",
        color:    sig.action === "BUY" ? "#10b981" : "#ef4444",
        shape:    sig.action === "BUY" ? "arrowUp"  : "arrowDown",
        text:     `${sig.action} $${sig.price.toFixed(2)}`,
        size:     1.5,
      }));
      candleSeries.setMarkers(markers as any);
    }

    chart.timeScale().fitContent();

    return () => {
      seriesRef.current.forEach(s => { try { chart.removeSeries(s); } catch {} });
      seriesRef.current = [];
    };
  }, [result]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 bg-surface/80 flex flex-col items-center justify-center gap-3 z-10">
          <div className="flex gap-1.5">
            {[0, 1, 2, 3, 4].map(i => (
              <div
                key={i}
                className="w-1 bg-accent rounded-full animate-pulse"
                style={{
                  height: `${16 + i * 8}px`,
                  animationDelay: `${i * 0.1}s`,
                  animationDuration: "0.8s",
                }}
              />
            ))}
          </div>
          <p className="text-muted font-mono text-xs">Fetching market data...</p>
        </div>
      )}

      {/* Empty state handled by Dashboard */}
    </div>
  );
}
