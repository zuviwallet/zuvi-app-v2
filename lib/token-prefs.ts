// Which tokens the user switched on or off. Public data only, saved in this browser.
import { tokenKey, TOKENS, type Token } from "./tokens";

export type TokenPrefs = Record<string, { on: boolean; token: Token }>;

const KEY = "zuvi-token-prefs";
const builtIn = new Set(TOKENS.map(tokenKey));
const listeners = new Set<() => void>();

export function subscribePrefs(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function rawPrefs() {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}

export function parsePrefs(raw: string): TokenPrefs {
  try { return raw ? (JSON.parse(raw) as TokenPrefs) : {}; } catch { return {}; }
}

export function saveTokenPref(token: Token, on: boolean) {
  const next = { ...parsePrefs(rawPrefs()), [tokenKey(token)]: { on, token } };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  listeners.forEach((listener) => listener());
}

/** A token the user has not touched is listed only while they hold some. */
export const isListed = (prefs: TokenPrefs, token: Token, held: boolean) => prefs[tokenKey(token)]?.on ?? held;

/** Switched-on tokens beyond the built-in list. Their balances must be read even when zero. */
export const pinnedTokens = (prefs: TokenPrefs) =>
  Object.values(prefs).filter((p) => p.on && !builtIn.has(tokenKey(p.token))).map((p) => p.token);