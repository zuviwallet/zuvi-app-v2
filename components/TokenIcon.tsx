/* eslint-disable @next/next/no-img-element -- small icons */
import type { SyntheticEvent } from "react";
import { SOLANA_ID, TOKENS, tokenKey, type Token } from "@/lib/tokens";

// Matched by token address, not symbol, so a fake "USDT" never gets the real icon.
const bundled: Record<string, string> = Object.fromEntries(TOKENS.map((t) => [tokenKey(t), `/icons/${t.symbol.toLowerCase()}.svg`]));

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };
const chainLogo = (id: number) => id === SOLANA_ID ? "/icons/sol.svg" : `/icons/chain-${id}.svg`;

export function ChainIcon({ id }: { id: number }) {
  return <img className="chain-icon" src={chainLogo(id)} alt="" onError={hide} />;
}

export function TokenIcon({ token }: { token: Token }) {
  const logo = bundled[tokenKey(token)] ?? token.logo;
  return (
    <i className="token-icon" aria-hidden="true">
      {token.symbol.slice(0, 1)}
      {logo && <img key={logo} className="token-logo" src={logo} alt="" onError={hide} />}
      <img className="chain-badge" src={chainLogo(token.chainId)} alt="" onError={hide} />
    </i>
  );
}