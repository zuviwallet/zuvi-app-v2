"use client";
import { usePrivy } from "@privy-io/react-auth";

export default function WalletButton() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const address = user?.wallet?.address;
  return (
    <button type="button" className="wallet-button" disabled={!ready} onClick={() => authenticated ? logout() : login()}>
      {!ready ? "Loading…" : !authenticated ? "Create wallet" : address ? `${address.slice(0, 6)}…${address.slice(-4)} · Sign out` : "Sign out"}
    </button>
  );
}