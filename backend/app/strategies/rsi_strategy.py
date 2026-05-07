import pandas as pd
from app.models.trade import TradeSignal
from app.strategies.base_strategy import BaseStrategy
from app.services.indicators import compute_rsi, compute_sma

class RSIMeanReversionStrategy(BaseStrategy):
    DISPLAY_NAME = "RSI Mean Reversion"
    EXPLANATION = (
        "Uses RSI to spot oversold (RSI < 30) and overbought (RSI > 70) conditions. "
        "Buys when RSI recovers from oversold, sells when RSI enters overbought. "
        "Best in range-bound markets; risky in strong trends."
    )
    def __init__(self, params):
        super().__init__(params)
        self.rsi_period = int(params.get("rsi_period", 14))
        self.oversold = int(params.get("oversold", 30))
        self.overbought = int(params.get("overbought", 70))

    def generate_signals(self, df):
        delta = df["close"].diff()
        gain = delta.where(delta > 0, 0).rolling(window=self.rsi_period).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=self.rsi_period).mean()
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        signals = []
        in_position = False
        was_oversold = False
        for i in range(1, len(df)):
            if pd.isna(rsi.iloc[i]):
                continue
            curr = float(rsi.iloc[i])
            prev = float(rsi.iloc[i-1])
            timestamp = int(df.index[i].timestamp())
            price = float(df["close"].iloc[i])
            if prev >= self.oversold and curr < self.oversold:
                was_oversold = True
            if was_oversold and curr >= self.oversold and not in_position:
                signals.append(TradeSignal(time=timestamp, action="BUY", price=price,
                    reason=f"RSI recovered from oversold (crossed back above {self.oversold}). RSI={curr:.1f}"))
                in_position = True
                was_oversold = False
            elif curr > self.overbought and in_position:
                signals.append(TradeSignal(time=timestamp, action="SELL", price=price,
                    reason=f"RSI entered overbought territory (above {self.overbought}). RSI={curr:.1f}"))
                in_position = False
        return signals

    def get_indicators(self, df):
        return [compute_rsi(df, self.rsi_period)]
