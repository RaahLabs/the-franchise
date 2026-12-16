import type {
  CardLeverLock,
  GameState,
  LeverLock,
  RoleId,
} from "./types";

/** The phase offset of an authored "next phase" lever lock. */
export const LEVER_LOCK_PHASE_OFFSET = 1;

export interface LeverLockSource {
  cardId: string;
  optionId: string;
  cardPhase: number;
  delegateChoiceId?: string;
}

/**
 * Converts authored lever-lock specs into state records. The lock applies to
 * the phase after the card's phase and expires when that phase ends.
 */
export function buildLeverLocks(
  specs: readonly CardLeverLock[] | undefined,
  source: LeverLockSource,
): LeverLock[] {
  if (!specs || specs.length === 0) return [];
  const sourceTag = source.delegateChoiceId
    ? `-${source.delegateChoiceId}`
    : "";
  return specs.map((spec, index) => ({
    id: `L-${source.cardId}-${source.optionId}${sourceTag}-${index + 1}`,
    role: spec.role,
    lever: spec.lever,
    label: spec.label,
    lockedPhase: source.cardPhase + LEVER_LOCK_PHASE_OFFSET,
    sourceCard: source.cardId,
    sourceOption: source.optionId,
    ...(source.delegateChoiceId
      ? { sourceChoiceId: source.delegateChoiceId }
      : {}),
  }));
}

/** The lock active on the lever in the current phase, if any. */
export function leverLockFor(
  state: GameState,
  role: RoleId,
  lever: string,
): LeverLock | undefined {
  return state.leverLocks.find(
    (lock) =>
      lock.role === role &&
      lock.lever === lever &&
      lock.lockedPhase === state.phase,
  );
}

/** A lever is unavailable only during its locked phase. */
export function leverAvailable(
  state: GameState,
  role: RoleId,
  lever: string,
): boolean {
  return leverLockFor(state, role, lever) === undefined;
}

export function assertLeverAvailable(
  state: GameState,
  role: RoleId,
  lever: string,
): void {
  const lock = leverLockFor(state, role, lever);
  if (lock) {
    throw new Error(
      `Lever ${lock.label} for ${role} is locked for phase ${lock.lockedPhase}`,
    );
  }
}
