import type {
  BehaviourId,
  BehaviourSample,
  BehaviourSampleTag,
  RoleId,
  SampleSource,
} from "./types";

export interface SampleInput {
  player: RoleId;
  cardId: string;
  situation: string;
  tag: BehaviourSampleTag;
  source: SampleSource;
}

export interface SampleResult {
  samples: BehaviourSample[];
  added: BehaviourSample[];
}

/**
 * One sample per player, card and spectrum. A chair decision is primary; a
 * tagged reply, add-on, idea, consult, intel purchase, whisper initiation or
 * restate read is secondary. Repeats are ignored rather than double-counted.
 */
export function recordSample(
  samples: readonly BehaviourSample[],
  input: SampleInput,
): SampleResult {
  const exists = samples.some(
    (sample) =>
      sample.player === input.player &&
      sample.cardId === input.cardId &&
      sample.spectrum === input.tag.spectrum,
  );
  if (exists) return { samples: [...samples], added: [] };

  const sample: BehaviourSample = {
    player: input.player,
    cardId: input.cardId,
    situation: input.situation,
    spectrum: input.tag.spectrum,
    pole: input.tag.pole,
    source: input.source,
  };
  return { samples: [...samples, sample], added: [sample] };
}

export function recordSamples(
  samples: readonly BehaviourSample[],
  inputs: readonly SampleInput[],
): SampleResult {
  let next = [...samples];
  const added: BehaviourSample[] = [];
  for (const input of inputs) {
    const result = recordSample(next, input);
    next = result.samples;
    added.push(...result.added);
  }
  return { samples: next, added };
}

/**
 * The action-based secondary samples. They mirror the behaviour each closed
 * action evidences without reading any free text.
 */
export const ACTION_SAMPLE_TAGS = {
  consult: { spectrum: "perspective_taking", pole: "reads" },
  intel: { spectrum: "probing", pole: "investigates" },
  whisper_initiation: { spectrum: "dialogue", pole: "opens" },
  restate_read: { spectrum: "perspective_taking", pole: "reads" },
  idea_pick: { spectrum: "ideas", pole: "pitches" },
} as const satisfies Record<string, BehaviourSampleTag>;

export type ActionSampleKind = keyof typeof ACTION_SAMPLE_TAGS;

export interface SpectrumDots {
  spectrum: BehaviourId;
  samples: number;
  enoughData: boolean;
  poles: { pole: string; count: number }[];
}

/**
 * Participant reports show a spectrum with one dot per sample, never a
 * decimal or a ranking. Fewer than three samples returns "not enough data"
 * instead of a marker.
 */
export function spectrumReading(
  samples: readonly BehaviourSample[],
  player: RoleId,
  spectrum: BehaviourId,
  minimumSamples = 3,
): SpectrumDots {
  const relevant = samples.filter(
    (sample) => sample.player === player && sample.spectrum === spectrum,
  );
  const counts = new Map<string, number>();
  for (const sample of relevant) {
    counts.set(sample.pole, (counts.get(sample.pole) ?? 0) + 1);
  }

  return {
    spectrum,
    samples: relevant.length,
    enoughData: relevant.length >= minimumSamples,
    poles: [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([pole, count]) => ({ pole, count })),
  };
}

/** The team view uses every sample; there is no per-person threshold. */
export function teamSpectrumReading(
  samples: readonly BehaviourSample[],
  spectrum: BehaviourId,
): SpectrumDots {
  const relevant = samples.filter((sample) => sample.spectrum === spectrum);
  const counts = new Map<string, number>();
  for (const sample of relevant) {
    counts.set(sample.pole, (counts.get(sample.pole) ?? 0) + 1);
  }
  return {
    spectrum,
    samples: relevant.length,
    enoughData: relevant.length > 0,
    poles: [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([pole, count]) => ({ pole, count })),
  };
}
