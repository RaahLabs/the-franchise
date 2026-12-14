import {
  ROLE_IDS,
  type AgendaId,
  type RoleId,
} from "./types";

export type AgendaTilt = -1 | 0 | 1;

/**
 * Content Pack 1 agenda tilts. -1 leans Star-central, 0 is neutral, +1 leans
 * Young/new-era. A batch assigns one agenda per role; the pair conflict is
 * the absolute difference between the two tilts.
 */
export const AGENDA_TILTS: Record<RoleId, Record<AgendaId, AgendaTilt>> = {
  owner: { A: 0, B: 1, C: 1 },
  gm: { A: 0, B: 0, C: 0 },
  coach: { A: -1, B: 1, C: 0 },
  star: { A: -1, B: 1, C: 1 },
  young: { A: 0, B: 1, C: 0 },
  sponsor: { A: -1, B: 1, C: 0 },
};

export type AgendaSet = Record<RoleId, AgendaId>;

/** Sum of the 15 unordered role-pair tilt differences. */
export function tiltScore(agendas: AgendaSet): number {
  let total = 0;
  for (let i = 0; i < ROLE_IDS.length; i++) {
    for (let j = i + 1; j < ROLE_IDS.length; j++) {
      const a = AGENDA_TILTS[ROLE_IDS[i]!][agendas[ROLE_IDS[i]!]];
      const b = AGENDA_TILTS[ROLE_IDS[j]!][agendas[ROLE_IDS[j]!]];
      total += Math.abs(a - b);
    }
  }
  return total;
}

export interface AgendaCombination {
  agendas: AgendaSet;
  score: number;
  tag: "hot" | "standard";
}

const AGENDA_IDS: AgendaId[] = ["A", "B", "C"];

/**
 * Enumerates all 729 agenda combinations in role order. The top third by
 * score is Hot, with ties broken by that enumeration order so exactly 243
 * combinations carry the tag.
 */
export function agendaCombinations(): AgendaCombination[] {
  const sets: AgendaSet[] = [];
  const build = (index: number, current: Partial<AgendaSet>): void => {
    if (index === ROLE_IDS.length) {
      sets.push(current as AgendaSet);
      return;
    }
    const role = ROLE_IDS[index]!;
    for (const agenda of AGENDA_IDS) {
      build(index + 1, { ...current, [role]: agenda });
    }
  };
  build(0, {});

  const scored = sets.map((agendas) => ({
    agendas,
    score: tiltScore(agendas),
  }));
  const ranked = scored
    .map((combination, index) => ({ ...combination, index }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  const hot = new Set(
    ranked.slice(0, Math.ceil(scored.length / 3)).map(({ index }) => index),
  );

  return scored.map((combination, index) => ({
    ...combination,
    tag: hot.has(index) ? "hot" : "standard",
  }));
}

export function conflictTagFor(agendas: AgendaSet): "hot" | "standard" {
  return agendaCombinations().find(
    (combination) =>
      ROLE_IDS.every((role) => combination.agendas[role] === agendas[role]),
  )!.tag;
}
