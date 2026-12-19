"use client";

import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import type { RunLog } from "@/lib/run";
import { STEPS } from "@/lib/steps";
import { AddrLink, StepCard } from "./StepCard";

/**
 * Replays a recorded Sepolia run (public/run.json) step by step, with no wallet.
 * Every transaction, handle and ACL row comes from the recording, never from mock data.
 */
export function DemoReplay({ engineerView }: { engineerView: boolean }) {
  const [run, setRun] = useState<RunLog | null>(null);
  const [missing, setMissing] = useState(false);
  const [shown, setShown] = useState(1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    fetch("/run.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: RunLog) => setRun(data))
      .catch(() => setMissing(true));
  }, []);

  const steps = run ? STEPS.filter((s) => run.steps.some((r) => r.id === s.id)) : [];

  useEffect(() => {
    if (!playing) return;
    if (shown >= steps.length) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setShown((n) => n + 1), 3500);
    return () => clearTimeout(t);
  }, [playing, shown, steps.length]);

  if (missing) {
    return <div className="panel">No recorded run yet. Do a live run, export run.json and put it in /public.</div>;
  }
  if (!run) return <div className="panel">Loading the recorded run…</div>;

  const join = run.steps.find((s) => s.id === "join");
  const dispatch = run.steps.find((s) => s.id === "dispatch");
  const waited = join && dispatch ? Math.round((dispatch.timestamp - join.timestamp) / 60000) : null;

  return (
    <div>
      <div className="panel replay-head">
        <div>
          <div className="muted small">Replaying a real Sepolia run</div>
          <div>
            Account <AddrLink address={run.account} /> deposited{" "}
            <b>{formatUnits(BigInt(run.amount), 6)} USDC</b> into batch {run.batchId}
            {waited !== null && <> and waited {waited} minutes for the batch to close</>}.
          </div>
          <div className="muted small">{run.sdkVersion}</div>
        </div>
        <div className="replay-controls">
          <button className="secondary" onClick={() => setShown((n) => Math.max(1, n - 1))} disabled={shown <= 1}>
            ← Back
          </button>
          <button onClick={() => setShown((n) => Math.min(steps.length, n + 1))} disabled={shown >= steps.length}>
            Next step →
          </button>
          <button className="ghost" onClick={() => { setShown(1); setPlaying(true); }}>
            ▶ Play all
          </button>
        </div>
      </div>

      {steps.slice(0, shown).map((info, i) => {
        const record = run.steps.find((r) => r.id === info.id);
        return (
          <StepCard
            key={info.id}
            index={STEPS.indexOf(info) + 1}
            info={info}
            record={record}
            status={i === shown - 1 ? "active" : "done"}
            engineerView={engineerView}
          >
            {info.id === "join" && waited !== null && i === shown - 1 && (
              <span className="muted">Next: the batch stays open for its minimum age. In this run that took {waited} minutes.</span>
            )}
          </StepCard>
        );
      })}
    </div>
  );
}
