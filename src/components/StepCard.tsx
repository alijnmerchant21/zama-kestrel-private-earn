"use client";

import type { ReactNode } from "react";
import type { RecordedStep } from "@/lib/run";
import type { StepInfo } from "@/lib/steps";

export const EXPLORER = "https://sepolia.etherscan.io";

const short = (v: string, n = 6) => (v.length > 2 * n + 2 ? `${v.slice(0, n + 2)}…${v.slice(-n)}` : v);

export function TxLink({ hash }: { hash: string }) {
  return (
    <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer" className="mono">
      {short(hash, 8)} ↗
    </a>
  );
}

export function AddrLink({ address }: { address: string }) {
  return (
    <a href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer" className="mono">
      {short(address, 4)}
    </a>
  );
}

type Status = "done" | "active" | "waiting" | "todo";

export function StepCard({
  index,
  info,
  record,
  status,
  engineerView,
  children,
}: {
  index: number;
  info: StepInfo;
  record?: RecordedStep;
  status: Status;
  engineerView: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={`step step-${status}`}>
      <header className="step-head">
        <span className="step-num">{status === "done" ? "✓" : index}</span>
        <div>
          <h3>
            {info.title} {info.testnetOnly && <span className="tag">testnet only</span>}
          </h3>
          <p className="plain">{info.plain}</p>
        </div>
      </header>

      <dl className="facts">
        <dt>Who sends it</dt>
        <dd>
          {record && record.sender !== "none" ? (
            <>
              <AddrLink address={record.sender} />{" "}
              <span className={`role role-${record.senderRole}`}>
                {record.senderRole === "you" ? "you" : "keeper / someone else"}
              </span>
            </>
          ) : (
            info.sender
          )}
        </dd>
        <dt>What is public</dt>
        <dd>{info.visibility}</dd>
        <dt>Who can decrypt</dt>
        <dd>{info.decrypt}</dd>
        {record?.txHash && (
          <>
            <dt>Transaction</dt>
            <dd>
              <TxLink hash={record.txHash} />
              {record.blockNumber && <span className="muted"> · block {record.blockNumber}</span>}
              <span className="muted"> · {new Date(record.timestamp).toLocaleString()}</span>
            </dd>
          </>
        )}
        {record?.note && (
          <>
            <dt>Note</dt>
            <dd>{record.note}</dd>
          </>
        )}
      </dl>

      {record?.values.map((v) => (
        <div className="cipher" key={v.handle + v.name}>
          <div className="cipher-head">
            <span className="lock">🔒</span> {v.name}
            {v.cleartext !== undefined && <span className="clear">= {v.cleartext}</span>}
          </div>
          <div className="muted small">
            handle <span className="mono">{short(v.handle, 10)}</span> on <AddrLink address={v.contract} />
          </div>
          <table className="acl">
            <thead>
              <tr>
                <th>ACL, read live from chain</th>
                <th>may use / decrypt</th>
              </tr>
            </thead>
            <tbody>
              {v.acl.map((row) => (
                <tr key={row.address}>
                  <td>
                    {row.label} <AddrLink address={row.address} />
                  </td>
                  <td className={row.allowed ? "yes" : "no"}>{row.allowed ? "yes" : "no"}</td>
                </tr>
              ))}
              <tr>
                <td>Anyone (public decryption)</td>
                <td className={v.publiclyDecryptable ? "yes" : "no"}>
                  {v.publiclyDecryptable ? "yes" : "no"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}

      {engineerView && <p className="engineer">{info.engineer}</p>}
      {children && <div className="step-actions">{children}</div>}
    </section>
  );
}
