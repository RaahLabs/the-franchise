import {
  cardActor,
  delegateChoiceAvailable,
  optionAvailable,
  replyChoiceAvailable,
} from "./resolve";
import { meetsRequirement } from "./auction";
import { findRole, roleKpi } from "./scorecard";
import type {
  Card,
  CardInsert,
  CardReply,
  GameState,
  Role,
  RoleId,
  SystemConfig,
} from "./types";

export interface ParticipantOptionView {
  id: string;
  label: string;
  bandwidthCost: number;
}

export interface ParticipantAddonView {
  id: string;
  label: string;
  cost: number;
}

export interface ParticipantReplyView {
  id: string;
  label: string;
}

export interface CardViewContext {
  roles: readonly Role[];
  config: SystemConfig;
  /** Mirrors ResolveContext.requirementMet for the purse/top-up gates. */
  requirementMet?: (requires: string) => boolean;
}

export interface ParticipantDelegateMenuView {
  optionId: string;
  label: string;
  choices: ParticipantReplyView[];
}

export interface ParticipantCardView {
  kind: "participant";
  id: string;
  phase: number;
  title: string;
  scene: string;
  timeBoxMin: number;
  restateStep: boolean;
  inserts: { role: RoleId; text: string }[];
  options: ParticipantOptionView[];
  addons: ParticipantAddonView[];
  chosenOptionId?: string;
  chosenAddonIds?: string[];
  alreadyReplied: boolean;
  reply: { choices: ParticipantReplyView[] } | null;
  /** The viewer's available sub-menu when they are the delegate (S12 A). */
  delegateMenu: ParticipantDelegateMenuView | null;
}

export interface FacilitatorCardView {
  kind: "facilitator";
  card: Card;
  choice?: { optionId: string; addonIds: string[] };
  replies: { role: RoleId; choiceId: string }[];
}

export type CardView = ParticipantCardView | FacilitatorCardView;

export type CardViewer = RoleId | "facilitator";

/**
 * Section 0: players never see effect numbers, trust deltas, outcomes or
 * other roles' private inserts. The card's facilitator notes are also hidden.
 * This projection is the only card shape a participant client should receive.
 */
/**
 * Mirrors the reply gates in `resolveCardReply` so a participant is never
 * shown a reply that would fail when they choose it.
 */
function replyDefOpens(
  reply: CardReply,
  state: GameState,
  card: Card,
  optionId: string,
  role: RoleId,
): boolean {
  if (reply.role !== role) return false;
  if (
    reply.requiresTag &&
    !state.replyChoices.some(
      (record) => record.cardId === card.id && record.tag === reply.requiresTag,
    )
  ) {
    return false;
  }
  if (reply.requiresOptionTag) {
    const option = card.options.find((candidate) => candidate.id === optionId);
    const choiceRecord = state.cardChoices.find(
      (record) => record.cardId === card.id,
    );
    const tags = new Set<string>([
      ...Object.values(option?.logTags ?? {}),
      ...Object.values(card.logTags?.[optionId] ?? {}),
      ...Object.values(choiceRecord?.logTags ?? {}),
    ]);
    for (const addonId of choiceRecord?.addonIds ?? []) {
      const addon = card.addons?.find((candidate) => candidate.id === addonId);
      for (const tag of Object.values(addon?.logTags ?? {})) tags.add(tag);
    }
    if (!tags.has(reply.requiresOptionTag)) return false;
  }
  if (reply.requiresFlag) {
    const value = state.flags[reply.requiresFlag.flag];
    const expected = reply.requiresFlag.equals ?? true;
    if (value !== expected) return false;
  }
  return true;
}

/**
 * S17's insert goes to whichever of the two roles has the higher current KPI.
 * A tie goes to the primary role, earlier in ROLE_IDS (Star), matching the
 * role-order tie break used by the trust-order reveals.
 */
