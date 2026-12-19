# Kestrel Wallet · Private Earn

**Hosted app:** https://zama-kestrel-private-earn.netlify.app (opens in demo mode, no wallet needed)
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
git clone https://github.com/alijnmerchant21/zama-kestrel-private-earn.git
cd zama-kestrel-private-earn
cp .env.example .env.local   # every value is optional on Sepolia
npm install
npm run dev                  # http://localhost:3000
```

Open **Live on Sepolia**, connect, and go through the steps. The app records each step (transaction, sender, encrypted handles, ACL) in the browser. **Export run.json** saves the run; put it in `public/run.json` and the **Demo replay** tab replays it without a wallet.

Deploy: push to GitHub and import the repo in Netlify (or Vercel). No env vars are required. The relayer calls go through the app's own `/api/relayer` route.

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

Account: [`0xB9C9bA6df77b20011AC0E1889A3b0CCeC606FF1b`](https://sepolia.etherscan.io/address/0xB9C9bA6df77b20011AC0E1889A3b0CCeC606FF1b) · Batch: 2397 on the deposit batcher

| Step | Sent by | Transaction |
| --- | --- | --- |
| Mint test USDC | me | [`0x5f0ce28b…3903d9`](https://sepolia.etherscan.io/tx/0x5f0ce28b81dfff6ff9e4bfb0efb48beb20526603ff34382b8ff3575d0b3903d9) |
| Approve cUSDC | me | [`0x91e2d23a…578f1d`](https://sepolia.etherscan.io/tx/0x91e2d23a97df66249e17fe725a57d09f7b6be8cb498c301a50b0d3d73f578f1d) |
| Wrap USDC into cUSDC | me | [`0x8888e927…ed671a`](https://sepolia.etherscan.io/tx/0x8888e9271006722e9f16b02320222479a46e83def83360b1a515c4d0f4ed671a) |
| Join deposit batch (encrypted) | me | [`0xcd0a1ce4…8af29d`](https://sepolia.etherscan.io/tx/0xcd0a1ce473537a1d20d9d51e7f989b5af9cf2969547044a2d49edb0aa18af29d) |
| Dispatch batch | another account (keeper) [`0xA90b…78B7`](https://sepolia.etherscan.io/address/0xA90b53dD02b09eb978764AC136A6C59326BF78B7) | [`0x01afa4ef…6234dc`](https://sepolia.etherscan.io/tx/0x01afa4ef91c044ea189bb25e594621ca8e56978f18dc198afeb56596c86234dc) |
| Finalize batch (public decryption of the total) | another account (keeper) [`0x974b…f828`](https://sepolia.etherscan.io/address/0x974b27af6914F9A5976c777d840ff5F406F3f828) | [`0x6480ad39…3676d8`](https://sepolia.etherscan.io/tx/0x6480ad3942a8f1507760d49cbc7996d1756feb5810140c5eb3cb88b1a03676d8) |
| Claim cShare | me | [`0x6367bad0…9378cc`](https://sepolia.etherscan.io/tx/0x6367bad02e7aec5e5d666aefcae2a4c06ae8d10e2a2f1d0f6c91ffb8909378cc) |
| Decrypt my values | no transaction | EIP-712 signature only |

Deposit: 10 USDC. Exchange rate frozen at 1 cShare per cUSDC. Decrypted results: deposit 10 cUSDC, cShare balance 10, cUSDC balance 0. The access-control rows for each value are in `public/run.json` and in the app.

See `APPROACH.md` for product feedback and how I used AI.
