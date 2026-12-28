# Zuvi v2: notes for AI agents

## Source of truth for design and reference

**https://github.com/zuviwallet/zuvi-app is the source of truth for design, style and reference.**
This project (`zuvi-app-v2`) recreates that same wallet in Next.js.

Before building or changing any screen or feature:

1. Read the matching code in the old app. If you don't have it, clone it outside this project:
   `git clone https://github.com/zuviwallet/zuvi-app`
2. Match its layout, colours, typography, spacing, motion, wording and behaviour.
3. Do not invent a new design. If something is not in the old app, ask the owner.
4. Read the old app only. Do not change it.

Where to look in the old app:

| Need | Path |
| --- | --- |
| Project notes and behaviour | `AGENTS.md` |
| Styles | `app/styles/index.css`, `responsive.css`, `polish.css` |
| Header and navigation | `app/layouts/AppShell.tsx` |
| Screens | `app/pages/` |
| Shared UI and pop-up sheets | `app/components/` |
| Balances and wallet logic | `app/wallet/`, `app/utils/` |
| Logos and icons | `public/brand/`, `public/icons/` (do not redraw) |
| Server code | `server/`, `api/`, `supabase/` |

The old app uses Vite and React Router, so adapt its code to Next.js instead of copying it blindly.

This project's `README.md` and the owner's newer instructions win over the old app on the tech
stack, supported chains and features. v2 uses Ethereum, Base, Arbitrum, OP Mainnet, Polygon,
BNB Smart Chain and Solana.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->s