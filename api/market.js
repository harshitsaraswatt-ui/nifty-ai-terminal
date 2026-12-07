export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const index = (req.query.index || "NIFTY").toUpperCase();
  const ticker = index === "SENSEX" ? "^BSESN" : "^NSEI";

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1m&range=1d`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }

    const data = await response.json();
    const result = data?.chart?.result?.[0];
    if (!result) {
      throw new Error("No chart data returned");
    }

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const meta = result.meta || {};

    const candles = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] || 1;
      if (o != null && h != null && l != null && c != null) {
        candles.push({
          time: timestamps[i] * 1000,
          open: Number(o.toFixed(2)),
          high: Number(h.toFixed(2)),
          low: Number(l.toFixed(2)),
          close: Number(c.toFixed(2)),
          volume: v
        });
      }
    }

    return res.status(200).json({
      ok: true,
      index,
      regularMarketPrice: meta.regularMarketPrice || (candles.length ? candles[candles.length - 1].close : 0),
      previousClose: meta.previousClose || meta.chartPreviousClose || 0,
      candles
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err.message || "Failed to fetch live exchange feed"
    });
  }
}
