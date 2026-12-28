import { address, createSolanaRpc } from "@solana/kit";
import { createPublicClient, formatUnits, http } from "viem";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";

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
export function getEvmBalances(owner: `0x${string}`): Promise<Balance[]> {
  return Promise.all(
    evmChains.map(async (chain) => {
      const row = { chainId: chain.id, network: chain.name, symbol: chain.nativeCurrency.symbol };
      try {
        const client = createPublicClient({ chain, transport: http(undefined, { timeout: 10_000 }) });
        const value = await client.getBalance({ address: owner });
        return { ...row, amount: format(value, chain.nativeCurrency.decimals) };
      } catch {
        return { ...row, amount: null };
      }
    }),
  );
}

export async function getSolanaBalance(owner: string): Promise<Balance> {
  const row = { chainId: SOLANA_ID, network: "Solana", symbol: "SOL" };
  try {
    const { value } = await createSolanaRpc(SOLANA_RPC)
      .getBalance(address(owner))
      .send({ abortSignal: AbortSignal.timeout(10_000) });
    return { ...row, amount: format(value, 9) };
  } catch {
    return { ...row, amount: null };
  }
}