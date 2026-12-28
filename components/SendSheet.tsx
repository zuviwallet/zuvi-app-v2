"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, X } from "lucide-react";
import { encodeFunctionData, erc20Abi, isAddress } from "viem";
import { Sheet } from "./Sheet";
import { Spinner } from "./Spinner";
import { TokenIcon } from "./TokenIcon";
import type { Balance } from "@/lib/balances";
import { errorMessage, exact, explorerTx, getChain, publicClient, toUnits } from "@/lib/send";
import { EVM_NATIVE, SOLANA_ID, tokenKey, TOKENS } from "@/lib/tokens";
import { useWallet } from "@/lib/wallet";

function AssetSelect({ tokens, value, onChange, disabled }:
  { tokens: Balance[]; value: Balance; onChange(t: Balance): void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = tokens.filter((t) => `${t.symbol} ${getChain(t.chainId).name}`.toLowerCase().includes(q));
  const row = (t: Balance) => <>
    <TokenIcon token={t} /><span><strong>{t.symbol}</strong><small>{getChain(t.chainId).name}</small></span>
    <span className="asset-amount">{t.amount ?? "--"}</span>
  </>;

  return (
    <div className="asset-select">
      <button type="button" className="asset-row asset-current" disabled={disabled} aria-expanded={open}
        onClick={() => { setOpen(!open); setQuery(""); }}>
        {row(value)}<ChevronDown size={16} />
      </button>
      {open && !disabled && <div className="asset-menu">
        <input className="text-input" placeholder="Search coin or network" aria-label="Search assets" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="asset-options">
          {shown.map((t) => (
            <button key={tokenKey(t)} type="button" className="asset-row" aria-pressed={tokenKey(t) === tokenKey(value)}
              onClick={() => { onChange(t); setOpen(false); }}>
              {row(t)}
            </button>
          ))}
          {shown.length === 0 && <p className="note">No match.</p>}
        </div>
      </div>}
    </div>
  );
}

function GasHelp({ chainId, address }: { chainId: number; address: string }) {
  const [copied, setCopied] = useState(false);
  const chain = getChain(chainId);
  const copy = () => navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
  return (
    <p className="note">Receive a little {chain.nativeCurrency.symbol} on {chain.name} to your wallet.
      <button type="button" className="link" onClick={copy}>{copied ? "Address copied" : "Copy my address"}</button>
    </p>
  );
}

type Props = { balances: Balance[]; owner: string; initial?: Balance; onClose(): void; onSent(): void };

export function SendSheet({ balances, owner, initial, onClose, onSent }: Props) {
  const { sendTransaction } = useWallet();
  const [picked, setPicked] = useState(initial);
  const evm = balances.filter((b) => b.chainId !== SOLANA_ID);
  const owned = evm.filter((b) => (b.amount !== null && b.amount !== "0") || (picked && tokenKey(b) === tokenKey(picked)));
  // As in the old app, an empty wallet still gets the full form, set to USDC on Ethereum.
  const token: Balance = picked ?? owned[0] ?? { ...TOKENS[1], amount: null, value: null };
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<{ text: string; hash?: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [live, setLive] = useState<{ key: string; balance: bigint; gas: bigint }>();
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const key = token ? tokenKey(token) : "";
  const chainId = token?.chainId;
  const contract = token?.address;

  // Exact, fresh balances straight from the network.
  useEffect(() => {
    if (!chainId || !contract) return;
    let cancelled = false;
    const client = publicClient(chainId);
    const address = owner as `0x${string}`;
    Promise.all([
      client.getBalance({ address }),
      contract === EVM_NATIVE ? null
        : client.readContract({ address: contract as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [address] }),
    ]).then(([gas, units]) => { if (!cancelled) setLive({ key, gas, balance: units ?? gas }); })
      .catch(() => { if (!cancelled) setStatus({ text: "Could not check your balance. Close and try again.", error: true }); });
    return () => { cancelled = true; };
  }, [key, chainId, contract, owner, tick]);

  // Use the browser's QR detector where it exists; Safari needs jsQR, loaded only then.
  useEffect(() => {
    if (!scanOpen) return;
    let stopped = false;
    let timer = 0;
    let stream: MediaStream | undefined;

    async function startScanner() {
      try {
        await Promise.resolve();
        const Detector = (window as Window & {
          BarcodeDetector?: new (options: { formats: string[] }) => {
            detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
          };
        }).BarcodeDetector;

        if (!navigator.mediaDevices?.getUserMedia) {
          setScanError("Camera access is unavailable. Enter the address manually.");
          return;
        }

        let read: (video: HTMLVideoElement) => Promise<string | undefined>;
        if (Detector) {
          const detector = new Detector({ formats: ["qr_code"] });
          read = async (video) => (await detector.detect(video))[0]?.rawValue;
        } else {
          const { default: jsQR } = await import("jsqr");
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Canvas unavailable");
          read = async (video) => {
            if (!video.videoWidth) return undefined;
            // Smaller frames keep decoding fast on phones.
            const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            return jsQR(image.data, image.width, image.height)?.data;
          };
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
        const video = videoRef.current;
        if (stopped || !video) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();

        const scan = async () => {
          if (stopped) return;
          try {
            const value = await read(video);
            if (stopped) return;
            if (value) {
              const address = value.match(/0x[a-fA-F0-9]{40}/)?.[0];
              if (address) {
                setTo(address);
                setScanOpen(false);
                setScanError("");
                return;
              }
              setScanError("That QR code does not contain a valid EVM wallet address.");
            }
          } catch {
            // Ignore individual camera frames that cannot be decoded.
          }
          if (!stopped) timer = window.setTimeout(scan, 200);
        };
        scan();
      } catch {
        setScanError("Could not access the camera. Allow camera permission or enter the address manually.");
      }
    }

    startScanner();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scanOpen]);

  const balance = live?.key === key ? live.balance : undefined;
  const gas = live?.key === key ? live.gas : undefined;
  const chain = getChain(token.chainId);
  const units = toUnits(amount, token.decimals);
  const recipient = to.trim();
  const noGas = gas === BigInt(0);
  // Tokens sent to a token's own contract are usually lost for good.
  const toTokenContract = evm.some((t) =>
    t.chainId === token.chainId && t.address !== EVM_NATIVE && t.address.toLowerCase() === recipient.toLowerCase());
  const problem =
    recipient && !isAddress(recipient) ? "That is not a valid wallet address." :
    recipient.toLowerCase() === EVM_NATIVE ? "You cannot send to the empty address." :
    toTokenContract ? "That is a token contract, not a wallet. Use the recipient's wallet address." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${token.symbol}.` :
    noGas ? `You need a little ${chain.nativeCurrency.symbol} on ${chain.name} for the network fee.` :
    undefined;
  const canSend = Boolean(units && isAddress(recipient) && !problem && balance !== undefined && !busy);

  async function setMax() {
    if (!token || !balance) return;
    setPicked(token);
    if (token.address !== EVM_NATIVE) return setAmount(exact(balance, token.decimals));
    try {
      // Keep about five simple transfers' worth of gas back for the fee.
      const reserve = (await publicClient(token.chainId).getGasPrice()) * BigInt(105000);
      if (balance <= reserve) return setStatus({ text: "Balance is too small to cover the network fee.", error: true });
      setAmount(exact(balance - reserve, token.decimals));
    } catch {
      setStatus({ text: "Could not check the network fee. Try again.", error: true });
    }
  }

  async function send() {
    if (!token || !canSend || !units || !isAddress(recipient)) return;
    setBusy(true);
    setPicked(token);
    setStatus({ text: "Confirm in the wallet window…" });
    let hash: `0x${string}` | undefined;
    try {
      const request = token.address === EVM_NATIVE
        ? { chainId: token.chainId, to: recipient, value: units }
        : { chainId: token.chainId, to: token.address as `0x${string}`, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [recipient, units] }) };
      hash = (await sendTransaction(request, { address: owner })).hash;
      setStatus({ text: "Sent. Waiting for confirmation…", hash });
      const receipt = await publicClient(token.chainId).waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transaction failed on the network.");
      setStatus({ text: "Confirmed.", hash });
      setAmount("");
    } catch (error) {
      // The money may have moved, so never suggest simply retrying.
      setStatus(hash
        ? { text: `Submitted, but not confirmed here. Check the explorer before sending again. ${errorMessage(error)}`, hash, error: true }
        : { text: `${errorMessage(error)} Check your history on the explorer before trying again.`, error: true });
    } finally {
      setBusy(false);
      setTick((n) => n + 1);
      onSent();
    }
  }

  return (
    <Sheet title="Send" onClose={onClose}>
      <label className="field">Asset</label>
      {owned.length === 0 && <p className="note">No assets to send yet.</p>}
      {owned.length > 0 && <AssetSelect tokens={owned} value={token} disabled={busy}
        onChange={(t) => { setPicked(t); setAmount(""); setStatus(undefined); }} />}
      <label className="field" htmlFor="send-to">To address</label>
      <div className="send-address-row">
        <input id="send-to" className="text-input" placeholder="0x…" autoComplete="off" spellCheck={false} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
        <button type="button" className="scan-button" disabled={busy} onClick={() => { setScanError(""); setScanOpen(true); }}>Scan QR</button>
      </div>
      {/* Drawn over the whole screen, outside the Send card. */}
      {scanOpen && createPortal(
        <div className="qr-scanner" role="dialog" aria-label="Scan QR code">
          <video ref={videoRef} className="qr-scanner-video" playsInline muted />
          <div className="qr-scan-guide" aria-hidden="true" />
          <button type="button" className="qr-scanner-close" aria-label="Close scanner" onClick={() => setScanOpen(false)}><X size={22} /></button>
          {scanError && <p className="qr-scanner-error" role="alert">{scanError}</p>}
        </div>,
        document.body,
      )}
      {!scanOpen && scanError && <p className="error">{scanError}</p>}
      <label className="field" htmlFor="send-amount">Amount
        <span>Balance {balance === undefined ? "--" : exact(balance, token.decimals)}
          {balance ? <button type="button" className="max-button" disabled={busy} onClick={setMax}>Max</button> : null}
        </span>
      </label>
      <input id="send-amount" className="text-input" inputMode="decimal" placeholder="0.0" value={amount} disabled={busy}
        onChange={(e) => { if (owned.length) setPicked(token); setAmount(e.target.value); }} />
      {problem && <p className="error">{problem}</p>}
      {noGas && <GasHelp key={token.chainId} chainId={token.chainId} address={owner} />}
      <button type="button" className="primary-button" disabled={!canSend} onClick={send}>{busy ? <Spinner label="Sending" /> : `Send ${token.symbol}`}</button>
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.hash && <a href={explorerTx(token.chainId, status.hash)} target="_blank" rel="noreferrer">View</a>}</p>}
      <p className="note">Transfers cannot be reversed. Check the address and network.</p>
    </Sheet>
  );
}