"use client";
import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, Eye, EyeOff, History } from "lucide-react";
import { type Balance, getEvmBalances, getSolanaBalance } from "@/lib/balances";

export default function WalletPage() {
  const { ready, authenticated, user } = usePrivy();
  const [hidden, setHidden] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ key: string; balances: Balance[] } | null>(null);

  let evm = "";
  let solana = "";
  for (const account of user?.linkedAccounts ?? []) {
    if (account.type !== "wallet" || account.walletClientType !== "privy") continue;
    if (account.chainType === "ethereum") evm ||= account.address;
    if (account.chainType === "solana") solana ||= account.address;
  }
  const key = `${evm}|${solana}|${refresh}`;

  useEffect(() => {
    if (!authenticated || (!evm && !solana)) return;
    let cancelled = false;
    Promise.all([
      evm ? getEvmBalances(evm as `0x${string}`) : [],
      solana ? getSolanaBalance(solana).then((balance) => [balance]) : [],
    ]).then(([evmBalances, solanaBalances]) => {
      if (!cancelled) setResult({ key, balances: [...evmBalances, ...solanaBalances] });
    });
    return () => { cancelled = true; };
  }, [authenticated, evm, solana, key]);

  const balances = result?.key === key ? result.balances : null;

  let message = "";
  if (!ready) message = "Loading…";
  else if (!authenticated) message = "Log in to see your balances.";
  else if (!evm && !solana) message = "No wallet yet. Sign out on the Profile page, then log in again.";
  else if (!balances) message = "Loading balances…";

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
          <small>Total value in dollars is coming soon</small>
        </div>
        <div className="asset-actions">
          <button type="button" disabled><ArrowUpFromLine />Send</button>
          <Link href="/receive"><ArrowDownToLine />Receive</Link>
          <Link href="/buy"><Banknote />Buy</Link>
        </div>
      </div>
      <div className="wallet-side">
        <div className="section-title">
          <h2>Assets</h2>
          {balances && <button type="button" className="wallet-button" onClick={() => setRefresh(refresh + 1)}>Refresh</button>}
        </div>
        {message ? (
          <div className="empty-state">{message}</div>
        ) : (
          <div className="card">
            {balances?.map((b) => (
              <div key={b.network} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0" }}>
                <span>{b.network}</span>
                <strong>{b.amount === null ? "Couldn't load" : `${hidden ? "••••" : b.amount} ${b.symbol}`}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
      <Link href="/history" className="history-tab">
        <History size={16} /> Transactions <span>View all →</span>
      </Link>
    </section>
  );
}