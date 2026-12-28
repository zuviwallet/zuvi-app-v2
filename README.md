# Zuvi

A mobile-first, non-custodial crypto wallet web app, built with Next.js.

## Status

In early development. Not ready for real funds.

**Working on:** login with an embedded wallet, receiving, and balances.

## Features

- Login with email, Google or X
- Embedded EVM and Solana wallets
- Receive by address or QR code
- Balances and dollar values

**Planned:** send, token management, swap and bridge, buy crypto by card, transaction history,
profile, referrals and trading.

## Networks

Ethereum, Base, Arbitrum, OP Mainnet, Polygon, BNB Smart Chain and Solana.

## Tech stack

- Next.js (App Router), React and TypeScript
- Privy for login and wallets
- viem and Solana Kit for blockchain access
- LI.FI for prices
- Plain CSS

## Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

## Settings

Optional RPC URLs go in `.env.local`. Without them, free public servers are used.

`NEXT_PUBLIC_RPC_ETHEREUM`, `_BASE`, `_ARBITRUM`, `_OPTIMISM`, `_POLYGON`, `_BNB`, `_SOLANA`
(each starts with `NEXT_PUBLIC_RPC`).

## Project layout

```
app/          Pages
components/   Shared UI
lib/          Blockchain helpers
styles/       Themes and responsive styles
public/       Logos and icons
```