# Midland Madness Roleplay — Website & Store

The website for the Midland Madness FiveM server (home, rules, how to join) plus a custom webstore at `/store`, built with Next.js 15, Tailwind CSS v4 and the **Tebex Headless API**.
Tebex handles all payments. This site shows the catalog, manages the basket and sends players to Tebex checkout.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in TEBEX_PUBLIC_TOKEN
npm run dev                  # http://localhost:3000
```

| Variable | What it is |
|---|---|
| `TEBEX_PUBLIC_TOKEN` | Tebex Creator Panel → Integrations → Headless API → public token. Leave empty to run the built-in demo catalog. |
| `SITE_URL` | The public URL of the site (server-only). Tebex sends players back here after login and checkout. |

Public, non-secret settings live in `src/config.ts` (`Config`):

| Setting | What it is |
|---|---|
| `discordUrl` | Discord invite. Its live member/online counts show on the home page. Use a **never-expiring** invite. |
| `connectUrl` | Your `cfx.re/join/...` link. When set, the site shows a "Play now" button that opens FiveM and the live player count. |

In the Tebex panel, add your site's domain to the Headless API allowed origins / return URLs if your account requires it.

## How the purchase flow works

1. A player clicks **Add to basket**. `/api/basket` creates a Tebex basket and keeps its id in an httpOnly cookie.
2. FiveM stores need a Cfx.re login. If the basket has no user yet, the player goes to Tebex's Cfx.re login and comes back to the same page. The package is then added automatically.
3. **Secure checkout** sends the player to the basket's Tebex checkout link. After paying, they land on `/checkout/complete`.

## Player portal (profile, garage, VIP Coin Store)

`/profile`, `/garage` and `/vip-store` read straight from the Qbox database. The site is also an installable app (PWA) with a
bottom tab bar on phones: on iOS use Share → Add to Home Screen, on Android use the install prompt.

**Setup**

1. Run `schema.sql` against the Qbox database (creates the `mmrp_*` tables plus a few example VIP items).
2. Fill in `SESSION_SECRET`, `MYSQL_CONNECTION_STRING` (or the `QBOX_DB_*` vars), `FIVEM_SERVER_IP` / `FIVEM_SERVER_PORT` and `FIVEM_BRIDGE_SECRET`.
3. Copy `fivem-bridge/mmrp_app_bridge` into your server's resources, add to `server.cfg`:
   ```
   set mmrp_bridge_secret "same value as FIVEM_BRIDGE_SECRET"
   ensure mmrp_app_bridge
   ```
4. In Tebex, give each Server Coin package a console command (turn **off** "require player online" and disable quantity):
   `mmrp_addcoins {id} 500 {transaction}-coins500`. The last argument makes the grant one-time only.

**Login.** Players log in with Cfx.re directly (`src/lib/cfx.ts`, forum.cfx.re User API Keys, `session_info` only). No Tebex token is needed. Cfx.re only redirects to real https:// sites, so with `npm run dev` on localhost the button signs in as the player set in `DEV_FIVEM_ID` instead (never on a live site).
The key is used once to read their account id and revoked; the site then keeps its own signed cookie.
Characters are found through `players.fivem` (filled by `qbx_core/server/identifiers.lua`), Qbox's `users.fivem` and `mmrp_app_links`.
A player must have joined the server at least once with their Cfx.re account linked to FiveM.

**Coins & redemption.** Balances live in `mmrp_coin_wallets` (one per Cfx.re account), and every change is recorded in `mmrp_coin_ledger`.
`POST /api/vip/redeem` takes the coins and queues the order in one database transaction, then calls the bridge webhook. The bridge delivers right away
(VIP metadata, `qbx_vehicles` vehicle, custom plate, ox_inventory item or money). If the city is offline, it delivers on its next poll / when the character loads. If delivery fails, the coins are refunded automatically.
Add or edit items in `mmrp_vip_items` (see the payload examples in `schema.sql`).

## Artwork & copy

Prices, names and descriptions always come from Tebex. `src/lib/catalog.ts` matches packages **by name** to the poster art in
`public/packages/` and adds a tagline and perk bullets. If you rename a package in Tebex, update the `match` regex there.
Packages that don't match fall back to the image uploaded in Tebex.

Packages in a category where every package is a subscription use the wide "membership" layout. Every other category uses the card grid.
The most expensive one-off package is shown as the featured pack on the store page.

## Project layout

```
src/app/page.tsx              Server home: hero, live stats, features, store teaser, how to join, Discord
src/app/rules/page.tsx        City rules (edit the RULES array at the top)
src/app/store/page.tsx        Store: featured pack, categories, how-it-works, FAQ
src/app/store/[id]/page.tsx   Package detail page
src/app/api/basket/route.ts   Basket proxy (create, login, add/remove, quantity, coupons)
src/app/profile, garage, inventory  Player portal pages (Qbox character, vehicles, items)
src/app/vip-store             Spend Server Coins (POST /api/vip/redeem)
src/app/api/server-status     Live player count from dynamic.json / players.json (10s cache)
src/app/api/auth              Cfx.re login -> signed portal session
src/lib/db.ts, qbox.ts        MySQL pool + Qbox queries
src/lib/fivem.ts              Live server status + bridge webhook
fivem-bridge/mmrp_app_bridge  FiveM resource: delivery, coins, account linking
schema.sql                    Coin / VIP tables
src/app/checkout/complete     Post-payment thank-you page
src/app/terms                 Terms & refund policy
src/config.ts                 Public settings (Discord / connect links)
src/lib/site.ts               Derived links + SEO constants
src/lib/community.ts          Live Discord + FiveM server stats
src/lib/tebex.ts              Tebex Headless API client
src/lib/catalog.ts            Artwork mapping + demo catalog
src/components/               Header, basket drawer, cards, etc.
```

## SEO

Built in: per-page titles/descriptions, canonical URLs, Open Graph + Twitter share cards (`src/app/opengraph-image.jpg`),
`/sitemap.xml` (includes every package), `/robots.txt`, a web manifest, and JSON-LD structured data
(Organization + WebSite on home, Product + Breadcrumb on package pages, ItemList + FAQ on the store).
Keywords and the main description live in `src/lib/site.ts`.

**`SITE_URL` must be your real domain in production.** Canonical links, the sitemap and share images are built from it.

After launch: add the site to Google Search Console and submit `https://yourdomain/sitemap.xml`, and link the site from
your Discord, your FiveM server listing and socials so Google finds it.

## Deploy

Deploys anywhere that runs Next.js (Vercel, Netlify, a Node VPS with `npm run build && npm start`). Set the same env vars there.
