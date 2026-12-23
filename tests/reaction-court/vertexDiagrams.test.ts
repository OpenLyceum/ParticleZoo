import { describe, expect, it } from "vitest";
import {
  BOSONS,
  type Boson,
  checkVertex,
  DIAGRAMS,
  diagramFor,
  diagramOutcome,
} from "../../src/reaction-court/model/vertexDiagrams.js";

const template = (id: string) => {
  const t = DIAGRAMS.find((d) => d.id === id);
  if (!t) {
    throw new Error(id);
  }
  return t;
};
const both = (id: string, boson: Parameters<typeof checkVertex>[1], choices: string[]) =>
  template(id).vertices.map((v) => checkVertex(v, boson, choices).balanced);

describe("vertex diagrams", () => {
  it("β decay balances with d → u W⁻, W⁻ → e⁻ ν̄ₑ", () => {
    expect(both("betaDecay", "W-", ["u", "anti-nu_e"])).toEqual([true, true]);
    expect(both("betaDecay", "W-", ["u", "nu_e"])).toEqual([true, false]);
    expect(both("betaDecay", "W+", ["u", "anti-nu_e"])).toEqual([false, false]);
    expect(both("betaDecay", "gamma", ["d", "anti-nu_e"])[0]).toBe(true); // d → d γ is a fine vertex…
    expect(both("betaDecay", "gamma", ["d", "anti-nu_e"])[1]).toBe(false); // …but γ cannot make e⁻ ν̄ₑ
  });

  it("Λ decay: s → u W⁻, W⁻ → d ū", () => {
    expect(both("lambdaDecay", "W-", ["u", "anti-u"])).toEqual([true, true]);
  });

  it("π⁺ decay: u d̄ → W⁺ → μ⁺ ν_μ", () => {
    expect(both("pionDecay", "W+", ["nu_mu"])).toEqual([true, true]);
    expect(both("pionDecay", "W+", ["nu_e"])).toEqual([true, false]);
  });

  it("e⁺e⁻ → μ⁺μ⁻ works through γ or Z⁰", () => {
    expect(both("electronPositron", "gamma", ["anti-mu"])).toEqual([true, true]);
    expect(both("electronPositron", "Z0", ["anti-mu"])).toEqual([true, true]);
    expect(both("electronPositron", "gluon", ["anti-mu"])).toEqual([false, false]);
  });

  it("Δ⁺⁺ → p π⁺ through a gluon", () => {
    expect(both("deltaDecay", "gluon", ["u", "anti-d"])).toEqual([true, true]);
  });

  it("exactly the reaction's own fills are correct, whatever else balances", () => {
    const outcomes: Record<string, string[]> = {};
    for (const diagram of DIAGRAMS) {
      const fills = diagram.slotOptions.reduce<string[][]>(
        (partial, options) => partial.flatMap((fill) => options.map((option) => [...fill, option])),
        [[]],
      );
      const found: string[] = [];
      for (const boson of BOSONS as readonly Boson[]) {
        for (const fill of fills) {
          const checks = diagram.vertices.map((v) => checkVertex(v, boson, fill));
          const outcome = diagramOutcome(diagram, boson, fill, checks);
          expect(outcome !== null).toBe(checks.every((c) => c.balanced));
          if (outcome) {
            found.push(`${outcome} ${boson} ${fill.join(" ")}`);
          }
        }
      }
      outcomes[diagram.id] = found;
    }
    expect(
      Object.fromEntries(Object.entries(outcomes).map(([id, all]) => [id, all.filter((o) => o.startsWith("correct"))])),
    ).toEqual({
      betaDecay: ["correct W- u anti-nu_e"],
      lambdaDecay: ["correct W- u anti-u"],
      pionDecay: ["correct W+ nu_mu"],
      kaonDecay: ["correct W+ anti-s"],
      electronPositron: ["correct gamma anti-mu", "correct Z0 anti-mu"],
      deltaDecay: ["correct gluon u anti-d"],
    });
    expect(outcomes["kaonDecay"]).toContain("wrongLines W+ anti-d");
    expect(outcomes["betaDecay"]).toContain("wrongLines W- c anti-nu_e");
    expect(outcomes["lambdaDecay"]).toContain("wrongLines gluon s anti-d");
    expect(outcomes["deltaDecay"]).toContain("wrongBoson gamma u anti-d");
  });

  it("templates are found from catalog ids", () => {
    expect(diagramFor(["n"], ["p", "anti-e-", "anti-nu_e"])).toBeNull();
    expect(diagramFor(["n"], ["e-", "p", "anti-nu_e"])?.id).toBe("betaDecay");
    expect(diagramFor(["Lambda"], ["p", "anti-pi+"])?.id).toBe("lambdaDecay");
  });
});

import { PRESETS, ReactionCourtModel } from "../../src/reaction-court/model/ReactionCourtModel.js";

describe("ReactionCourtModel", () => {
  it("adds, removes and clears, and moves on to the after side once before is full", () => {
    const model = new ReactionCourtModel();
    const ids = () => ({
      before: model.reactionProperty.value.before.map((p) => p.id),
      after: model.reactionProperty.value.after.map((p) => p.id),
    });
    model.add("pi-");
    expect(model.sideProperty.value).toBe("before");
    model.add("p");
    expect(model.sideProperty.value).toBe("after");
    for (const id of ["K0", "Lambda", "pi0", "pi0"]) {
      expect(model.canAddProperty.value).toBe(true);
      model.add(id);
    }
    expect(model.canAddProperty.value).toBe(false);
    model.add("gamma");
    expect(ids()).toEqual({ before: ["anti-pi+", "p"], after: ["K0", "Lambda", "pi0", "pi0"] });
    model.sideProperty.value = "before";
    expect(model.canAddProperty.value).toBe(false);
    model.remove("before", 0);
    model.remove("after", 1);
    expect(ids()).toEqual({ before: ["p"], after: ["K0", "pi0", "pi0"] });
    expect(model.canAddProperty.value).toBe(true);
    model.clear();
    expect(ids()).toEqual({ before: [], after: [] });
    expect(model.sideProperty.value).toBe("before");
  });

  it("reset clears the reaction and closes the diagram", () => {
    const model = new ReactionCourtModel();
    model.loadPreset(PRESETS[0] ?? { id: "", before: [], after: [] });
    model.showDiagramProperty.value = true;
    model.bosonProperty.value = "W-";
    model.reset();
    expect(model.reactionProperty.value).toEqual({ before: [], after: [] });
    expect(model.showDiagramProperty.value).toBe(false);
    expect(model.bosonProperty.value).toBeNull();
    expect(model.judgementProperty.value.verdict.kind).toBe("incomplete");
  });

  it("every preset parses, and the diagram presets find their template", () => {
    const model = new ReactionCourtModel();
    for (const preset of PRESETS) {
      model.loadPreset(preset);
      expect(model.judgementProperty.value.verdict.kind).not.toBe("incomplete");
    }
    model.loadPreset(PRESETS[0] ?? { id: "", before: [], after: [] });
    expect(model.diagramProperty.value?.id).toBe("betaDecay");
    expect(model.vertexChecksProperty.value).toEqual([null, null]);
    model.bosonProperty.value = "W-";
    model.setSlotChoice(0, "u");
    model.setSlotChoice(1, "anti-nu_e");
    expect(model.vertexChecksProperty.value.map((c) => c?.balanced)).toEqual([true, true]);
  });
});
