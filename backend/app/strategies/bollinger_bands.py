import pandas as pd
from app.models.trade import TradeSignal
from app.strategies.base_strategy import BaseStrategy
from app.services.indicators import compute_bollinger_bands


class BollingerBandsStrategy(BaseStrategy):
    DISPLAY_NAME = "Bollinger Bands"
    EXPLANATION = (
        "Buys when price closes below the lower Bollinger Band (statistically cheap) "
        "and sells when it closes above the upper band (statistically expensive). "
        "Effective in range-bound, mean-reverting markets; prone to false signals "
        "during strong directional trends."
    )

    def __init__(self, params):
        super().__init__(params)
        self.period  = int(params.get("period", 20))
        self.std_dev = float(params.get("std_dev", 2))

    def generate_signals(self, df):
        close = df["close"]
        mid   = close.rolling(self.period).mean()
        std   = close.rolling(self.period).std()
        upper = mid + self.std_dev * std
        lower = mid - self.std_dev * std

        signals = []
        in_position = False
        for i in range(self.period, len(df)):
            if pd.isna(lower.iloc[i]) or pd.isna(upper.iloc[i]):
                continue
            ts    = int(df.index[i].timestamp())
            price = float(close.iloc[i])
            if not in_position and price < float(lower.iloc[i]):
                signals.append(TradeSignal(
                    time=ts, action="BUY", price=price,
                    reason=(
                        f"Price closed below lower Bollinger Band "
                        f"(BB{self.period}, ±{self.std_dev}σ) — mean-reversion entry"
                    ),
                ))
                in_position = True
            elif in_position and price > float(upper.iloc[i]):
                signals.append(TradeSignal(
                    time=ts, action="SELL", price=price,
                    reason=(
                        f"Price closed above upper Bollinger Band "
                        f"(BB{self.period}, ±{self.std_dev}σ) — mean-reversion exit"
                    ),
                ))
                in_position = False
        return signals

    def get_indicators(self, df):
        upper, mid, lower = compute_bollinger_bands(df, self.period, self.std_dev)
        return [upper, mid, lower]
