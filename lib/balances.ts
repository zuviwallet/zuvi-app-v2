import { address, createSolanaRpc } from "@solana/kit";
import { createPublicClient, erc20Abi, fallback, formatUnits, http } from "viem";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";
import { evmTokens, solanaTokens } from "./tokens";

export type Balance = {
  chainId: number;
  network: string;
  symbol: string;
  token: string; // contract or mint address; the zero address style for native coins
  amount: string | null; // for display
  value: number | null; // only for showing dollar values, never for sending
};

const EVM_NATIVE = "0x0000000000000000000000000000000000000000";
const SOL_NATIVE = "11111111111111111111111111111111";

// Solana has no chain ID. This number is only used inside the app.
export const SOLANA_ID = -1;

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

type Row = Pick<Balance, "chainId" | "network" | "symbol" | "token">;

// An amount of null means the balance could not be loaded. It does not mean zero.
async function load(row: Row, read: () => Promise<{ units: bigint; decimals: number }>): Promise<Balance> {
  try {
    const { units, decimals } = await read();
    return { ...row, amount: format(units, decimals), value: Number(formatUnits(units, decimals)) };
  } catch {
    return { ...row, amount: null, value: null };
  }
}

export function getEvmBalances(owner: `0x${string}`): Promise<Balance[]> {
  return Promise.all(
    evmChains.flatMap((chain) => {
      const own = ownRpc[chain.id]?.trim();
      const backup = http(undefined, { timeout: 10_000 });
      const transport = own?.startsWith("https://") ? fallback([http(own, { timeout: 10_000 }), backup]) : backup;
      const client = createPublicClient({ chain, transport });
      const row = { chainId: chain.id, network: chain.name };
      const native = load({ ...row, symbol: chain.nativeCurrency.symbol, token: EVM_NATIVE }, async () =>
        ({ units: await client.getBalance({ address: owner }), decimals: chain.nativeCurrency.decimals }));
      const tokens = evmTokens.filter((t) => t.chainId === chain.id).map((t) =>
        load({ ...row, symbol: t.symbol, token: t.address }, async () => ({
          units: await client.readContract({ address: t.address, abi: erc20Abi, functionName: "balanceOf", args: [owner] }),
          decimals: t.decimals,
        })));
      return [native, ...tokens];
    }),
  );
}

// Tries your own Solana server first, then the public one.
async function solanaRead<T>(read: (rpc: ReturnType<typeof createSolanaRpc>) => Promise<T>): Promise<T> {
  const own = process.env.NEXT_PUBLIC_RPC_SOLANA?.trim();
  if (own?.startsWith("https://")) {
    try { return await read(createSolanaRpc(own)); } catch {}
  }
  return read(createSolanaRpc(PUBLIC_SOLANA_RPC));
}

export function getSolanaBalances(owner: string): Promise<Balance[]> {
  const row = { chainId: SOLANA_ID, network: "Solana" };
  const native = load({ ...row, symbol: "SOL", token: SOL_NATIVE }, async () => {
    const { value } = await solanaRead((rpc) => rpc.getBalance(address(owner)).send({ abortSignal: AbortSignal.timeout(10_000) }));
    return { units: value, decimals: 9 };
  });
  const tokens = solanaTokens.map((t) =>
    load({ ...row, symbol: t.symbol, token: t.mint }, async () => {
      const { value } = await solanaRead((rpc) => rpc
        .getTokenAccountsByOwner(address(owner), { mint: address(t.mint) }, { encoding: "jsonParsed" })
        .send({ abortSignal: AbortSignal.timeout(10_000) }));
      let units = BigInt(0);
      let decimals = 0;
      for (const item of value) {
        const { tokenAmount } = item.account.data.parsed.info;
        units += BigInt(tokenAmount.amount);
        decimals = tokenAmount.decimals;
      }
      return { units, decimals };
    }));
  return Promise.all([native, ...tokens]);
}