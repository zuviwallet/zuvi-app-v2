// Runs before the app starts. Adds functions that iOS 15 Safari does not have.
import "core-js/actual/structured-clone";
import "core-js/actual/object/has-own";
import "core-js/actual/array/at";

const signal = AbortSignal as any;

if (!signal.timeout) {
  signal.timeout = (ms: number) => {
    const c = new AbortController();
    setTimeout(() => c.abort(), ms);
    return c.signal;
  };
}

if (!signal.any) {
  signal.any = (signals: AbortSignal[]) => {
    const c = new AbortController();
    for (const s of signals) {
      if (s.aborted) c.abort();
      else s.addEventListener("abort", () => c.abort(), { once: true });
    }
    return c.signal;
  };
}

if (globalThis.crypto && !(crypto as any).randomUUID) {
  (crypto as any).randomUUID = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
}