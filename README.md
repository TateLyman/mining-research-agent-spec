# Mining Sector Research Agent Spec

Technical architecture package for a human-reviewed ASX mining and commodities research agent.

This repo includes:

- A complete architecture document: [`docs/architecture.md`](docs/architecture.md)
- A static dashboard mockup: [`mockup/index.html`](mockup/index.html)
- A live data source probe script: [`scripts/probe-sources.mjs`](scripts/probe-sources.mjs)

The design is for research workflow support, not automated financial advice. It keeps trading execution behind explicit human approval, documented risk limits, and auditable decision records.

## Acceptance Mapping

- Data integration architecture: market, commodity, filings, sentiment, and broker-source plan in `docs/architecture.md`.
- Agent design: ingestion, feature scoring, weekly memo generation, source evidence, and review flow.
- UI mockup/spec: static dashboard in `mockup/index.html`.
- Trading integration plan: broker adapter, paper mode, policy engine, position sizing, and audit trail.
- Working source probe: `npm run probe` fetches prototype ASX and commodity chart data.

## Run the Data Probe

```bash
npm run probe
```

The probe uses public chart endpoints for prototype validation. Production deployment should use licensed market data providers and broker APIs with clear terms.
