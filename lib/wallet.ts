import type { usePrivy, useSendTransaction } from "@privy-io/react-auth";
import { createContext, useContext } from "react";

// The app's only view of Privy. Only types are imported here, so Privy's code is not loaded with the screen.
type Privy = ReturnType<typeof usePrivy>;

export type Wallet = {
  ready: boolean;
  authenticated: boolean;
  user: Privy["user"];
  login(): void;
  logout(): void;
  sendTransaction: ReturnType<typeof useSendTransaction>["sendTransaction"];
  /** Signs with the Solana wallet and sends. Returns the signature. */
  sendSolana(transaction: Uint8Array, owner: string): Promise<Uint8Array>;
};

export const loadingWallet: Wallet = {
  ready: false,
  authenticated: false,
  user: null,
  login: () => {},
  logout: () => {},
  sendTransaction: () => Promise.reject(new Error("Your wallet is still loading. Try again in a moment.")),
  sendSolana: () => Promise.reject(new Error("Your wallet is still loading. Try again in a moment.")),
};

export const WalletContext = createContext<Wallet>(loadingWallet);
export const useWallet = () => useContext(WalletContext);
