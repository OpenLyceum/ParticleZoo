/**
 * ReactionCourtModel.ts
 *
 * The student assembles a reaction from a particle palette, and the court
 * rules on it (see reactionRules.ts). For some allowed reactions, a
 * constrained quark-level Feynman diagram can be completed vertex by vertex
 * (see vertexDiagrams.ts).
 */

import {
  BooleanProperty,
  DerivedProperty,
  Property,
  StringUnionProperty,
  type TReadOnlyProperty,
} from "scenerystack/axon";
import type { TModel } from "scenerystack/joist";
import { type Particle, particleById } from "../../common/model/particleCatalog.js";
import { REACTION_COURT } from "../../ParticleZooConstants.js";
import { type Judgement, judge } from "./reactionRules.js";
import { type Boson, checkVertex, type DiagramTemplate, diagramFor, type VertexCheck } from "./vertexDiagrams.js";

const SIDES = ["before", "after"] as const;
export type Side = (typeof SIDES)[number];

const MAX_BEFORE = REACTION_COURT.MAX_BEFORE;
const MAX_AFTER = REACTION_COURT.MAX_AFTER;

/** Particles on the palette, in display order (rows of related particles). */
export const PALETTE_IDS: readonly string[] = [
  "e-",
  "e+",
  "nu_e",
  "anti-nu_e",
  "mu-",
  "mu+",
  "nu_mu",
  "anti-nu_mu",
  "gamma",
  "tau-",
  "tau+",
  "nu_tau",
  "anti-nu_tau",
  "pi+",
  "pi-",
  "pi0",
  "eta",
  "rho0",
  "K+",
  "K-",
  "K0",
  "anti-K0",
  "J/psi",
  "p",
  "anti-p",
  "n",
  "anti-n",
  "Lambda",
  "Sigma+",
  "Sigma0",
  "Sigma-",
  "Xi0",
  "Xi-",
  "Omega-",
  "Delta++",
  "Delta0",
];

export type Preset = { readonly id: string; readonly before: readonly string[]; readonly after: readonly string[] };

/** Classic cases, allowed and forbidden, for the preset menu. */
export const PRESETS: readonly Preset[] = [
  { id: "betaDecay", before: ["n"], after: ["p", "e-", "anti-nu_e"] },
  { id: "lambdaDecay", before: ["Lambda"], after: ["p", "pi-"] },
  { id: "pionDecay", before: ["pi+"], after: ["mu+", "nu_mu"] },
  { id: "kaonDecay", before: ["K+"], after: ["pi+", "pi0"] },
  { id: "omegaDecay", before: ["Omega-"], after: ["Lambda", "K-"] },
  { id: "deltaDecay", before: ["Delta++"], after: ["p", "pi+"] },
  { id: "pi0Decay", before: ["pi0"], after: ["gamma", "gamma"] },
  { id: "sigma0Decay", before: ["Sigma0"], after: ["Lambda", "gamma"] },
  { id: "associatedProduction", before: ["pi-", "p"], after: ["K0", "Lambda"] },
  { id: "electronPositron", before: ["e+", "e-"], after: ["mu+", "mu-"] },
  { id: "protonDecay", before: ["p"], after: ["e+", "pi0"] },
  { id: "muonToElectronGamma", before: ["mu-"], after: ["e-", "gamma"] },
  { id: "wrongNeutrino", before: ["n"], after: ["p", "e-", "nu_e"] },
  { id: "photonPair", before: ["gamma"], after: ["e-", "e+"] },
];

export type Reaction = { readonly before: readonly Particle[]; readonly after: readonly Particle[] };

const EMPTY_REACTION: Reaction = { before: [], after: [] };

export class ReactionCourtModel implements TModel {
  private readonly _reactionProperty = new Property<Reaction>(EMPTY_REACTION);
  /** Both sides in one value, so listeners never see a new side with an old one. */
  public readonly reactionProperty: TReadOnlyProperty<Reaction> = this._reactionProperty;
  public readonly sideProperty = new StringUnionProperty<Side>("before", { validValues: SIDES });
  public readonly showDiagramProperty = new BooleanProperty(false);
  public readonly bosonProperty = new Property<Boson | null>(null);
  public readonly slotChoicesProperty = new Property<readonly (string | null)[]>([]);

  /** Whether the active side has room for another particle. */
  public readonly canAddProperty: TReadOnlyProperty<boolean>;
  public readonly judgementProperty: TReadOnlyProperty<Judgement>;
  public readonly diagramProperty: TReadOnlyProperty<DiagramTemplate | null>;
  /** Per-vertex result, or null while a blank on that vertex is unfilled. */
  public readonly vertexChecksProperty: TReadOnlyProperty<readonly (VertexCheck | null)[]>;

  public constructor() {
    this.judgementProperty = new DerivedProperty([this.reactionProperty], ({ before, after }) => judge(before, after));
    this.canAddProperty = new DerivedProperty(
      [this.reactionProperty, this.sideProperty],
      (reaction, side) => reaction[side].length < (side === "before" ? MAX_BEFORE : MAX_AFTER),
    );
    this.diagramProperty = new DerivedProperty([this.reactionProperty], ({ before, after }) =>
      diagramFor(
        before.map((p) => p.id),
        after.map((p) => p.id),
      ),
    );
    this.diagramProperty.link((diagram) => {
      this.bosonProperty.value = null;
      this.slotChoicesProperty.value = diagram ? diagram.slotOptions.map(() => null) : [];
      if (!diagram) {
        this.showDiagramProperty.value = false;
      }
    });
    this.vertexChecksProperty = new DerivedProperty(
      [this.diagramProperty, this.bosonProperty, this.slotChoicesProperty],
      (diagram, boson, choices) =>
        diagram
          ? diagram.vertices.map((vertex) => {
              const filled =
                boson !== null && vertex.legs.every((leg) => !("slot" in leg) || choices[leg.slot] !== null);
              return filled
                ? checkVertex(
                    vertex,
                    boson,
                    choices.map((c) => c ?? ""),
                  )
                : null;
            })
          : [],
    );
  }

  /** Adds a particle to the active side; switches to "after" once "before" is full. */
  public add(id: string): void {
    if (!this.canAddProperty.value) {
      return;
    }
    const side = this.sideProperty.value;
    const reaction = this.reactionProperty.value;
    const next = [...reaction[side], particleById(id)];
    if (side === "before" && next.length >= MAX_BEFORE) {
      this.sideProperty.value = "after";
    }
    this._reactionProperty.value = { ...reaction, [side]: next };
  }

  public remove(side: Side, index: number): void {
    const reaction = this.reactionProperty.value;
    this._reactionProperty.value = { ...reaction, [side]: reaction[side].filter((_, i) => i !== index) };
  }

  public clear(): void {
    this._reactionProperty.value = EMPTY_REACTION;
    this.sideProperty.value = "before";
  }

  public loadPreset(preset: Preset): void {
    this._reactionProperty.value = {
      before: preset.before.map(particleById),
      after: preset.after.map(particleById),
    };
    this.sideProperty.value = "after";
  }

  public setSlotChoice(slot: number, fermionId: string): void {
    const next = [...this.slotChoicesProperty.value];
    next[slot] = fermionId;
    this.slotChoicesProperty.value = next;
  }

  public reset(): void {
    this.clear();
    this.showDiagramProperty.reset();
  }

  public step(_dt: number): void {
    // Static screen.
  }
}
