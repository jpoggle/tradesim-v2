import pandas as pd
from app.models.trade import TradeSignal
from app.strategies.base_strategy import BaseStrategy
from app.services.indicators import compute_macd

class MACDCrossoverStrategy(BaseStrategy):
    DISPLAY_NAME = "MACD Crossover"
    EXPLANATION = (
        "Uses MACD line and Signal line. When MACD crosses above Signal, buys "
        "(momentum accelerating). When MACD crosses below Signal, sells. "
        "Combines trend and momentum — invented by Gerald Appel in the 1970s."
    )
    def __init__(self, params):
        super().__init__(params)
        self.fast = int(params.get("fast", 12))
        self.slow = int(params.get("slow", 26))
        self.signal = int(params.get("signal", 9))

    def generate_signals(self, df):
        ema_fast = df["close"].ewm(span=self.fast, adjust=False).mean()
        ema_slow = df["close"].ewm(span=self.slow, adjust=False).mean()
        macd_line = ema_fast - ema_slow
        signal_line = macd_line.ewm(span=self.signal, adjust=False).mean()
        signals = []
        in_position = False
        for i in range(1, len(df)):
            if pd.isna(macd_line.iloc[i]) or pd.isna(signal_line.iloc[i]):
                continue
            prev_above = macd_line.iloc[i-1] > signal_line.iloc[i-1]
            curr_above = macd_line.iloc[i] > signal_line.iloc[i]
            timestamp = int(df.index[i].timestamp())
            price = float(df["close"].iloc[i])
            if not prev_above and curr_above and not in_position:
                signals.append(TradeSignal(time=timestamp, action="BUY", price=price,
                    reason=f"MACD crossed above Signal — bullish momentum. MACD={macd_line.iloc[i]:.3f}"))
                in_position = True
            elif prev_above and not curr_above and in_position:
                signals.append(TradeSignal(time=timestamp, action="SELL", price=price,
                    reason=f"MACD crossed below Signal — momentum fading. MACD={macd_line.iloc[i]:.3f}"))
                in_position = False
        return signals

    def get_indicators(self, df):
        macd_line, signal_line, histogram = compute_macd(df, self.fast, self.slow, self.signal)
        return [macd_line, signal_line, histogram]
