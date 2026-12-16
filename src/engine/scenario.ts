import type { BatchConfig } from "./types";
import { sponsorFlexibilityForAgenda } from "./types";

/**
 * Hidden batch parameters are fixed per batch. Sponsor Flexibility is not a
 * separate batch field: the Phase 3 pack derives it from the Sponsor's agenda
 * (A Low, B High, C Medium). Cards and intel both read it through here so a
 * data file never has to duplicate a derived value.
 */
export function scenarioValue(batch: BatchConfig, key: string): unknown {
  if (key === "sponsorFlexibility") {
    return sponsorFlexibilityForAgenda(batch.agendas.sponsor);
  }
  return (batch.scenario as Record<string, unknown>)[key];
}
