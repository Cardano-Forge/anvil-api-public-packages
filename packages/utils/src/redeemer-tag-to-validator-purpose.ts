export const redeemerTags = ["Mint", "Spend", "Reward", "Cert", "Vote", "VotingProposal"] as const;
export type RedeemerTag = (typeof redeemerTags)[number];

export const validatorPurposes = [
  "mint",
  "spend",
  "withdraw",
  "publish",
  "vote",
  "propose",
  "else", // Aiken's fallback handler (https://aiken-lang.org/language-tour/validators#fallback-handler)
] as const;
export type ValidatorPurpose = (typeof validatorPurposes)[number];

export function redeemerTagToValidatorPurpose(tag: RedeemerTag): ValidatorPurpose {
  const idx = redeemerTags.indexOf(tag);
  return validatorPurposes[idx];
}

export function validatorPurposeToRedeemerTag(
  purpose: Exclude<ValidatorPurpose, "else">,
): RedeemerTag {
  const idx = validatorPurposes.indexOf(purpose);
  return redeemerTags[idx];
}
