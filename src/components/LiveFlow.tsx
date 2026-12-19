"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useZamaSDK } from "@zama-fhe/react-sdk";
import { createVaultClient, type Batch, type BatchRef } from "@zama-fhe/sdk/vaults";
import {
  createPublicClient,
  createWalletClient,
  custom,
  decodeFunctionData,
  formatUnits,
  getAddress,
  http,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { SEPOLIA_RPC_URL, sepolia } from "@/lib/config";
import { getEthereumProvider } from "@/lib/ethereum";
import {
  CSHARE,
  CUSDC,
  DEPOSIT_BATCHER,
  MOCK_USDC,
  REDEEM_BATCHER,
  USDC_DECIMALS,
  VAULT,
  aclParties,
  batcherAbi,
  mockUsdcAbi,
  wrapperAbi,
} from "@/lib/contracts";
import { snapshotValue, ZERO_HANDLE } from "@/lib/acl";
import {
  clearRun,
  downloadRun,
  loadRun,
  saveRun,
  withStep,
  type EncryptedValueRecord,
  type RecordedStep,
  type RunLog,
  type StepId,
} from "@/lib/run";
import { STEPS } from "@/lib/steps";
import { StepCard } from "./StepCard";

export const SDK_VERSION = "@zama-fhe/sdk 3.9.2";

const publicClient = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC_URL) });

const fmt = (v: bigint) => formatUnits(v, USDC_DECIMALS);

function newRun(account: Address, amount: bigint): RunLog {
  return {
    version: 1,
    app: "kestrel-private-earn",
    chainId: 11155111,
    sdkVersion: SDK_VERSION,
    account,
    amount: amount.toString(),
    addresses: {
      mockUsdc: MOCK_USDC,
      cUsdc: CUSDC,
      depositBatcher: DEPOSIT_BATCHER,
      redeemBatcher: REDEEM_BATCHER,
      cShare: CSHARE,
    },
    steps: [],
  };
}

