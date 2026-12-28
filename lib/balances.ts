import { address, createSolanaRpc } from "@solana/kit";
import { createPublicClient, erc20Abi, fallback, formatUnits, http, type Chain } from "viem";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";
import { allTokens } from "./prices";
import { EVM_NATIVE, SOL_NATIVE, SOLANA_ID, TOKENS, tokenKey, type Token } from "./tokens";

export { SOLANA_ID };

export type Balance = Token & {
  amount: string | null; // for display
  value: number | null; // only for showing dollar values, never for sending
};

const PUBLIC_SOLANA_RPC = "https://solana-rpc.publicnode.com";

// As in the old app: your own server first, the free public one as backup.
// Next.js only reads these when each name is written out in full.
const ownRpc: Record<number, string | undefined> = {
  [mainnet.id]: process.env.NEXT_PUBLIC_RPC_ETHEREUM,
  [base.id]: process.env.NEXT_PUBLIC_RPC_BASE,
  [arbitrum.id]: process.env.NEXT_PUBLIC_RPC_ARBITRUM,
  [optimism.id]: process.env.NEXT_PUBLIC_RPC_OPTIMISM,
  [polygon.id]: process.env.NEXT_PUBLIC_RPC_POLYGON,
  [bsc.id]: process.env.NEXT_PUBLIC_RPC_BNB,
};

export const evmChains = [mainnet, base, arbitrum, optimism, polygon, bsc];

// Shows up to 6 decimals, cutting (not rounding) the rest, without using floats.
function format(value: bigint, decimals: number) {
  const [whole, fraction = ""] = formatUnits(value, decimals).split(".");
  const short = fraction.slice(0, 6).replace(/0+$/, "");
  if (!short && whole === "0" && fraction) return "<0.000001";
  return `${BigInt(whole).toLocaleString("en-US")}${short ? `.${short}` : ""}`;
}

// An amount of null means the balance could not be loaded. It does not mean zero.
async function load(token: Token, read: () => Promise<{ units: bigint; decimals: number }>): Promise<Balance> {
  try {
    const { units, decimals } = await read();
    return { ...token, amount: format(units, decimals), value: Number(formatUnits(units, decimals)) };
  } catch {
    return { ...token, amount: null, value: null };
  }
}

function publicClient(chain: (typeof evmChains)[number]) {
  const own = ownRpc[chain.id]?.trim();
  const backup = http(undefined, { timeout: 10_000 });
  const transport = own?.startsWith("https://") ? fallback([http(own, { timeout: 10_000 }), backup]) : backup;
  return createPublicClient({ chain: chain as Chain, transport });
}

/** `onPart` receives each network's balances as soon as that network answers. */
export async function getEvmBalances(owner: `0x${string}`, onPart?: (rows: Balance[]) => void): Promise<Balance[]> {
  const parts = await Promise.all(
    evmChains.map(async (chain) => {
      const client = publicClient(chain);
      const rows = await Promise.all(TOKENS.filter((t) => t.chainId === chain.id).map((token) =>
        load(token, async () => ({
          units: token.address === EVM_NATIVE
            ? await client.getBalance({ address: owner })
            : await client.readContract({ address: token.address as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [owner] }),
          decimals: token.decimals,
        }))));
      onPart?.(rows);
      return rows;
    }),
  );
  return parts.flat();
}

const BATCH = 200;

/**
 * Tokens held beyond the built-in list, only when LI.FI marks them verified
 * and has a price. Switched-on tokens are included even at zero.
 */
