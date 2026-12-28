"use client";
import { useWallet } from "@/lib/wallet";

export default function ProfilePage() {
  const { ready, authenticated, login, logout } = useWallet();
  return (
    <>
      <h1>Profile</h1>
      <button type="button" className="wallet-button" disabled={!ready} onClick={() => authenticated ? logout() : login()}>
        {!ready ? "Loading…" : authenticated ? "Sign out" : "Log in"}
      </button>
    </>
  );
}