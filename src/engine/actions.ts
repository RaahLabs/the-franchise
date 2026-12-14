import { spendBandwidth } from "./bandwidth";
import {
  breakCommitment,
  createCommitment,
  keepTemplateCommitment,
  resolveCommitment,
  type CommitmentResolution,
} from "./commitments";
import type { NewEngineEvent } from "./events";
import { recordTriggerSatisfactions } from "./lifelines";
import { recordSample } from "./sampling";
import {
  compareSituations,
  firstSituationOfPhase,
  phaseOfSituation,
} from "./situations";
import { adjustTrust } from "./trust";
import type {
  BatchConfig,
  Card,
  Commitment,
  ConsultRecord,
  GameState,
  Role,
  RoleId,
  SystemConfig,
} from "./types";

export type DecisionKind =
  | "selection"
  | "money"
  | "announcement"
  | "captaincy"
  | "selection_announcement"
  | "intel_whisper";

/**
 * The consult trigger is the role's "asked first" trigger. The content sheet
 * names these in prose rather than ids, so the engine maps them here until the
 * trigger vocabulary is frozen. Unknown roles with no mapping simply do not
 * advance a trust trigger.
 */
export const CONSULT_TRIGGER_BY_ROLE: Record<RoleId, string> = {
  owner: "early_heads_up",
  gm: "no_surprises",
  coach: "asked_before_selection",
  star: "consulted_before_public",
  young: "asked_about_plans",
  sponsor: "early_notice",
};

export interface ActionOutcome {
  state: GameState;
  events: NewEngineEvent[];
}

/**
 * Before the first situation of a phase, the chair sets the bandwidth dial.
 * Focus must name a situation in this phase. The choice is sampled on the
 * quality-vs-quantity spectrum as a secondary sample.
 */
