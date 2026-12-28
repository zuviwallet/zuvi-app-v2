"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { loadingWallet, WalletContext } from "@/lib/wallet";

// Privy is large, so it is loaded after the screen is shown, as in the old app.
const PrivyHost = dynamic(() => import("./PrivyHost"), { ssr: false });

export default function Providers({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = useState(loadingWallet);
  return (
    <WalletContext.Provider value={wallet}>
      {children}
      <PrivyHost onWallet={setWallet} />
    </WalletContext.Provider>
  );
}
