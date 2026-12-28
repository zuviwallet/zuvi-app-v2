import { address, createSolanaRpc } from "@solana/kit";
import { createPublicClient, erc20Abi, formatUnits, http } from "viem";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";
import { evmTokens, solanaTokens } from "./tokens";

export type Balance = { chainId: number; network: string; symbol: string; amount: string | null };

// Solana has no chain ID. This number is only used inside the app.
export const SOLANA_ID = -1;

// Free public endpoint for development only. Choose a proper RPC provider before launch.
const SOLANA_RPC = "https://solana-rpc.publicnode.com";

export const evmChains = [mainnet, base, arbitrum, optimism, polygon, bsc];

// Shows up to 6 decimals, cutting (not rounding) the rest, without using floats.
function format(value: bigint, decimals: number) {
  const [whole, fraction = ""] = formatUnits(value, decimals).split(".");
  const short = fraction.slice(0, 6).replace(/0+$/, "");
  if (short) return `${whole}.${short}`;
  return whole === "0" && fraction ? "<0.000001" : whole;
}

// An amount of null means the balance could not be loaded. It does not mean zero.
async function load(row: Omit<Balance, "amount">, read: () => Promise<string>): Promise<Balance> {
  try {
    return { ...row, amount: await read() };
  } catch {
    return { ...row, amount: null };
  }
}

export function getEvmBalances(owner: `0x${string}`): Promise<Balance[]> {
  return Promise.all(
    evmChains.flatMap((chain) => {
      const client = createPublicClient({ chain, transport: http(undefined, { timeout: 10_000 }) });
      const row = { chainId: chain.id, network: chain.name };
      const native = load({ ...row, symbol: chain.nativeCurrency.symbol }, async () =>
        format(await client.getBalance({ address: owner }), chain.nativeCurrency.decimals));
      const tokens = evmTokens.filter((t) => t.chainId === chain.id).map((token) =>
        load({ ...row, symbol: token.symbol }, async () =>
          format(await client.readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [owner] }), token.decimals)));
      return [native, ...tokens];
    }),
  );
}

export function getSolanaBalances(owner: string): Promise<Balance[]> {
  const rpc = createSolanaRpc(SOLANA_RPC);
  const row = { chainId: SOLANA_ID, network: "Solana" };
  const native = load({ ...row, symbol: "SOL" }, async () => {
    const { value } = await rpc.getBalance(address(owner)).send({ abortSignal: AbortSignal.timeout(10_000) });
    return format(value, 9);
  });
  const tokens = solanaTokens.map((token) =>
    load({ ...row, symbol: token.symbol }, async () => {
      const { value } = await rpc
        .getTokenAccountsByOwner(address(owner), { mint: address(token.mint) }, { encoding: "jsonParsed" })
        .send({ abortSignal: AbortSignal.timeout(10_000) });
      let total = BigInt(0);
      let decimals = 0;
      for (const item of value) {
        const { tokenAmount } = item.account.data.parsed.info;
        total += BigInt(tokenAmount.amount);
        decimals = tokenAmount.decimals;
      }
      return format(total, decimals);
    }));
  return Promise.all([native, ...tokens]);
}