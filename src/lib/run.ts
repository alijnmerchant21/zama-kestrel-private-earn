// The run log: every step of a live Sepolia run, as recorded in the browser. The demo mode
// replays an exported copy of it (public/run.json), so the demo shows real transactions.
import type { Address, Hex } from "viem";

export type StepId =
  | "mint"
  | "approve"
  | "wrap"
  | "join"
  | "dispatch"
  | "finalize"
  | "claim"
  | "reveal";

export interface AclRow {
  label: string;
  address: Address;
  allowed: boolean;
}

export interface EncryptedValueRecord {
  /** What the value is, in plain words. */
  name: string;
  handle: Hex;
  /** The contract that holds the value: user decryption is requested against it. */
  contract: Address;
  acl: AclRow[];
  publiclyDecryptable: boolean;
  /** Filled in only after the owner decrypted it (or after a public decryption). */
  cleartext?: string;
}

export interface RecordedStep {
  id: StepId;
  /** Who sent the transaction, or "none" for an off-chain step. */
  sender: Address | "none";
  senderRole: "you" | "keeper" | "none";
  txHash?: Hex;
  blockNumber?: string;
  timestamp: number;
  note?: string;
  values: EncryptedValueRecord[];
}

export interface RunLog {
  version: 1;
  app: "kestrel-private-earn";
  chainId: 11155111;
  sdkVersion: string;
  account: Address;
  amount: string;
  batchId?: string;
  dispatchableAt?: string;
  addresses: Record<string, Address>;
  steps: RecordedStep[];
}

const KEY = "kestrel-run-v1";

export function loadRun(): RunLog | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RunLog) : null;
  } catch {
    return null;
  }
}

export function saveRun(run: RunLog) {
  try {
    localStorage.setItem(KEY, JSON.stringify(run));
  } catch {
    // Storage full or blocked: the run lives until reload, and can still be exported.
  }
}

export function clearRun() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/** Adds a step, replacing an earlier record of the same step. */
export function withStep(run: RunLog, step: RecordedStep): RunLog {
  return { ...run, steps: [...run.steps.filter((s) => s.id !== step.id), step] };
}

export function downloadRun(run: RunLog) {
  const blob = new Blob([JSON.stringify(run, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "run.json";
  a.click();
  URL.revokeObjectURL(url);
}
