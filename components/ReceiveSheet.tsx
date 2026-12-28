"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { Sheet } from "./Sheet";
import { evmChains } from "@/lib/balances";

export function ReceiveSheet({ evm, solana, initial = "evm", onClose }:
  { evm: string; solana: string; initial?: "evm" | "solana"; onClose(): void }) {
  const [network, setNetwork] = useState<"evm" | "solana">(initial === "solana" && solana ? "solana" : evm ? "evm" : "solana");
  const [copied, setCopied] = useState("");
  const address = network === "evm" ? evm : solana;

  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(address); } catch { setCopied(""); }
  }

  return (
    <Sheet title="Receive" onClose={onClose}>
      <div className="wallet-switch" role="group" aria-label="Network type">
        <button type="button" aria-pressed={network === "evm"} disabled={!evm} onClick={() => setNetwork("evm")}>EVM</button>
        <button type="button" aria-pressed={network === "solana"} disabled={!solana} onClick={() => setNetwork("solana")}>Solana</button>
      </div>
      <div className="qr"><QRCodeSVG value={address} size={184} marginSize={2} /></div>
      <p className="address">{address}</p>
      <button type="button" className="primary-button" onClick={copy}>{copied === address ? <Check size={16} /> : <Copy size={16} />} {copied === address ? "Copied" : "Copy address"}</button>
      <p className="note">
        {network === "evm"
          ? `Only send on ${evmChains.map((c) => c.name).join(", ")}. Funds sent from Tron, Solana or Bitcoin will be lost.`
          : "Only send on Solana. Funds sent from other networks will be lost."}
      </p>
    </Sheet>
  );
}