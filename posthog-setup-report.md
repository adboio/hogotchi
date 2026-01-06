# PostHog post-wizard report

The wizard has completed a deep integration of your Hog Haven project. PostHog has been configured with client-side analytics using the `posthog-js` SDK, including automatic pageview tracking, session replay, and exception capture. A reverse proxy has been set up through Next.js rewrites to improve tracking reliability by routing requests through `/ingest`.

## Files Created/Modified

| File | Description |
|------|-------------|
| `.env` | Environment variables for PostHog API key and host |
| `instrumentation-client.ts` | PostHog client-side initialization |
| `next.config.ts` | Added reverse proxy rewrites for PostHog |
| `app/page.tsx` | Added event tracking for all game interactions |

## Events Instrumented

| Event Name | Description | File |
|------------|-------------|------|
| `hog_fed` | User feeds their virtual hedgehog, which increases hunger and happiness stats | `app/page.tsx` |
| `hog_petted` | User pets their virtual hedgehog, which increases happiness and decreases spikiness | `app/page.tsx` |
| `hog_played` | User plays with their virtual hedgehog, which increases happiness but decreases energy | `app/page.tsx` |
| `hog_slept` | User puts their virtual hedgehog to sleep, which increases energy | `app/page.tsx` |
| `item_used` | User uses an item from their inventory on the hedgehog | `app/page.tsx` |
| `item_purchased` | User purchases an item from the shop using coins - key conversion event | `app/page.tsx` |
| `shop_opened` | User opens the shop drawer to browse items - top of purchase funnel | `app/page.tsx` |
| `stats_viewed` | User opens the achievements/stats modal to view progress | `app/page.tsx` |
| `settings_opened` | User opens the settings modal | `app/page.tsx` |
| `game_reset` | User resets their game progress - important churn indicator | `app/page.tsx` |
| `hog_renamed` | User changes the name of their hedgehog in settings | `app/page.tsx` |
| `sound_toggled` | User toggles sound effects on/off in settings | `app/page.tsx` |

## Next steps

We've built some insights and a dashboard for you to keep an eye on user behavior, based on the events we just instrumented:

### Dashboard
- [Analytics basics](https://us.posthog.com/project/268498/dashboard/904333) - Core analytics dashboard for Hog Haven game

### Insights
- [Daily Player Actions](https://us.posthog.com/project/268498/insights/A6B78MRp) - Tracks all core game interactions (feed, pet, play, sleep) over time
- [Shop Conversion Funnel](https://us.posthog.com/project/268498/insights/h19yYlfA) - Tracks the conversion from opening shop to making a purchase
- [Game Resets (Churn Indicator)](https://us.posthog.com/project/268498/insights/XCM8j690) - Tracks game reset events which may indicate player frustration or churn
- [Item Usage by Type](https://us.posthog.com/project/268498/insights/LzAu1Ptg) - Breakdown of which inventory items are being used most frequently
- [Revenue by Item (Purchases)](https://us.posthog.com/project/268498/insights/HCDXA62a) - Tracks which items are generating the most purchases in the shop
