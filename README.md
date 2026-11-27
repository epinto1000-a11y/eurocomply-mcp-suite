![EuroComply Data — EU Regulatory Compliance & B2B MCP Suite](./assets/banner.jpg)

# EuroComply Data — EU Regulatory Compliance & B2B Intelligence MCP Suite

A production suite of **10 Pay-Per-Event Apify Actors** exposing **Batch Processing, Standby REST APIs, and Native MCP Servers** (`POST /mcp`, JSON-RPC 2.0) for Claude Desktop, Cursor, n8n, Make, and custom AI agents.

## Available Actors & MCP Servers

| # | Actor | Category | Apify Store | MCP Endpoint |
|---|---|---|---|---|
| 1 | **EU CBAM Compliance Calculator (2026+)** | EU Customs & Carbon | [Open on Apify](https://apify.com/eurocomply_data/eu-cbam-compliance-calculator) | `https://eurocomply-data--eu-cbam-compliance-calculator.apify.actor/mcp` |
| 2 | **EU EUDR GeoJSON Validator & TRACES NT Fixer** | EU Deforestation | [Open on Apify](https://apify.com/eurocomply_data/eu-eudr-geojson-validator) | `https://eurocomply-data--eu-eudr-geojson-validator.apify.actor/mcp` |
| 3 | **EU TARIC Customs Duty & 2026 VAT Calculator** | EU Trade & Customs | [Open on Apify](https://apify.com/eurocomply_data/eu-taric-customs-calculator) | `https://eurocomply-data--eu-taric-customs-calculator.apify.actor/mcp` |
| 4 | **EU AI Act Risk Classifier & Checklist** | EU AI Compliance | [Open on Apify](https://apify.com/eurocomply_data/eu-ai-act-risk-classifier) | `https://eurocomply-data--eu-ai-act-risk-classifier.apify.actor/mcp` |
| 5 | **EU SEPA XML (pain.001/008) Validator** | EU Payments | [Open on Apify](https://apify.com/eurocomply_data/eu-sepa-iso20022-validator) | `https://eurocomply-data--eu-sepa-iso20022-validator.apify.actor/mcp` |
| 6 | **EU NIS2 & DORA Scope & Incident Deadlines** | EU Cybersecurity | [Open on Apify](https://apify.com/eurocomply_data/eu-nis2-dora-compliance-calculator) | `https://eurocomply-data--eu-nis2-dora-compliance-calculator.apify.actor/mcp` |
| 7 | **EU EUR-Lex Live Legislation & CELEX Monitor** | EU Legal Live API | [Open on Apify](https://apify.com/eurocomply_data/eu-eurlex-legislation-monitor) | `https://eurocomply-data--eu-eurlex-legislation-monitor.apify.actor/mcp` |
| 8 | **EU Company KYB Verifier (Live VIES + GLEIF)** | EU KYB / AML | [Open on Apify](https://apify.com/eurocomply_data/eu-kyb-company-verifier) | `https://eurocomply-data--eu-kyb-company-verifier.apify.actor/mcp` |
| 9 | **Universal E-Commerce Price & Stock Monitor** | E-Commerce Live | [Open on Apify](https://apify.com/eurocomply_data/universal-ecommerce-price-stock-monitor) | `https://eurocomply-data--universal-ecommerce-price-stock-monitor.apify.actor/mcp` |
| 10 | **B2B Buying-Intent & Competitor Signal Finder** | B2B Lead Gen | [Open on Apify](https://apify.com/eurocomply_data/b2b-buying-intent-signal-finder) | `https://eurocomply-data--b2b-buying-intent-signal-finder.apify.actor/mcp` |

## Quick Start with Claude Desktop / Cursor (MCP)

Copy [`examples/claude_desktop_config.json`](./examples/claude_desktop_config.json) and insert your free Apify API token (`https://console.apify.com/account/integrations`):

```json
{
  "mcpServers": {
    "eu-cbam-calculator": {
      "url": "https://eurocomply-data--eu-cbam-compliance-calculator.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_TOKEN" }
    },
    "eu-eudr-validator": {
      "url": "https://eurocomply-data--eu-eudr-geojson-validator.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_TOKEN" }
    },
    "eu-ai-act-classifier": {
      "url": "https://eurocomply-data--eu-ai-act-risk-classifier.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_TOKEN" }
    }
  }
}
```

## Why Pay-Per-Event?
- Zero monthly subscriptions or idle server fees.
- Deterministic legal engines run in `<10ms` with zero LLM hallucinations.
- Built-in spending limit protection (`HTTP 402`).

> **Disclaimer:** Regulatory screening tools are for informational purposes only and do not constitute legal or tax advice.
