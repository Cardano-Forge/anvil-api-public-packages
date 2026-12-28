import { type OutputRef, err } from "@ada-anvil/utils";
import { assert, type Result, unwrap } from "trynot";
import type { ScriptSource } from "./data-provider";
import { type RedeemerCounts, type TxWithdrawal, createIndexGetter } from "./index-getter";
import { type Redeemer, serializeRedeemer } from "./redeemer";
import { resolveScripts } from "./resolve-scripts";
import type {
  ProgrammableAction,
  ScriptMint,
  ScriptSpend,
  ScriptWithdrawal,
} from "./resolve-transfer-action";

export type ResolveScriptWitnessesInput = {
  /** From `resolveTransferAction` or `resolveThirdPartyAction` */
  action: ProgrammableAction;
  /** What the caller adds to the same transaction. It moves the positions that the redeemers hold */
  otherTxParts?: {
    referenceInputs?: OutputRef[];
    /** Holds one for each script of `action.authorizers` */
    withdrawals?: TxWithdrawal[];
    redeemerCounts?: RedeemerCounts;
  };
};

export type ScriptWitness<T extends { redeemer: Redeemer }> = Omit<T, "redeemer"> & {
  /** CBOR hex */
  redeemerHex: string;
  scriptSource: ScriptSource;
};

/** The action with its final redeemers, ready for a transaction builder */
export type ResolvedAction = Omit<ProgrammableAction, "spends" | "withdrawals" | "mints"> & {
  spends: ScriptWitness<ScriptSpend>[];
  withdrawals: ScriptWitness<ScriptWithdrawal>[];
  mints: ScriptWitness<ScriptMint>[];
};

/**
 * Adds the source and the final redeemer of each script to a copy of the action
 * @returns Error when a script has no source or a script authorizer has no withdrawal
 */
export async function resolveScriptWitnesses(
  input: ResolveScriptWitnessesInput,
  ctx: Parameters<typeof resolveScripts>[1],
): Promise<Result<ResolvedAction>> {
  try {
    const txWithdrawals: TxWithdrawal[] = [...(input.otherTxParts?.withdrawals ?? [])];
    const otherScriptHashes = new Set<string>();
    for (const withdrawal of txWithdrawals) {
      if (withdrawal.type === "script") otherScriptHashes.add(withdrawal.hash);
    }
    for (const authorizer of input.action.authorizers) {
      assert(
        authorizer.type === "key" || otherScriptHashes.has(authorizer.hash),
        `Script authorizer ${authorizer.hash} has no withdrawal in otherTxParts`,
      );
    }

    const scriptHashes = new Set<string>();
    for (const spend of input.action.spends) scriptHashes.add(spend.hash);
    for (const mint of input.action.mints) scriptHashes.add(mint.policyId);
    for (const withdrawal of input.action.withdrawals) {
      scriptHashes.add(withdrawal.hash);
      txWithdrawals.push({ type: "script", hash: withdrawal.hash });
    }
    const scriptSourceByHash = unwrap(await resolveScripts(scriptHashes, ctx));

    const referenceInputs = new Set<OutputRef>([
      ...input.action.referenceInputs,
      ...(input.otherTxParts?.referenceInputs ?? []),
    ]);
    for (const scriptSource of scriptSourceByHash.values()) {
      if ("ref" in scriptSource) referenceInputs.add(scriptSource.ref);
    }

    const scriptWitnessCtx: GetScriptWitnessCtx = {
      network: ctx.network,
      scriptSourceByHash,
      getIndex: createIndexGetter({
        referenceInputs: Array.from(referenceInputs),
        withdrawals: txWithdrawals,
        redeemerCounts: {
          spend: input.action.spends.length + (input.otherTxParts?.redeemerCounts?.spend ?? 0),
          mint: input.action.mints.length + (input.otherTxParts?.redeemerCounts?.mint ?? 0),
          cert: input.otherTxParts?.redeemerCounts?.cert ?? 0,
        },
      }),
    };

    const spends: ScriptWitness<ScriptSpend>[] = [];
    for (const spend of input.action.spends) {
      spends.push({
        outputRef: spend.outputRef,
        hash: spend.hash,
        ...getScriptWitness(spend, scriptWitnessCtx),
      });
    }
    const withdrawals: ScriptWitness<ScriptWithdrawal>[] = [];
    for (const withdrawal of input.action.withdrawals) {
      withdrawals.push({
        hash: withdrawal.hash,
        ...getScriptWitness(withdrawal, scriptWitnessCtx),
      });
    }
    const mints: ScriptWitness<ScriptMint>[] = [];
    for (const mint of input.action.mints) {
      mints.push({
        policyId: mint.policyId,
        ...getScriptWitness({ hash: mint.policyId, redeemer: mint.redeemer }, scriptWitnessCtx),
      });
    }

    return { ...input.action, spends, withdrawals, mints };
  } catch (error) {
    return err(error, "Failed to resolve the script witnesses");
  }
}

type GetScriptWitnessCtx = Parameters<typeof serializeRedeemer>[1] & {
  scriptSourceByHash: Map<string, ScriptSource>;
};

/** @throws when the script has no source or the redeemer can't be serialized */
function getScriptWitness(
  input: ScriptWithdrawal,
  ctx: GetScriptWitnessCtx,
): { redeemerHex: string; scriptSource: ScriptSource } {
  const scriptSource = ctx.scriptSourceByHash.get(input.hash);
  assert(scriptSource, `Script ${input.hash} was not resolved`);
  return { redeemerHex: unwrap(serializeRedeemer(input.redeemer, ctx)), scriptSource };
}
