/* eslint-disable @next/next/no-img-element -- small local SVG icons */
import type { SyntheticEvent } from "react";
import { SOLANA_ID } from "@/lib/balances";

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };

const chainLogo = (id: number) => id === SOLANA_ID ? "/icons/sol.svg" : `/icons/chain-${id}.svg`;

export function ChainIcon({ id }: { id: number }) {
  return <img className="chain-icon" src={chainLogo(id)} alt="" onError={hide} />;
}

/** Only for coins in our own lists. Never pick an icon by symbol for a token found elsewhere. */
export function TokenIcon({ symbol, chainId }: { symbol: string; chainId: number }) {
  return (
    <i className="token-icon" aria-hidden="true">
      {symbol.slice(0, 1)}
      <img className="token-logo" src={`/icons/${symbol.toLowerCase()}.svg`} alt="" onError={hide} />
      <img className="chain-badge" src={chainLogo(chainId)} alt="" onError={hide} />
    </i>
  );
}