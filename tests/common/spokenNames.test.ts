import { describe, expect, it } from "vitest";
import { PARTICLES, particleById } from "../../src/common/model/particleCatalog.js";
import { FLAVORS, quark } from "../../src/common/model/quarks.js";
import { spokenParticle, spokenQuark } from "../../src/common/view/spokenNames.js";

describe("spoken names", () => {
  it("tell quarks from antiquarks in words", () => {
    expect(spokenQuark(quark("u"))).toBe("up quark");
    expect(spokenQuark(quark("u", true))).toBe("anti-up quark");
    const all = FLAVORS.flatMap((f) => [spokenQuark(quark(f)), spokenQuark(quark(f, true))]);
    expect(new Set(all).size).toBe(all.length);
  });

  it("name particles and antiparticles", () => {
    const names = Object.fromEntries(
      ["pi+", "pi-", "pi0", "e+", "anti-nu_mu", "anti-p", "anti-K0", "Delta++", "anti-Sigma+"].map((id) => [
        id,
        spokenParticle(particleById(id)),
      ]),
    );
    expect(names).toEqual({
      "pi+": "pi plus",
      "pi-": "pi minus",
      pi0: "pi zero",
      "e+": "positron",
      "anti-nu_mu": "muon antineutrino",
      "anti-p": "antiproton",
      "anti-K0": "anti-K zero",
      "Delta++": "delta double plus",
      "anti-Sigma+": "anti-sigma minus",
    });
  });

  it("are unique and plain across the catalog", () => {
    const names = PARTICLES.map(spokenParticle);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[A-Za-z -]+$/);
    }
  });
});
