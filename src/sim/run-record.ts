import { ROLE_IDS, type RoleId } from "../engine/types";
import { BOT_STRATEGIES, type BotStrategyId } from "./bots";
import type { SimAction } from "./runner";

export interface RunRecord {
  schemaVersion: 1;
  batchId: string;
  strategy: BotStrategyId;
  seed: number;
  fixture: boolean;
  actions: SimAction[];
  stateHash: string;
  eventLogHash: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseAction(value: unknown, index: number): SimAction {
  if (!isObject(value) || typeof value.type !== "string") {
    throw new Error(`Run record action ${index + 1} is not an action`);
  }

  if (value.type === "select_option") {
    const addonIds = value.addonIds;
    if (
      typeof value.cardId !== "string" ||
      typeof value.optionId !== "string" ||
      !Array.isArray(addonIds) ||
      !addonIds.every((id): id is string => typeof id === "string")
    ) {
      throw new Error(`Run record action ${index + 1} is an invalid option choice`);
    }
    return {
      type: "select_option",
      cardId: value.cardId,
      optionId: value.optionId,
      addonIds,
    };
  }

  if (value.type === "reply") {
    if (
      typeof value.cardId !== "string" ||
      typeof value.optionId !== "string" ||
      typeof value.role !== "string" ||
      !ROLE_IDS.includes(value.role as RoleId) ||
      typeof value.choiceId !== "string"
    ) {
      throw new Error(`Run record action ${index + 1} is an invalid reply`);
    }
    return {
      type: "reply",
      cardId: value.cardId,
      optionId: value.optionId,
      role: value.role as RoleId,
      choiceId: value.choiceId,
    };
  }

  if (
    value.type === "advance_situation" ||
    value.type === "close_phase" ||
    value.type === "advance_phase"
  ) {
    return { type: value.type };
  }

  throw new Error(`Run record action ${index + 1} has unknown type "${value.type}"`);
}

export function serializeRunRecord(record: RunRecord): string {
  return `${JSON.stringify(record, null, 2)}\n`;
}

export function parseRunRecord(text: string): RunRecord {
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch {
    throw new Error("Run record is not valid JSON");
  }

  if (!isObject(data)) throw new Error("Run record must be an object");
  if (data.schemaVersion !== 1) throw new Error("Run record schemaVersion must be 1");
  if (typeof data.batchId !== "string") throw new Error("Run record is missing batchId");
  if (
    typeof data.strategy !== "string" ||
    !BOT_STRATEGIES.includes(data.strategy as BotStrategyId)
  ) {
    throw new Error("Run record has an unknown strategy");
  }
  if (typeof data.seed !== "number" || !Number.isInteger(data.seed)) {
    throw new Error("Run record has an invalid seed");
  }
  if (typeof data.fixture !== "boolean") {
    throw new Error("Run record is missing the fixture flag");
  }
  if (!Array.isArray(data.actions)) throw new Error("Run record is missing actions");
  if (typeof data.stateHash !== "string") throw new Error("Run record is missing stateHash");
  if (typeof data.eventLogHash !== "string") {
    throw new Error("Run record is missing eventLogHash");
  }

  return {
    schemaVersion: 1,
    batchId: data.batchId,
    strategy: data.strategy as BotStrategyId,
    seed: data.seed,
    fixture: data.fixture,
    actions: data.actions.map(parseAction),
    stateHash: data.stateHash,
    eventLogHash: data.eventLogHash,
  };
}
