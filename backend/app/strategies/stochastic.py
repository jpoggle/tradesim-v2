import pandas as pd
import numpy as np
from app.models.trade import TradeSignal
from app.strategies.base_strategy import BaseStrategy
from app.services.indicators import compute_stochastic


class StochasticStrategy(BaseStrategy):
    DISPLAY_NAME = "Stochastic Oscillator"
    EXPLANATION = (
        "Measures momentum by comparing the closing price to its high-low range "
        "over the past n periods. Buys when %K crosses above %D inside the oversold "
        "zone; sells when %K crosses below %D inside the overbought zone. "
        "Works well in choppy, range-bound markets."
    )

    def __init__(self, params):
        super().__init__(params)
        self.k_period   = int(params.get("k_period", 14))
        self.d_period   = int(params.get("d_period", 3))
        self.oversold   = int(params.get("oversold", 20))
        self.overbought = int(params.get("overbought", 80))

    def _stoch(self, df):
        lo  = df["low"].rolling(self.k_period).min()
        hi  = df["high"].rolling(self.k_period).max()
        rng = (hi - lo).replace(0, np.nan)
        k   = (df["close"] - lo) / rng * 100
        d   = k.rolling(self.d_period).mean()
        return k, d

    def generate_signals(self, df):
        k, d = self._stoch(df)
        signals     = []
        in_position = False
        for i in range(1, len(df)):
            if pd.isna(k.iloc[i]) or pd.isna(d.iloc[i]):
                continue
            ts    = int(df.index[i].timestamp())
            price = float(df["close"].iloc[i])
            prev_below = k.iloc[i - 1] < d.iloc[i - 1]
            curr_above = k.iloc[i]     > d.iloc[i]
            prev_above = k.iloc[i - 1] > d.iloc[i - 1]
            curr_below = k.iloc[i]     < d.iloc[i]

            if not in_position and prev_below and curr_above and k.iloc[i] < self.oversold:
                signals.append(TradeSignal(
                    time=ts, action="BUY", price=price,
                    reason=(
                        f"Stoch %K({self.k_period}) crossed above %D in oversold zone "
                        f"(<{self.oversold}) — bullish momentum shift"
                    ),
                ))
                in_position = True
            elif in_position and prev_above and curr_below and k.iloc[i] > self.overbought:
                signals.append(TradeSignal(
                    time=ts, action="SELL", price=price,
                    reason=(
                        f"Stoch %K({self.k_period}) crossed below %D in overbought zone "
                        f"(>{self.overbought}) — momentum fading"
                    ),
                ))
                in_position = False
        return signals

    def get_indicators(self, df):
        k_ind, d_ind = compute_stochastic(df, self.k_period, self.d_period)
        return [k_ind, d_ind]
