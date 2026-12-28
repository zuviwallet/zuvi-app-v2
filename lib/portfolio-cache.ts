// Public data only (addresses, balances, prices, logos) so the wallet can draw at once. Never keys.
import type { Balance } from "./balances";

export type Saved = { evm: string; solana: string; balances: Balance[]; prices: Record<string, number> };

const KEY = "zuvi-portfolio";

export const subscribeNothing = () => () => {};

export function rawSaved() {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}

export function parseSaved(raw: string): Saved | null {
  try {
    const saved = raw ? (JSON.parse(raw) as Saved) : null;
    return saved && Array.isArray(saved.balances) ? saved : null;
  } catch { return null; }
}

export function writeSaved(saved: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
}

export function clearSaved() {
  try { localStorage.removeItem(KEY); } catch {}
}
