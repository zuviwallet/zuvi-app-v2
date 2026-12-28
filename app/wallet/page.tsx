"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, Eye, EyeOff, History, Plus, RefreshCw } from "lucide-react";
import { AddressChip } from "@/components/AddressChip";
import { AssetCard } from "@/components/AssetCard";
import { AssetDetails } from "@/components/AssetDetails";
import { ChainSelect } from "@/components/ChainSelect";
import { ReceiveSheet } from "@/components/ReceiveSheet";
import { SendSheet } from "@/components/SendSheet";
import { Spinner } from "@/components/Spinner";
import { TokenIcon } from "@/components/TokenIcon";
import { evmChains, SOLANA_ID, type Balance } from "@/lib/balances";
import { isListed } from "@/lib/token-prefs";
import { tokenKey, TOKENS } from "@/lib/tokens";
import { usePortfolio } from "@/lib/use-portfolio";

const networkName = (id: number) => id === SOLANA_ID ? "Solana" : evmChains.find((c) => c.id === id)?.name ?? "";

const HIDE_KEY = "zuvi-hide-balance";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function readHidden() {
  try { return localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; }
}

// Reading the address bar is kept apart, so the rest of the screen is in the page before JavaScript loads.
function FromUrl({ children }: { children(asset: string | null): ReactNode }) {
  return children(useSearchParams().get("asset"));
}

export default function WalletPage() {
  const { ready, authenticated, login, evm, solana, connected, prefs, prices, balances, loading, partial, worth, failed, extraFailed, refresh } = usePortfolio();
  const hidden = useSyncExternalStore(subscribe, readHidden, () => false);
  const [chain, setChain] = useState(0);
  const [receiving, setReceiving] = useState<"evm" | "solana">();
  const [sending, setSending] = useState<{ token?: Balance }>();
  const closeReceive = useCallback(() => setReceiving(undefined), []);
  const closeSend = useCallback(() => setSending(undefined), []);
  const opened = useRef(false);

  const held = balances.filter((b) => b.amount !== null && b.amount !== "0");
  // The switches only choose what is listed. The total still counts everything held.
  const visible = balances
    .filter((b) => (!chain || b.chainId === chain) && isListed(prefs, b, b.amount !== null && b.amount !== "0"))
    .sort((a, b) => (worth(b) ?? -1) - (worth(a) ?? -1));
  // The total shows only when nothing is missing.
  const known = !partial && balances.length > 0 && failed.length === 0 && held.every((b) => worth(b) !== null);
  const total = known ? held.reduce((sum, b) => sum + (worth(b) ?? 0), 0) : 0;

  function openAsset(e: MouseEvent, key: string) {
    e.preventDefault();
    opened.current = true;
    window.history.pushState(null, "", `?asset=${encodeURIComponent(key)}`);
  }
  // Go back when the card was opened from the wallet, so Back does not reopen it.
  function closeAsset() {
    setReceiving(undefined);
    setSending(undefined);
    if (opened.current) window.history.back();
    else window.history.replaceState(null, "", "/wallet");
    opened.current = false;
  }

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
          <strong>{hidden ? "••••" : known ? total.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "--"}</strong>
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
            <button type="button" disabled={!ready || !(evm || solana)} onClick={() => setSending({})}><ArrowUpFromLine />Send</button>
            <button type="button" onClick={() => setReceiving("evm")}><ArrowDownToLine />Receive</button>
            <Link href="/buy"><Banknote />Buy / Sell</Link>
          </div>
        )}
      </div>

      {connected && (
        <div className="wallet-side">
          <div className="section-title">
            <h2>Assets</h2>
            <div className="top-actions">
              <button type="button" className="icon-button" onClick={refresh} aria-label="Refresh balances">
                <RefreshCw size={15} className={loading ? "spin" : ""} />
              </button>
              <Link href="/tokens" className="icon-button add-token" aria-label="Manage tokens" title="Manage tokens"><Plus size={18} /></Link>
            </div>
          </div>
          {(failed.length > 0 || extraFailed.length > 0) && <p className="note">Some balances may be out of date. Tap refresh.</p>}
          {visible.length === 0
            ? <div className="empty-state">
                {loading ? <Spinner label="Loading balances" />
                  : held.some((b) => !chain || b.chainId === chain) ? "Your tokens are switched off. Tap + to show them."
                  : failed.length > 0 ? "Couldn't load balances. Tap refresh."
                  : `${chain ? "No funds on this network." : "No funds yet."} Receive crypto to get started.`}
              </div>
            : <ul className="token-list">
                {visible.map((b) => (
                  <li key={tokenKey(b)}>
                    <a href={`?asset=${encodeURIComponent(tokenKey(b))}`} onClick={(e) => openAsset(e, tokenKey(b))}>
                      <div className="asset-id"><TokenIcon token={b} /><span><strong>{b.symbol}</strong><small>{networkName(b.chainId)}</small></span></div>
                      <span><strong>{hidden ? "••••" : b.amount ?? "--"}</strong><small>{hidden ? "••••" : worth(b) === null ? "--" : `$${worth(b)!.toFixed(2)}`}</small></span>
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

      {/* The open coin lives in the address bar, so Back closes its card. */}
      <Suspense>
        <FromUrl>
          {(asset) => {
            if (!asset || !connected) return null;
            const selected = balances.find((b) => tokenKey(b) === asset);
            const canSend = Boolean(ready && selected && (selected.chainId === SOLANA_ID ? solana && TOKENS.some((t) => tokenKey(t) === asset) : evm) && selected.amount !== null && selected.amount !== "0");
            return (
              <AssetCard key={asset} label={selected ? `${selected.symbol} details` : "Asset details"} covered={Boolean(receiving || sending)} onClose={closeAsset}>
                {selected
                  ? <AssetDetails token={selected} price={prices[asset]} value={worth(selected)} hidden={hidden}
                      network={networkName(selected.chainId)} owner={selected.chainId === SOLANA_ID ? solana : evm}
                      onSend={canSend ? () => setSending({ token: selected }) : undefined}
                      onReceive={() => setReceiving(selected.chainId === SOLANA_ID ? "solana" : "evm")} />
                  : <Spinner />}
              </AssetCard>
            );
          }}
        </FromUrl>
      </Suspense>

      {receiving && connected && <ReceiveSheet evm={evm} solana={solana} initial={receiving} onClose={closeReceive} />}
      {sending && (evm || solana) && <SendSheet balances={balances} owner={evm} solanaOwner={solana} initial={sending.token} onClose={closeSend} onSent={refresh} />}
    </section>
  );
}