export function setDial(
  state: GameState,
  actor: RoleId,
  dial: GameState["dial"],
  focusSituation: string | null,
): ActionOutcome {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot set the dial while the game is ${state.status}`);
  }
  if (actor !== state.chair) throw new Error("Only the chair sets the dial");
  if (state.situation !== firstSituationOfPhase(state.phase)) {
    throw new Error(
      `The dial is set before ${firstSituationOfPhase(state.phase)}, not during ${state.situation}`,
    );
  }
  if (
    state.resolvedCards.some(
      (cardId) => phaseOfSituation(cardId) === state.phase,
    )
  ) {
    throw new Error(
      `Phase ${state.phase} has already started; the dial is fixed`,
    );
  }

  let focus: string | null = null;
  if (dial === "focus") {
    if (!focusSituation) {
      throw new Error("Focus needs a priority situation");
    }
    if (phaseOfSituation(focusSituation) !== state.phase) {
      throw new Error(
        `Priority situation ${focusSituation} is not in phase ${state.phase}`,
      );
    }
    focus = focusSituation;
  }

  const sampled = recordSample(state.samples, {
    player: actor,
    cardId: state.situation,
    situation: state.situation,
    tag: {
      spectrum: "quality_vs_quantity",
      pole: dial === "spread" ? "breadth" : "depth",
    },
    source: "secondary",
  });

  const events: NewEngineEvent[] = [
    {
      type: "dial_set",
      actor,
      payload: { dial, focusSituation: focus, phase: state.phase },
    },
  ];
  if (sampled.added.length > 0) {
    events.push({
      type: "samples_recorded",
      actor,
      payload: {
        cardId: state.situation,
        count: 1,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  return {
    state: {
      ...state,
      dial,
      focusSituation: focus,
      samples: sampled.samples,
    },
    events,
  };
}

export interface ConsultResult extends ActionOutcome {
  consult: ConsultRecord;
}

/**
 * A consult costs one bandwidth and returns the card's stance menu pick to the
 * chair. The pick is stored on the state; the event log is facilitator-visible
 * only. A consult also moves the consulted role's trust in the chair by the
 * `consultedFirst` delta and can advance that role's consult trigger.
 */
export function consultRole(
  state: GameState,
  actor: RoleId,
  target: RoleId,
  stance: string,
  card: Card,
  batch: BatchConfig,
  roles: readonly Role[],
  config: SystemConfig,
): ConsultResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot consult while the game is ${state.status}`);
  }
  if (actor !== state.chair) throw new Error("Only the chair consults");
  if (target === actor) throw new Error("The chair cannot consult themselves");
  if (card.id !== state.situation) {
    throw new Error(`Card ${card.id} is not the current situation`);
  }
  const menu = card.stanceMenu ?? [];
  if (menu.length === 0) {
    throw new Error(`Card ${card.id} has no stance menu to consult`);
  }
  if (!menu.includes(stance)) {
    throw new Error(`Stance "${stance}" is not on the ${card.id} menu`);
  }
  if (
    state.consults.some(
      (consult) =>
        consult.cardId === card.id &&
        consult.chair === actor &&
        consult.role === target,
    )
  ) {
    throw new Error(`${actor} has already consulted ${target} on ${card.id}`);
  }

  const paid = spendBandwidth(
    state,
    actor,
    config.bandwidth.consultCost,
    `consult:${card.id}/${target}`,
  );
  const events: NewEngineEvent[] = [paid.event];

  const trust = adjustTrust(
    paid.state.trust,
    target,
    actor,
    config.trust.deltas.consultedFirst,
    config,
  );
  events.push({
    type: "trust_changed",
    actor,
    payload: {
      from: target,
      to: actor,
      requested: config.trust.deltas.consultedFirst,
      applied: trust.appliedDelta,
      value: trust.cell.value,
      source: `consult:${card.id}`,
    },
  });

  const sampled = recordSample(paid.state.samples, {
    player: actor,
    cardId: card.id,
    situation: state.situation,
    tag: { spectrum: "perspective_taking", pole: "reads" },
    source: "secondary",
  });
  if (sampled.added.length > 0) {
    events.push({
      type: "samples_recorded",
      actor,
      payload: {
        cardId: card.id,
        count: 1,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  const consult: ConsultRecord = {
    cardId: card.id,
    chair: actor,
    role: target,
    stance,
    phase: state.phase,
  };

  const trigger = CONSULT_TRIGGER_BY_ROLE[target];
  const triggers = recordTriggerSatisfactions(
    { ...paid.state, trust: trust.matrix, samples: sampled.samples },
    actor,
    [trigger],
    batch,
    roles,
  );
  events.push(...triggers.events);
  events.push({
    type: "consult_resolved",
    actor,
    payload: {
      cardId: card.id,
      role: target,
      stance,
      menu: [...menu],
    },
  });

  return {
    state: {
      ...triggers.state,
      consults: [...triggers.state.consults, consult],
    },
    events,
    consult,
  };
}

/**
 * An idea pitch is free and limited to once per player per phase. The idea
 * menu and its proven/new effects are not authored yet, so the action only
 * records the pick and the sampling evidence; it never invents a meter change.
 */
export function pitchIdea(
  state: GameState,
  actor: RoleId,
  ideaId: string,
  config: SystemConfig,
): ActionOutcome {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot pitch an idea while the game is ${state.status}`);
  }
  const trimmed = ideaId.trim();
  if (trimmed.length === 0) throw new Error("An idea pitch needs an idea id");

  const flag = `idea_pitch:${state.phase}:${actor}`;
  if (state.flags[flag] === true) {
    throw new Error(`${actor} has already pitched an idea this phase`);
  }

  let next = state;
  const events: NewEngineEvent[] = [];
  if (config.bandwidth.ideaPitchCost > 0) {
    const paid = spendBandwidth(
      state,
      actor,
      config.bandwidth.ideaPitchCost,
      "idea_pitch",
    );
    next = paid.state;
    events.push(paid.event);
  }

  const sampled = recordSample(next.samples, {
    player: actor,
    cardId: state.situation,
    situation: state.situation,
    tag: { spectrum: "ideas", pole: "pitches" },
    source: "secondary",
  });
  next = {
    ...next,
    samples: sampled.samples,
    flags: { ...next.flags, [flag]: true },
  };
  events.push({
    type: "idea_pitched",
    actor,
    payload: { cardId: state.situation, ideaId: trimmed },
  });
  if (sampled.added.length > 0) {
    events.push({
      type: "samples_recorded",
      actor,
      payload: {
        cardId: state.situation,
        count: 1,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  return { state: next, events };
}

export function makeTemplateCommitment(
  state: GameState,
  actor: RoleId,
  templateId: NonNullable<Commitment["templateId"]>,
  to: RoleId,
  dueSituation: string,
): ActionOutcome {
  const result = createCommitment(state, {
    from: actor,
    to,
    contentId: `template:${templateId}`,
    dueSituation,
    templateId,
  });
  return { state: result.state, events: [result.event] };
}

/**
 * Withdrawing and replacing a promise before its due card starts carries no
 * penalty. The old promise becomes renegotiated and does not count against
 * the phase limit.
 */
export function replaceCommitment(
  state: GameState,
  actor: RoleId,
  commitmentId: string,
  config: SystemConfig,
  replacement?: {
    to: RoleId;
    dueSituation: string;
    templateId?: NonNullable<Commitment["templateId"]>;
  },
): ActionOutcome {
  const commitment = state.commitments.find(
    (candidate) => candidate.id === commitmentId,
  );
  if (!commitment) throw new Error(`Unknown commitment ${commitmentId}`);
  if (commitment.from !== actor) {
    throw new Error(`${actor} cannot withdraw ${commitmentId}`);
  }
  if (compareSituations(state.situation, commitment.dueSituation) >= 0) {
    throw new Error(
      `Commitment ${commitmentId} is already due at ${commitment.dueSituation}`,
    );
  }

  const withdrawn = resolveCommitment(
    state,
    commitmentId,
    "renegotiated",
    config,
  );
  const events = [...withdrawn.events];

  let next = withdrawn.state;
  if (replacement) {
    const created = createCommitment(next, {
      from: actor,
      to: replacement.to,
      contentId: replacement.templateId
        ? `template:${replacement.templateId}`
        : commitment.contentId,
      dueSituation: replacement.dueSituation,
      ...(replacement.templateId ? { templateId: replacement.templateId } : {}),
    });
    next = created.state;
    events.push(created.event);
  }

  return { state: next, events };
}

const TEMPLATE_DECISIONS: Record<
  NonNullable<Commitment["templateId"]>,
  DecisionKind[]
> = {
  T1: ["selection", "money", "announcement"],
  T2: [],
  T3: ["intel_whisper"],
  T4: ["captaincy", "selection_announcement"],
};

/**
 * Checks template promises that the acting role's next decision triggers.
 * T1/T4 are kept when a consult (or, for T4, a whisper) reached the promisee
 * at or after the promise was made; T3 is kept when the whispered intel
 * reference matches a purchase by the maker. Otherwise the promise breaks.
 */
export function checkTemplatePromise(
  state: GameState,
  actor: RoleId,
  decision: DecisionKind,
  target: RoleId,
  config: SystemConfig,
  intelRef?: string,
): CommitmentResolution[] {
  const templates = (
    Object.keys(TEMPLATE_DECISIONS) as NonNullable<Commitment["templateId"]>[]
  ).filter((templateId) => TEMPLATE_DECISIONS[templateId].includes(decision));
  if (templates.length === 0) return [];

  const open = state.commitments.filter(
    (commitment) =>
      commitment.from === actor &&
      commitment.to === target &&
      commitment.status === "open" &&
      commitment.templateId !== undefined &&
      templates.includes(commitment.templateId),
  );

  let current = state;
  const resolutions: CommitmentResolution[] = [];

  for (const commitment of open) {
    const madeAt = commitment.madeAtSituation;
    let satisfied = false;

    if (commitment.templateId === "T1" || commitment.templateId === "T4") {
      satisfied =
        current.consults.some(
          (consult) =>
            consult.chair === actor &&
            consult.role === target &&
            compareSituations(consult.cardId, madeAt) >= 0,
        ) ||
        (commitment.templateId === "T4" &&
          current.whispers.some(
            (whisper) =>
              whisper.from === actor &&
              whisper.to === target &&
              compareSituations(whisper.situation, madeAt) >= 0,
          ));
    } else if (commitment.templateId === "T3") {
      satisfied =
        intelRef !== undefined &&
        current.intelPurchases.some(
          (purchase) =>
            purchase.id === intelRef && purchase.role === actor,
        ) &&
        current.whispers.some(
          (whisper) =>
            whisper.from === actor &&
            whisper.to === target &&
            whisper.intelRef === intelRef,
        );
    }

    const result = satisfied
      ? keepTemplateCommitment(current, actor, commitment.templateId!, target, config)
      : breakCommitment(current, commitment.id, config);
    if (!result) continue;
    current = result.state;
    resolutions.push(result);
  }

  return resolutions;
}
