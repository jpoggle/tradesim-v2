from app.strategies.sma_crossover import SMAcrossoverStrategy
from app.strategies.rsi_strategy import RSIMeanReversionStrategy
from app.strategies.macd_crossover import MACDCrossoverStrategy
from app.strategies.bollinger_bands import BollingerBandsStrategy
from app.strategies.stochastic import StochasticStrategy

STRATEGY_REGISTRY = {
    "sma_crossover":   SMAcrossoverStrategy,
    "rsi_reversion":   RSIMeanReversionStrategy,
    "macd_crossover":  MACDCrossoverStrategy,
    "bollinger_bands": BollingerBandsStrategy,
    "stochastic":      StochasticStrategy,
}

STRATEGY_META = [
    {
        "key": "sma_crossover", "name": "SMA Crossover", "difficulty": "Beginner",
        "description": "Buys when the fast moving average crosses above the slow one.",
        "params": [
            {"key": "fast_period", "label": "Fast Period", "default": 10, "min": 3,  "max": 50},
            {"key": "slow_period", "label": "Slow Period", "default": 50, "min": 10, "max": 200},
        ],
    },
    {
        "key": "rsi_reversion", "name": "RSI Mean Reversion", "difficulty": "Beginner",
        "description": "Buys when RSI recovers from oversold; sells when overbought.",
        "params": [
            {"key": "rsi_period",  "label": "RSI Period",  "default": 14, "min": 5,  "max": 50},
            {"key": "oversold",    "label": "Oversold",    "default": 30, "min": 10, "max": 45},
            {"key": "overbought",  "label": "Overbought",  "default": 70, "min": 55, "max": 90},
        ],
    },
    {
        "key": "macd_crossover", "name": "MACD Crossover", "difficulty": "Intermediate",
        "description": "Buys when the MACD line crosses above the signal line.",
        "params": [
            {"key": "fast",   "label": "Fast EMA",   "default": 12, "min": 5,  "max": 30},
            {"key": "slow",   "label": "Slow EMA",   "default": 26, "min": 10, "max": 60},
            {"key": "signal", "label": "Signal EMA", "default": 9,  "min": 3,  "max": 20},
        ],
    },
    {
        "key": "bollinger_bands", "name": "Bollinger Bands", "difficulty": "Advanced",
        "description": "Mean-reversion: buys below the lower band, sells above the upper band.",
        "params": [
            {"key": "period",  "label": "Period",        "default": 20,  "min": 5,  "max": 50},
            {"key": "std_dev", "label": "Std Deviations","default": 2,   "min": 1,  "max": 4},
        ],
    },
    {
        "key": "stochastic", "name": "Stochastic Oscillator", "difficulty": "Advanced",
        "description": "Momentum: buys when %K crosses above %D in the oversold zone.",
        "params": [
            {"key": "k_period",   "label": "%K Period",   "default": 14, "min": 5,  "max": 30},
            {"key": "d_period",   "label": "%D Smoothing","default": 3,  "min": 1,  "max": 10},
            {"key": "oversold",   "label": "Oversold",    "default": 20, "min": 5,  "max": 35},
            {"key": "overbought", "label": "Overbought",  "default": 80, "min": 65, "max": 95},
        ],
    },
]