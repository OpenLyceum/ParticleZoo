import { describe, expect, it } from "vitest";
import { parseContent } from "../../src/common/model/quarks.js";
import { HadronBuilderModel } from "../../src/hadron-builder/model/HadronBuilderModel.js";

const build = (content: string, spin2?: number) => {
  const model = new HadronBuilderModel();
  model.setContents(parseContent(content));
  if (spin2 !== undefined) {
    model.spin2Property.value = spin2;
  }
  return model;
};
const ids = (model: HadronBuilderModel) => model.matchesProperty.value.map((p) => p.id);

describe("HadronBuilderModel", () => {
  it("u s̄ is the K⁺ (the worked example)", () => {
    const model = build("uS");
    expect(model.sumsProperty.value).toMatchObject({ charge3: 3, baryon3: 0, strangeness: 1 });
    expect(ids(model)).toEqual(["K+"]);
    model.spin2Property.value = 2;
    expect(ids(model)).toEqual(["K*+"]);
  });

  it("uud is the proton at spin ½ and Δ⁺ at 3/2", () => {
    expect(ids(build("uud"))).toEqual(["p"]);
    expect(ids(build("udu", 3))).toEqual(["Delta+"]);
  });

  it("uds at spin ½ is ambiguous between Λ and Σ⁰", () => {
    expect(ids(build("uds")).sort()).toEqual(["Lambda", "Sigma0"]);
  });

  it("antiquarks build antibaryons", () => {
    expect(ids(build("UUD"))).toEqual(["anti-p"]);
  });

  it("uu carries net colour and matches nothing", () => {
    const model = build("uu");
    expect(model.colorNeutralProperty.value).toBe(false);
    expect(model.verdictProperty.value).toBe("netColor");
  });

  it("three identical quarks at spin ½ are ruled out by the Pauli principle; uuu is the Δ⁺⁺ at 3/2", () => {
    for (const content of ["uuu", "ddd", "sss", "UUU"]) {
      expect(build(content).verdictProperty.value, content).toBe("pauli");
    }
    expect(ids(build("uuu", 3))).toEqual(["Delta++"]);
  });

  it("names the common charm and beauty hadrons", () => {
    expect(ids(build("udb"))).toEqual(["Lambda_b0"]);
    expect(ids(build("sB"))).toEqual(["Bs0"]);
    expect(ids(build("cB"))).toEqual(["Bc+"]);
    expect(ids(build("usc"))).toEqual(["Xi_c+"]);
    expect(ids(build("ssc"))).toEqual(["Omega_c0"]);
  });

  it("a combination the catalog lacks is unknown, not ruled out", () => {
    expect(build("uuc").verdictProperty.value).toBe("unknown");
    expect(build("ccc", 3).verdictProperty.value).toBe("unknown");
  });

  it("reset empties the bag and restores the spin and clock", () => {
    const model = build("uuu", 3);
    model.step(2);
    model.reset();
    expect(model.bagProperty.value).toEqual([]);
    expect(model.spin2Property.value).toBe(1);
    expect(model.timeProperty.value).toBe(0);
    expect(model.verdictProperty.value).toBe("empty");
  });

  it("holds at most three constituents", () => {
    const model = build("uud");
    expect(model.add(parseContent("s")[0] ?? { flavor: "s", anti: false })).toBe(false);
    expect(model.bagProperty.value).toHaveLength(3);
  });
});
