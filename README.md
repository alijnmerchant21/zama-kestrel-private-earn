# Kestrel Wallet · Private Earn

**Hosted app:** TODO_VERCEL_URL (opens in demo mode, no wallet needed)
**Video (session walkthrough):** TODO_VIDEO_URL

A working Sepolia app that takes a wallet user through one deposit into a Zama confidential vault, end to end: make USDC private, deposit an encrypted amount into a batch, wait for the batch, receive encrypted vault shares, and decrypt your own numbers.

## The partner: a self-custody wallet

I picked a wallet, **Kestrel Wallet** (fictional), because a wallet is where the user meets every step directly. An exchange or custodian hides the batch behind its own ledger. A wallet cannot, so it is the hardest and most honest place to show how confidential vaults feel.

What I adapted for a wallet, and why:

| Adaptation | Why |
| --- | --- |
| One screen, "Earn", with one step per wallet prompt | Wallet users approve each transaction themselves. They should know what each prompt does before they sign it. |
| A plain line and a "what is public / who can decrypt" block on every step | Wallet users are told "private". They deserve to see exactly what stays private (amounts) and what does not (addresses, timing, the batch total, the wrap amount). |
| The wait is shown as a batch countdown, not a spinner | A deposit does not settle in its transaction. It settles when the batch is dispatched (58 min on Sepolia, about a day on mainnet). A wallet must set that expectation or users think the deposit failed. |
| Keeper first, "do it myself" as a fallback | Zama's keeper dispatches, settles and claims. Every step is permissionless, so the wallet offers the button only when the keeper is late. Self-custody means the user is never stuck. |
| Balances decrypted locally after one signature | The wallet never sees the user's amounts. The user signs an EIP-712 permit once and the browser decrypts. |
| Vault joined on its own, not through the router | Kestrel offers one vault. With one vault, the router's decoy legs hide nothing, so the direct join is simpler. With several vaults I would join through a vault group. |
| An ACL table per encrypted value, read live from the chain | Engineers can check every access claim against `persistAllowed` and `isAllowedForDecryption` on the FHEVM ACL contract, not against my description. |
| "Engineer view" toggle | One screen serves both audiences in the session: plain text for product and business, calls and contracts for engineers. |

## Run it

Needs Node.js 22+, a browser wallet (MetaMask or Rabby) on Sepolia, and about 0.02 Sepolia ETH.

```bash
git clone TODO_REPO_URL
cd kestrel-private-earn
cp .env.example .env.local   # every value is optional on Sepolia
npm install
npm run dev                  # http://localhost:3000
```

Open **Live on Sepolia**, connect, and go through the steps. The app records each step (transaction, sender, encrypted handles, ACL) in the browser. **Export run.json** saves the run; put it in `public/run.json` and the **Demo replay** tab replays it without a wallet.

Deploy: push to GitHub and import the repo in Vercel. No env vars are required. The relayer calls go through the app's own `/api/relayer` route.

### How it is built

- `src/components/LiveFlow.tsx`: the live flow. Shield with `sdk.createWrappedToken(cUSDC).approveUnderlying` and `.wrap`, deposit with `createVaultClient(sdk).deposit`, follow the batch with `readBatch`, fallbacks with `dispatch`, `finalize`, `claim`, and decrypt with `sdk.decryption.decryptValues`.
- `src/lib/acl.ts`: reads the ACL contract for each handle.
- `src/lib/steps.ts`: the explanation of each step (who sends it, what is public, who can decrypt).
- `src/components/DemoReplay.tsx`: replays `public/run.json`.
- `src/app/api/relayer/[...path]/route.ts`: same-origin proxy to the Zama testnet relayer, from the SDK's example.

## Versions and addresses

- SDK: `@zama-fhe/sdk` and `@zama-fhe/react-sdk` **3.9.2** (npm `latest`, release tag `v3.9.2`)
- Chain: Sepolia (11155111). Vault: `steakhouse-usdc-high-yield` (Sepolia staging)

| Contract | Address |
| --- | --- |
| Mock USDC | `0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF` |
| cUSDC (ERC-7984 wrapper) | `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639` |
| Deposit batcher | `0x5964855395836727Cf62E32d534B54Ccd855eB03` |
| cShare (vault share wrapper) | `0x9A4Ae4951A756B4742ba3a330911af6c1502eA70` |
| FHEVM ACL | `0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D` |

## Transactions from my run

Account: TODO_ACCOUNT · Batch: TODO_BATCH_ID

| Step | Sent by | Transaction |
| --- | --- | --- |
| Mint test USDC | me | TODO |
| Approve cUSDC | me | TODO |
| Wrap USDC into cUSDC | me | TODO |
| Join deposit batch (encrypted) | me | TODO |
| Dispatch batch | TODO | TODO |
| Finalize batch (public decryption of the total) | TODO | TODO |
| Claim cShare | TODO | TODO |
| Decrypt my values | no transaction | EIP-712 signature only |

See `APPROACH.md` for product feedback and how I used AI.
