"use client";
import { useEffect } from "react";
import { clearSaved } from "@/lib/portfolio-cache";
import { useWallet } from "@/lib/wallet";

export default function WalletButton() {
  const { ready, authenticated, login, logout } = useWallet();

  // This button is on every page, so saved balances are removed wherever you sign out.
  useEffect(() => { if (ready && !authenticated) clearSaved(); }, [ready, authenticated]);

  return (
    <button type="button" className="wallet-button" disabled={!ready} onClick={() => authenticated ? logout() : login()}>
      {!ready ? "Loading…" : authenticated ? "Disconnect" : "Create wallet"}
    </button>
  );
}