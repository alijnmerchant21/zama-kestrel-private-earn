# Approach

<!-- DRAFT: rewrite in your own words before submitting. Fill in the time notes from your run. -->

## Where the time went

- Reading the SDK repo at tag `v3.9.2` and the vault docs: TODO
- Building the app: TODO
- Waiting for the batch (Sepolia minimum age is 58 minutes): TODO
- Recording and the video: TODO

## 1. Product feedback: the docs never say who can decrypt what

The brief asks to explain who is granted access to each encrypted value and by what. The vault docs do not say. The confidentiality page lists what is encrypted and what is public, but not one ACL grant: not on the deposit handle, the batch total, or the claimed shares. The batcher source is not shown on the explorer either, and the reference section links to an internal documentation repository.

So I read the ACL contract myself. For each handle, the app calls `persistAllowed(handle, party)` for me, cUSDC, the batcher and cShare, and `isAllowedForDecryption(handle)` for public decryption, and shows the result. That is the only claim in the app an engineer cannot argue with, and it is also how I found out what the grants actually are.

What I would change: add one table to the Confidential Vaults docs, one row per encrypted value (balance, deposit position, batch total, claimed shares), with the contract that holds it, the accounts in its ACL, and who can decrypt it and how. Partners will ask this in the first meeting. Smaller: the Sepolia quickstart gives the deposit batcher but no redeem batcher, while `defineVault` requires both.

## 2. AI assistance

I used Claude to read the SDK repository (the vault client, its types and the `react-viem` example), to scaffold the Next.js app from that example, and to draft the step explanations, which I then checked against the SDK source and the on-chain ACL.

One thing it got wrong: it called `sdk.decryption.decryptValues(inputs, account)`, passing the account as a second argument. It had read the internal `DecryptionService`, which takes a signer address, instead of the public `Decryption` facade the app uses, where the second argument is relayer options and the signer is implied. The type checker caught it. Lesson: read the published `.d.ts` of the version you install, not the source tree.
