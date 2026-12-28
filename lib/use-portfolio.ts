"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { type Balance, getEvmBalances, getExtraBalances, getExtraSolanaBalances, getSolanaBalances } from "./balances";
import { clearSaved, parseSaved, rawSaved, subscribeNothing, writeSaved } from "./portfolio-cache";
import { getPrices } from "./prices";
import { parsePrefs, pinnedTokens, rawPrefs, subscribePrefs } from "./token-prefs";
import { tokenKey } from "./tokens";
import { useWallet } from "./wallet";

type Extra = { balances: Balance[]; failed: string[] };

/** Everything the signed-in wallet holds, with prices. */
export function usePortfolio() {
  const { ready, authenticated, user, login } = useWallet();
  const raw = useSyncExternalStore(subscribePrefs, rawPrefs, () => "");
  const prefs = useMemo(() => parsePrefs(raw), [raw]);
  const pinned = useMemo(() => pinnedTokens(prefs), [prefs]);
  const [refresh, setRefresh] = useState(0);
  const [main, setMain] = useState<{ owner: string; refresh: number; full: boolean; balances: Balance[] } | null>(null);
  const [extra, setExtra] = useState<(Extra & { owner: string }) | null>(null);
  const [solanaExtra, setSolanaExtra] = useState<(Extra & { owner: string }) | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});

  // What this browser showed last time, so the screen does not wait for Privy or the network.
  const savedRaw = useSyncExternalStore(subscribeNothing, rawSaved, () => "");
  const saved = useMemo(() => parseSaved(savedRaw), [savedRaw]);

  let evm = "";
  let solana = "";
  for (const account of authenticated ? user?.linkedAccounts ?? [] : []) {
    if (account.type !== "wallet" || account.walletClientType !== "privy") continue;
    if (account.chainType === "ethereum") evm ||= account.address;
    if (account.chainType === "solana") solana ||= account.address;
  }
  // Until Privy answers, use the saved addresses.
  if (!ready && saved) ({ evm, solana } = saved);
  const owner = `${evm}|${solana}`;
  const connected = Boolean(evm || solana);

  useEffect(() => {
    if (!evm && !solana) return;
    let cancelled = false;
    // Show each network as it arrives. `refresh: -1` marks a load that is still running.
    const show = (part: Balance[]) => {
      if (cancelled) return;
      setMain((old) => {
        const same = old?.owner === owner ? old : null;
        const rows = new Map([...(same?.balances ?? []), ...part].map((b) => [tokenKey(b), b]));
        return { owner, refresh: -1, full: same?.full ?? false, balances: [...rows.values()] };
      });
    };
    Promise.all([
      evm ? getEvmBalances(evm as `0x${string}`, show) : [],
      solana ? getSolanaBalances(solana).then((rows) => { show(rows); return rows; }) : [],
    ]).then(([a, b]) => { if (!cancelled) setMain({ owner, refresh, full: true, balances: [...a, ...b] }); });
    return () => { cancelled = true; };
  }, [evm, solana, owner, refresh]);

  // The large token list waits until the main balances are showing.
  const mainReady = main?.owner === owner && main.full;
  useEffect(() => {
    if (!mainReady) return;
    let cancelled = false;
    // A failed price request keeps the prices we already have.
    getPrices().then((next) => { if (!cancelled) setPrices((old) => ({ ...old, ...next })); }).catch(() => {});
    return () => { cancelled = true; };
  }, [mainReady, refresh]);

  useEffect(() => {
    if (!evm || !mainReady) return;
    let cancelled = false;
    getExtraBalances(evm as `0x${string}`, pinned)
      .catch(() => ({ balances: [], failed: ["the token list"] }))
      .then((found) => { if (!cancelled) setExtra({ owner: evm, ...found }); });
    return () => { cancelled = true; };
  }, [evm, mainReady, pinned, refresh]);

  useEffect(() => {
    if (!solana || !mainReady) return;
    let cancelled = false;
    getExtraSolanaBalances(solana, pinned)
      .catch(() => ({ balances: [], failed: ["Solana tokens"] }))
      .then((found) => { if (!cancelled) setSolanaExtra({ owner: solana, ...found }); });
    return () => { cancelled = true; };
  }, [solana, mainReady, pinned, refresh]);

  const builtIn = main?.owner === owner ? main.balances : [];
  const more = extra?.owner === evm ? extra : null;
  const moreSolana = solanaExtra?.owner === solana ? solanaExtra : null;
  const fresh = [...builtIn, ...(more?.balances ?? []), ...(moreSolana?.balances ?? [])];
  const cached = saved && `${saved.evm}|${saved.solana}` === owner ? saved : null;
  const complete = main?.owner === owner && main.refresh === refresh && (!evm || more !== null) && (!solana || moreSolana !== null);
  const allLoaded = complete && fresh.every((b) => b.amount !== null) && !more?.failed.length && !moreSolana?.failed.length;
  // Saved rows stay on screen until fresh ones replace them. A failed read keeps the saved amount.
  const rows = new Map((allLoaded ? [] : cached?.balances ?? []).map((b) => [tokenKey(b), b]));
  for (const b of fresh) if (b.amount !== null || !rows.has(tokenKey(b))) rows.set(tokenKey(b), b);
  const balances = [...rows.values()];
  const allPrices = { ...cached?.prices, ...prices };
  const loading = connected && (main?.owner !== owner || main.refresh !== refresh);

  const snapshot = allLoaded && connected && Object.keys(prices).length > 0
    ? JSON.stringify({ evm, solana, balances: fresh, prices: Object.fromEntries(fresh.map((b) => [tokenKey(b), prices[tokenKey(b)]])) })
    : "";
  useEffect(() => { if (snapshot) writeSaved(JSON.parse(snapshot)); }, [snapshot]);
  // Signing out removes what was saved.
  useEffect(() => { if (ready && !authenticated) clearSaved(); }, [ready, authenticated]);

  /** Dollar value of one row, or null if the balance or price is unknown. */
  const worth = (b: Balance) => {
    const price = allPrices[tokenKey(b)];
    return b.value === null || price === undefined ? null : b.value * price;
  };

  return {
    ready, authenticated, login, partial: !cached && !mainReady, evm, solana, connected, prefs, prices: allPrices, balances, loading, worth,
    failed: builtIn.filter((b) => b.amount === null),
    extraFailed: [...(more?.failed ?? []), ...(moreSolana?.failed ?? [])],
    refresh: () => setRefresh((n) => n + 1),
  };
}