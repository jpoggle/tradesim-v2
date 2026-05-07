"use client";

import { TrendingUp, TrendingDown, Target, Activity, BarChart3, DollarSign } from "lucide-react";
import { EducationalTooltip } from "./EducationalTooltip";
import type { PerformanceMetrics } from "@/lib/api";

interface Props {
  metrics: PerformanceMetrics | null;
  expertMode?: boolean;
  onCardClick?: () => void;
}

function MetricCard({
  label, value, sub, subHighlight, icon: Icon, positive, conceptKey, onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  subHighlight?: boolean;
  icon: React.ElementType;
  positive?: boolean | null;
  conceptKey?: string;
  onClick?: () => void;
}) {
  const valueClass =
    positive === true  ? "text-bull" :
    positive === false ? "text-bear" :
    "text-white";

  const subClass = subHighlight
    ? (positive === true ? "text-bull font-semibold" : positive === false ? "text-bear font-semibold" : "text-white font-semibold")
    : "text-muted";

  const labelEl = conceptKey ? (
    <EducationalTooltip conceptKey={conceptKey} position="bottom">
      <span className="text-muted text-xs font-mono">{label}</span>
    </EducationalTooltip>
  ) : (
    <span className="text-muted text-xs font-mono">{label}</span>
  );

  return (
    <div
      onClick={onClick}
      className={`bg-panel border border-border rounded-lg p-3 flex flex-col gap-1.5 min-w-0 transition-all
        ${onClick ? "cursor-pointer hover:border-accent/40 hover:bg-panel/80 active:scale-[0.98] panel-hover" : "panel-hover"}`}
    >
      <div className="flex items-center justify-between gap-2">
        {labelEl}
        <Icon size={13} className="text-muted flex-shrink-0" />
      </div>
      <p className={`font-mono font-semibold text-lg leading-none ${valueClass}`}>
        {value}
      </p>
      {sub && <p className={`text-xs font-mono truncate ${subClass}`}>{sub}</p>}
    </div>
  );
}

export function MetricsBar({ metrics, expertMode = false, onCardClick }: Props) {
  if (!metrics) {
    return (
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-panel border border-border rounded-lg p-3 h-20 animate-pulse" />
        ))}
      </div>
    );
  }

  const returnPositive = metrics.total_return_pct >= 0;
  const pnl = metrics.final_portfolio_value - metrics.starting_capital;
  const pnlStr = `${pnl >= 0 ? "+" : "-"}$${Math.abs(pnl).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  const pfLabel =
    metrics.profit_factor >= 99   ? "∞ (no losses)" :
    metrics.profit_factor >= 2.0  ? "Strong ✓" :
    metrics.profit_factor >= 1.0  ? "Profitable" : "Unprofitable ✗";

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">
        <MetricCard
          label="Total Return"
          value={`${returnPositive ? "+" : ""}${metrics.total_return_pct.toFixed(2)}%`}
          sub={`${pnlStr} P&L`}
          subHighlight
          icon={returnPositive ? TrendingUp : TrendingDown}
          positive={returnPositive}
          conceptKey="backtesting"
          onClick={onCardClick}
        />
        <MetricCard
          label="Final Value"
          value={`$${metrics.final_portfolio_value.toLocaleString()}`}
          sub={`Started: $${metrics.starting_capital.toLocaleString()}`}
          icon={DollarSign}
          positive={null}
          onClick={onCardClick}
        />
        <MetricCard
          label="Total Trades"
          value={String(metrics.total_trades)}
          sub="round-trips"
          icon={Activity}
          positive={null}
          onClick={onCardClick}
        />
        <MetricCard
          label="Win Rate"
          value={`${metrics.win_rate_pct.toFixed(1)}%`}
          sub="profitable trades"
          icon={Target}
          positive={metrics.win_rate_pct >= 50}
          conceptKey="win_rate"
          onClick={onCardClick}
        />
        <MetricCard
          label="Max Drawdown"
          value={`-${metrics.max_drawdown_pct.toFixed(1)}%`}
          sub="peak-to-trough"
          icon={TrendingDown}
          positive={metrics.max_drawdown_pct < 20}
          conceptKey="drawdown"
          onClick={onCardClick}
        />
        <MetricCard
          label="Sharpe Ratio"
          value={metrics.sharpe_ratio.toFixed(2)}
          sub={metrics.sharpe_ratio >= 1 ? "Good ✓" : metrics.sharpe_ratio >= 0 ? "Marginal" : "Poor ✗"}
          icon={BarChart3}
          positive={metrics.sharpe_ratio >= 1}
          conceptKey="sharpe_ratio"
          onClick={onCardClick}
        />
      </div>

      {/* Expert metrics row */}
      {expertMode && (
        <div className="grid grid-cols-3 lg:grid-cols-5 gap-2 pt-1 border-t border-border/40">
          <MetricCard
            label="Sortino Ratio"
            value={metrics.sortino_ratio.toFixed(2)}
            sub={metrics.sortino_ratio >= 1 ? "Good ✓" : "Marginal"}
            icon={BarChart3}
            positive={metrics.sortino_ratio >= 1}
          />
          <MetricCard
            label="Calmar Ratio"
            value={metrics.calmar_ratio.toFixed(2)}
            sub={metrics.calmar_ratio >= 0.5 ? "Good ✓" : "Low"}
            icon={TrendingUp}
            positive={metrics.calmar_ratio >= 0.5}
          />
          <MetricCard
            label="Profit Factor"
            value={metrics.profit_factor >= 99 ? "∞" : metrics.profit_factor.toFixed(2)}
            sub={pfLabel}
            icon={DollarSign}
            positive={metrics.profit_factor >= 1}
          />
          <MetricCard
            label="Avg Win"
            value={`${metrics.avg_win_pct >= 0 ? "+" : ""}${metrics.avg_win_pct.toFixed(2)}%`}
            sub="of starting capital"
            icon={TrendingUp}
            positive={metrics.avg_win_pct > 0}
          />
          <MetricCard
            label="Avg Loss"
            value={`${metrics.avg_loss_pct.toFixed(2)}%`}
            sub="of starting capital"
            icon={TrendingDown}
            positive={metrics.avg_loss_pct === 0}
          />
        </div>
      )}
    </div>
  );
}
