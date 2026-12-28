"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, Check, Copy, Repeat } from "lucide-react";
import { TokenIcon } from "./TokenIcon";
import { evmChains, type Balance } from "@/lib/balances";
import { EVM_NATIVE, SOL_NATIVE, SOLANA_ID } from "@/lib/tokens";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 1 ? 6 : 2 });

function historyUrl(chainId: number, owner: string) {
  if (chainId === SOLANA_ID) return `https://solscan.io/account/${owner}`;
  const explorer = evmChains.find((c) => c.id === chainId)?.blockExplorers?.default.url;
  return `${explorer}/address/${owner}`;
}

export function AssetDetails({ token, price, value, network, owner, hidden, onSend, onReceive }:
  { token: Balance; price?: number; value: number | null; network: string; owner: string; hidden: boolean; onSend?(): void; onReceive(): void }) {
  const [copied, setCopied] = useState(false);
  const isNative = token.address === EVM_NATIVE || token.address === SOL_NATIVE;
  const copy = () => navigator.clipboard.writeText(token.address).then(() => setCopied(true)).catch(() => setCopied(false));

  return (
    <>
      <header className="asset-hero">
        <TokenIcon token={token} />
        <p className="asset-name">{token.symbol}<span>{network}</span></p>
        <strong>{hidden ? "••••" : `${token.amount ?? "--"} ${token.symbol}`}</strong>
        <small>{hidden ? "••••" : value === null ? "--" : usd(value)}</small>
      </header>
      <div className="quick-actions">
        <button type="button" disabled={!onSend} onClick={onSend}><i><ArrowUpFromLine /></i>Send</button>
        <button type="button" onClick={onReceive}><i><ArrowDownToLine /></i>Receive</button>
        <Link href="/swap"><i><Repeat /></i>Swap</Link>
      </div>
      <dl className="info-list">
        <div><dt>Price</dt><dd>{price === undefined ? "--" : usd(price)}</dd></div>
        <div><dt>Network</dt><dd>{network}</dd></div>
        {!isNative && <div><dt>Contract</dt><dd>
          <button type="button" className="copy-chip" onClick={copy} aria-label="Copy contract address">
            {token.address.slice(0, 6)}…{token.address.slice(-4)}{copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </dd></div>}
      </dl>
      <a className="history-link" href={historyUrl(token.chainId, owner)} target="_blank" rel="noreferrer">View history on explorer<ArrowUpRight size={15} /></a>
      {!isNative && <p className="note">Never send funds to the contract address.</p>}
    </>
  );
}