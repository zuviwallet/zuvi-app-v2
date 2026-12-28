# Zuvi v2: rules for AI agents

Read this file and `README.md` before doing anything.

## 1. Source of truth
- **https://github.com/zuviwallet/zuvi-app is the source of truth for design, style and reference.**
  This project recreates that wallet in Next.js.
- Read the matching code there before building or changing a screen. Match its layout, colours,
  spacing, wording and behaviour. Never change the old repo.
- The old app uses Vite and React Router, so adapt its code to Next.js.
- `README.md` and the owner's newer instructions win on tech stack, chains and features.
- Chains: Ethereum, Base, Arbitrum, OP Mainnet, Polygon, BNB Smart Chain and Solana.
- If you can't open something you need, say so. Do not guess.

## 2. How to work with the owner
- The owner runs commands and edits files. Give the commands and code in chat.
  Do not commit or push unless asked.
- Give the **full content** of every file to create or replace, never one-line edits.
- Write commands that work in any common shell. Quote package names, such as `"@solana/kit@8.7.0"`.
- Use simple words and short answers. Give one step at a time and say what success looks like.
- Check that each install or push worked before the next step. `npm error` means stop.

## 3. Scope
- Do one task at a time. Do only what was asked.
- Say which files you will change before changing them.
- Do not rewrite, rename, delete or reformat unrelated code.
- If the request is unclear or could go two ways, ask.

## 4. Ask the owner first
- Adding, removing or upgrading a dependency
- Changing fees, chains, providers, brand or design
- Deleting files or large refactors
- Never run `git push --force`, `git reset --hard` or `npm audit fix --force`.

## 5. Money and security
- No secrets in client code or `NEXT_PUBLIC_` variables. Never commit `.env` files.
- Never log, store or send private keys or seed phrases.
- Do not hide Privy's transaction confirmation window.
- Use `bigint` base units for money, never floats in transaction maths.
- Never take a token address or decimals from memory. Verify them on the block explorer.
- After a transaction has a hash, never suggest a blind retry.
- Never show a failed balance as zero.

## 6. Keep the README current
- When a change affects features, status, networks, tech stack, setup or project layout,
  update `README.md` in the same task.
- Skip it for small fixes and internal changes.
- Only list something as working after it has been tested.
- Keep it short and written for someone new to the project.

## 7. This repository is public
- Never put personal details in any file or commit message: names, emails, computer or device
  details, file paths, location, network or anything about the owner's setup.
- No chat history, private notes or unnecessary text.

## 8. Before saying a task is done
- `npm run lint` and `npm run build` must pass.
- Say what you tested and what you did not. Never claim something works if you haven't tried it.
- Show how to check it in the browser.

## 9. Git
- Start by running `git pull` and `git status`.
- Commit one finished change at a time, with a short clear message.
- Do not add an AI as author or co-author, and add no AI credit lines.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->