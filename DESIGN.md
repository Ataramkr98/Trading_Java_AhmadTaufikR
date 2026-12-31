# PULSE design direction

Direction for the PULSE mobile trading prototype (`pulse-frontend`). The antislop rules filter this direction; they do not replace it.

- **Reading:** mobile trading cockpit for a demo account, in a bright paper-ledger style.
- **Dial:** ENERGY 2 / RHYTHM 2 / MOTION 2.

## Identity

PULSE is a market cockpit, not a consumer banking app. The screen is a clean light canvas where ink text, tabular prices, P&L, and order controls carry the hierarchy. The name and the heartbeat mark come from the product brief: the market's pulse, shown as a single activity glyph on the welcome screen.

## Theme

Light is the default and only theme. There is no dark mode and no theme toggle, so no second mode can drift or break. Surfaces are white on a soft cool-grey canvas; elevation comes from hairline borders and a single sheet shadow rather than glow.

## Palette

| Role | Token | Reason |
|---|---|---|
| Canvas | `--pulse-bg #f5f7fa` | Cool off-white so white cards and sheets separate without heavy borders. |
| Surface | `--pulse-surface #ffffff` | Cards, sheets, and inputs sit on the canvas as white paper. |
| Accent | `--pulse-sky #0b6fd0` | 5:1 on white, so links, active tabs, and focus rings pass AA as text and as button fill. |
| Positive / negative | `--pulse-green #0c7a5c` / `--pulse-red #c4304a` | Darkened from the original neon pair so deltas and labels stay above 4.5:1 on white. |
| Warning | `--pulse-amber #9a5b00` | Readable on light tints for academy notes. |
| Text | `--pulse-text #0f1b2a`, muted `#475569`, faint `#5b6b7f` | Three steps that all clear AA on canvas and surface. |

Tinted chips and toggles use 8 to 14 percent alpha of the same accent colors, so state never relies on color alone (labels and borders change too).

## Typography

Inter for UI, JetBrains Mono for prices, quantities, and P&L figures so digits align in columns. The uppercase eyebrow above the PULSE wordmark is the brand lockup, not a section label pattern.

## Components

- Bottom sheets handle every secondary task (order ticket, add symbol, trader details, account, notifications, security, preferences). Each sheet closes by swipe, backdrop, close button, or Escape (Radix Dialog).
- Watchlist rows are dense, row-based, and carry a sparkline because direction over time is the core scan task.
- One primary button per sheet. Secondary actions use the outlined button style.
- The bottom navigation bar is translucent white with a hairline top border; sheets are solid white over a dimmed overlay.
- Motion is limited to sheet transitions, press feedback, and the processing indicator. Everything collapses under `prefers-reduced-motion` and under the in-app "Reduce motion" preference.

## Icons

Radix UI icons at 15px inside 44px targets. They are chosen for compact 1.5px glyphs that stay legible at phone scale; every icon-only button carries an `aria-label`. The status bar uses the runtime's black indicator assets directly, without inversion.

## Honesty rules for this demo

- Quotes, candles, movers, and copy-trading leaderboards are simulated demo data. Copy says "Simulated quotes" and "Demo market feed", never "live" or "real time".
- Performance stats only show real values returned by the API or demo repository. With no closed trades the analytics section shows an empty state instead of sample percentages.
- Account values show a loading state until the summary arrives; the "Hide balances" preference masks them.
- Every control in Profile, Notifications, Account, Security, and Preferences opens a real sheet with working controls. Nothing is a toast-only stub.
- The footer says "Virtual funds only"; no regulatory or security certifications are claimed.
