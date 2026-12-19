"use client";

import { useEffect, useState } from "react";
import { getAddress, type Address } from "viem";
import { getEthereumProvider } from "@/lib/ethereum";
import { SEPOLIA_CHAIN_ID_HEX, sepolia } from "@/lib/config";
import { LiveFlow } from "@/components/LiveFlow";
import { DemoReplay } from "@/components/DemoReplay";

type Mode = "demo" | "live";

export default function Page() {
  const [mode, setMode] = useState<Mode>("demo");
  const [engineerView, setEngineerView] = useState(false);
  const [account, setAccount] = useState<Address | null>(null);
  const [chainOk, setChainOk] = useState(false);
  const [hasWallet, setHasWallet] = useState(false);

  useEffect(() => {
    const eth = getEthereumProvider();
    setHasWallet(Boolean(eth));
    if (!eth) return;
    const sync = async () => {
      const accounts = (await eth.request({ method: "eth_accounts" })) as string[];
      setAccount(accounts[0] ? getAddress(accounts[0]) : null);
      const chain = (await eth.request({ method: "eth_chainId" })) as string;
      setChainOk(chain.toLowerCase() === SEPOLIA_CHAIN_ID_HEX);
    };
    sync();
    eth.on("accountsChanged", sync);
    eth.on("chainChanged", sync);
    return () => {
      eth.removeListener("accountsChanged", sync);
      eth.removeListener("chainChanged", sync);
    };
  }, []);

  const connect = async () => {
    const eth = getEthereumProvider();
    if (!eth) return;
    const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
    setAccount(accounts[0] ? getAddress(accounts[0]) : null);
  };

  const switchChain = async () => {
    const eth = getEthereumProvider();
    if (!eth) return;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }] });
    } catch {
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: SEPOLIA_CHAIN_ID_HEX,
            chainName: sepolia.name,
            nativeCurrency: sepolia.nativeCurrency,
            rpcUrls: sepolia.rpcUrls.default.http,
          },
        ],
      });
    }
  };

  return (
    <main>
      <header className="top">
        <div className="brand">
          <span className="logo">K</span>
          <div>
            <div className="brand-name">Kestrel Wallet</div>
            <div className="muted small">Private Earn · powered by Zama confidential vaults · Sepolia</div>
          </div>
        </div>
        <div className="top-right">
          <label className="toggle">
            <input type="checkbox" checked={engineerView} onChange={(e) => setEngineerView(e.target.checked)} />
            Engineer view
          </label>
        </div>
      </header>

      <section className="hero panel">
        <h1>Earn on your USDC. Keep the amount to yourself.</h1>
        <p>
          Kestrel puts your USDC into a yield vault through Zama confidential vaults. Your deposit is encrypted
          in your browser and pooled with everyone else&apos;s in a batch. The chain only ever learns the batch
          total, never what you put in or what you hold.
        </p>
        <div className="modes">
          <button className={mode === "demo" ? "" : "secondary"} onClick={() => setMode("demo")}>
            Demo replay (no wallet)
          </button>
          <button className={mode === "live" ? "" : "secondary"} onClick={() => setMode("live")}>
            Live on Sepolia
          </button>
        </div>
      </section>

      {mode === "demo" && <DemoReplay engineerView={engineerView} />}

      {mode === "live" &&
        (!hasWallet ? (
          <div className="panel">No browser wallet found. Install MetaMask or Rabby, or use the demo replay.</div>
        ) : !account ? (
          <div className="panel">
            <button onClick={connect}>Connect wallet</button>
          </div>
        ) : !chainOk ? (
          <div className="panel">
            <button onClick={switchChain}>Switch to Sepolia</button>
          </div>
        ) : (
          <LiveFlow key={account} account={account} engineerView={engineerView} />
        ))}

      <footer className="muted small">
        Kestrel is a fictional partner. Testnet only: Sepolia vaults pay no real yield. Built with the Zama SDK.
      </footer>
    </main>
  );
}
