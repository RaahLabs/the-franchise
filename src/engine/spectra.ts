import type {
  BehaviourId,
  BehaviourSample,
  RoleId,
} from "./types";

export const REPORT_SPECTRA: readonly BehaviourId[] = [
  "probing",
  "perspective_taking",
  "sharing",
  "commitments",
  "confrontation",
  "dialogue",
  "risk",
  "ideas",
  "goal",
  "quality_vs_quantity",
  "ego",
  "power",
];

export const SPECTRUM_LABELS: Record<BehaviourId, string> = {
  probing: "Probing",
  perspective_taking: "Perspective-taking",
  sharing: "Sharing",
  commitments: "Commitments",
  confrontation: "Confrontation",
  dialogue: "Dialogue",
  risk: "Risk",
  ideas: "Ideas",
  goal: "Goal",
  quality_vs_quantity: "Quality vs quantity",
  ego: "Ego",
  power: "Power",
};

/**
 * D42's pole values. A sample is -1, 0 or +1; a person's position is the mean
 * of their samples. Aggregate spectra (probing, power) are scored per
 * situation rather than per tag, so their individual poles are neutral here.
 */
const POLE_VALUES: Partial<Record<BehaviourId, Record<string, number>>> = {
  probing: { asks: 0, investigates: 0 },
  perspective_taking: { reads: 1 },
  sharing: { shares_openly: 1, holds_close: -1 },
  commitments: {
    kept: 1,
    renegotiated: 0,
    renegotiated_openly: 0,
    broken: -1,
  },
  confrontation: {
    avoid: -1,
    appease: -1,
    third_party: 0,
    direct: 1,
    direct_private: 1,
    group_direct: 1,
    public_oppose: 1,
  },
  dialogue: { opens: 1, initiates: 1, later: 0, none: -1 },
  risk: { safe: -1, hedge: 0, bold: 1 },
  ideas: { proven: -1, new: 1, pitches: 1, declines: -1 },
  goal: { role_first: -1, team_first: 1 },
  quality_vs_quantity: {
    breadth: -1,
    depth: 1,
    mixed: 0,
    spread: -1,
    focus: 1,
  },
  ego: {
    ego_hold: -1,
    ego_deflect: -1,
    ego_yield: 1,
    credit_shared: 1,
    reverses: 1,
    accepts_overrule: 1,
    accepted_overrule: 1,
    accepted_blame: 1,
  },
};

export interface SpectrumPosition {
  role: RoleId;
  position: number;
  samples: number;
}

export function poleValue(
  spectrum: BehaviourId,
  pole: string,
): number | undefined {
  return POLE_VALUES[spectrum]?.[pole];
}

/**
 * A position needs at least three mapped samples, matching the marker rule.
 * Unmapped poles are ignored rather than counted as zero.
 */
export function spectrumPosition(
  samples: readonly BehaviourSample[],
  role: RoleId,
  spectrum: BehaviourId,
  minimumSamples = 3,
): SpectrumPosition | null {
  const values = samples
    .filter(
      (sample) => sample.player === role && sample.spectrum === spectrum,
    )
    .map((sample) => poleValue(spectrum, sample.pole))
    .filter((value): value is number => value !== undefined);

  if (values.length < minimumSamples) return null;
  return {
    role,
    position: values.reduce((sum, value) => sum + value, 0) / values.length,
    samples: values.length,
  };
}
