# Mining Sector Research Agent Architecture

## Scope

Build a research agent that monitors ASX-listed mining companies, commodity price drivers, market sentiment, and technical chart conditions, then produces a weekly human-reviewed research memo. The system can prepare an execution ticket, but it must not place trades without explicit human approval.

Non-goals:

- No autonomous financial advice or unmanaged trading.
- No scraping sources where terms prohibit automated collection.
- No broker integration until compliance, account permissions, and risk limits are approved by the operator.

## Architecture

```mermaid
flowchart LR
  Sources["Market, commodity, news, filing, and forum sources"] --> Ingest["Ingestion workers"]
  Ingest --> Normalize["Normalization and validation"]
  Normalize --> Store["Time-series and document store"]
  Store --> Features["Feature jobs: trend, momentum, volatility, event, and sentiment"]
  Features --> Ranker["Research ranker"]
  Ranker --> Memo["Weekly memo generator"]
  Memo --> Review["Human review and approval"]
  Review --> Ticket["Optional execution ticket"]
  Ticket --> Broker["Broker adapter, disabled by default"]
  Review --> Audit["Immutable audit log"]
  Broker --> Audit
```

## Data Integration Plan

### ASX Equities

Prototype:

- Yahoo Finance chart endpoint for `BHP.AX`, `RIO.AX`, `FMG.AX`, `PLS.AX`, and `IGO.AX`.
- Source probe in `scripts/probe-sources.mjs` validates basic quote retrieval.

Production:

- Licensed market data from Iress, Refinitiv/LSEG, Morningstar, Nasdaq Data Link, Polygon global coverage, or a broker data feed.
- ASX announcements feed for filings, production updates, capital raises, director changes, and price-sensitive releases.
- Corporate investor pages for presentation decks and quarterly reports, fetched with explicit allowlist rules.

Validation:

- Reject stale data outside the expected market session.
- Compare last close, volume, and corporate action flags across at least two sources for high-impact recommendations.
- Store source URL, fetch timestamp, provider, and license tier on every data point.

### Commodity Pricing

Prototype:

- `GC=F` for gold futures.
- `HG=F` for copper futures.
- `LIT` as a rough lithium/battery exposure proxy where direct spot data is unavailable.

Production:

- CME/COMEX futures data for gold and copper.
- LME or licensed vendor feed for copper, nickel, lithium, and rare earth contracts where available.
- Iron ore reference pricing from Fastmarkets, S&P Global Commodity Insights, or another licensed provider.
- FX rates from RBA or a licensed provider, because commodity revenue exposure usually crosses AUD/USD.

### Sentiment and Discussion Sources

Sources should be permissioned or explicitly allowed:

- ASX announcements and company releases.
- Broker/public analyst notes where license permits storage.
- News APIs with finance coverage.
- Forums such as HotCopper, Reddit, or StockTwits only through compliant APIs, partnerships, or manual import where terms allow.

The sentiment pipeline should separate:

- Company-specific discussion.
- Commodity-specific discussion.
- Macro and policy discussion.
- Low-confidence noise, bot-like activity, and source duplicates.

## Data Model

Core tables:

- `asset`: ticker, exchange, company, commodity exposure tags, market cap band.
- `price_bar`: asset, timestamp, open, high, low, close, volume, provider, provider_record_id.
- `commodity_bar`: commodity, timestamp, price, unit, currency, provider.
- `document`: source, company, title, body, published_at, hash, license_note.
- `sentiment_mention`: source, asset, timestamp, polarity, confidence, topic, excerpt_hash.
- `signal_snapshot`: asset, timestamp, trend_score, sentiment_score, event_score, volatility_score, risk_flags.
- `research_memo`: week, ranked_assets, thesis_summary, risk_summary, reviewer, approval_status.
- `execution_ticket`: asset, side, limit, size, risk_basis, approval_state, broker_order_id.

## Weekly Research Logic

The weekly memo should rank candidates, not issue unmanaged orders.

Scoring inputs:

