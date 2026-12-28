"use client";
import { PrivyProvider, usePrivy, useSendTransaction } from "@privy-io/react-auth";
import { memo, useEffect, useRef } from "react";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";
import type { Wallet } from "@/lib/wallet";

function PrivyBridge({ onWallet }: { onWallet(wallet: Wallet): void }) {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { sendTransaction } = useSendTransaction();
  // Privy's functions can change on every render, so they are kept here to avoid an update loop.
  const latest = useRef({ login, logout, sendTransaction });
  useEffect(() => { latest.current = { login, logout, sendTransaction }; });

  useEffect(() => {
    onWallet({
      ready,
      authenticated,
      user,
      login: () => { latest.current.login(); },
      logout: () => { void latest.current.logout(); },
      sendTransaction: (...args) => latest.current.sendTransaction(...args),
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
