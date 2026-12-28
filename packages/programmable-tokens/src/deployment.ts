import type { Network, OutputRef } from "@ada-anvil/utils";

export type DeploymentScript = {
  hash: string;
  ref?: OutputRef;
};

export type Deployment = {
  programmableLogicBase: DeploymentScript;
  programmableLogicGlobal: DeploymentScript;
  transfer: DeploymentScript;
  /** CIP-113 third-party delegate, whose withdrawal redeemer enforcement reads */
  thirdParty: DeploymentScript;
  issuanceLogic: DeploymentScript;
  registry: DeploymentScript;
  coreRules: DeploymentScript;
  enforcement: DeploymentScript;
  config: DeploymentScript;
  lists: DeploymentScript;
  /** CIP-113 protocol params UTxO */
  protocolParamsRef: OutputRef;
};

export const deploymentByNetwork = {
  preprod: {
    programmableLogicBase: {
      hash: "be59f7750a5d947bb649e70d574d066791ec34a1dfee2a087c8511e3",
      ref: "e24679be141c1b99a49f47fcdc3e46ad09571baf0f8fa0d5b0d6094d55267b59#0",
    },
    programmableLogicGlobal: {
      hash: "b4e81fa9a3291025cd279067daf4e43578d4c3f759e5490958f58cf6",
      ref: "e24679be141c1b99a49f47fcdc3e46ad09571baf0f8fa0d5b0d6094d55267b59#1",
    },
    transfer: {
      hash: "5ff03dd084ec86a164dbf9bfe890605fe9fcba8d6657328eab8bb350",
      ref: "e24679be141c1b99a49f47fcdc3e46ad09571baf0f8fa0d5b0d6094d55267b59#2",
    },
    thirdParty: {
      hash: "4bd96a9082194ff43ddd10d3092167f5856375959ff0ca1e1478ef6a",
      ref: "e24679be141c1b99a49f47fcdc3e46ad09571baf0f8fa0d5b0d6094d55267b59#3",
    },
    issuanceLogic: {
      hash: "23b58b985141fe5ffd2eb93c5ee4fa0e11d46a934c2837c0230071fd",
      ref: "e24679be141c1b99a49f47fcdc3e46ad09571baf0f8fa0d5b0d6094d55267b59#5",
    },
    registry: {
      hash: "3083d387537f9318b6ff5aeab7de5f5629d26495319b8fafd409222a",
    },
    coreRules: {
      hash: "07881423278aa8e6e5cf5be2e3ee647aa23fa366b7eafd33a573ae61",
      ref: "139ac30c4a2b377307c51f29e9f36c19cd6e4883a1688800953c1d9bb1b34400#0",
    },
    enforcement: {
      hash: "594623137c68acb0073dd44a67977acc8658f9fcbdf30157b5822f8a",
      ref: "139ac30c4a2b377307c51f29e9f36c19cd6e4883a1688800953c1d9bb1b34400#1",
    },
    config: {
      hash: "1d058c239727cf48afbfe0c5445873af2e075d21b688f4472b9675d8",
      ref: "ce9d800c78e0bcae5ffad15630fce27f2f89306dffa905572c86475a6ff0b4d8#0",
    },
    lists: {
      hash: "587d57e05942c8eb9af9b5687db4e47e45ec2ff768257b812aaf088a",
      ref: "87981552206bc1d1a03cf0e51d1da1a2b517597468d5d81856aea5e87b7a132c#1",
    },
    protocolParamsRef: "f4118e53fc0fac1dddf96c6dcc3b4670265f25558d9943feb4ee564488f5c896#0",
  },
} satisfies Partial<Record<Network, Deployment>>;

type DeploymentNetwork = keyof typeof deploymentByNetwork;

/** `deployment` defaults to `deploymentByNetwork[network]`, and is required on a network without one */
export type DeploymentCtx<Key extends keyof Deployment> =
  | { network: Network; deployment: Pick<Deployment, Key> }
  | { network: DeploymentNetwork; deployment?: Pick<Deployment, Key> };

export function getDeployment<Key extends keyof Deployment>(
  ctx: DeploymentCtx<Key>,
): Pick<Deployment, Key> {
  if (ctx.deployment) return ctx.deployment;
  // DeploymentCtx requires deployment on a network without an entry
  return deploymentByNetwork[ctx.network as DeploymentNetwork];
}
