import type { Address, Hex, PublicClient } from "viem";
import { ACL, aclAbi } from "./contracts";
import type { AclRow, EncryptedValueRecord } from "./run";

/**
 * Reads the FHEVM ACL contract for one ciphertext handle: which of the parties may use it
 * (persistAllowed), and whether anyone may decrypt it (isAllowedForDecryption). This is the
 * on-chain truth the app shows, not a description of it.
 */
export async function snapshotValue(
  client: PublicClient,
  name: string,
  handle: Hex,
  contract: Address,
  parties: { label: string; address: Address }[],
): Promise<EncryptedValueRecord> {
  const [allowed, publiclyDecryptable] = await Promise.all([
    Promise.all(
      parties.map((p) =>
        client
          .readContract({ address: ACL, abi: aclAbi, functionName: "persistAllowed", args: [handle, p.address] })
          .catch(() => false),
      ),
    ),
    client
      .readContract({ address: ACL, abi: aclAbi, functionName: "isAllowedForDecryption", args: [handle] })
      .catch(() => false),
  ]);
  const acl: AclRow[] = parties.map((p, i) => ({ ...p, allowed: Boolean(allowed[i]) }));
  return { name, handle, contract, acl, publiclyDecryptable: Boolean(publiclyDecryptable) };
}

export const ZERO_HANDLE = `0x${"0".repeat(64)}` as Hex;