export function LiveFlow({
  account,
  engineerView,
}: {
  account: Address;
  engineerView: boolean;
}) {
  const sdk = useZamaSDK();
  const vaults = useMemo(() => createVaultClient(sdk), [sdk]);
  const [run, setRun] = useState<RunLog | null>(null);
  const [amountText, setAmountText] = useState("10");
  const [busy, setBusy] = useState<StepId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const stored = loadRun();
    setRun(stored && getAddress(stored.account) === account ? stored : null);
  }, [account]);

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const amount = run ? BigInt(run.amount) : parseUnits(amountText || "0", USDC_DECIMALS);
  const done = (id: StepId) => run?.steps.some((s) => s.id === id) ?? false;
  const recordOf = (id: StepId) => run?.steps.find((s) => s.id === id);
  const parties = useMemo(() => aclParties(account), [account]);

  const commit = useCallback((next: RunLog) => {
    saveRun(next);
    setRun(next);
  }, []);

  const refreshUsdc = useCallback(async () => {
    setUsdcBalance(
      await publicClient.readContract({
        address: MOCK_USDC,
        abi: mockUsdcAbi,
        functionName: "balanceOf",
        args: [account],
      }),
    );
  }, [account]);

  useEffect(() => {
    refreshUsdc().catch(() => {});
  }, [refreshUsdc, run]);

  const txStep = async (
    id: StepId,
    hash: Hex,
    values: EncryptedValueRecord[] = [],
    note?: string,
  ): Promise<RecordedStep> => {
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    const tx = await publicClient.getTransaction({ hash });
    const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
    const sender = getAddress(tx.from);
    return {
      id,
      sender,
      senderRole: sender === account ? "you" : "keeper",
      txHash: hash,
      blockNumber: receipt.blockNumber.toString(),
      timestamp: Number(block.timestamp) * 1000,
      note,
      values,
    };
  };

  const act = async (id: StepId, fn: (current: RunLog) => Promise<RunLog>) => {
    setBusy(id);
    setError(null);
    try {
      commit(await fn(run ?? newRun(account, amount)));
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setBusy(null);
    }
  };

  const balanceValue = async (name: string, token: Address) => {
    const handle = await publicClient.readContract({
      address: token,
      abi: wrapperAbi,
      functionName: "confidentialBalanceOf",
      args: [account],
    });
    return snapshotValue(publicClient, name, handle, token, parties);
  };

  // ── Step actions ──────────────────────────────────────────────────────────────

  const mint = () =>
    act("mint", async (current) => {
      const ethereum = getEthereumProvider();
      if (!ethereum) throw new Error("No wallet found");
      const wallet = createWalletClient({ account, chain: sepolia, transport: custom(ethereum) });
      const hash = await wallet.writeContract({
        address: MOCK_USDC,
        abi: mockUsdcAbi,
        functionName: "mint",
        args: [account, amount],
      });
      return withStep(current, await txStep("mint", hash, [], `Minted ${fmt(amount)} test USDC.`));
    });

  const approve = () =>
    act("approve", async (current) => {
      const { txHash } = await sdk.createWrappedToken(CUSDC).approveUnderlying(amount);
      return withStep(current, await txStep("approve", txHash, [], `Allowance: ${fmt(amount)} USDC to cUSDC.`));
    });

  const wrap = () =>
    act("wrap", async (current) => {
      const { txHash } = await sdk.createWrappedToken(CUSDC).wrap(amount);
      const value = await balanceValue("Your cUSDC balance", CUSDC);
      return withStep(
        current,
        await txStep("wrap", txHash, [value], `Wrapped ${fmt(amount)} USDC into cUSDC (public amount).`),
      );
    });

  const join = () =>
    act("join", async (current) => {
      let joinHash: Hex | undefined;
      const outcome = await vaults.deposit(VAULT, { amount }, { onJoinSubmitted: (h) => (joinHash = h) });
      const ref = outcome.batches[0];
      const hash = joinHash ?? outcome.txHashes[outcome.txHashes.length - 1];
      const depositHandle = await publicClient.readContract({
        address: DEPOSIT_BATCHER,
        abi: batcherAbi,
        functionName: "deposits",
        args: [ref.batchId, account],
      });
      const value = await snapshotValue(
        publicClient,
        `Your deposit in batch ${ref.batchId}`,
        depositHandle,
        DEPOSIT_BATCHER,
        parties,
      );
      const read = await vaults.readBatch(ref, account);
      setBatch(read);
      return withStep(
        { ...current, batchId: ref.batchId.toString(), dispatchableAt: read.dispatchableAt.toString() },
        await txStep("join", hash, [value], `Joined batch ${ref.batchId}. Amount encrypted in the browser.`),
      );
    });

  const batchRef: BatchRef | null = run?.batchId
    ? { chainId: 11155111, batcher: DEPOSIT_BATCHER, batchId: BigInt(run.batchId) }
    : null;

  // Pick up dispatch, finalize and claim, whoever sent them (the keeper usually does).
  const syncBatch = useCallback(async () => {
    if (!run || !batchRef) return;
    const read = await vaults.readBatch(batchRef, account);
    setBatch(read);
    const joinBlock = BigInt(run.steps.find((s) => s.id === "join")?.blockNumber ?? "0");
    let next = run;

    if (read.state !== "pending" && !next.steps.some((s) => s.id === "dispatch")) {
      const [log] = await publicClient.getContractEvents({
        address: DEPOSIT_BATCHER,
        abi: batcherAbi,
        eventName: "BatchDispatched",
        args: { batchId: batchRef.batchId },
        fromBlock: joinBlock,
      });
      if (log) {
        const requestId = await publicClient.readContract({
          address: DEPOSIT_BATCHER,
          abi: batcherAbi,
          functionName: "unwrapRequestId",
          args: [batchRef.batchId],
        });
        const values: EncryptedValueRecord[] = [];
        if (requestId !== ZERO_HANDLE) {
          const totalHandle = await publicClient.readContract({
            address: CUSDC,
            abi: wrapperAbi,
            functionName: "unwrapAmount",
            args: [requestId],
          });
          if (totalHandle !== ZERO_HANDLE) {
            values.push(
              await snapshotValue(publicClient, `Batch ${batchRef.batchId} total (all depositors)`, totalHandle, CUSDC, parties),
            );
          }
        }
        next = withStep(next, await txStep("dispatch", log.transactionHash, values));
      }
    }

    if (read.state === "finalized" && !next.steps.some((s) => s.id === "finalize")) {
      const [log] = await publicClient.getContractEvents({
        address: DEPOSIT_BATCHER,
        abi: batcherAbi,
        eventName: "BatchFinalized",
        args: { batchId: batchRef.batchId },
        fromBlock: joinBlock,
      });
      if (log) {
        const tx = await publicClient.getTransaction({ hash: log.transactionHash });
        let total = "";
        try {
          const { args } = decodeFunctionData({ abi: batcherAbi, data: tx.input });
          total = ` Public batch total: ${fmt(args[1] as bigint)} USDC.`;
        } catch {}
        const rate = read.exchangeRate;
        next = withStep(
          next,
          await txStep(
            "finalize",
            log.transactionHash,
            [],
            `Exchange rate frozen at ${formatUnits(rate.rate, rate.decimals)} shares per cUSDC.${total}`,
          ),
        );
      }
    }

    if (read.state === "finalized" && !next.steps.some((s) => s.id === "claim")) {
      const [log] = await publicClient.getContractEvents({
        address: DEPOSIT_BATCHER,
        abi: batcherAbi,
        eventName: "Claimed",
        args: { batchId: batchRef.batchId, account },
        fromBlock: joinBlock,
      });
      if (log) {
        const claimed = await snapshotValue(
          publicClient,
          "Shares you received",
          log.args.amount as Hex,
          CSHARE,
          parties,
        );
        const balance = await balanceValue("Your cShare balance", CSHARE);
        next = withStep(next, await txStep("claim", log.transactionHash, [claimed, balance]));
      }
    }
    if (next !== run) commit(next);
  }, [run, batchRef?.batchId, account, vaults, commit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!run?.batchId || done("reveal")) return;
    syncBatch().catch((e) => console.warn("sync", e));
    const t = setInterval(() => syncBatch().catch((e) => console.warn("sync", e)), 20_000);
    return () => clearInterval(t);
  }, [run?.batchId, run?.steps.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const dispatchSelf = () =>
    act("dispatch", async (current) => {
      await vaults.dispatch({ chainId: 11155111, batcher: DEPOSIT_BATCHER });
      await syncBatch();
      return loadRun() ?? current;
    });

  const finalizeSelf = () =>
    act("finalize", async (current) => {
      await vaults.finalize(batchRef!);
      await syncBatch();
      return loadRun() ?? current;
    });

  const claimSelf = () =>
    act("claim", async (current) => {
      await vaults.claim(batchRef!, account);
      await syncBatch();
      return loadRun() ?? current;
    });

  const reveal = () =>
    act("reveal", async (current) => {
      const deposit = recordOf("join")!.values[0];
      const shares = await balanceValue("Your cShare balance", CSHARE);
      const cusdc = await balanceValue("Your cUSDC balance", CUSDC);
      const targets = [deposit, shares, cusdc].filter((v) => v.handle !== ZERO_HANDLE);
      const clear = await sdk.decryption.decryptValues(
        targets.map((v) => ({ encryptedValue: v.handle, contractAddress: v.contract })),
      );
      const values = targets.map((v) => ({
        ...v,
        cleartext: `${fmt(BigInt(String(clear[v.handle] ?? 0)))} ${v.contract === CSHARE ? "cShare" : "cUSDC"}`,
      }));
      return withStep(current, {
        id: "reveal",
        sender: "none",
        senderRole: "none",
        timestamp: Date.now(),
        note: "Decrypted in this browser after one EIP-712 signature. No transaction.",
        values,
      });
    });

  // ── Render ────────────────────────────────────────────────────────────────────

  const order: StepId[] = ["mint", "approve", "wrap", "join", "dispatch", "finalize", "claim", "reveal"];
  const firstOpen = order.find((id) => !done(id));
  const statusOf = (id: StepId) =>
    done(id) ? "done" : id === firstOpen ? (["dispatch", "finalize", "claim"].includes(id) ? "waiting" : "active") : "todo";

  const secondsLeft = batch ? Number(batch.dispatchableAt) - now : null;

  const actions: Partial<Record<StepId, React.ReactNode>> = {
    mint: <button onClick={mint} disabled={!!busy}>{busy === "mint" ? "Minting…" : `Mint ${fmt(amount)} test USDC`}</button>,
    approve: <button onClick={approve} disabled={!!busy}>{busy === "approve" ? "Approving…" : "Approve"}</button>,
    wrap: <button onClick={wrap} disabled={!!busy}>{busy === "wrap" ? "Wrapping…" : `Make ${fmt(amount)} USDC private`}</button>,
    join: (
      <button onClick={join} disabled={!!busy}>
        {busy === "join" ? "Encrypting and depositing…" : `Deposit ${fmt(amount)} cUSDC privately`}
      </button>
    ),
    dispatch: (
      <>
        <span className="muted">
          Batch {run?.batchId} is {batch?.state ?? "…"}.{" "}
          {secondsLeft !== null && secondsLeft > 0
            ? `Closable in ${Math.floor(secondsLeft / 60)}m ${secondsLeft % 60}s. The keeper usually closes it soon after.`
            : "Ready to close. Waiting for the keeper, or close it yourself."}
        </span>
        {batch?.actions.includes("dispatch") && (
          <button className="secondary" onClick={dispatchSelf} disabled={!!busy}>
            {busy === "dispatch" ? "Closing…" : "Close the batch myself"}
          </button>
        )}
      </>
    ),
    finalize: (
      <>
        <span className="muted">Waiting for the public decryption of the batch total and settlement.</span>
        {batch?.actions.includes("finalize") && (
          <button className="secondary" onClick={finalizeSelf} disabled={!!busy}>
            {busy === "finalize" ? "Settling…" : "Settle it myself"}
          </button>
        )}
      </>
    ),
    claim: (
      <>
        <span className="muted">Settled. Waiting for the keeper to deliver your shares.</span>
        {batch?.actions.includes("claim") && (
          <button className="secondary" onClick={claimSelf} disabled={!!busy}>
            {busy === "claim" ? "Claiming…" : "Claim myself"}
          </button>
        )}
      </>
    ),
    reveal: <button onClick={reveal} disabled={!!busy}>{busy === "reveal" ? "Waiting for signature…" : "Show my private balances"}</button>,
  };

  return (
    <div>
      <div className="panel balances">
        <div>
          <div className="muted small">Public USDC</div>
          <div className="big">{usdcBalance === null ? "…" : fmt(usdcBalance)}</div>
        </div>
        <div>
          <div className="muted small">Deposit amount</div>
          {run ? (
            <div className="big">{fmt(amount)} USDC</div>
          ) : (
            <input value={amountText} onChange={(e) => setAmountText(e.target.value)} inputMode="decimal" />
          )}
        </div>
        <div className="run-tools">
          {run && (
            <button className="secondary" onClick={() => downloadRun(run)}>
              Export run.json
            </button>
          )}
          {run && (
            <button
              className="ghost"
              onClick={() => {
                if (confirm("Start a new run? The recorded run in this browser will be cleared.")) {
                  clearRun();
                  setRun(null);
                  setBatch(null);
                }
              }}
            >
              New run
            </button>
          )}
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {STEPS.map((info, i) => (
        <StepCard
          key={info.id}
          index={i + 1}
          info={info}
          record={recordOf(info.id)}
          status={statusOf(info.id)}
          engineerView={engineerView}
        >
          {statusOf(info.id) !== "done" && statusOf(info.id) !== "todo" ? actions[info.id] : null}
        </StepCard>
      ))}
    </div>
  );
}
