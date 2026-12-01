# Open banking and data-source providers

Read-only only. A provider is connected only through a public API, a signed partnership or a local
file import. Penny never drives a consumer app, never asks for a bank password for an API, and never
copies AGPL code from another product.

Registry source of truth: `src/server/aggregators/registry.ts`. Every provider added in 1.0 is beta.

## Aggregators and brokers

| Provider | Kind | Auth | Status | Beta | Notes |
|---|---|---|---|---|---|
| Financy / Open-Finance.ai | bank | OAuth client credentials | available | yes | `/v2/connections`, `/v2/data/accounts`, `/v2/data/transactions`; read-only, paid plan |
| Moneytor | bank | JWT personal token | available | yes | `/api/v1/assetWorth`, `/assets`, `/transactions`, `/insurance`; 30/hour, 300/day; six-month token |
| Shavve | bank | MCP personal key | available | yes | read tools only: net worth, transactions, recurring, forecast; summary-only until raw accounts are exposed |
| PayPal | payments | OAuth client credentials | available | yes | Transaction Search and Balances; 31-day windows |
| Interactive Brokers | broker | Flex token + query | available | yes | positions, trades, cash and NAV from Flex XML |
| Coinbase / Binance / Kraken | crypto | read-only API key | available | yes | balances only in 1.0; a Binance key with withdrawal permission is refused |
| Feezback | bank | partnership | partnership | yes | B2B aggregator; licence/partnership required |
| Finanda / MyFinanda | bank | partnership | partnership | yes | B2B aggregator; licence/partnership required |
| RiseUp | bank | none | partnership | yes | export/import now; direct connection only by B2B contract |
| FamilyBiz | bank | none | partnership | yes | export/import now; direct connection only by B2B contract |

## Browser scrapers (beta)

These use the local open-source scraper libraries. They are beta by policy because a bank can change
its site at any time. File import remains available when a scraper breaks.

Isracard · Visa Cal · Max · American Express IL · Bank Hapoalim · Bank Leumi · Mizrahi Tefahot ·
Bank Discount · Mercantile Discount · First International (FIBI) · Otsar Hahayal · Bank Pagi ·
Bank Yahav · Bank Massad · Union Bank · Beyahad Bishvilha · Behatsdaa · One Zero.

The generic **Open Banking** connector (XS2A / NextGenPSD2) is also beta.

## Import-only institutions

Bank of Jerusalem, Dexia, Diners, Pepper, Revolut, Israeli brokers (Meitav, Psagot, IBI,
Altshuler), Bit/PayBox, RiseUp, FamilyBiz and MyFinanda have no normal personal API. Import a
statement through `/import` or the Document Inbox. This is not a temporary UI gap; it is the
supported path.

## Adding a provider

A provider needs: a valid ISA licence (when applicable), public API documentation, an auth flow,
rate limits, terms/DPA, read-only scope, data residency, token lifetime, a sample response and an
owner. Add a registry row plus an adapter; do not branch the sync pipeline on provider names.