export async function getExtraBalances(owner: `0x${string}`, pinned: Token[]) {
  const listed = await allTokens();
  const builtIn = new Set(TOKENS.map(tokenKey));
  const wanted = new Set(pinned.map(tokenKey));
  const balances: Balance[] = [];
  const failed: string[] = [];

  await Promise.all(evmChains.map(async (chain) => {
    const list: Token[] = listed
      .filter((t) => t.chainId === chain.id && t.verificationStatus === "verified" && Number(t.priceUSD) > 0
        && !builtIn.has(tokenKey(t)) && !/^0x0{40}$/.test(t.address))
      .map((t) => ({ chainId: t.chainId, symbol: t.symbol, decimals: t.decimals, address: t.address, logo: t.logoURI }));
    const known = new Set(list.map(tokenKey));
    list.push(...pinned.filter((p) => p.chainId === chain.id && !known.has(tokenKey(p))));
    try {
      const client = publicClient(chain);
      // One batch at a time, so free endpoints are not flooded.
      for (let i = 0; i < list.length; i += BATCH) {
        const slice = list.slice(i, i + BATCH);
        const results = await client.multicall({
          contracts: slice.map((t) => ({ address: t.address as `0x${string}`, abi: erc20Abi, functionName: "balanceOf" as const, args: [owner] as const })),
          batchSize: 0,
        });
        // A rejected request comes back as every item failing, not as an error.
        if (results.every((r) => r.status === "failure")) throw new Error("Balance check failed");
        for (const [n, result] of results.entries()) {
          const token = slice[n];
          if (result.status !== "success") continue;
          const units = result.result as bigint;
          if (units === BigInt(0) && !wanted.has(tokenKey(token))) continue;
          // Decimals come from the contract itself, because amounts depend on them.
          const decimals = await client.readContract({ address: token.address as `0x${string}`, abi: erc20Abi, functionName: "decimals" });
          balances.push({ ...token, decimals, amount: format(units, decimals), value: Number(formatUnits(units, decimals)) });
        }
      }
    } catch { failed.push(chain.name); }
  }));
  return { balances, failed };
}

// Tries your own Solana server first, then the public one.
export async function solanaRead<T>(read: (rpc: ReturnType<typeof createSolanaRpc>) => Promise<T>): Promise<T> {
  const own = process.env.NEXT_PUBLIC_RPC_SOLANA?.trim();
  if (own?.startsWith("https://")) {
    try { return await read(createSolanaRpc(own)); } catch {}
  }
  return read(createSolanaRpc(PUBLIC_SOLANA_RPC));
}

export function getSolanaBalances(owner: string): Promise<Balance[]> {
  return Promise.all(TOKENS.filter((t) => t.chainId === SOLANA_ID).map((token) =>
    load(token, async () => {
      if (token.address === SOL_NATIVE) {
        const { value } = await solanaRead((rpc) => rpc.getBalance(address(owner)).send({ abortSignal: AbortSignal.timeout(10_000) }));
        return { units: value, decimals: token.decimals };
      }
      const { value } = await solanaRead((rpc) => rpc
        .getTokenAccountsByOwner(address(owner), { mint: address(token.address) }, { encoding: "jsonParsed" })
        .send({ abortSignal: AbortSignal.timeout(10_000) }));
      let units = BigInt(0);
      for (const item of value) units += BigInt(item.account.data.parsed.info.tokenAmount.amount);
      return { units, decimals: token.decimals };
    })));
}

// The original Token program and Token-2022.
const SOLANA_TOKEN_PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];

/** The same rule as getExtraBalances: verified and priced, or switched on. */
export async function getExtraSolanaBalances(owner: string, pinned: Token[]) {
  const listed = await allTokens();
  const builtIn = new Set(TOKENS.map(tokenKey));
  const verified = new Map<string, Token>(listed
    .filter((t) => t.chainId === SOLANA_ID && t.verificationStatus === "verified" && Number(t.priceUSD) > 0)
    .map((t) => [t.address, { chainId: SOLANA_ID, symbol: t.symbol, decimals: t.decimals, address: t.address, logo: t.logoURI }]));
  const wanted = new Map(pinned.filter((p) => p.chainId === SOLANA_ID).map((p) => [p.address, p]));

  // A wallet can hold one token in several accounts, so add them up.
  const held = new Map<string, { units: bigint; decimals: number }>();
  for (const program of SOLANA_TOKEN_PROGRAMS) {
    const { value } = await solanaRead((rpc) => rpc
      .getTokenAccountsByOwner(address(owner), { programId: address(program) }, { encoding: "jsonParsed" })
      .send({ abortSignal: AbortSignal.timeout(10_000) }));
    for (const item of value) {
      const { mint, tokenAmount } = item.account.data.parsed.info;
      const total = (held.get(mint)?.units ?? BigInt(0)) + BigInt(tokenAmount.amount);
      held.set(mint, { units: total, decimals: tokenAmount.decimals });
    }
  }

  const balances: Balance[] = [];
  for (const mint of new Set([...held.keys(), ...wanted.keys()])) {
    const token = wanted.get(mint) ?? verified.get(mint);
    if (!token || builtIn.has(tokenKey(token))) continue;
    const { units, decimals } = held.get(mint) ?? { units: BigInt(0), decimals: token.decimals };
    if (units === BigInt(0) && !wanted.has(mint)) continue;
    balances.push({ ...token, decimals, amount: format(units, decimals), value: Number(formatUnits(units, decimals)) });
  }
  return { balances, failed: [] as string[] };
}