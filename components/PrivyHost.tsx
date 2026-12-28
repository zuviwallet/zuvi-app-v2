"use client";
import { PrivyProvider, usePrivy, useSendTransaction } from "@privy-io/react-auth";
import { useSignAndSendTransaction, useWallets } from "@privy-io/react-auth/solana";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";
import { memo, useEffect, useRef } from "react";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";
import type { Wallet } from "@/lib/wallet";

const ownSolana = process.env.NEXT_PUBLIC_RPC_SOLANA?.trim();
const solanaUrl = ownSolana?.startsWith("https://") ? ownSolana : "https://solana-rpc.publicnode.com";

function PrivyBridge({ onWallet }: { onWallet(wallet: Wallet): void }) {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { sendTransaction } = useSendTransaction();
  const { signAndSendTransaction } = useSignAndSendTransaction();
  const { wallets } = useWallets();
  // Privy's functions can change on every render, so they are kept here to avoid an update loop.
  const latest = useRef({ login, logout, sendTransaction, signAndSendTransaction, wallets });
  useEffect(() => { latest.current = { login, logout, sendTransaction, signAndSendTransaction, wallets }; });

  useEffect(() => {
    onWallet({
      ready,
      authenticated,
      user,
      login: () => { latest.current.login(); },
      logout: () => { void latest.current.logout(); },
      sendTransaction: (...args) => latest.current.sendTransaction(...args),
      sendSolana: async (transaction, owner) => {
        const wallet = latest.current.wallets.find((w) => w.address === owner);
        if (!wallet) throw new Error("Your Solana wallet is still loading. Try again in a moment.");
        return (await latest.current.signAndSendTransaction({ transaction, wallet, chain: "solana:mainnet" })).signature;
      },
    });
  }, [ready, authenticated, user, onWallet]);

  return null;
}

function PrivyHost({ onWallet }: { onWallet(wallet: Wallet): void }) {
  return (
    <PrivyProvider
      appId="cmxzam0i801bp0gjmhljq7zjn"
      config={{
        loginMethods: ["email", "google", "twitter"],
        appearance: { accentColor: "#800000" },
        defaultChain: mainnet,
        supportedChains: [mainnet, base, arbitrum, optimism, polygon, bsc],
        solana: { rpcs: { "solana:mainnet": { rpc: createSolanaRpc(solanaUrl), rpcSubscriptions: createSolanaRpcSubscriptions(solanaUrl.replace("https://", "wss://")) } } },
        embeddedWallets: {
          ethereum: { createOnLogin: "users-without-wallets" },
          solana: { createOnLogin: "users-without-wallets" },
        },
      }}
    >
      <PrivyBridge onWallet={onWallet} />
    </PrivyProvider>
  );
}

export default memo(PrivyHost);
