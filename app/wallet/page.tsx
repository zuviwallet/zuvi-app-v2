"use client";
import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, Eye, EyeOff, History, RefreshCw } from "lucide-react";
import { AddressChip } from "@/components/AddressChip";
import { ChainSelect } from "@/components/ChainSelect";
import { ReceiveSheet } from "@/components/ReceiveSheet";
import { Spinner } from "@/components/Spinner";
import { TokenIcon } from "@/components/TokenIcon";
import { type Balance, getEvmBalances, getSolanaBalances } from "@/lib/balances";

const HIDE_KEY = "zuvi-hide-balance";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function readHidden() {
  try { return localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; }
}

export default function WalletPage() {
  const { ready, authenticated, user, login } = usePrivy();
  const hidden = useSyncExternalStore(subscribe, readHidden, () => false);
  const [chain, setChain] = useState(0);
  const [receiving, setReceiving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ owner: string; refresh: number; balances: Balance[] } | null>(null);
  const closeReceive = useCallback(() => setReceiving(false), []);

  let evm = "";
  let solana = "";
  for (const account of authenticated ? user?.linkedAccounts ?? [] : []) {
    if (account.type !== "wallet" || account.walletClientType !== "privy") continue;
    if (account.chainType === "ethereum") evm ||= account.address;
    if (account.chainType === "solana") solana ||= account.address;
  }
  const owner = `${evm}|${solana}`;
  const connected = Boolean(evm || solana);

  useEffect(() => {
    if (!evm && !solana) return;
    let cancelled = false;
    Promise.all([
      evm ? getEvmBalances(evm as `0x${string}`) : [],
      solana ? getSolanaBalances(solana) : [],
    ]).then(([evmBalances, solanaBalances]) => {
      if (!cancelled) setResult({ owner, refresh, balances: [...evmBalances, ...solanaBalances] });
    });
    return () => { cancelled = true; };
  }, [evm, solana, owner, refresh]);

  // Old balances stay on screen while the same wallet refreshes.
  const balances = result?.owner === owner ? result.balances : [];
  const loading = connected && (result?.owner !== owner || result.refresh !== refresh);
  const inChain = balances.filter((b) => !chain || b.chainId === chain);
  // As in the old app, a coin is listed only while you hold some.
  const visible = inChain.filter((b) => b.amount !== null && b.amount !== "0");
  const failed = inChain.some((b) => b.amount === null);

  function toggleHidden() {
    try { localStorage.setItem(HIDE_KEY, hidden ? "0" : "1"); } catch {}
    listeners.forEach((listener) => listener());
  }

  return (
    <section className="screen">
      <div className="wallet-main">
        {connected && <ChainSelect value={chain} onChange={setChain} />}
        <div className="balance-card">
          <span>Total balance
            <button type="button" className="eye-button" onClick={toggleHidden} aria-label={hidden ? "Show balances" : "Hide balances"}>
              {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </span>
          <strong>{hidden ? "••••" : "--"}</strong>
          {connected
            ? <div className="balance-meta">
                {evm && <AddressChip key={evm} label="EVM" address={evm} />}
                {solana && <AddressChip key={solana} label="SOL" address={solana} />}
              </div>
            : <small>Create your wallet with Google, X or email</small>}
        </div>

        {!connected && (
          <button type="button" className="primary-button" disabled={!ready || authenticated} onClick={() => login()}>
            {authenticated ? <Spinner label="Preparing your wallet" /> : "Create wallet"}
          </button>
        )}
        {connected && (
          <div className="asset-actions">
            <button type="button" disabled><ArrowUpFromLine />Send</button>
            <button type="button" onClick={() => setReceiving(true)}><ArrowDownToLine />Receive</button>
            <Link href="/buy"><Banknote />Buy / Sell</Link>
          </div>
        )}
      </div>

      {connected && (
        <div className="wallet-side">
          <div className="section-title">
            <h2>Assets</h2>
            <button type="button" className="icon-button" onClick={() => setRefresh(refresh + 1)} aria-label="Refresh balances">
              <RefreshCw size={15} className={loading ? "spin" : ""} />
            </button>
          </div>
          {failed && <p className="note">Some balances may be out of date. Tap refresh.</p>}
          {visible.length === 0
            ? <div className="empty-state">
                {loading ? <Spinner label="Loading balances" />
                  : failed ? "Couldn't load balances. Tap refresh."
                  : `${chain ? "No funds on this network." : "No funds yet."} Receive crypto to get started.`}
              </div>
            : <ul className="token-list">
                {visible.map((b) => (
                  <li key={`${b.chainId}:${b.symbol}`}>
                    {/* Becomes a link when the asset details screen is built. */}
                    <a>
                      <div className="asset-id"><TokenIcon symbol={b.symbol} chainId={b.chainId} /><span><strong>{b.symbol}</strong><small>{b.network}</small></span></div>
                      <span><strong>{hidden ? "••••" : b.amount}</strong><small>{hidden ? "••••" : "--"}</small></span>
                    </a>
                  </li>
                ))}
              </ul>}
        </div>
      )}

      {connected && (
        <Link href="/history" className="history-tab">
          <History size={16} /> Transactions <span>View all →</span>
        </Link>
      )}

      {receiving && connected && <ReceiveSheet evm={evm} solana={solana} onClose={closeReceive} />}
    </section>
  );
}