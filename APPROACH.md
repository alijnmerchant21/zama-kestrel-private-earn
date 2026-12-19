# Approach

## Where the time went

All times are from Saturday, Dec 19 2026 (IST). The on-chain ones come from my recorded run in `public/run.json`.

| Part | Time |
| --- | --- |
| Reading the SDK repo at tag `v3.9.2`, the vault docs and the `react-viem` example | about 25 minutes |
| Building the app (Next.js, vault client, ACL reads, run recorder, demo replay) | about 30 minutes |
| My Sepolia run: mint, approve, wrap, join | 15:13 to 15:16, about 3 minutes |
| Waiting for the batch to close | 15:16 to 15:55, 39 minutes |
| Settle and claim (keeper settled at 15:57, I claimed at 15:58) | about 3 minutes |
| Deploy (GitHub, Netlify), README, this file | about 30 minutes |
| Video script and recording | about 1.5 hours |

The batch closed 39 minutes after I joined, not 58, because the batch was already open when I joined it. The 58 minutes count from when a batch opens, not from your deposit. A partner should show users the batch's own `dispatchableAt`, not a fixed timer.

## 1. Product feedback: the docs never say who can decrypt what

This was the part of the brief I spent the most thought on, and the docs did not help with it. The confidentiality page lists what is encrypted and what is public. It does not list a single ACL grant. Not for the deposit, not for the batch total, not for the claimed shares. The batcher's source is not readable on the explorer, and the reference section links to an internal repository.

So I read the ACL contract directly. For every encrypted value, the app calls `persistAllowed(handle, account)` for my wallet, cUSDC, the deposit batcher and cShare, and `isAllowedForDecryption(handle)` for public decryption. That gave me the real answer for my run:

| Encrypted value | Contract | In the ACL | Publicly decryptable |
| --- | --- | --- | --- |
| My cUSDC balance | cUSDC | me, cUSDC | no |
| My deposit in batch 2397 | deposit batcher | me, batcher | no |
| Batch 2397 total (everyone's deposits) | cUSDC | cUSDC, batcher | yes |
| Shares I received in the claim | cShare | me, batcher, cShare | no |
| My cShare balance | cShare | me, cShare | no |

It also turned out to be the best thing in the demo. An engineer on the partner side does not have to trust my explanation, because the table is read live from chain.

What I would change: put this table in the Confidential Vaults docs, one row per encrypted value, with the contract that holds it, who is in its ACL, and who can decrypt it and how. It is the first question a partner's security team will ask, and right now every integrator has to reverse it from the chain.

## 2. AI assistance

I used Claude throughout. It read the SDK repository at the release tag (the vault client, its types, the ACL helpers and the `react-viem` example), scaffolded the app from that example, wrote most of the code and drafted the step explanations. I ran the live flow on Sepolia, checked every explanation against what the app read from chain, and corrected the text where needed. Claude also helped with the deploy steps, the README and the video script.

One thing it got wrong: it called `sdk.decryption.decryptValues(inputs, account)` with the account as a second argument. It had read the internal `DecryptionService`, which takes a signer address, instead of the public `Decryption` class the app actually gets, where the second argument is relayer options and the signer is implied. The type checker caught it before anything ran. The lesson I took: read the published `.d.ts` of the exact version you install, not the source tree on `main` or even the tag.
