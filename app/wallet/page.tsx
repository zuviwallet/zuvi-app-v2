"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, Eye, EyeOff, History } from "lucide-react";

export default function WalletPage() {
  const [hidden, setHidden] = useState(false);
  return (
    <section className="screen">
      <div className="wallet-main">
        <div className="balance-card">
          <span>Total balance
            <button type="button" className="eye-button" onClick={() => setHidden(!hidden)} aria-label={hidden ? "Show balances" : "Hide balances"}>
              {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </span>
          <strong>{hidden ? "••••" : "--"}</strong>
          <small>Wallet login is coming soon</small>
        </div>
        <div className="asset-actions">
          <button type="button" disabled><ArrowUpFromLine />Send</button>
          <button type="button" disabled><ArrowDownToLine />Receive</button>
          <Link href="/buy"><Banknote />Buy</Link>
        </div>
      </div>
      <div className="wallet-side">
        <div className="section-title"><h2>Assets</h2></div>
        <div className="empty-state">No funds yet.</div>
      </div>
      <Link href="/history" className="history-tab">
        <History size={16} /> Transactions <span>View all →</span>
      </Link>
    </section>
  );
}