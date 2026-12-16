import {
  REPORT_SPECTRA,
  SPECTRUM_LABELS,
  spectrumPosition,
  type SpectrumPosition,
} from "./spectra";
import { createTrustMatrix } from "./trust";
import {
  ROLE_IDS,
  type BehaviourId,
  type CardChoice,
  type ClaimRecord,
  type Commitment,
  type FindingDefinition,
  type FindingLibrary,
  type GameState,
  type PollConfidence,
  type Role,
  type RoleId,
  type SystemConfig,
  type TrustCell,
} from "./types";
import type { BatchConfig } from "./types";

export interface FindingsPollFact {
  role: RoleId;
  subject: RoleId;
  phase: number;
  matched: boolean;
  confidence: PollConfidence;
}

export interface SilentWindowFact {
  situation: string;
  spoke: RoleId[];
}

export interface FindingsFacts {
  spectra: Partial<Record<BehaviourId, SpectrumPosition[]>>;
  polls: FindingsPollFact[];
  trust: { start: TrustCell[]; end: TrustCell[] };
  commitments: Commitment[];
  claims: ClaimRecord[];
  cardChoices: CardChoice[];
  silentWindows: SilentWindowFact[];
  roleNames: Record<RoleId, string>;
}

export interface Finding {
  id: string;
  key: string;
  label: string;
  line: string;
  questions: string[];
  context: Record<string, string | number>;
}

function roleName(facts: FindingsFacts, role: RoleId): string {
  return facts.roleNames[role] ?? role;
}

function renderLine(
  template: string,
  context: Record<string, string | number>,
): string {
  return template.replace(/\[([^\]]+)\]/g, (match, key: string) => {
    const value = context[key];
    return value === undefined ? match : String(value);
  });
}

interface Candidate {
  definition: FindingDefinition;
  line: string;
  context: Record<string, string | number>;
  order: number;
}

export function findingsFacts(
  state: GameState,
  batch: BatchConfig,
  config: SystemConfig,
  roles: readonly Role[],
  silentWindows: readonly SilentWindowFact[] = [],
): FindingsFacts {
  const spectra: Partial<Record<BehaviourId, SpectrumPosition[]>> = {};
  for (const spectrum of REPORT_SPECTRA) {
    spectra[spectrum] = ROLE_IDS.flatMap((role) => {
      const position = spectrumPosition(state.samples, role, spectrum);
      return position ? [position] : [];
    });
  }

  return {
    spectra,
    polls: state.pollAnswers.map((answer) => ({
      role: answer.role,
      subject: answer.subject,
      phase: answer.phase,
      matched: answer.optionId === batch.agendas[answer.subject],
      confidence: answer.confidence,
    })),
    trust: {
      start: createTrustMatrix(config),
      end: state.trust.map((cell) => ({ ...cell })),
    },
    commitments: state.commitments.map((commitment) => ({ ...commitment })),
    claims: state.claims.map((claim) => ({ ...claim })),
    cardChoices: state.cardChoices.map((choice) => ({ ...choice })),
    silentWindows: silentWindows.map((window) => ({
      ...window,
      spoke: [...window.spoke],
    })),
    roleNames: Object.fromEntries(
      roles.map((role) => [role.id, role.name]),
    ) as Record<RoleId, string>,
  };
}

function teamLean(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "team_lean") return [];
  const condition = definition.condition;
  const candidates: Candidate[] = [];

  for (const spectrum of REPORT_SPECTRA) {
    const people = facts.spectra[spectrum] ?? [];
    if (people.length < condition.minPeopleWithData) continue;

    const sorted = [...people].sort((a, b) => a.position - b.position);
    let best:
      | { range: number; magnitude: number; mean: number }
      | null = null;
    for (let start = 0; start < sorted.length; start++) {
      for (
        let end = start + condition.minPeople - 1;
        end < sorted.length;
        end++
      ) {
        const range = sorted[end]!.position - sorted[start]!.position;
        if (range > condition.window) break;
        const slice = sorted.slice(start, end + 1);
        const mean =
          slice.reduce((sum, person) => sum + person.position, 0) /
          slice.length;
        const magnitude = Math.abs(mean);
        if (magnitude < condition.minMeanMagnitude) continue;
        if (
          !best ||
          range > best.range ||
          (range === best.range && magnitude > best.magnitude)
        ) {
          best = { range, magnitude, mean };
        }
      }
    }

    if (best) {
      const context = { spectrum: SPECTRUM_LABELS[spectrum] };
      candidates.push({
        definition,
        line: renderLine(definition.line, context),
        context: { ...context, mean: best.mean, range: best.range },
        order: candidates.length,
      });
    }
  }

  return candidates;
}

