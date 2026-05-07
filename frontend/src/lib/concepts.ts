/**
 * The educational knowledge base.
 * Every tooltip, learning panel entry, and inline explanation in the UI
 * pulls from this file. Edit descriptions here to update the whole app.
 */

export interface Concept {
  term: string;
  tagline: string;      // One sentence
  explanation: string;  // 3-5 sentences for the learning panel
  example?: string;     // Concrete numerical example
  learnMore?: string;   // External link
}

export const CONCEPTS: Record<string, Concept> = {
  // ── Chart Basics ──────────────────────────────────────────────────────────
  candlestick: {
    term: "Candlestick Chart",
    tagline: "A visual summary of price action over a time period.",
    explanation:
      "Each candle shows 4 prices for that period: Open, High, Low, and Close. " +
      "The 'body' is the range between open and close. The 'wicks' (thin lines above/below) " +
      "show the highest and lowest prices reached. A green (bullish) candle means the stock " +
      "closed higher than it opened. A red (bearish) candle means it closed lower.",
    example:
      "AAPL opens at $180, hits a high of $185, dips to $178, and closes at $183. " +
      "The body spans $180–$183 (green). The upper wick goes to $185, the lower to $178.",
  },

  volume: {
    term: "Volume",
    tagline: "The number of shares traded in a period — measures conviction.",
    explanation:
      "High volume means many shares changed hands, signalling strong conviction behind a move. " +
      "A price surge on high volume is more trustworthy than one on low volume. " +
      "Think of volume as the 'votes' behind a price move. " +
      "Institutional investors (hedge funds, banks) trade in huge quantities, so their " +
      "activity shows up clearly in volume spikes.",
    example:
      "If AAPL jumps 3% on average volume of 50M shares, that's a strong signal. " +
      "If it jumps 3% on only 10M shares, it might just be a thin-market blip.",
  },

  bid_ask: {
    term: "Bid / Ask Spread",
    tagline: "The gap between what buyers will pay and what sellers want.",
    explanation:
      "The Bid is the highest price a buyer is willing to pay right now. " +
      "The Ask (or Offer) is the lowest price a seller will accept. " +
      "The spread (Ask − Bid) is essentially a transaction cost — you buy at the Ask and " +
      "sell at the Bid, so you're already 'down' the spread the moment you enter a trade. " +
      "Liquid, heavily traded stocks like Apple have tiny spreads (1 cent). " +
      "Thinly traded stocks can have spreads of dollars.",
    example:
      "AAPL Bid: $182.49 | Ask: $182.50. Spread = $0.01 (very tight, liquid stock). " +
      "A small-cap stock might be Bid: $5.00 | Ask: $5.25. Spread = $0.25 (25 cents to enter).",
  },

  // ── Indicators ─────────────────────────────────────────────────────────────
  sma: {
    term: "Simple Moving Average (SMA)",
    tagline: "The average closing price over the last N days.",
    explanation:
      "An SMA smooths out day-to-day noise to reveal the underlying trend direction. " +
      "Price above SMA → trending up. Price below SMA → trending down. " +
      "Short periods (10-day) react quickly. Long periods (200-day) react slowly but " +
      "are watched by institutional traders as major support/resistance levels. " +
      "Limitation: SMA is a lagging indicator — it always trails the actual price.",
    example:
      "If AAPL's closing prices over 5 days are: $180, $182, $181, $184, $183, " +
      "the 5-day SMA = (180+182+181+184+183) / 5 = $182.",
  },

  ema: {
    term: "Exponential Moving Average (EMA)",
    tagline: "Like SMA, but weights recent prices more heavily.",
    explanation:
      "EMA reacts faster to recent price changes because each new price gets more weight " +
      "than older ones. This makes EMA more responsive to current conditions — " +
      "useful for short-term trading. The tradeoff: EMA is also noisier than SMA. " +
      "The 12-day and 26-day EMAs are the building blocks of the MACD indicator.",
    example:
      "In a sudden price jump, a 10-day EMA will reflect the new price faster " +
      "than a 10-day SMA, giving an earlier signal.",
  },

  rsi: {
    term: "RSI — Relative Strength Index",
    tagline: "Measures speed and size of price changes on a 0–100 scale.",
    explanation:
      "RSI compares average gains vs average losses over 14 periods. " +
      "Above 70: overbought — the stock rose too fast, may pull back. " +
      "Below 30: oversold — the stock fell too fast, may bounce. " +
      "RSI is a momentum oscillator and works best in range-bound markets. " +
      "Warning: RSI can stay overbought for weeks in a powerful bull market (don't short just because RSI is 75).",
    example:
      "TSLA has been falling for 2 weeks and RSI hits 25. " +
      "This 'oversold' signal might indicate a bounce is coming — but always confirm with other signals.",
  },

  macd: {
    term: "MACD — Moving Avg Convergence Divergence",
    tagline: "Tracks the relationship between two EMAs to spot momentum shifts.",
    explanation:
      "MACD Line = EMA(12) − EMA(26). When positive, short-term momentum beats long-term. " +
      "Signal Line = 9-day EMA of MACD — a smoothed trigger. " +
      "Histogram = MACD − Signal — visualises acceleration/deceleration of momentum. " +
      "Classic signal: MACD crossing above Signal Line = bullish crossover (buy). " +
      "Invented by Gerald Appel in the 1970s, still widely used today.",
    example:
      "MACD = 0.45, Signal = 0.30 → Histogram = 0.15 (positive, shrinking means momentum slowing).",
  },

  bollinger_bands: {
    term: "Bollinger Bands",
    tagline: "Volatility envelope that widens when markets get wild.",
    explanation:
      "Three lines: a 20-day SMA (middle) plus upper/lower bands 2 standard deviations away. " +
      "When bands widen: high volatility. When they squeeze tight: calm before the storm. " +
      "Price touching upper band = potentially overbought. Lower band = potentially oversold. " +
      "~95% of price action statistically stays within the bands.",
  },

  // ── Strategy Concepts ──────────────────────────────────────────────────────
  backtesting: {
    term: "Backtesting",
    tagline: "Running a strategy on historical data to evaluate how it would have performed.",
    explanation:
      "Backtesting lets you stress-test a strategy before risking real money. " +
      "You feed the strategy historical prices and watch every signal it would have generated. " +
      "Critical warning: past performance does NOT guarantee future results. " +
      "Markets change character — what worked in 2020 (volatile, trending) may fail in 2023 (choppy). " +
      "Always test across different market regimes and be suspicious of strategies that look 'too good.'",
  },

  paper_trading: {
    term: "Paper Trading",
    tagline: "Simulated trading with fake money but real market prices.",
    explanation:
      "Paper trading lets you practice placing trades in real market conditions without any financial risk. " +
      "Alpaca provides a Paper Trading environment that mirrors live trading exactly — " +
      "same prices, same order types, same execution logic. " +
      "The goal is to build skill and confidence before transitioning to real capital. " +
      "Many professional traders paper-trade new strategies for weeks before going live.",
  },

  // ── Risk Concepts ──────────────────────────────────────────────────────────
  drawdown: {
    term: "Max Drawdown",
    tagline: "The largest peak-to-trough decline in portfolio value — your worst losing streak.",
    explanation:
      "If your portfolio went from $10,000 to $7,000 before recovering, your max drawdown is 30%. " +
      "It measures how much pain you'd have to endure to follow a strategy. " +
      "A 50% drawdown requires a 100% gain just to break even — this is why capital preservation matters. " +
      "Professional traders typically refuse strategies with max drawdowns over 20-30%.",
    example: "Portfolio: $10,000 → $12,000 (peak) → $8,400 (trough). Drawdown = (12000-8400)/12000 = 30%.",
  },

  sharpe_ratio: {
    term: "Sharpe Ratio",
    tagline: "Return per unit of risk — how efficiently the strategy earns.",
    explanation:
      "Sharpe Ratio = (Strategy Return − Risk-Free Rate) / Standard Deviation of Returns. " +
      "It tells you: for every unit of volatility you accept, how much extra return do you get? " +
      "Above 1.0: decent. Above 2.0: very good. Above 3.0: exceptional (or suspicious). " +
      "A strategy returning 30% with wild swings might have a lower Sharpe than one returning 15% smoothly.",
  },

  win_rate: {
    term: "Win Rate",
    tagline: "% of trades that were profitable.",
    explanation:
      "Win rate alone is meaningless without knowing average profit vs loss size. " +
      "A strategy with a 40% win rate can still be very profitable if wins are 3x larger than losses. " +
      "This is the concept of 'risk-reward ratio.' Many professional traders have win rates below 50% " +
      "because they cut losses quickly and let winners run ('let profits ride, cut losses short').",
    example:
      "10 trades: 4 winners (+$300 each) and 6 losers (−$100 each). " +
      "Win rate = 40%. Net P&L = +$1,200 − $600 = +$600. Still profitable!",
  },

  position_sizing: {
    term: "Position Sizing",
    tagline: "How much capital to allocate to each trade.",
    explanation:
      "One of the most important (and underappreciated) decisions in trading. " +
      "Even a great strategy can blow up an account with poor position sizing. " +
      "Common rule: never risk more than 1-2% of your total account on a single trade. " +
      "This simulator uses 100% allocation per trade for simplicity — " +
      "real systems use sophisticated sizing based on volatility and account size.",
  },
};
