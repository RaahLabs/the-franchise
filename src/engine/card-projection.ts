import type {
  Card,
  GameState,
  RoleId,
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
function participantCardView(
  state: GameState,
  card: Card,
  viewer: RoleId,
): ParticipantCardView {
  const choice = state.cardChoices.find(
    (candidate) => candidate.cardId === card.id,
  );
  const alreadyReplied = state.replyChoices.some(
    (candidate) => candidate.cardId === card.id && candidate.role === viewer,
  );

  let reply: ParticipantCardView["reply"] = null;
  if (choice && !alreadyReplied) {
    const replyDef = (card.replies ?? []).find(
      (candidate) =>
        candidate.toOption === choice.optionId && candidate.role === viewer,
    );
    if (replyDef) {
      reply = {
        choices: replyDef.choices.map((candidate) => ({
          id: candidate.id,
          label: candidate.label,
        })),
      };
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
      .filter((insert) => insert.role === viewer)
      .map((insert) => ({ role: insert.role, text: insert.text })),
    options: card.options.map((option) => ({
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
  };
}

export function projectCard(
  state: GameState,
  card: Card,
  viewer: CardViewer,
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

  return participantCardView(state, card, viewer);
}