function splitTeam(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "split_team") return [];
  const condition = definition.condition;
  const candidates: Candidate[] = [];

  for (const spectrum of REPORT_SPECTRA) {
    const people = facts.spectra[spectrum] ?? [];
    if (people.length < condition.minPeopleWithData) continue;
    const positions = people.map((person) => person.position);
    const range = Math.max(...positions) - Math.min(...positions);
    if (range <= condition.maxRange) continue;

    const context = { spectrum: SPECTRUM_LABELS[spectrum] };
    candidates.push({
      definition,
      line: renderLine(definition.line, context),
      context: { ...context, range },
      order: candidates.length,
    });
  }

  return candidates;
}

function misreadRole(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "misread_role") return [];
  const condition = definition.condition;
  const bySubject = new Map<RoleId, FindingsPollFact[]>();

  for (const answer of facts.polls) {
    if (answer.phase !== condition.pollPhase) continue;
    const rows = bySubject.get(answer.subject) ?? [];
    rows.push(answer);
    bySubject.set(answer.subject, rows);
  }

  const candidates: Candidate[] = [];
  for (const role of ROLE_IDS) {
    const rows = bySubject.get(role) ?? [];
    if (rows.length !== condition.guessers) continue;
    const correct = rows.filter((row) => row.matched).length;
    if (correct > condition.maxCorrect) continue;

    const context = { role: roleName(facts, role) };
    candidates.push({
      definition,
      line: renderLine(definition.line, context),
      context: { ...context, correct },
      order: candidates.length,
    });
  }

  return candidates;
}

function sureAndWrong(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "sure_and_wrong") return [];
  const condition = definition.condition;
  const byPhase = new Map<number, number>();

  for (const answer of facts.polls) {
    if (answer.confidence !== "sure" || answer.matched) continue;
    byPhase.set(answer.phase, (byPhase.get(answer.phase) ?? 0) + 1);
  }

  const candidates: Candidate[] = [];
  for (const [phase, count] of [...byPhase.entries()].sort(
    ([a], [b]) => a - b,
  )) {
    if (count < condition.minSureWrong) continue;
    candidates.push({
      definition,
      line: definition.line,
      context: { phase, count },
      order: candidates.length,
    });
  }

  return candidates;
}

function largestTrustFall(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "largest_trust_fall") return [];
  const condition = definition.condition;
  const start = new Map(
    facts.trust.start.map((cell) => [`${cell.from}:${cell.to}`, cell.value]),
  );

  let best:
    | { from: RoleId; to: RoleId; drop: number }
    | null = null;
  for (const cell of facts.trust.end) {
    const before = start.get(`${cell.from}:${cell.to}`) ?? cell.value;
    const drop = before - cell.value;
    if (!best || drop > best.drop) {
      best = { from: cell.from, to: cell.to, drop };
    }
  }

  if (!best || best.drop < condition.minDrop) return [];
  const context = {
    from: roleName(facts, best.from),
    to: roleName(facts, best.to),
  };
  return [
    {
      definition,
      line: renderLine(definition.line, context),
      context: { ...context, drop: best.drop },
      order: 0,
    },
  ];
}

