from app.strategies.sma_crossover import SMAcrossoverStrategy
from app.strategies.rsi_strategy import RSIMeanReversionStrategy
from app.strategies.macd_crossover import MACDCrossoverStrategy
STRATEGY_REGISTRY = {"sma_crossover": SMAcrossoverStrategy, "rsi_reversion": RSIMeanReversionStrategy, "macd_crossover": MACDCrossoverStrategy}
STRATEGY_META = [
    {"key": "sma_crossover", "name": "SMA Crossover", "difficulty": "Beginner", "description": "Buys when fast MA crosses above slow MA.", "params": [{"key": "fast_period", "label": "Fast Period", "default": 10, "min": 3, "max": 50}, {"key": "slow_period", "label": "Slow Period", "default": 50, "min": 10, "max": 200}]},
    {"key": "rsi_reversion", "name": "RSI Mean Reversion", "difficulty": "Beginner", "description": "Buys when RSI oversold.", "params": [{"key": "rsi_period", "label": "RSI Period", "default": 14, "min": 5, "max": 50}, {"key": "oversold", "label": "Oversold", "default": 30, "min": 10, "max": 45}, {"key": "overbought", "label": "Overbought", "default": 70, "min": 55, "max": 90}]},
    {"key": "macd_crossover", "name": "MACD Crossover", "difficulty": "Intermediate", "description": "Buys when MACD crosses Signal.", "params": [{"key": "fast", "label": "Fast EMA", "default": 12, "min": 5, "max": 30}, {"key": "slow", "label": "Slow EMA", "default": 26, "min": 10, "max": 60}, {"key": "signal", "label": "Signal EMA", "default": 9, "min": 3, "max": 20}]},
]