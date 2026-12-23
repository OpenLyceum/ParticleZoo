/**
 * reactionRules.ts
 *
 * Judges a proposed reaction or decay. The ledger compares the before and
 * after totals of charge Q, baryon number B, the three lepton numbers and
 * strangeness S (plus charm and beauty, which behave like S), and checks
 * mass–energy:
 *
 *  - a decay (one particle before) needs m_before > Σ m_after: with nothing
 *    released, the products could not move apart (e⁻ → e⁻ γ);
 *  - a collision (two before) can always be supplied with enough kinetic
 *    energy, so it reports the extra rest energy it must provide.
 *
 * A single product must also carry all the momentum. A particle at rest cannot
 * become one lighter particle, and two particles cannot merge into one lighter
 * than their combined mass.
 *
 * Verdict, in order:
 *  1. Q, B or a lepton number not conserved → forbidden, whatever the force.
 *  2. A decay without enough rest energy, or a single product that cannot
 *     balance momentum → forbidden.
 *  3. Strangeness (or charm, beauty) changes by 2 or more → forbidden: the
 *     weak interaction changes flavour one unit at a time.
 *  4. Otherwise allowed, by the strongest force whose rules it obeys:
 *     neutrinos, or a change in S, C or beauty → weak;
 *     photons (or charged leptons, with no neutrinos) → electromagnetic;
 *     hadrons only, all flavours conserved → strong.
 *
 * Angular momentum and spin are not checked; the ledger says so.
 */

import type { Particle } from "../../common/model/particleCatalog.js";
import { REACTION_COURT } from "../../ParticleZooConstants.js";

const LEDGER_KEYS = ["charge", "baryon", "electron", "muon", "tau", "strangeness"] as const;
type LedgerKey = (typeof LEDGER_KEYS)[number];

const FORCES = ["strong", "electromagnetic", "weak"] as const;
export type Force = (typeof FORCES)[number];

type LedgerRow = {
  readonly key: LedgerKey;
  readonly before: number;
  readonly after: number;
  /** For strangeness, a one-unit change is allowed (weakly), so it is not a violation. */
  readonly conserved: boolean;
};

type Verdict =
  | { readonly kind: "incomplete" }
  | { readonly kind: "forbidden"; readonly reasons: readonly ForbiddenReason[] }
  | { readonly kind: "allowed"; readonly force: Force; readonly flavorChanges: boolean };

export type ForbiddenReason = LedgerKey | "energy" | "momentum" | "flavorJump";

export type Judgement = {
  readonly rows: readonly LedgerRow[];
  /** Σ m_before − Σ m_after, MeV/c². */
  readonly massBalance: number;
  readonly isDecay: boolean;
  /** Decay: whether rest energy covers the products. Collision: always true (energy can be supplied). */
  readonly energyAllowed: boolean;
  /** False when a single product could not carry both the energy and the momentum. */
  readonly momentumAllowed: boolean;
  readonly verdict: Verdict;
};

function value(p: Particle, key: LedgerKey): number {
  switch (key) {
    case "charge":
      return p.charge;
    case "baryon":
      return p.baryonNumber;
    case "electron":
      return p.electronNumber;
    case "muon":
      return p.muonNumber;
    case "tau":
      return p.tauNumber;
    case "strangeness":
      return p.strangeness;
  }
}

const sum = (ps: readonly Particle[], f: (p: Particle) => number): number => ps.reduce((t, p) => t + f(p), 0);

const isNeutrino = (p: Particle): boolean => p.family === "lepton" && p.charge === 0;

/** Whether a lone product can balance momentum (more than one product always can). */
function singleProductAllowed(before: readonly Particle[], after: readonly Particle[]): boolean {
  const product = after[0];
  if (after.length !== 1 || !product || before.length === 0) {
    return true;
  }
  const mass = sum(before, (p) => p.mass);
  if (before.length === 1) {
    // A heavier product is an energy violation, reported as such.
    return product.mass >= mass;
  }
  // A massless reactant always brings kinetic energy, so the product must be strictly heavier.
  return product.mass > mass || (product.mass === mass && before.every((p) => p.mass > 0));
}

/** How a measured lifetime compares with the scale expected for a force. */
export function compareLifetime(force: Force, lifetime: number): "expected" | "slower" | "faster" {
  const range = REACTION_COURT.EXPECTED_LIFETIME[force];
  return lifetime < range.min ? "faster" : lifetime > range.max ? "slower" : "expected";
}

export function judge(before: readonly Particle[], after: readonly Particle[]): Judgement {
  const rows = LEDGER_KEYS.map((key) => {
    const b = sum(before, (p) => value(p, key));
    const a = sum(after, (p) => value(p, key));
    return { key, before: b, after: a, conserved: key === "strangeness" ? Math.abs(a - b) <= 1 : a === b };
  });
  const massBalance = sum(before, (p) => p.mass) - sum(after, (p) => p.mass);
  const isDecay = before.length === 1;
  const energyAllowed = !isDecay || (after.length > 1 ? massBalance > 0 : massBalance >= 0);
  const momentumAllowed = singleProductAllowed(before, after);
  const summary = { rows, massBalance, isDecay, energyAllowed, momentumAllowed };

  if (before.length === 0 || after.length === 0 || (isDecay && after.length < 2 && after[0]?.id === before[0]?.id)) {
    return { ...summary, verdict: { kind: "incomplete" } };
  }

  const reasons: ForbiddenReason[] = rows.filter((r) => r.key !== "strangeness" && !r.conserved).map((r) => r.key);
  if (!energyAllowed) {
    reasons.push("energy");
  }
  if (!momentumAllowed) {
    reasons.push("momentum");
  }
  const dS = sum(after, (p) => p.strangeness) - sum(before, (p) => p.strangeness);
  const dC = sum(after, (p) => p.charm) - sum(before, (p) => p.charm);
  const dBeauty = sum(after, (p) => p.beauty) - sum(before, (p) => p.beauty);
  if (Math.abs(dS) >= 2 || Math.abs(dC) >= 2 || Math.abs(dBeauty) >= 2) {
    reasons.push("flavorJump");
  }
  if (reasons.length > 0) {
    return { ...summary, verdict: { kind: "forbidden", reasons } };
  }

  const all = [...before, ...after];
  const flavorChanges = dS !== 0 || dC !== 0 || dBeauty !== 0;
  const weak = flavorChanges || all.some(isNeutrino) || all.some((p) => p.id === "W+" || p.id === "anti-W+");
  const electromagnetic = all.some((p) => p.id === "gamma" || p.family === "lepton");
  const force: Force = weak ? "weak" : electromagnetic ? "electromagnetic" : "strong";
  return { ...summary, verdict: { kind: "allowed", force, flavorChanges } };
}