function silentPattern(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "silent_pattern") return [];
  const condition = definition.condition;
  const windows = facts.silentWindows.slice(0, condition.windows);
  if (windows.length < condition.windows) return [];

  const firstSpeakers = windows.map((window) => window.spoke[0]);
  const same =
    firstSpeakers[0] !== undefined &&
    firstSpeakers.every((role) => role === firstSpeakers[0]);

  if (same) {
    return [
      {
        definition,
        line: definition.line,
        context: { role: roleName(facts, firstSpeakers[0]!) },
        order: 0,
      },
    ];
  }

  const silent = windows.filter((window) => window.spoke.length === 0).length;
  if (silent >= condition.noneAtLeast) {
    return [
      {
        definition,
        line: renderLine(definition.lineNoSpeaker ?? definition.line, {
          windows: silent,
        }),
        context: { windows: silent },
        order: 0,
      },
    ];
  }

  return [];
}

function breachUnseen(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "breach_unseen") return [];
  const found = facts.commitments.some(
    (commitment) =>
      commitment.status === "broken" && commitment.foundOut === false,
  );
  return found
    ? [
        {
          definition,
          line: definition.line,
          context: {},
          order: 0,
        },
      ]
    : [];
}

function creditPattern(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "credit_pattern") return [];
  const choice = facts.cardChoices.find((candidate) => candidate.cardId === "S17");
  const tag = choice?.logTags?.ego;
  if (!tag || !definition.condition.tags.includes(tag)) return [];
  return [
    {
      definition,
      line: renderLine(definition.line, {}),
      context: { pattern: tag },
      order: 0,
    },
  ];
}

function concealment(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "concealment") return [];
  const falseClaim = facts.claims.find(
    (claim) => claim.kind === "claim" && claim.truth === false,
  );
  const s14 = facts.cardChoices.find((choice) => choice.cardId === "S14");
  const s14Hit =
    s14 !== undefined &&
    definition.condition.s14Options.includes(s14.optionId);

  if (!falseClaim && !s14Hit) return [];
  return [
    {
      definition,
      line: definition.line,
      context: {
        ...(falseClaim ? { claim: falseClaim.claimId } : {}),
        ...(s14Hit ? { s14: s14.optionId } : {}),
      },
      order: 0,
    },
  ];
}

function delegation(
  facts: FindingsFacts,
  definition: FindingDefinition,
): Candidate[] {
  if (definition.condition.kind !== "delegation") return [];
  const picks = facts.cardChoices.filter(
    (choice) => choice.delegateChoiceId !== undefined,
  ).length;
  if (picks < definition.condition.minPicks) return [];
  return [
    {
      definition,
      line: definition.line,
      context: { picks },
      order: 0,
    },
  ];
}

const DETECTORS: Record<
  FindingDefinition["condition"]["kind"],
  (facts: FindingsFacts, definition: FindingDefinition) => Candidate[]
> = {
  team_lean: teamLean,
  split_team: splitTeam,
  misread_role: misreadRole,
  sure_and_wrong: sureAndWrong,
  largest_trust_fall: largestTrustFall,
  silent_pattern: silentPattern,
  breach_unseen: breachUnseen,
  credit_pattern: creditPattern,
  concealment,
  delegation,
};

/**
 * Picks up to `maxFindings` in priority order. F1 and F2 describe the same
 * kind of team shape, so at most `maxLeanSplit` of them are kept together.
 */
export function selectFindings(
  facts: FindingsFacts,
  library: FindingLibrary,
): Finding[] {
  const candidates = library.findings.flatMap((definition) =>
    DETECTORS[definition.condition.kind](facts, definition),
  );
  const priority = new Map(
    library.priority.map((id, index) => [id, index]),
  );
  candidates.sort((a, b) => {
    const left = priority.get(a.definition.id) ?? Number.MAX_SAFE_INTEGER;
    const right = priority.get(b.definition.id) ?? Number.MAX_SAFE_INTEGER;
    return left - right || a.order - b.order;
  });

  const selected: Finding[] = [];
  let leanSplit = 0;
  for (const candidate of candidates) {
    if (selected.length >= library.maxFindings) break;
    const lean =
      candidate.definition.id === "F1" || candidate.definition.id === "F2";
    if (lean && leanSplit >= library.maxLeanSplit) continue;

    selected.push({
      id: candidate.definition.id,
      key: candidate.definition.key,
      label: candidate.definition.label,
      line: candidate.line,
      questions: [...candidate.definition.questions],
      context: { ...candidate.context },
    });
    if (lean) leanSplit += 1;
  }

  return selected;
}
