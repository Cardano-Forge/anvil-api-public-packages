const MAX_STEPS = 5_000;

export type StepCounter = { count: number };

export function hasReachedStepLimit(steps: StepCounter): boolean {
  return steps.count > MAX_STEPS;
}
