"use client";
import { usePrivy } from "@privy-io/react-auth";

export default function ProfilePage() {
  const { ready, authenticated, login, logout } = usePrivy();
  return (
    <>
      <h1>Profile</h1>
      <button type="button" className="wallet-button" disabled={!ready} onClick={() => authenticated ? logout() : login()}>
        {!ready ? "Loading…" : authenticated ? "Sign out" : "Log in"}
      </button>
    </>
  );
}