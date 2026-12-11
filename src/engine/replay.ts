import { canonicalJson, sha256 } from "./canonical";
import type { EngineEvent, GameState } from "./types";

export function stateHash(state: GameState): string {
  return sha256(canonicalJson(state));
}

export function eventLogHash(log: readonly EngineEvent[]): string {
  return sha256(canonicalJson(log));
}
