"use client";
import { usePrivy } from "@privy-io/react-auth";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

const networks = [
  { type: "ethereum", label: "EVM", note: "Only send on Ethereum, Base, Arbitrum, OP Mainnet, Polygon or BNB Smart Chain." },
  { type: "solana", label: "Solana", note: "Only send on Solana." },
] as const;

export default function ReceivePage() {
  const { ready, authenticated, user, login } = usePrivy();
  const [type, setType] = useState<"ethereum" | "solana">("ethereum");
  const [copied, setCopied] = useState("");

  if (!ready) return <p>Loading…</p>;
  if (!authenticated) {
    return <><h1>Receive</h1><button type="button" className="wallet-button" onClick={() => login()}>Log in to see your address</button></>;
  }

  let address = "";
  for (const account of user?.linkedAccounts ?? []) {
    if (account.type === "wallet" && account.walletClientType === "privy" && account.chainType === type) {
      address = account.address;
      break;
    }
  }
  const network = networks.find((n) => n.type === type)!;

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(address);
    } catch {
      setCopied("");
    }
  }

  return (
    <>
      <h1>Receive</h1>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {networks.map((n) => (
          <button key={n.type} type="button" className="wallet-button" aria-pressed={type === n.type}
            style={{ opacity: type === n.type ? 1 : 0.45 }} onClick={() => setType(n.type)}>
            {n.label}
          </button>
        ))}
      </div>
      <div className="card" style={{ textAlign: "center" }}>
        {address ? (
          <>
            <div style={{ display: "inline-block", background: "#fff", padding: 12, borderRadius: 12 }}>
              <QRCodeSVG value={address} size={200} />
            </div>
            <p style={{ wordBreak: "break-all" }}>{address}</p>
            <button type="button" className="wallet-button" onClick={copy}>{copied === address ? "Copied" : "Copy address"}</button>
          </>
        ) : (
          <p>No {network.label} wallet yet. Sign out on the Profile page, then log in again.</p>
        )}
        <p><small>{network.note}</small></p>
      </div>
    </>
  );
}