function insertRecipient(
  insert: CardInsert,
  state: GameState,
  context: CardViewContext,
): RoleId {
  if (!insert.roleByHigherKpi) return insert.role;
  const evaluate = (role: RoleId) =>
    roleKpi(state, findRole(context.roles, role), context.config);
  const primary = evaluate(insert.role);
  const alternative = evaluate(insert.roleByHigherKpi);
  return alternative > primary ? insert.roleByHigherKpi : insert.role;
}

function meetsOptionRequirement(
  requires: string | null | undefined,
  state: GameState,
  context: CardViewContext,
): boolean {
  if (requires === undefined || requires === null || requires === "") return true;
  return context.requirementMet
    ? context.requirementMet(requires)
    : meetsRequirement(state, requires, context.config);
}

function participantCardView(
  state: GameState,
  card: Card,
  viewer: RoleId,
  context: CardViewContext,
): ParticipantCardView {
  const chair = cardActor(state);
  const availableOptions = card.options.filter(
    (option) =>
      optionAvailable(option, state, chair) &&
      meetsOptionRequirement(option.requires, state, context),
  );
  const choice = state.cardChoices.find(
    (candidate) => candidate.cardId === card.id,
  );
  const alreadyReplied = state.replyChoices.some(
    (candidate) => candidate.cardId === card.id && candidate.role === viewer,
  );

  let delegateMenu: ParticipantDelegateMenuView | null = null;
  if (!choice) {
    for (const option of availableOptions) {
      const delegate = option.delegate;
      if (delegate?.role !== viewer) continue;
      const choices = delegate.choices
        .filter((candidate) => delegateChoiceAvailable(candidate, state, chair))
        .map((candidate) => ({ id: candidate.id, label: candidate.label }));
      if (choices.length > 0) {
        delegateMenu = { optionId: option.id, label: delegate.label, choices };
        break;
      }
    }
  }

  let reply: ParticipantCardView["reply"] = null;
  if (choice && !alreadyReplied) {
    const replyDef = (card.replies ?? []).find(
      (candidate) =>
        candidate.toOption === choice.optionId && candidate.role === viewer,
    );
    if (replyDef && replyDefOpens(replyDef, state, card, choice.optionId, viewer)) {
      const choices = replyDef.choices
        .filter((candidate) =>
          replyChoiceAvailable(candidate, state, state.chair),
        )
        .map((candidate) => ({
          id: candidate.id,
          label: candidate.label,
        }));
      if (choices.length > 0) reply = { choices };
    }
  }

  return {
    kind: "participant",
    id: card.id,
    phase: card.phase,
    title: card.title,
    scene: card.scene,
    timeBoxMin: card.timeBoxMin,
    restateStep: card.restateStep === true,
    inserts: card.inserts
      .filter((insert) => insertRecipient(insert, state, context) === viewer)
      .map((insert) => ({ role: viewer, text: insert.text })),
    options: availableOptions.map((option) => ({
      id: option.id,
      label: option.label,
      bandwidthCost: option.bandwidthCost,
    })),
    addons: (card.addons ?? []).map((addon) => ({
      id: addon.id,
      label: addon.label,
      cost: addon.cost,
    })),
    ...(choice
      ? {
          chosenOptionId: choice.optionId,
          chosenAddonIds: [...choice.addonIds],
        }
      : {}),
    alreadyReplied,
    reply,
    delegateMenu,
  };
}

export function projectCard(
  state: GameState,
  card: Card,
  viewer: CardViewer,
  context: CardViewContext,
): CardView {
  if (viewer === "facilitator") {
    const choice = state.cardChoices.find(
      (candidate) => candidate.cardId === card.id,
    );
    return {
      kind: "facilitator",
      card,
      ...(choice
        ? { choice: { optionId: choice.optionId, addonIds: [...choice.addonIds] } }
        : {}),
      replies: state.replyChoices
        .filter((candidate) => candidate.cardId === card.id)
        .map((candidate) => ({
          role: candidate.role,
          choiceId: candidate.choiceId,
        })),
    };
  }

  return participantCardView(state, card, viewer, context);
}
