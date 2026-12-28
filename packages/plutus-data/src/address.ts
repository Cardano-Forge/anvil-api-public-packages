import {
  BaseAddress,
  Credential,
  Ed25519KeyHash,
  EnterpriseAddress,
  ScriptHash,
  parseAddress,
} from "@ada-anvil/csl";
import { type Network, type NetworkId, type Prettify, err, isObject } from "@ada-anvil/utils";
import { assert, type Result, isErr, unwrap } from "trynot";
import { discriminatedDataKey, variantDiscriminant } from "./constants";
import { type DefinedShape, defineShape } from "./define-shape";
import type { Data } from "./types";

type AddressShape = {
  title: string;
  description?: string;
  dataType: "constructor";
  fields: [Data, Data];
};

export function isAddressShape(shape: DefinedShape): shape is AddressShape {
  try {
    assert("dataType" in shape);
    assert(shape.dataType === "constructor");
    assert(shape.fields.length === 2);
    const [paymentShape, stakeShape] = shape.fields;
    assert(paymentShape.title === "payment_credential");
    assert(stakeShape.title === "stake_credential");
    return true;
  } catch {
    return false;
  }
}

export type SerializedAddress = {
  payment_credential: SerializedCredential;
  stake_credential?: SerializedCredential;
};

export function isAddress(data: unknown): data is SerializedAddress {
  try {
    assert(isObject(data));
    assert("payment_credential" in data);
    return true;
  } catch {
    return false;
  }
}

export type SerializedCredential = Prettify<
  {
    [key in typeof variantDiscriminant]: string;
  } & {
    [key in typeof discriminatedDataKey]: string;
  }
>;

export function parseSerializedCredential(
  serialized: SerializedCredential,
  credentialKeys: CredentialKeys,
): Credential;
export function parseSerializedCredential(
  serialized: SerializedCredential | undefined,
  credentialKeys: CredentialKeys,
): Credential | undefined;
export function parseSerializedCredential(
  serialized: SerializedCredential | undefined,
  credentialKeys: CredentialKeys,
) {
  if (!serialized) {
    return undefined;
  }
  if (serialized[variantDiscriminant] === credentialKeys.verification) {
    return Credential.from_keyhash(Ed25519KeyHash.from_hex(serialized[discriminatedDataKey]));
  }
  return Credential.from_scripthash(ScriptHash.from_hex(serialized[discriminatedDataKey]));
}

export function serializeCredential(
  cred: Credential,
  credentialKeys: CredentialKeys,
): Result<SerializedCredential> {
  if (cred.has_script_hash()) {
    const hash = cred.to_scripthash()?.to_hex();
    if (!hash) {
      return new Error("Invalid script hash");
    }
    return {
      [variantDiscriminant]: credentialKeys.script,
      [discriminatedDataKey]: hash,
    };
  }
  const hash = cred.to_keyhash()?.to_hex();
  if (!hash) {
    return new Error("Invalid verification key hash");
  }
  return {
    [variantDiscriminant]: credentialKeys.verification,
    [discriminatedDataKey]: hash,
  };
}

type CredentialKeys = {
  verification: string;
  script: string;
};

export function findCredentialKeys(
  shape: Data,
  definitions: Record<string, Data>,
): Result<CredentialKeys> {
  try {
    assert(isAddressShape(shape));
    const paymentShape = unwrap(defineShape(shape.fields[0], definitions));
    assert("anyOf" in paymentShape);
    assert(paymentShape.anyOf?.length === 2);
    const [verifShape, scriptShape] = paymentShape.anyOf;
    assert(verifShape.title && scriptShape.title);
    return {
      verification: verifShape.title,
      script: scriptShape.title,
    };
  } catch (error) {
    return err(error);
  }
}

export function serializeAddress(
  addrStr: string,
  opts: {
    credentialKeys: CredentialKeys;
    network: Network | NetworkId;
  },
): Result<SerializedAddress> {
  const addr = parseAddress(addrStr, { network: opts.network });
  if (isErr(addr)) {
    return addr;
  }
  const base = BaseAddress.from_address(addr);
  if (base) {
    const payment = serializeCredential(base.payment_cred(), opts.credentialKeys);
    if (isErr(payment)) {
      return payment;
    }

    const stake = serializeCredential(base.stake_cred(), opts.credentialKeys);
    if (isErr(stake)) {
      return stake;
    }

    return {
      payment_credential: payment,
      stake_credential: stake,
    };
  }

  const enterprise = EnterpriseAddress.from_address(addr);
  if (!enterprise) {
    return new Error("Invalid address");
  }

  const payment = serializeCredential(enterprise.payment_cred(), opts.credentialKeys);
  if (isErr(payment)) {
    return payment;
  }

  return {
    payment_credential: payment,
  };
}
