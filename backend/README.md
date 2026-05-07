# TradeSim — Algorithmic Trading Learning Sandbox

> A beginner-friendly day-trading simulator with a FastAPI backend, Next.js frontend,
> Alpaca Paper Trading data, and TradingView charts — built to **teach** you how
> algorithmic trading works as you use it.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (Next.js + TradingView Lightweight Charts)             │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │ Strategy Lab │  │  Trading Chart   │  │  Signal Log +    │  │
│  │ (configure & │  │  (candlesticks,  │  │  Learning Panel  │  │
│  │  run)        │  │  indicators,     │  │  (plain-English  │  │
│  │              │  │  BUY/SELL marks) │  │  tooltips)       │  │
│  └──────┬───────┘  └──────────────────┘  └──────────────────┘  │
└─────────┼───────────────────────────────────────────────────────┘
          │ POST /api/simulate
          ▼
┌─────────────────────────────────────────────────────────────────┐
│  FastAPI Backend (Python)                                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Strategy     │  │ Technical    │  │ Portfolio Simulator  │  │
│  │ Registry     │  │ Indicators   │  │ (signals → metrics)  │  │
│  │ sma_cross    │  │ (pandas-ta)  │  │                      │  │
│  │ rsi_revert   │  │              │  │                      │  │
│  │ macd_cross   │  │              │  │                      │  │
│  └──────┬───────┘  └──────────────┘  └──────────────────────┘  │
└─────────┼───────────────────────────────────────────────────────┘
          │ StockBarsRequest
          ▼
┌─────────────────────────────────────────────────────────────────┐
│  Alpaca Paper Trading API                                       │
│  (real historical OHLCV data, no real money)                    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### 1. Get Alpaca Paper Trading API Keys (free, 2 minutes)

1. Sign up at [alpaca.markets](https://alpaca.markets) — it's free
2. In the dashboard, switch to **Paper Trading** (top toggle)
3. Go to **API Keys** → Generate new key
4. Copy the API Key and Secret Key

---

### 2. Backend Setup

```bash
cd trading-sim/backend

# Copy env template and fill in your Alpaca keys
cp .env.example .env
# Edit .env: set ALPACA_API_KEY and ALPACA_SECRET_KEY

# Create virtual environment
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn main:app --reload --port 8000
```

✅ API docs available at: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### 3. Frontend Setup

```bash
cd trading-sim/frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

✅ App available at: [http://localhost:3000](http://localhost:3000)

---

## Directory Structure

```
trading-sim/
│
├── backend/
│   ├── main.py                         # FastAPI app entry point
│   ├── requirements.txt
│   ├── .env.example                    # ← copy to .env and add your keys
│   └── app/
│       ├── config.py                   # Pydantic settings (reads .env)
│       ├── models/
│       │   └── trade.py                # Pydantic models: OHLCV, Signal, Metrics
│       ├── services/
│       │   ├── alpaca_service.py       # Alpaca API integration
│       │   └── indicators.py           # SMA, EMA, RSI, MACD, Bollinger
│       ├── strategies/
│       │   ├── __init__.py             # Strategy registry + metadata
│       │   ├── base_strategy.py        # Abstract base + portfolio simulator
│       │   ├── sma_crossover.py        # ★ Strategy 1: SMA Crossover
│       │   ├── rsi_strategy.py         # ★ Strategy 2: RSI Mean Reversion
│       │   └── macd_crossover.py       # ★ Strategy 3: MACD Crossover
│       └── routers/
│           └── simulation.py           # /api/simulate, /api/strategies, /api/symbols
│
└── frontend/
    ├── package.json
    ├── next.config.js
    ├── tailwind.config.js
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── page.tsx
        │   └── globals.css             # Dark terminal theme + CSS variables
        ├── components/
        │   ├── Dashboard.tsx           # ★ Master layout — assembles all panels
        │   ├── TradingChart.tsx        # ★ TradingView Lightweight Charts
        │   ├── StrategyPanel.tsx       # Strategy selector + live param sliders
        │   ├── MetricsBar.tsx          # Performance metrics with tooltips
        │   ├── LearningPanel.tsx       # Slide-in glossary drawer
        │   ├── SignalLog.tsx           # Trade-by-trade log with plain-English reasons
        │   └── EducationalTooltip.tsx  # ★ Hover/click concept explainer
        ├── hooks/
        │   └── useSimulation.ts        # All simulation state + API calls
        └── lib/
            ├── api.ts                  # Typed API client
            └── concepts.ts             # ★ Full educational knowledge base
```

---

## The Three Pre-Built Strategies

| Strategy | Type | Best Market Condition | Difficulty |
|---|---|---|---|
| **SMA Crossover** | Trend-following | Strong trends | Beginner |
| **RSI Mean Reversion** | Counter-trend | Sideways / range-bound | Beginner |
| **MACD Crossover** | Momentum | Trending with momentum shifts | Intermediate |

---

## Key Educational Features

- **📚 Learning Panel** — Click "Learn" in the top nav to open a full glossary of trading concepts explained in plain English (no jargon)
- **💡 Educational Tooltips** — Hover (or click to pin) over any metric label, indicator name, or strategy term to get an explanation + concrete example
- **🧮 Signal Reasoning** — Every BUY and SELL signal shows the exact reason why the algorithm fired, in human-readable language
- **📊 Performance Metrics** — Each backtest shows Return %, Win Rate, Max Drawdown, and Sharpe Ratio — all with tooltips explaining what they mean
- **⚠ Honest Disclaimers** — The app is explicit that past performance ≠ future results

---

## Adding Your Own Strategy

1. Create `backend/app/strategies/my_strategy.py`
2. Inherit from `BaseStrategy` and implement `generate_signals()` and `get_indicators()`
3. Register it in `backend/app/strategies/__init__.py`:
   ```python
   from app.strategies.my_strategy import MyStrategy
   STRATEGY_REGISTRY["my_strategy"] = MyStrategy
   ```
4. Add metadata to `STRATEGY_META` in the same file

The frontend will automatically pick it up on the next API call.

---

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Backend framework | FastAPI | Auto-generates OpenAPI docs; async-native; Python |
| Market data | Alpaca Paper Trading | Free, real data, no risk |
| Indicator math | pandas-ta | Batteries-included technical analysis on DataFrames |
| Frontend | Next.js 14 (App Router) | React, TypeScript, file-based routing |
| Charts | TradingView Lightweight Charts v4 | Industry-standard, performant, customisable |
| Styling | Tailwind CSS | Utility-first, fast iteration |

---

## Important Disclaimer

This application is a **learning tool only**. Nothing here constitutes financial advice.
Backtested strategies often look better on paper than they perform in live markets.
Always do your own research before trading with real money.
