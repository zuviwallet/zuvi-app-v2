# Zuvi

A mobile-first, non-custodial crypto wallet web app, rebuilt from scratch in Next.js.
The previous version (React + Vite) is in [zuviwallet/zuvi-app](https://github.com/zuviwallet/zuvi-app). Use it as a reference.

## Status

Fresh Next.js starter. **No wallet or trading features are built yet.**

## Planned features

- Social login and an embedded EVM wallet (Privy)
- Balances, send, receive and token management
- Swap and bridge (LI.FI)
- Buy crypto by card. Selling is undecided
- Transaction history, profile and referrals
- **Trade:** a placeholder for now. Later a DEX built with the Orderly SDK

## Tech stack

- Now: Next.js 16 (App Router), React, TypeScript, ESLint, plain CSS (no Tailwind)
- Planned: Privy, LI.FI, viem, Supabase, Orderly SDK

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

### 32-bit Windows

- The `dev` and `build` scripts must use `--webpack`.
- Install `@next/swc-wasm-nodejs` at the same version as `next`.
- Set `NEXT_TEST_WASM_DIR` to that package's folder. This is a temporary workaround.

## File map

### Exists now

```
app/layout.tsx          Root layout
app/page.tsx            Home page
app/globals.css         Global styles
app/page.module.css     Home page styles
public/                 Static files
next.config.mjs         Next.js settings
eslint.config.mjs       Lint rules
tsconfig.json           TypeScript settings
package.json            Scripts and dependencies
AGENTS.md               Notes for AI coding assistants
```

### Planned (create each when needed)

```
app/page.tsx                  Redirects to /wallet
app/wallet/page.tsx           Balances, send, receive
app/wallet/[asset]/page.tsx   Asset details
app/tokens/page.tsx           Manage tokens
app/swap/page.tsx             Swap and bridge
app/trade/page.tsx            Trade (placeholder)
app/buy/page.tsx              Buy by card
app/history/page.tsx          Transaction history
app/profile/page.tsx          Account, terms, security
app/profile/referral/page.tsx Invite friends
app/api/history/route.ts      Server: history
app/api/profile/route.ts      Server: settings sync and referrals
components/                   Shared UI
features/wallet/              Wallet interface, Privy, balances
features/trade/               Orderly code, kept separate from the wallet
lib/                          Chains, amounts, LI.FI, helpers
server/                       Server-only logic used by app/api
styles/                       Themes and responsive styles
supabase/                     Database setup scripts
public/brand/, public/icons/  Logo and coin icons, copied from the old app
```

## Trade page

First release: a `/trade` page saying "Trading coming soon", with no SDK installed.

Before adding Orderly:

- Orderly provides **perpetual futures** (leveraged trading), which differs from swapping.
- Get a broker ID, and build on testnet first.
- Check that the SDK works with this project's React version, Privy and webpack.
- Decide between Orderly's ready-made UI and a custom UI using its hooks.
- Add risk warnings and check where leveraged trading may legally be offered.

## Rules

1. No secrets in client code or `NEXT_PUBLIC_` variables. Never commit `.env.local`.
2. Never log, store or send private keys or seed phrases.
3. Do not hide Privy's transaction confirmation window.
4. Use `bigint` base units for money, never floats in transaction maths.
5. Once a transaction has a hash, never suggest a blind retry.
6. Verify token addresses and decimals on the block explorer.
7. Ask the owner before changing fees, chains, providers or brand, or adding a dependency.

## Design

Maroon `#800000` (primary), green `#0B3D2E` (buy), black `#000000` (dark background). Phone layout first.

## Build order

1. Layout, navigation, theme and placeholder pages, including Trade
2. Login and wallet
3. Send, receive and tokens
4. Swap and buy
5. History, profile and referrals
6. Orderly trading
