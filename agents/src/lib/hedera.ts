import { AccountBalanceQuery, AccountId, Client, PrivateKey } from "@hashgraph/sdk";
import { need } from "./env.js";

/** Operator client for Hedera testnet (ECDSA key). */
export function operatorClient(): Client {
  const id = AccountId.fromString(need("HEDERA_OPERATOR_ID"));
  const key = PrivateKey.fromStringECDSA(need("HEDERA_OPERATOR_KEY"));
  return Client.forTestnet().setOperator(id, key);
}

export async function balanceTinybar(client: Client, accountId: string): Promise<bigint> {
  const b = await new AccountBalanceQuery().setAccountId(accountId).execute(client);
  return BigInt(b.hbars.toTinybars().toString());
}

/** Client that pays + signs as a role account (ECDSA). */
export function roleClient(role: string): Client {
  const id = AccountId.fromString(need(`${role}_ID`));
  const key = PrivateKey.fromStringECDSA(need(`${role}_KEY`));
  return Client.forTestnet().setOperator(id, key);
}
