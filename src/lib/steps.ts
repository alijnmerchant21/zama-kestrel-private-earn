import type { StepId } from "./run";

export interface StepInfo {
  id: StepId;
  /** What the wallet user sees. */
  title: string;
  /** One line for product managers and business stakeholders. */
  plain: string;
  /** Who sends the transaction. */
  sender: string;
  /** What is public and what is encrypted at this step. */
  visibility: string;
  /** Who can decrypt the encrypted values of this step, how, and when. */
  decrypt: string;
  /** Detail for engineers. */
  engineer: string;
  /** Whether the step exists only on testnet. */
  testnetOnly?: boolean;
}

export const STEPS: StepInfo[] = [
  {
    id: "mint",
    title: "Get test USDC",
    plain: "Testnet only. On mainnet the user already holds USDC in Kestrel, so this step disappears.",
    sender: "You, from your wallet.",
    visibility: "Fully public. A normal ERC-20 mint: anyone sees the amount.",
    decrypt: "Nothing is encrypted yet.",
    engineer: "mint(address,uint256) on the Sepolia mock USDC.",
    testnetOnly: true,
  },
  {
    id: "approve",
    title: "Allow private USDC to take your USDC",
    plain: "A one-time permission so the private-USDC contract can pull the USDC you are about to make private.",
    sender: "You, from your wallet.",
    visibility: "Public. A normal ERC-20 approval, amount visible.",
    decrypt: "Nothing is encrypted yet.",
    engineer: "USDC.approve(cUSDC, amount), sent by sdk.createWrappedToken(cUSDC).approveUnderlying(amount).",
  },
  {
    id: "wrap",
    title: "Make your USDC private",
    plain:
      "Your USDC becomes cUSDC: same money, 1 to 1, but your balance is now stored encrypted. The amount you convert is still public, this is the doorway into privacy.",
    sender: "You, from your wallet.",
    visibility:
      "The wrapped amount is public (it is an ERC-20 transfer). From here on your cUSDC balance is a ciphertext handle on chain.",
    decrypt:
      "Your cUSDC balance can be decrypted by you, and only by an account the ACL lists. You ask for it with a signed permit, at any time. The table shows the live ACL.",
    engineer:
      "cUSDC.wrap(to, amount) on the ERC7984ERC20Wrapper. It mints an encrypted euint64 balance and grants ACL access on the new balance handle (read with confidentialBalanceOf).",
  },
  {
    id: "join",
    title: "Deposit privately into the vault",
    plain:
      "You put an amount into today's batch. The amount is encrypted in your browser before it leaves, so the chain, Kestrel and Zama never see it in clear.",
    sender: "You, from your wallet.",
    visibility:
      "Public: your address joined batch N of this vault, and when. Encrypted: how much. The input carries a zero-knowledge proof that binds the ciphertext to your address and the cUSDC contract.",
    decrypt:
      "Your deposit in the batch can be decrypted by you, through a user decryption (permit + relayer + KMS re-encryption to your key). The batcher may compute on it but cannot read it. Nobody else is in the ACL.",
    engineer:
      "Client-side FHE encryption (sdk encrypt), then cUSDC.confidentialTransferAndCall(batcher, handle, inputProof, data). The batcher's onConfidentialTransferReceived adds it to your position and the batch total homomorphically and emits Joined(batchId, account, euint64 amount).",
  },
  {
    id: "dispatch",
    title: "Batch closes",
    plain:
      "After the batch's minimum age (58 minutes on Sepolia, about a day on mainnet), anyone can close it. Only the total of everyone's deposits is sent to be revealed, never anyone's own amount.",
    sender: "Usually Zama's keeper. Anyone may send it: the app offers it as a fallback.",
    visibility:
      "Public: the batch was dispatched. The encrypted total is unwrapped from cUSDC and marked for public decryption.",
    decrypt:
      "The batch total becomes publicly decryptable: anyone can ask the KMS for it, and its cleartext and proof go on chain in the next step. Individual deposits stay private.",
    engineer:
      "batcher.dispatchBatch() calls unwrap on cUSDC for the homomorphic sum. The unwrap amount handle (cUSDC.unwrapAmount(unwrapRequestId(batchId))) is made publicly decryptable (isAllowedForDecryption = true).",
  },
  {
    id: "finalize",
    title: "Batch settles in the vault",
    plain:
      "The total is revealed with a cryptographic proof, deposited into the real yield vault in one transaction, and the price per share is fixed for everyone in the batch.",
    sender: "Usually Zama's keeper. Anyone may send it.",
    visibility:
      "Public: the batch total, the vault deposit, and the exchange rate. Still private: each person's share of it.",
    decrypt:
      "Public decryption: the relayer asks the KMS for the cleartext of the batch total; the KMS returns it with signatures, and the batcher verifies that proof on chain before using it.",
    engineer:
      "batcher.dispatchBatchCallback(batchId, cleartext, decryptionProof). It finalizes the unwrap, deposits into the ERC-4626 vault, wraps the shares into cShare and emits BatchFinalized(batchId, exchangeRate).",
  },
  {
    id: "claim",
    title: "Receive your private vault shares",
    plain:
      "Your shares arrive as cShare, again encrypted. Your amount is your deposit times the batch rate, computed on encrypted data.",
    sender: "Often the keeper claims for you. You can claim yourself if it is late.",
    visibility:
      "Public: a claim happened for your address. Encrypted: how many shares you received and your cShare balance.",
    decrypt:
      "Your cShare balance: only you and the cShare contract are in its ACL. The amount of this one claim: you, the batcher that computed it, and cShare. You decrypt either with a permit, any time.",
    engineer:
      "batcher.claim(batchId, account): multiplies your encrypted deposit by the frozen rate (rounded down) and confidentially transfers cShare. Emits Claimed(batchId, account, euint64 amount).",
  },
  {
    id: "reveal",
    title: "See your private balance",
    plain:
      "Kestrel shows you your own numbers. You sign once (no gas), and your browser decrypts them locally. Nobody else can do this for your values.",
    sender: "No transaction. One signature, no gas.",
    visibility: "Nothing new on chain.",
    decrypt:
      "User decryption: your wallet signs an EIP-712 permit for a browser-held key pair and the contracts. The relayer passes the request to Zama's KMS, which checks the ACL lists you and the contract for each handle, then re-encrypts each value to your key. Only your browser can open the result.",
    engineer:
      "sdk.decryption.decryptValues([{ encryptedValue, contractAddress }], account). Permit and transport key pair are cached in IndexedDB, so later reads ask for no new signature until they expire.",
  },
];

export const stepInfo = (id: StepId) => STEPS.find((s) => s.id === id)!;
