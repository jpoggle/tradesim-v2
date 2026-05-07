"""
News Service
─────────────
Fetches recent news articles from the Alpaca News API and scores
each headline with a simple positive/negative/neutral sentiment.
"""

import logging
import httpx

logger = logging.getLogger(__name__)

_POS = {
    "surges", "jumps", "gains", "beats", "raises", "record",
    "strong", "growth", "profit", "upgrade", "buy", "bullish",
    "rallies", "expands", "wins", "soars",
}
_NEG = {
    "falls", "drops", "misses", "cut", "loss", "losses", "weak",
    "decline", "downgrade", "investigation", "recall", "sell",
    "bearish", "plunges", "lawsuit", "fraud", "warning", "miss",
    "layoffs", "restructuring",
}


async def fetch_news(symbol: str, limit: int = 10) -> list[dict]:
    from app.config import get_settings
    s = get_settings()

    url = "https://data.alpaca.markets/v1beta1/news"
    headers = {
        "APCA-API-KEY-ID":     s.alpaca_api_key,
        "APCA-API-SECRET-KEY": s.alpaca_secret_key,
    }
    params = {"symbols": symbol.upper(), "limit": limit, "sort": "desc"}

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url, headers=headers, params=params)
        resp.raise_for_status()
        articles = resp.json().get("news", [])

    return [_enrich(a) for a in articles]


def _enrich(article: dict) -> dict:
    headline = article.get("headline", "").lower()
    pos = sum(1 for w in _POS if w in headline)
    neg = sum(1 for w in _NEG if w in headline)
    if pos > neg:
        sentiment = "positive"
    elif neg > pos:
        sentiment = "negative"
    else:
        sentiment = "neutral"

    return {
        "id":           article.get("id"),
        "headline":     article.get("headline", ""),
        "summary":      article.get("summary", ""),
        "url":          article.get("url", ""),
        "published_at": article.get("created_at", ""),
        "source":       article.get("source", ""),
        "sentiment":    sentiment,
        "symbols":      article.get("symbols", []),
    }
