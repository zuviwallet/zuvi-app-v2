/* eslint-disable @next/next/no-img-element -- small local SVG icons */
import type { SyntheticEvent } from "react";

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };

// There is no Solana icon in the old app, so Solana falls back to a letter.
export function ChainIcon({ id }: { id: number }) {
  return id > 0 ? <img className="chain-icon" src={`/icons/chain-${id}.svg`} alt="" onError={hide} /> : null;
}

/** For native coins only. Match other tokens by contract address, never by symbol. */
export function TokenIcon({ symbol, chainId }: { symbol: string; chainId: number }) {
  return (
    <i className="token-icon" aria-hidden="true">
      {symbol.slice(0, 1)}
      {chainId > 0 && <img className="token-logo" src={`/icons/${symbol.toLowerCase()}.svg`} alt="" onError={hide} />}
      {chainId > 0 && <img className="chain-badge" src={`/icons/chain-${chainId}.svg`} alt="" onError={hide} />}
    </i>
  );
}