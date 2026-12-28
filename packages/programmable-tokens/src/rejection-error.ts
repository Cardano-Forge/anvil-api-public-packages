const rejectionCodes = [
  "paused",
  "locked",
  "sender_denied",
  "sender_not_allowed",
  "sender_allow_expired",
  "receiver_denied",
  "receiver_not_allowed",
  "receiver_allow_expired",
  "sending_script_denied",
  "sending_script_not_allowed",
  "sending_script_allow_expired",
  "receiving_script_denied",
  "receiving_script_not_allowed",
  "receiving_script_allow_expired",
  "owner_datum_invalid",
  "minter_missing",
  "minter_invalid",
  "third_party_logic_invalid",
  "enforcer_missing",
  "enforcer_invalid",
  "receiving_script_invalid",
] as const;
export type RejectionCode = (typeof rejectionCodes)[number];

export type RejectionErrorInput = {
  code: RejectionCode;
  message: string;
  policyId?: string;
};

export class RejectionError extends Error {
  readonly code: RejectionCode;
  readonly policyId?: string;

  constructor(input: RejectionErrorInput, options?: ErrorOptions) {
    super(`${input.code}: ${input.message}`, options);
    this.name = "RejectionError";
    this.code = input.code;
    this.policyId = input.policyId;
  }
}

export type RejectionCtx = {
  /** @warn Builds transactions that the CIP-113 scripts refuse */
  shouldSkipRejectionChecks?: boolean;
};
