// Addresses for the Sepolia staging vault "steakhouse-usdc-high-yield", from the Zama
// Confidential Vaults Sepolia quickstart. Override any of them with NEXT_PUBLIC_* env vars.
import { getAddress, parseAbi, type Address } from "viem";
import { sepolia as fheSepolia } from "@zama-fhe/sdk/chains";
import { defineVault } from "@zama-fhe/sdk/vaults";

const addr = (value: string | undefined, fallback: string): Address =>
  getAddress(value || fallback);

export const MOCK_USDC = addr(
  process.env.NEXT_PUBLIC_MOCK_USDC,
  "0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF",
);
export const CUSDC = addr(
  process.env.NEXT_PUBLIC_CUSDC,
  "0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639",
);
export const DEPOSIT_BATCHER = addr(
  process.env.NEXT_PUBLIC_DEPOSIT_BATCHER,
  "0x5964855395836727Cf62E32d534B54Ccd855eB03",
);
export const CSHARE = addr(
  process.env.NEXT_PUBLIC_CSHARE,
  "0x9A4Ae4951A756B4742ba3a330911af6c1502eA70",
);
// This app only deposits. The SDK's vault definition asks for a redeem batcher too; it is
// never read on the deposit path, so the deposit batcher stands in unless one is configured.
export const REDEEM_BATCHER = addr(process.env.NEXT_PUBLIC_REDEEM_BATCHER, DEPOSIT_BATCHER);

export const ACL = getAddress(fheSepolia.aclContractAddress);

export const VAULT = defineVault({
  id: "steakhouse-usdc-high-yield",
  chainId: 11155111,
  batchers: { deposit: DEPOSIT_BATCHER, redeem: REDEEM_BATCHER },
});

/** USDC and cUSDC both use 6 decimals, so they wrap 1:1. */
export const USDC_DECIMALS = 6;

export const mockUsdcAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
]);

export const wrapperAbi = parseAbi([
  "function confidentialBalanceOf(address) view returns (bytes32)",
  "function unwrapAmount(bytes32 unwrapRequestId) view returns (bytes32)",
]);

export const batcherAbi = parseAbi([
  "function deposits(uint256 batchId, address account) view returns (bytes32)",
  "function unwrapRequestId(uint256 batchId) view returns (bytes32)",
  "function dispatchBatchCallback(uint256 batchId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
  "event Joined(uint256 indexed batchId, address indexed account, bytes32 amount)",
  "event Claimed(uint256 indexed batchId, address indexed account, bytes32 amount)",
  "event BatchDispatched(uint256 indexed batchId)",
  "event BatchFinalized(uint256 indexed batchId, uint64 exchangeRate)",
]);

export const aclAbi = parseAbi([
  "function persistAllowed(bytes32 handle, address account) view returns (bool)",
  "function isAllowedForDecryption(bytes32 handle) view returns (bool)",
]);

/** The parties whose ACL access the app checks for every encrypted value. */
export function aclParties(user: Address) {
  return [
    { label: "You (your wallet)", address: user },
    { label: "cUSDC token", address: CUSDC },
    { label: "Deposit batcher", address: DEPOSIT_BATCHER },
    { label: "cShare token", address: CSHARE },
  ];
}
