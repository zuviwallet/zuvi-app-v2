"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { ChainSelect } from "@/components/ChainSelect";
import { Spinner } from "@/components/Spinner";
import { TokenIcon } from "@/components/TokenIcon";
import { evmChains, type Balance } from "@/lib/balances";
import { allTokens } from "@/lib/prices";
import { isListed, saveTokenPref } from "@/lib/token-prefs";
import { EVM_NATIVE, SOL_NATIVE, SOLANA_ID, TOKENS, tokenKey, type Token } from "@/lib/tokens";
import { usePortfolio } from "@/lib/use-portfolio";

type Entry = { token: Token; name: string };

/** Rows drawn at once. The full list has thousands of tokens. */
const LIMIT = 80;

const networkName = (id: number) => id === SOLANA_ID ? "Solana" : evmChains.find((c) => c.id === id)?.name ?? "";
const builtInEntries: Entry[] = TOKENS.map((token) => ({ token, name: token.symbol }));

/** Built-in tokens, then every EVM token LI.FI marks verified and has a price for. */
async function loadCatalog(): Promise<Entry[]> {
  const entries = new Map(builtInEntries.map((e) => [tokenKey(e.token), e]));
  for (const t of await allTokens()) {
    const key = tokenKey(t);
    const known = entries.get(key);
    if (known) entries.set(key, { token: known.token, name: t.name });
    else if (t.chainId !== SOLANA_ID && t.verificationStatus === "verified" && Number(t.priceUSD) > 0 && !/^0x0{40}$/.test(t.address))
      entries.set(key, { name: t.name, token: { chainId: t.chainId, symbol: t.symbol, decimals: t.decimals, address: t.address, logo: t.logoURI } });
  }
  return [...entries.values()];
}

export default function TokensPage() {
  const router = useRouter();
  const { ready, authenticated, balances, prefs, worth } = usePortfolio();
  const [catalog, setCatalog] = useState<Entry[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [chain, setChain] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCatalog()
      .then((next) => { if (!cancelled) { setCatalog(next); setError(false); } })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [attempt]);

  // Guests have no assets to manage.
  useEffect(() => { if (ready && !authenticated) router.replace("/wallet"); }, [ready, authenticated, router]);

  const amounts = new Map<string, Balance>(balances.map((b) => [tokenKey(b), b]));
  const query = search.trim().toLowerCase();
  const matches = (catalog ?? builtInEntries).filter(({ token, name }) =>
    (!chain || token.chainId === chain) &&
    (!query || token.symbol.toLowerCase().includes(query) || name.toLowerCase().includes(query) ||
      (token.address !== EVM_NATIVE && token.address !== SOL_NATIVE && token.address.toLowerCase().includes(query))));
  // Order by money held, never by the switches, so rows do not jump when tapped.
  const rank = ({ token }: Entry) => {
    const b = amounts.get(tokenKey(token));
    return !b || b.amount === null || b.amount === "0" ? -2 : worth(b) ?? -1;
  };
  const rows = [...matches].sort((a, b) => rank(b) - rank(a)).slice(0, LIMIT);

  return (
    <section className="screen">
      <Link href="/wallet" className="back-link"><ArrowLeft size={18} />Wallet</Link>
      <h1>Manage tokens</h1>
      <div className="search">
        <Search size={18} />
        <input type="search" aria-label="Search by name or contract" placeholder="Token name or contract" autoComplete="off" spellCheck={false}
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <ChainSelect value={chain} onChange={setChain} />
      {error && <p className="error">Could not load the full token list. <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>Retry</button></p>}
      {!catalog && !error && <Spinner label="Loading tokens" />}
      <ul className="manage-list">
        {rows.map(({ token, name }) => {
          const b = amounts.get(tokenKey(token));
          const held = Boolean(b && b.amount !== null && b.amount !== "0");
          const value = b ? worth(b) : null;
          const isNative = token.address === EVM_NATIVE || token.address === SOL_NATIVE;
          return (
            <li key={tokenKey(token)}>
              <label>
                <TokenIcon token={token} />
                <span className="manage-name">
                  <strong>{token.symbol}</strong>
                  <small>{name !== token.symbol ? `${name} · ` : ""}{networkName(token.chainId)}</small>
                  {!isNative && <small>{token.address.slice(0, 6)}…{token.address.slice(-4)}</small>}
                </span>
                {held && <span className="manage-amount">
                  <strong>{b!.amount}</strong>
                  {value !== null && <small>${value.toFixed(2)}</small>}
                </span>}
                <input type="checkbox" role="switch" className="switch" aria-label={`Show ${token.symbol} on ${networkName(token.chainId)} in assets`}
                  checked={isListed(prefs, token, held)} onChange={(e) => saveTokenPref(token, e.target.checked)} />
              </label>
            </li>
          );
        })}
      </ul>
      {catalog && matches.length === 0 && <p className="note">No supported token matches that.</p>}
    </section>
  );
}