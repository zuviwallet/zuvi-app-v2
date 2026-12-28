"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, X } from "lucide-react";
import { encodeFunctionData, erc20Abi, isAddress } from "viem";
import { Sheet } from "./Sheet";
import { Spinner } from "./Spinner";
import { TokenIcon } from "./TokenIcon";
import type { Balance } from "@/lib/balances";
import { buildSolanaTransfer, checkRecipient, confirmSolana, isSolanaAddress, signatureText, SOL_FEE, solanaFunds, solanaTx } from "@/lib/send-solana";
import { errorMessage, exact, explorerTx, getChain, publicClient, toUnits } from "@/lib/send";
import { EVM_NATIVE, SOLANA_ID, SOL_NATIVE, tokenKey, TOKENS } from "@/lib/tokens";

const networkName = (id: number) => id === SOLANA_ID ? "Solana" : getChain(id).name;
// Only these Solana coins can be sent so far.
const builtIn = new Set(TOKENS.map(tokenKey));
import { useWallet } from "@/lib/wallet";

function AssetSelect({ tokens, value, onChange, disabled }:
  { tokens: Balance[]; value: Balance; onChange(t: Balance): void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = tokens.filter((t) => `${t.symbol} ${networkName(t.chainId)}`.toLowerCase().includes(q));
  const row = (t: Balance) => <>
    <TokenIcon token={t} /><span><strong>{t.symbol}</strong><small>{networkName(t.chainId)}</small></span>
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

function GasHelp({ symbol, network, address }: { symbol: string; network: string; address: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
  return (
    <p className="note">Receive a little {symbol} on {network} to your wallet.
      <button type="button" className="link" onClick={copy}>{copied ? "Address copied" : "Copy my address"}</button>
    </p>
  );
}

type Props = { balances: Balance[]; owner: string; solanaOwner: string; initial?: Balance; onClose(): void; onSent(): void };

export function SendSheet({ balances, owner, solanaOwner, initial, onClose, onSent }: Props) {
  const { sendTransaction, sendSolana } = useWallet();
  const [picked, setPicked] = useState(initial);
  const sendable = balances.filter((b) => b.chainId === SOLANA_ID ? Boolean(solanaOwner) && builtIn.has(tokenKey(b)) : Boolean(owner));
  const owned = sendable.filter((b) => (b.amount !== null && b.amount !== "0") || (picked && tokenKey(b) === tokenKey(picked)));
  // As in the old app, an empty wallet still gets the full form, set to USDC on Ethereum.
  const token: Balance = picked ?? owned[0] ?? { ...TOKENS[1], amount: null, value: null };
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<{ text: string; url?: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [live, setLive] = useState<{ key: string; balance: bigint; gas: bigint; minimum: bigint }>();
  const [checked, setChecked] = useState<{ key: string; problem?: string; isNew: boolean; cost: bigint }>();
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const key = token ? tokenKey(token) : "";
  const chainId = token?.chainId;
  const contract = token?.address;

  const isSol = chainId === SOLANA_ID;
  const checkKey = `${key}:${to.trim()}`;

  // Exact, fresh balances straight from the network.
  useEffect(() => {
    if (!chainId || !contract) return;
    let cancelled = false;
    const failed = () => { if (!cancelled) setStatus({ text: "Could not check your balance. Close and try again.", error: true }); };
    if (chainId === SOLANA_ID) {
      solanaFunds(solanaOwner, contract)
        .then((f) => { if (!cancelled) setLive({ key, gas: f.sol, balance: f.balance, minimum: f.minimum }); })
        .catch(failed);
      return () => { cancelled = true; };
    }
    const client = publicClient(chainId);
    const address = owner as `0x${string}`;
    Promise.all([
      client.getBalance({ address }),
      contract === EVM_NATIVE ? null
        : client.readContract({ address: contract as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [address] }),
    ]).then(([gas, units]) => { if (!cancelled) setLive({ key, gas, balance: units ?? gas, minimum: BigInt(0) }); })
      .catch(failed);
    return () => { cancelled = true; };
  }, [key, chainId, contract, owner, solanaOwner, tick]);

  // On Solana, check the recipient before Send is allowed.
  useEffect(() => {
    const recipient = to.trim();
    if (!isSol || !contract || !isSolanaAddress(recipient)) return;
    let cancelled = false;
    checkRecipient(recipient, contract)
      .then((found) => { if (!cancelled) setChecked({ key: checkKey, ...found }); })
      .catch(() => { if (!cancelled) setChecked({ key: checkKey, problem: "Could not check that address. Change it and try again.", isNew: false, cost: BigInt(0) }); });
    return () => { cancelled = true; };
  }, [isSol, contract, to, checkKey, tick]);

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
              // A Solana code must be a plain address, so nothing is cut out of a longer text.
              const address = isSol ? value.trim().match(/^(?:solana:)?([1-9A-HJ-NP-Za-km-z]{32,44})$/)?.[1]
                : value.match(/0x[a-fA-F0-9]{40}/)?.[0];
              if (address) {
                setTo(address);
                setScanOpen(false);
                setScanError("");
                return;
              }
              setScanError("That QR code does not contain a valid wallet address.");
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
  }, [scanOpen, isSol]);

  const balance = live?.key === key ? live.balance : undefined;
  const gas = live?.key === key ? live.gas : undefined;
  const units = toUnits(amount, token.decimals);
  const recipient = to.trim();
  const validRecipient = isSol ? isSolanaAddress(recipient) : isAddress(recipient);
  const target = isSol && checked?.key === checkKey ? checked : undefined;
  const isNativeSol = token.address === SOL_NATIVE;
  const minimum = (live?.key === key ? live.minimum : undefined) ?? BigInt(0);
  const noGas = gas !== undefined && (isSol ? gas < SOL_FEE + (target?.cost ?? BigInt(0)) : gas === BigInt(0));
  // SOL left behind must be nothing, or enough to keep the account open.
  const left = isNativeSol && gas !== undefined && units ? gas - units - SOL_FEE : undefined;
  // Tokens sent to a token's own contract are usually lost for good.
  const toTokenContract = balances.some((t) => t.chainId === token.chainId && t.address !== EVM_NATIVE && t.address !== SOL_NATIVE
    && (isSol ? t.address === recipient : t.address.toLowerCase() === recipient.toLowerCase()));
  const problem =
    recipient && !validRecipient ? "That is not a valid wallet address." :
    recipient.toLowerCase() === EVM_NATIVE || recipient === SOL_NATIVE ? "You cannot send to the empty address." :
    toTokenContract ? "That is a token contract, not a wallet. Use the recipient's wallet address." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${token.symbol}.` :
    isSol && recipient === solanaOwner ? "That is your own address." :
    target?.problem ? target.problem :
    noGas ? `You need a little ${isSol ? "SOL on Solana" : `${getChain(token.chainId).nativeCurrency.symbol} on ${getChain(token.chainId).name}`} for the network fee.` :
    left !== undefined && left < BigInt(0) ? "Leave a little SOL for the network fee." :
    left !== undefined && left > BigInt(0) && left < minimum ? `Keep at least ${exact(minimum, 9)} SOL, or tap Max.` :
    isNativeSol && target?.isNew && units && units < minimum ? `A new wallet needs at least ${exact(minimum, 9)} SOL.` :
    undefined;
  const canSend = Boolean(units && validRecipient && !problem && balance !== undefined && (!isSol || target) && !busy);

  async function setMax() {
    if (!token || !balance) return;
    setPicked(token);
    if (isNativeSol) {
      // Keeps enough behind for the account and one more fee.
      const keep = minimum + SOL_FEE * BigInt(2);
      if (balance <= keep) return setStatus({ text: "Balance is too small to cover the network fee.", error: true });
      return setAmount(exact(balance - keep, token.decimals));
    }
    if (isSol || token.address !== EVM_NATIVE) return setAmount(exact(balance, token.decimals));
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
    if (!canSend || !units) return;
    setBusy(true);
    setPicked(token);
    setStatus({ text: "Confirm in the wallet window…" });
    let url: string | undefined;
    try {
      if (isSol) {
        const transaction = await buildSolanaTransfer({ from: solanaOwner, to: recipient, mint: token.address, units, decimals: token.decimals });
        const signature = signatureText(await sendSolana(transaction, solanaOwner));
        url = solanaTx(signature);
        setStatus({ text: "Sent. Waiting for confirmation…", url });
        if (!(await confirmSolana(signature))) throw new Error("The transaction failed on the network.");
        setStatus({ text: "Confirmed.", url });
        setAmount("");
        return;
      }
      if (!isAddress(recipient)) return;
      const request = token.address === EVM_NATIVE
        ? { chainId: token.chainId, to: recipient, value: units }
        : { chainId: token.chainId, to: token.address as `0x${string}`, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [recipient, units] }) };
      const { hash } = await sendTransaction(request, { address: owner });
      url = explorerTx(token.chainId, hash);
      setStatus({ text: "Sent. Waiting for confirmation…", url });
      const receipt = await publicClient(token.chainId).waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transaction failed on the network.");
      setStatus({ text: "Confirmed.", url });
      setAmount("");
    } catch (error) {
      // The money may have moved, so never suggest simply retrying.
      setStatus(url
        ? { text: `Submitted, but not confirmed here. Check the explorer before sending again. ${errorMessage(error)}`, url, error: true }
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
        <input id="send-to" className="text-input" placeholder={isSol ? "Solana address" : "0x…"} autoComplete="off" spellCheck={false} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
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
      {target?.isNew && !isNativeSol && !target.problem && <p className="note">The recipient has no {token.symbol} account yet. Creating it costs {exact(target.cost, 9)} SOL, paid by you.</p>}
      {noGas && <GasHelp key={token.chainId} symbol={isSol ? "SOL" : getChain(token.chainId).nativeCurrency.symbol}
        network={networkName(token.chainId)} address={isSol ? solanaOwner : owner} />}
      <button type="button" className="primary-button" disabled={!canSend} onClick={send}>{busy ? <Spinner label="Sending" /> : `Send ${token.symbol}`}</button>
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.url && <a href={status.url} target="_blank" rel="noreferrer">View</a>}</p>}
      <p className="note">Transfers cannot be reversed. Check the address and network.</p>
    </Sheet>
  );
}