- Price trend: 20/50 day moving average alignment, breakout confirmation, relative strength versus the ASX materials basket.
- Commodity sensitivity: match company revenue exposure to commodity trend and currency movement.
- Event score: announcements, production guidance, capex updates, approvals, weather, strike, debt, dilution, and M&A events.
- Sentiment score: direction, velocity, source quality, and abnormal activity filtering.
- Risk score: volatility, liquidity, gap risk, concentration, drawdown, and negative event flags.

Output:

- Weekly watchlist grouped by conviction tier.
- Thesis bullets with source links.
- Risk flags and invalidation conditions.
- Proposed human-review checklist before any trade ticket is created.

## Chart Methodology

Compute technical indicators internally so the system can explain every signal:

- SMA 20, SMA 50, SMA 200.
- RSI 14.
- ATR 14 for volatility and stop-distance planning.
- 20-day volume average and volume spike ratio.
- Prior swing high/low levels for support and resistance.
- Sector-relative strength against a materials benchmark.

Every technical signal should include the data window, source, and confidence note. If data is missing, delayed, or split-adjustment status is unclear, the signal is suppressed.

## Dashboard Spec

Primary views:

- Overview: watchlist, portfolio exposure, commodity trend strip, weekly review status.
- Asset detail: price chart, commodity exposure, filings, event timeline, sentiment panel, risk flags.
- Weekly memo: ranked candidates, thesis, risks, source evidence, reviewer notes.
- Execution desk: draft ticket, position sizing, risk checks, and manual approval controls.
- Audit: source fetches, model inputs, memo versions, approval events, and broker responses.

Key dashboard states:

- `fresh`: all primary feeds updated within target window.
- `degraded`: at least one non-critical source stale; memo allowed with warning.
- `blocked`: price, commodity, or compliance source missing; memo and execution disabled.

## Trading Integration Plan

Use a broker adapter behind a strict policy layer:

```mermaid
flowchart LR
  Ticket["Approved ticket"] --> Policy["Risk policy engine"]
  Policy --> PreTrade["Pre-trade checks"]
  PreTrade --> BrokerAdapter["Broker adapter"]
  BrokerAdapter --> BrokerAPI["Broker API"]
  BrokerAPI --> Reconcile["Order and fill reconciliation"]
  Reconcile --> Audit["Audit log"]
```

Broker adapter requirements:

- Separate read-only account sync from order submission.
- Require manual approval for every live order.
- Support paper trading before live credentials.
- Store all broker requests and responses with signed hashes.
- Disable order submission if market data, account data, or approval state is stale.

Risk rules:

- Max single-position exposure as a percentage of account equity.
- Max sector and commodity exposure.
- Liquidity floor based on average daily traded value.
- ATR-based stop distance and position sizing.
- No trade when source confidence is below threshold.
- No trade when a material announcement is pending review.
- No averaging down without a fresh human-approved memo.

Position sizing formula:

```text
risk_dollars = account_equity * max_risk_per_trade
stop_distance = max(atr_multiple * ATR14, minimum_tick_distance)
shares = floor(risk_dollars / stop_distance)
shares = min(shares, liquidity_cap, exposure_cap)
```

## Implementation Roadmap

Phase 1: Research MVP

- Implement source connectors for price bars, commodities, and ASX announcements.
- Build normalized data tables and freshness checks.
- Compute technical indicators and commodity sensitivity tags.
- Ship dashboard overview and weekly memo view.

Phase 2: Evidence and Sentiment

- Add document ingestion with source hashing.
- Add sentiment classification with source-quality weighting.
- Add asset detail page and event timeline.
- Add reviewer notes and memo versioning.

Phase 3: Execution Preparation

- Add paper-trading broker adapter.
- Add risk policy engine and pre-trade checks.
- Add execution desk with manual approval controls.
- Add order reconciliation and audit exports.

Phase 4: Production Hardening

- Replace prototype market endpoints with licensed feeds.
- Add provider failover and source discrepancy alerts.
- Add access controls, audit exports, and operational runbooks.
- Run shadow mode before live broker credentials are enabled.

