import {
  type Network,
  type OutputRef,
  type ParsedCredential,
  parseOutputRef,
} from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import type { WithOutputRef } from "../src/data-provider";
import {
  type BuildEnforcementRedeemersInput,
  buildEnforcementRedeemers,
} from "../src/enforcement-redeemers";
import { serializeEnforcementSettingsDatum } from "../src/enforcement-settings";
import type { RegistryNode } from "../src/registry-node";
import type { TokenConfig } from "../src/token-config";

const network: Network = "preprod";

const enforcementHash = "e0".repeat(28);
const thirdPartyHash = "e1".repeat(28);
const mintingLogicHash = "31".repeat(28);
const policyId = "aa".repeat(28);

const enforcer: ParsedCredential = { type: "key", hash: "e2".repeat(28) };
const admin: ParsedCredential = { type: "key", hash: "a1".repeat(28) };

const protocolParamsRef: OutputRef = `${"01".repeat(32)}#0`;
const deployment = {
  enforcement: { hash: enforcementHash },
  thirdParty: { hash: thirdPartyHash },
  programmableLogicGlobal: { hash: "b1".repeat(28) },
  protocolParamsRef,
};
const registryNodeRef: OutputRef = `${"02".repeat(32)}#1`;
const configRef: OutputRef = `${"03".repeat(32)}#2`;

function buildRegistryNode(thirdPartyLogicScript: ParsedCredential) {
  return {
    outputRef: registryNodeRef,
    key: policyId,
    next: "ff".repeat(28),
    mintingLogicScript: { type: "script", hash: mintingLogicHash },
    transferLogicScript: { type: "script", hash: "c0".repeat(28) },
    thirdPartyLogicScript,
    unfrackingLogicScript: { type: "key", hash: "" },
    globalStateCs: "",
  } satisfies WithOutputRef<RegistryNode>;
}

function buildTokenConfig(settings: TokenConfig["settings"]) {
  return {
    outputRef: configRef,
    admin,
    mintRulesScripts: [],
    transferRulesScripts: [],
    settings,
  } satisfies WithOutputRef<TokenConfig>;
}

const enforcerSettings: TokenConfig["settings"] = [
  [enforcementHash, unwrap(serializeEnforcementSettingsDatum({ enforcer }, { network }))],
];

function buildInput(
  input: Partial<BuildEnforcementRedeemersInput>,
): BuildEnforcementRedeemersInput {
  return {
    registryNode: buildRegistryNode({ type: "script", hash: enforcementHash }),
    tokenConfig: buildTokenConfig(enforcerSettings),
    hasBurn: false,
    ...input,
  };
}

function getReferenceInputIndex(outputRef: OutputRef) {
  return { $index: { referenceInput: parseOutputRef(outputRef) } };
}

const configInReferenceInputs = {
  __variant: "ConfigInReferenceInputs",
  __data: { index: getReferenceInputIndex(configRef) },
};

describe("buildEnforcementRedeemers", () => {
  it("should point the enforcement redeemer to the protocol params, the third-party redeemer and the config, and return the enforcer", () => {
    expect(buildEnforcementRedeemers(buildInput({}), { network, deployment })).toStrictEqual({
      enforcementRedeemer: {
        protocolParamsIndex: getReferenceInputIndex(protocolParamsRef),
        thirdPartyRedeemerIndex: { $index: { redeemer: { withdrawal: thirdPartyHash } } },
        config: configInReferenceInputs,
      },
      enforcer,
    });
  });

  it("should add the minting logic script with the registry node and the config on a burn", () => {
    const output = unwrap(
      buildEnforcementRedeemers(buildInput({ hasBurn: true }), { network, deployment }),
    );
    expect(output.mintingLogicScript).toStrictEqual({
      hash: mintingLogicHash,
      redeemer: {
        registryNode: {
          __variant: "RegistryNodeInReferenceInputs",
          __data: { index: getReferenceInputIndex(registryNodeRef) },
        },
        config: configInReferenceInputs,
      },
    });
  });

  it("should fail when the third-party logic of the token is not the enforcement", () => {
    for (const thirdPartyLogicScript of [
      { type: "script", hash: "99".repeat(28) },
      { type: "key", hash: enforcementHash },
    ] satisfies ParsedCredential[]) {
      expect(() =>
        unwrap(
          buildEnforcementRedeemers(
            buildInput({ registryNode: buildRegistryNode(thirdPartyLogicScript) }),
            { network, deployment },
          ),
        ),
      ).toThrow(`The third-party logic of policy ${policyId} is not the substandard enforcement`);
    }
  });

  it("should fail on an enforcer that the enforcement refuses", () => {
    for (const hash of [
      mintingLogicHash,
      "c0".repeat(28),
      enforcementHash,
      thirdPartyHash,
      deployment.programmableLogicGlobal.hash,
    ]) {
      const settingsHex = unwrap(
        serializeEnforcementSettingsDatum({ enforcer: { type: "script", hash } }, { network }),
      );
      const output = buildEnforcementRedeemers(
        buildInput({ tokenConfig: buildTokenConfig([[enforcementHash, settingsHex]]) }),
        { network, deployment },
      );
      expect(output).toMatchObject({ code: "enforcer_invalid", policyId });
    }
  });

  it("should fail when the token config has no enforcement settings", () => {
    expect(() =>
      unwrap(
        buildEnforcementRedeemers(buildInput({ tokenConfig: buildTokenConfig([]) }), {
          network,
          deployment,
        }),
      ),
    ).toThrow(`Policy ${policyId} has no enforcer`);
  });
});
