"use client";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { type Balance, getEvmBalances, getExtraBalances, getExtraSolanaBalances, getSolanaBalances } from "./balances";
import { getPrices } from "./prices";
import { parsePrefs, pinnedTokens, rawPrefs, subscribePrefs } from "./token-prefs";
import { tokenKey } from "./tokens";

type Extra = { balances: Balance[]; failed: string[] };

/** Everything the signed-in wallet holds, with prices. */
export function usePortfolio() {
  const { ready, authenticated, user, login } = usePrivy();
  const raw = useSyncExternalStore(subscribePrefs, rawPrefs, () => "");
  const prefs = useMemo(() => parsePrefs(raw), [raw]);
  const pinned = useMemo(() => pinnedTokens(prefs), [prefs]);
  const [refresh, setRefresh] = useState(0);
  const [main, setMain] = useState<{ owner: string; refresh: number; balances: Balance[] } | null>(null);
  const [extra, setExtra] = useState<(Extra & { owner: string }) | null>(null);
  const [solanaExtra, setSolanaExtra] = useState<(Extra & { owner: string }) | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});

  let evm = "";
  let solana = "";
  for (const account of authenticated ? user?.linkedAccounts ?? [] : []) {
    if (account.type !== "wallet" || account.walletClientType !== "privy") continue;
    if (account.chainType === "ethereum") evm ||= account.address;
    if (account.chainType === "solana") solana ||= account.address;
  }
  const owner = `${evm}|${solana}`;
  const connected = Boolean(evm || solana);

  useEffect(() => {
    if (!evm && !solana) return;
    let cancelled = false;
    Promise.all([
      evm ? getEvmBalances(evm as `0x${string}`) : [],
      solana ? getSolanaBalances(solana) : [],
    ]).then(([a, b]) => { if (!cancelled) setMain({ owner, refresh, balances: [...a, ...b] }); });
    // A failed price request keeps the prices we already have.
    getPrices().then((next) => { if (!cancelled) setPrices((old) => ({ ...old, ...next })); }).catch(() => {});
    return () => { cancelled = true; };
  }, [evm, solana, owner, refresh]);

  // Loaded apart from the main balances, so they never hold them up.
  useEffect(() => {
    if (!evm) return;
    let cancelled = false;
    getExtraBalances(evm as `0x${string}`, pinned)
      .catch(() => ({ balances: [], failed: ["the token list"] }))
      .then((found) => { if (!cancelled) setExtra({ owner: evm, ...found }); });
    return () => { cancelled = true; };
  }, [evm, pinned, refresh]);

  useEffect(() => {
    if (!solana) return;
    let cancelled = false;
    getExtraSolanaBalances(solana, pinned)
      .catch(() => ({ balances: [], failed: ["Solana tokens"] }))
      .then((found) => { if (!cancelled) setSolanaExtra({ owner: solana, ...found }); });
    return () => { cancelled = true; };
  }, [solana, pinned, refresh]);

  const builtIn = main?.owner === owner ? main.balances : [];
  const more = extra?.owner === evm ? extra : null;
  const moreSolana = solanaExtra?.owner === solana ? solanaExtra : null;
  const balances = [...builtIn, ...(more?.balances ?? []), ...(moreSolana?.balances ?? [])];
  const loading = connected && (main?.owner !== owner || main.refresh !== refresh);

  /** Dollar value of one row, or null if the balance or price is unknown. */
  const worth = (b: Balance) => {
    const price = prices[tokenKey(b)];
    return b.value === null || price === undefined ? null : b.value * price;
  };

  return {
    ready, authenticated, login, evm, solana, connected, prefs, prices, balances, loading, worth,
    failed: builtIn.filter((b) => b.amount === null),
    extraFailed: [...(more?.failed ?? []), ...(moreSolana?.failed ?? [])],
    refresh: () => setRefresh((n) => n + 1),
  };
}