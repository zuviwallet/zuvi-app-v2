import { SOLANA_ID, tokenKey } from "./tokens";

// LI.FI is the token and price source the old app uses.
const URL = "https://li.quest/v1/tokens?chains=1,8453,42161,10,137,56,SOL";
const LIFI_SOLANA_ID = 1151111081099710;

export type ListedToken = {
  chainId: number; address: string; symbol: string; name: string; decimals: number;
  priceUSD?: string; logoURI?: string; verificationStatus?: string;
};

let cache: { at: number; request: Promise<ListedToken[]> } | undefined;

async function download() {
  const response = await fetch(URL, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error("Token list unavailable");
  const { tokens } = (await response.json()) as { tokens: Record<string, ListedToken[]> };
  return Object.entries(tokens).flatMap(([id, list]) => {
    const chainId = Number(id) === LIFI_SOLANA_ID ? SOLANA_ID : Number(id);
    return list.map((t) => ({ ...t, chainId }));
  });
}

/** The list is large, so screens that need it at the same time share one download. */
export function allTokens(fresh = false) {
  if (fresh || !cache || Date.now() - cache.at > 30_000) {
    const request = download();
    cache = { at: Date.now(), request };
    request.catch(() => { cache = undefined; });
  }
  return cache.request;
}

/** USD prices keyed by tokenKey. */
export async function getPrices(): Promise<Record<string, number>> {
  const prices: Record<string, number> = {};
  for (const t of await allTokens()) {
    const price = Number(t.priceUSD);
    if (price > 0) prices[tokenKey(t)] = price;
  }
  return prices;
}