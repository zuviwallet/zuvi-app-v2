import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, getTransferCheckedInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { getTransferSolInstruction } from "@solana-program/system";
import {
  address, appendTransactionMessageInstructions, compileTransaction, createNoopSigner, createTransactionMessage,
  getBase58Decoder, getTransactionEncoder, isAddress, isOffCurveAddress, lamports, pipe,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, type Instruction,
} from "@solana/kit";
import { solanaRead } from "./balances";
import { SOL_NATIVE } from "./tokens";

/** Network fee for one signature, in lamports. */
export const SOL_FEE = BigInt(5000);
const SYSTEM_PROGRAM = SOL_NATIVE;

export const isSolanaAddress = (value: string) => isAddress(value);
export const solanaTx = (signature: string) => `https://solscan.io/tx/${signature}`;

const tokenAccount = async (owner: string, mint: string) =>
  (await findAssociatedTokenPda({ owner: address(owner), mint: address(mint), tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0];

const account = async (key: string) =>
  (await solanaRead((rpc) => rpc.getAccountInfo(address(key), { encoding: "base64" }).send())).value;

const rentFor = (bytes: number) => solanaRead((rpc) => rpc.getMinimumBalanceForRentExemption(BigInt(bytes)).send());

/** SOL for fees, and how much of the chosen coin can be sent. */
export async function solanaFunds(owner: string, mint: string) {
  const sol = BigInt((await solanaRead((rpc) => rpc.getBalance(address(owner)).send())).value);
  const minimum = BigInt(await rentFor(0));
  if (mint === SOL_NATIVE) return { sol, minimum, balance: sol };
  const source = await tokenAccount(owner, mint);
  if (!(await account(source))) return { sol, minimum, balance: BigInt(0) };
  const { value } = await solanaRead((rpc) => rpc.getTokenAccountBalance(source).send());
  return { sol, minimum, balance: BigInt(value.amount) };
}

/** Refuses anything that is not a wallet, and says what a new account would cost. */
export async function checkRecipient(to: string, mint: string): Promise<{ problem?: string; isNew: boolean; cost: bigint }> {
  const info = await account(to);
  if (isOffCurveAddress(address(to)) || (info && (info.owner !== SYSTEM_PROGRAM || info.executable)))
    return { problem: "That is not a wallet address. Use the recipient's Solana wallet address.", isNew: false, cost: BigInt(0) };
  if (mint === SOL_NATIVE) return { isNew: !info, cost: BigInt(0) };
  const isNew = !(await account(await tokenAccount(to, mint)));
  return { isNew, cost: isNew ? BigInt(await rentFor(165)) : BigInt(0) };
}

export async function buildSolanaTransfer({ from, to, mint, units, decimals }:
  { from: string; to: string; mint: string; units: bigint; decimals: number }) {
  const signer = createNoopSigner(address(from));
  let instructions: Instruction[];
  if (mint === SOL_NATIVE) {
    instructions = [getTransferSolInstruction({ source: signer, destination: address(to), amount: lamports(units) })];
  } else {
    const source = await tokenAccount(from, mint);
    const destination = await tokenAccount(to, mint);
    instructions = [
      // Does nothing if the recipient already has this account.
      getCreateAssociatedTokenIdempotentInstruction({ payer: signer, ata: destination, owner: address(to), mint: address(mint) }),
      getTransferCheckedInstruction({ source, mint: address(mint), destination, authority: signer, amount: units, decimals }),
    ];
  }
  const { value: blockhash } = await solanaRead((rpc) => rpc.getLatestBlockhash().send());
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  return new Uint8Array(getTransactionEncoder().encode(compileTransaction(message)));
}

export const signatureText = (bytes: Uint8Array) => getBase58Decoder().decode(bytes);

/** Waits up to a minute. Throws if the transaction failed or was not seen. */
export async function confirmSolana(signature: string) {
  for (let i = 0; i < 30; i++) {
    try {
      const { value } = await solanaRead((rpc) => rpc.getSignatureStatuses([signature as Parameters<typeof rpc.getSignatureStatuses>[0][number]]).send());
      const status = value[0];
      if (status?.err) return false;
      if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return true;
    } catch {
      // A failed check says nothing about the transaction, so keep checking.
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("No confirmation yet.");
}
