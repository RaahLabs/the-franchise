import type { EngineEvent } from "./types";

export type NewEngineEvent = Omit<EngineEvent, "seq">;

export function appendEvent(
  log: readonly EngineEvent[],
  event: NewEngineEvent,
): EngineEvent[] {
  return [...log, { ...event, seq: log.length + 1 }];
}

export function appendEvents(
  log: readonly EngineEvent[],
  events: readonly NewEngineEvent[],
): EngineEvent[] {
  let next = [...log];
  for (const event of events) next = appendEvent(next, event);
  return next;
}
