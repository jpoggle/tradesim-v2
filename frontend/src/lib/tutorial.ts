/**
 * Tutorial System Content
 * ────────────────────────
 * Each step in the guided walkthrough. The system tracks which step
 * the user is on and shows contextual help based on what's happening.
 */

export interface TutorialStep {
  id: string;
  title: string;
  emoji: string;
  body: string;          // Main explanation
  tip?: string;          // Pro tip box
  action?: string;       // What to do next (shown as a call-to-action)
  trigger?: string;      // What event auto-advances to this step
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "welcome",
    emoji: "👋",
    title: "Welcome to TradeSim",
    body:
      "This app lets you practice day trading with REAL market prices but FAKE money. " +
      "Your Alpaca Paper account has $100,000 of paper money — nothing you do here " +
      "risks a single real dollar. Think of it as a flight simulator for trading.",
    tip:
      "Day trading means you open AND close positions within the same trading day. " +
      "You never hold a stock overnight. This limits risk but requires fast, disciplined decisions.",
    action: "Let's look at the chart first →",
    trigger: "app_load",
  },
  {
    id: "chart_basics",
    emoji: "📊",
    title: "Reading the Chart",
    body:
      "Each colored bar on the chart is called a CANDLESTICK. " +
      "🟢 Green candle = price went UP that period (closed higher than it opened). " +
      "🔴 Red candle = price went DOWN that period. " +
      "The thin lines above and below are called WICKS — they show the highest and lowest " +
      "price reached during that period, even if the final price was different.",
    tip:
      "In day trading mode, each candle represents 5 minutes. " +
      "So you're seeing a new candle every 5 minutes of market time.",
    action: "Now let's look at the lines on the chart →",
    trigger: "chart_loaded",
  },
  {
    id: "indicators",
    emoji: "📈",
    title: "The Colored Lines (Indicators)",
    body:
      "The colored lines overlaid on the chart are called INDICATORS. " +
      "They're math formulas applied to past prices to help spot patterns. " +
      "🟡 Amber line = Fast Moving Average (reacts quickly to price changes) " +
      "🟣 Purple line = Slow Moving Average (shows longer-term trend) " +
      "When these two lines cross, that's a trading SIGNAL.",
    tip:
      "Indicators don't predict the future — they describe the recent past. " +
      "Think of them like a car's speedometer: it tells you how fast you're going " +
      "right now, not where the road goes next.",
    action: "Let's understand trading signals →",
    trigger: "strategy_selected",
  },
  {
    id: "signals",
    emoji: "⚡",
    title: "What is a Trading Signal?",
    body:
      "A signal is when the strategy's rules say 'act now.' " +
      "🟢 BUY signal = the algorithm thinks price is going up → it buys shares " +
      "🔴 SELL signal = the algorithm thinks the move is over → it sells shares " +
      "On the chart, you'll see arrows showing exactly where each trade happened " +
      "and the price at that moment.",
    tip:
      "No strategy is right 100% of the time. Even great traders lose on " +
      "40-50% of their trades. What matters is that wins are bigger than losses.",
    action: "Start the backtest to see signals on the chart →",
    trigger: "backtest_started",
  },
  {
    id: "backtest_results",
    emoji: "🧮",
    title: "Understanding Your Results",
    body:
      "After the backtest runs, you'll see performance metrics at the bottom: " +
      "📊 Total Return = did you make or lose money overall? " +
      "🎯 Win Rate = what % of individual trades were profitable? " +
      "📉 Max Drawdown = what's the worst losing streak you'd have endured? " +
      "⚖️ Sharpe Ratio = how much return per unit of risk? (above 1.0 is good)",
    tip:
      "A strategy with +30% return and -40% max drawdown is very hard to follow " +
      "psychologically. Most people quit during the drawdown and miss the recovery. " +
      "A smoother -10% drawdown strategy is often better in practice.",
    action: "Ready to go live with real paper trades? →",
    trigger: "backtest_complete",
  },
  {
    id: "going_live",
    emoji: "🚀",
    title: "Going Live (Paper Trading)",
    body:
      "When you click GO LIVE, the bot will: " +
      "1️⃣ Check if the US market is open (9:30 AM – 4:00 PM ET) " +
      "2️⃣ Every 5 minutes, fetch the latest prices " +
      "3️⃣ Run the strategy rules on that fresh data " +
      "4️⃣ If there's a signal, place a REAL order in your Alpaca paper account " +
      "5️⃣ At 3:50 PM ET, close all positions to avoid overnight risk",
    tip:
      "Your real Alpaca paper account balance will change as trades execute. " +
      "You can verify every trade by logging into alpaca.markets.",
    action: "Click GO LIVE when you're ready →",
    trigger: "live_started",
  },
  {
    id: "live_running",
    emoji: "⚙️",
    title: "The Bot is Running",
    body:
      "The Activity Feed below shows everything the bot is doing in real-time, " +
      "with plain-English explanations for every decision. " +
      "🟢 Green events = buy orders placed " +
      "🔴 Red events = sell orders / positions closed " +
      "⏸ Grey events = checked prices, no action needed yet",
    tip:
      "Day trading requires patience. The bot might check prices 10-20 times " +
      "before finding a good setup. That's normal — waiting for the right moment " +
      "is a skill, not a failure.",
    trigger: "live_running",
  },
];

export const CONCEPT_EXPLAINERS: Record<string, { title: string; body: string }> = {
  equity: {
    title: "What is Equity?",
    body: "Equity = Cash + value of all your open stock positions. It's your total net worth in the account right now. If you have $5,000 cash and own $3,000 worth of AAPL shares, your equity is $8,000.",
  },
  unrealized_pl: {
    title: "Unrealized P&L",
    body: "This is your profit or loss on a position you STILL OWN. It's 'unrealized' because you haven't sold yet — the number changes every second as the price moves. It only becomes 'realized' when you actually sell.",
  },
  buying_power: {
    title: "Buying Power",
    body: "How much money you can spend on new trades right now. Usually equals your available cash. Some brokers offer margin (borrowed money) which multiplies your buying power — but also your risk.",
  },
  market_value: {
    title: "Market Value",
    body: "The current dollar value of your shares: quantity × current price. If you own 10 shares of AAPL at $185, the market value is $1,850.",
  },
};
