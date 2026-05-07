import pandas as pd
import numpy as np
from app.models.trade import IndicatorSeries

def compute_sma(df, period, color="#f59e0b"):
    sma = df["close"].rolling(window=period).mean()
    return _series_to_model(sma, f"SMA({period})", color)

def compute_ema(df, period, color="#6366f1"):
    ema = df["close"].ewm(span=period, adjust=False).mean()
    return _series_to_model(ema, f"EMA({period})", color)

def compute_rsi(df, period=14):
    delta = df["close"].diff()
    gain = delta.where(delta > 0, 0).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))
    return _series_to_model(rsi, f"RSI({period})", "#10b981")

def compute_macd(df, fast=12, slow=26, signal=9):
    ema_fast = df["close"].ewm(span=fast, adjust=False).mean()
    ema_slow = df["close"].ewm(span=slow, adjust=False).mean()
    macd_line = ema_fast - ema_slow
    signal_line = macd_line.ewm(span=signal, adjust=False).mean()
    histogram = macd_line - signal_line
    return (
        _series_to_model(macd_line,   f"MACD({fast},{slow})", "#ef4444"),
        _series_to_model(signal_line, f"Signal({signal})",    "#f59e0b"),
        _series_to_model(histogram,   "Histogram",            "#6366f1"),
    )

def compute_stochastic(df, k_period=14, d_period=3):
    lo  = df["low"].rolling(k_period).min()
    hi  = df["high"].rolling(k_period).max()
    rng = (hi - lo).replace(0, np.nan)
    k   = (df["close"] - lo) / rng * 100
    d   = k.rolling(d_period).mean()
    return (
        _series_to_model(k, f"Stoch %K({k_period})", "#f59e0b"),
        _series_to_model(d, f"Stoch %D({d_period})", "#6366f1"),
    )

def compute_bollinger_bands(df, period=20, std_dev=2.0):
    mid   = df["close"].rolling(window=period).mean()
    std   = df["close"].rolling(window=period).std()
    upper = mid + std_dev * std
    lower = mid - std_dev * std
    return (
        _series_to_model(upper, f"BB Upper({period})", "#64748b"),
        _series_to_model(mid,   f"BB Mid({period})",   "#94a3b8"),
        _series_to_model(lower, f"BB Lower({period})", "#64748b"),
    )

def _series_to_model(series, name, color):
    data = []
    for ts, val in series.items():
        if pd.notna(val):
            t = int(pd.Timestamp(ts).timestamp()) if not isinstance(ts, (int, float)) else int(ts)
            data.append({"time": t, "value": round(float(val), 4)})
    return IndicatorSeries(name=name, color=color, data=data)
