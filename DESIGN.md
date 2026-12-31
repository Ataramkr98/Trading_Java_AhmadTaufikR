# PULSE design direction

Direction for the PULSE mobile trading prototype (`pulse-frontend`). The antislop rules filter this direction; they do not replace it.

- **Reading:** mobile trading cockpit for a demo account, in a dark execution-desk style.
- **Dial:** ENERGY 2 / RHYTHM 2 / MOTION 2.

## Identity

PULSE is a market cockpit, not a consumer banking app. The screen is a dark navy instrument panel where prices, P&L, and order controls are the only bright elements. The name and the heartbeat mark come from the product brief: the market's pulse, shown as a single activity glyph on the welcome screen.

## Theme

Dark is the default and only theme. The product is a trading terminal used in long sessions where light surfaces glare and red/green price signals need maximum separation. A light theme is not shipped, so no broken second mode exists.

## Palette

| Role | Token | Reason |
|---|---|---|
| Canvas | `--pulse-bg #09111d` | Deep navy so bright price text and green/red deltas stay legible. |
| Surface | `--pulse-surface #101c2a` | Cards and sheets separate from canvas without heavy borders. |
| Accent | `--pulse-sky #30b5f5` | Focus rings, links, and active controls only. |
| Positive / negative | `--pulse-green #16c79a` / `--pulse-red #f06a76` | Price direction only; never decorative. |
| Text | `--pulse-text #f2f6fb`, muted `#8fa3b8`, faint `#5f7185` | Three readable steps; faint is reserved for secondary metadata. |

## Typography

Inter for UI, JetBrains Mono for prices, quantities, and P&L figures so digits align in columns. The uppercase eyebrow above the PULSE wordmark is the brand lockup, not a section label pattern.

## Components

- Bottom sheets handle every secondary task (order ticket, add symbol, trader details, account, notifications, security, preferences). Each sheet closes by swipe, backdrop, close button, or Escape (Radix Dialog).
- Watchlist rows are dense, row-based, and carry a sparkline because direction over time is the core scan task.
- One primary button per sheet. Secondary actions use the outlined button style.
- Motion is limited to sheet transitions, press feedback, and the processing indicator. Everything collapses under `prefers-reduced-motion` and under the in-app "Reduce motion" preference.

## Icons

Radix UI icons at 15px inside 44px targets. They are chosen for compact 1.5px glyphs that stay legible at phone scale; every icon-only button carries an `aria-label`.

## Honesty rules for this demo

- Quotes, candles, movers, and copy-trading leaderboards are simulated demo data. Copy says "Simulated quotes" and "Demo market feed", never "live" or "real time".
- Performance stats only show real values returned by the API or demo repository. With no closed trades the analytics section shows an empty state instead of sample percentages.
- Account values show a loading state until the summary arrives; the "Hide balances" preference masks them.
- Every control in Profile, Notifications, Account, Security, and Preferences opens a real sheet with working controls. Nothing is a toast-only stub.
- The footer says "Virtual funds only"; no regulatory or security certifications are claimed.
