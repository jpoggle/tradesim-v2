import pandas as pd
from app.models.trade import TradeSignal, IndicatorSeries
from app.strategies.base_strategy import BaseStrategy
from app.services.indicators import compute_sma

class SMAcrossoverStrategy(BaseStrategy):
    DISPLAY_NAME = "SMA Crossover"
    EXPLANATION = (
        "Watches two Simple Moving Averages: a fast one and a slow one. "
        "When the fast SMA rises above the slow SMA, it buys (uptrend starting). "
        "When the fast SMA falls below the slow SMA, it sells (downtrend starting). "
        "Works well in trending markets; struggles in choppy sideways markets."
    )
    def __init__(self, params):
        super().__init__(params)
        self.fast = int(params.get("fast_period", 10))
        self.slow = int(params.get("slow_period", 50))

    def generate_signals(self, df):
        fast_sma = df["close"].rolling(window=self.fast).mean()
        slow_sma = df["close"].rolling(window=self.slow).mean()
        signals = []
        in_position = False
        for i in range(1, len(df)):
            if pd.isna(fast_sma.iloc[i]) or pd.isna(slow_sma.iloc[i]):
                continue
            prev_above = fast_sma.iloc[i-1] > slow_sma.iloc[i-1]
            curr_above = fast_sma.iloc[i] > slow_sma.iloc[i]
            timestamp = int(df.index[i].timestamp())
            price = float(df["close"].iloc[i])
            if not prev_above and curr_above and not in_position:
                signals.append(TradeSignal(time=timestamp, action="BUY", price=price,
                    reason=f"SMA({self.fast}) crossed above SMA({self.slow}) — bullish crossover"))
                in_position = True
            elif prev_above and not curr_above and in_position:
                signals.append(TradeSignal(time=timestamp, action="SELL", price=price,
                    reason=f"SMA({self.fast}) crossed below SMA({self.slow}) — bearish crossover"))
                in_position = False
        return signals

    def get_indicators(self, df):
        return [compute_sma(df, self.fast, "#f59e0b"), compute_sma(df, self.slow, "#6366f1")]
