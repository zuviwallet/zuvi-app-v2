// Before changing anything here, verify the address and decimals on the chain's block explorer.
export type Token = { chainId: number; symbol: string; decimals: number; address: string; logo?: string };

// Solana has no chain ID. This number is only used inside the app.
export const SOLANA_ID = -1;
export const EVM_NATIVE = "0x0000000000000000000000000000000000000000";
export const SOL_NATIVE = "11111111111111111111111111111111";

// Solana addresses are case-sensitive; EVM addresses are not.
export const tokenKey = (t: { chainId: number; address: string }) =>
  `${t.chainId}:${t.chainId === SOLANA_ID ? t.address : t.address.toLowerCase()}`;

const native = (chainId: number, symbol: string): Token => ({ chainId, symbol, decimals: 18, address: EVM_NATIVE });
const coin = (chainId: number, symbol: string, address: string, decimals = 6): Token => ({ chainId, symbol, address, decimals });

/** Coins the app always checks. */
export const TOKENS: Token[] = [
  native(1, "ETH"),
  coin(1, "USDC", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"),
  coin(1, "USDT", "0xdAC17F958D2ee523a2206206994597C13D831ec7"),
  native(8453, "ETH"),
  coin(8453, "USDC", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"),
  coin(8453, "USDT", "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2"),
  native(42161, "ETH"),
  coin(42161, "USDC", "0xaf88d065e77c8cC2239327C5EDb3A432268e5831"),
  coin(42161, "USDT", "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9"),
  native(10, "ETH"),
  coin(10, "USDC", "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85"),
  coin(10, "USDT", "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58"),
  native(137, "POL"),
  coin(137, "USDC", "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359"),
  coin(137, "USDT", "0xc2132D05D31c914a87C6611C10748AEb04B58e8F"),
  native(56, "BNB"),
  // BNB Smart Chain versions use 18 decimals.
  coin(56, "USDC", "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", 18),
  coin(56, "USDT", "0x55d398326f99059fF775485246999027B3197955", 18),
  { chainId: SOLANA_ID, symbol: "SOL", decimals: 9, address: SOL_NATIVE },
  coin(SOLANA_ID, "USDC", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"),
  coin(SOLANA_ID, "USDT", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"),
];