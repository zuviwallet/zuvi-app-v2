import { createPublicClient, fallback, formatUnits, http, parseUnits, type Chain } from "viem";
import { evmChains } from "./balances";

const ownRpc: Record<number, string | undefined> = {
  1: process.env.NEXT_PUBLIC_RPC_ETHEREUM,
  8453: process.env.NEXT_PUBLIC_RPC_BASE,
  42161: process.env.NEXT_PUBLIC_RPC_ARBITRUM,
  10: process.env.NEXT_PUBLIC_RPC_OPTIMISM,
  137: process.env.NEXT_PUBLIC_RPC_POLYGON,
  56: process.env.NEXT_PUBLIC_RPC_BNB,
};

export const getChain = (id: number) => evmChains.find((c) => c.id === id) as Chain;

export function publicClient(chainId: number) {
  const own = ownRpc[chainId]?.trim();
  const transport = own?.startsWith("https://") ? fallback([http(own), http()]) : http();
  return createPublicClient({ chain: getChain(chainId), transport });
}

export const explorerTx = (chainId: number, hash: string) => `${getChain(chainId).blockExplorers!.default.url}/tx/${hash}`;

/** Returns base units, or null for anything that is not a positive amount the token can hold. */
export function toUnits(value: string, decimals: number): bigint | null {
  const v = value.trim();
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(v)) return null;
  if ((v.split(".")[1]?.length ?? 0) > decimals) return null;
  const units = parseUnits(v, decimals);
  return units > BigInt(0) ? units : null;
}

export const exact = (units: bigint, decimals: number) => formatUnits(units, decimals);

export function errorMessage(error: unknown): string {
  const e = error as { shortMessage?: string; message?: string };
  return (e?.shortMessage ?? e?.message ?? "Something went wrong.").split("\n")[0].slice(0, 160);
}