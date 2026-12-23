import { COURT_STRINGS_SETTINGS } from "../../ParticleZooConstants.js";

/**
 * courtStrings.ts
 *
 * Builds the Reaction Court's verdict sentences and energy line from the
 * judgement, so the panels and the screen summary say the same thing.
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { formatScientific } from "../../common/model/formatting.js";
import type { Particle } from "../../common/model/particleCatalog.js";
import { SPOKEN_NAME_DEPENDENCIES, spokenParticle } from "../../common/view/spokenNames.js";
import { stringPropertiesOf } from "../../common/view/stringPropertiesOf.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { Reaction } from "../model/ReactionCourtModel.js";
import { compareLifetime, type ForbiddenReason, type Force, type Judgement } from "../model/reactionRules.js";

type CourtStrings = ReturnType<StringManager["getReactionCourtStrings"]>;
type CourtStringPropertyKey = Extract<keyof CourtStrings, `${string}StringProperty`>;

/** Every string the functions below can use; text built from them must depend on all of these. */
export const COURT_TEXT_DEPENDENCIES: readonly TReadOnlyProperty<unknown>[] = stringPropertiesOf(
  StringManager.getInstance().getReactionCourtStrings(),
);

/** The same for the spoken versions. */
export const SPOKEN_COURT_TEXT_DEPENDENCIES: readonly TReadOnlyProperty<unknown>[] = [
  ...COURT_TEXT_DEPENDENCIES,
  ...stringPropertiesOf(StringManager.getInstance().getReactionCourtA11yStrings()),
  ...SPOKEN_NAME_DEPENDENCIES,
];

function get(key: CourtStringPropertyKey): string {
  return StringManager.getInstance().getReactionCourtStrings()[key].value;
}

const REASON_KEYS: Readonly<Record<ForbiddenReason, CourtStringPropertyKey>> = {
  charge: "reasonChargeStringProperty",
  baryon: "reasonBaryonStringProperty",
  electron: "reasonElectronStringProperty",
  muon: "reasonMuonStringProperty",
  tau: "reasonTauStringProperty",
  strangeness: "reasonFlavorJumpStringProperty",
  energy: "reasonEnergyStringProperty",
  momentum: "reasonMomentumStringProperty",
  flavorJump: "reasonFlavorJumpStringProperty",
};

const LIFETIME_KEYS: Readonly<Record<Force, CourtStringPropertyKey>> = {
  strong: "lifetimeStrongStringProperty",
  electromagnetic: "lifetimeEmStringProperty",
  weak: "lifetimeWeakStringProperty",
};

/**
 * The verdict and, for an allowed decay, the lifetime its force implies, the
 * parent's measured lifetime and why the two differ when they do. The measured
 * value covers every way the parent decays, not only the one on trial.
 * @param nameOf - how to write a particle: its symbol, or its spoken name
 */
export function verdictSentences(
  judgement: Judgement,
  before: readonly Particle[],
  nameOf: (particle: Particle) => string = (particle) => particle.symbol,
): { verdict: string; measured: string } {
  const v = judgement.verdict;
  let verdict: string;
  if (v.kind === "incomplete") {
    verdict = get("incompleteStringProperty");
  } else if (v.kind === "forbidden") {
    verdict = StringUtils.fillIn(get("forbiddenPatternStringProperty"), {
      reasons: v.reasons.map((r) => get(REASON_KEYS[r])).join("; "),
    });
  } else if (v.force === "weak") {
    verdict = get(v.flavorChanges ? "allowedWeakFlavorStringProperty" : "allowedWeakStringProperty");
  } else {
    verdict = get(v.force === "strong" ? "allowedStrongStringProperty" : "allowedEmStringProperty");
  }
  let measured = "";
  const parent = before[0];
  // Nothing decays in a collision, so no lifetime applies. A stable parent has no allowed decay.
  if (v.kind === "allowed" && judgement.isDecay && parent && parent.lifetime !== null) {
    verdict = `${verdict} ${get(LIFETIME_KEYS[v.force])}`;
    measured = StringUtils.fillIn(get("measuredPatternStringProperty"), {
      particle: nameOf(parent),
      value: formatScientific(parent.lifetime),
    });
    const comparison = compareLifetime(v.force, parent.lifetime);
    if (comparison !== "expected") {
      measured = `${measured}. ${get(comparison === "slower" ? "lifetimeSlowerStringProperty" : "lifetimeFasterStringProperty")}`;
    }
  }
  return { verdict, measured };
}

/** "neutron before the arrow; proton, electron after it", for screen readers. */
export function spokenReaction({ before, after }: Reaction): string {
  const a11y = StringManager.getInstance().getReactionCourtA11yStrings();
  if (before.length + after.length === 0) {
    return a11y.emptyReactionStringProperty.value;
  }
  const side = (particles: readonly Particle[]) =>
    particles.length === 0 ? a11y.emptySideStringProperty.value : particles.map(spokenParticle).join(", ");
  return StringUtils.fillIn(a11y.reactionPatternStringProperty.value, { before: side(before), after: side(after) });
}

/** Energy line for the ledger. */
export function energyLine(judgement: Judgement, before: readonly Particle[], after: readonly Particle[]): string {
  const total = (ps: readonly Particle[]) => ps.reduce((t, p) => t + p.mass, 0);
  const round = (m: number) => `${Number(m.toPrecision(COURT_STRINGS_SETTINGS.ROUND_SIGNIFICANT_FIGURES))}`;
  // Merging into a lighter particle releases nothing: it cannot happen, so show only the masses.
  if (judgement.isDecay || !judgement.momentumAllowed) {
    return StringUtils.fillIn(get("massDecayPatternStringProperty"), {
      before: round(total(before)),
      after: round(total(after)),
    });
  }
  return judgement.massBalance >= 0
    ? StringUtils.fillIn(get("massCollisionFreeStringProperty"), { value: round(judgement.massBalance) })
    : StringUtils.fillIn(get("massCollisionPatternStringProperty"), { value: round(-judgement.massBalance) });
}
