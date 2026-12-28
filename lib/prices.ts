import { SOLANA_ID } from "./balances";

// LI.FI is the price source the old app uses.
const URL = "https://li.quest/v1/tokens?chains=1,8453,42161,10,137,56,SOL";
const LIFI_SOLANA_ID = 1151111081099710;

type Response = { tokens: Record<string, { address: string; priceUSD?: string }[]> };

export const priceKey = (chainId: number, token: string) => `${chainId}:${token.toLowerCase()}`;

/** USD prices keyed by priceKey. */
export async function getPrices(): Promise<Record<string, number>> {
  const response = await fetch(URL, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error("Prices unavailable");
  const { tokens } = (await response.json()) as Response;
  const prices: Record<string, number> = {};
  for (const [id, list] of Object.entries(tokens)) {
    const chainId = Number(id) === LIFI_SOLANA_ID ? SOLANA_ID : Number(id);
    for (const t of list) {
      const price = Number(t.priceUSD);
      if (price > 0) prices[priceKey(chainId, t.address)] = price;
    }
  }
  return prices;
}