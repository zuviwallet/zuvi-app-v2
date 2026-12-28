"use client";
import { usePrivy } from "@privy-io/react-auth";
import Link from "next/link";

export default function WalletButton() {
  const { ready, authenticated, user, login } = usePrivy();
  const address = user?.wallet?.address;
  if (ready && authenticated) {
    return (
      <Link href="/profile" className="wallet-button" style={{ textDecoration: "none" }}>
        {address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "Account"}
      </Link>
    );
  }
  return (
    <button type="button" className="wallet-button" disabled={!ready} onClick={() => login()}>
      {ready ? "Create wallet" : "Loading…"}
    </button>
  );
}