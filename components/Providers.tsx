"use client";
import { PrivyProvider } from "@privy-io/react-auth";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";

export default function Providers({ children }: { children: React.ReactNode }) {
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
      {children}
    </PrivyProvider>
  );
}