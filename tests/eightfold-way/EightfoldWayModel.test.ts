import { describe, expect, it } from "vitest";
import {
  DECUPLET,
  EightfoldWayModel,
  equalSpacingPrediction,
  multipletRows,
  OCTET,
  rowMeanMass,
} from "../../src/eightfold-way/model/EightfoldWayModel.js";

describe("Eightfold Way", () => {
  it("places the decuplet on a triangle: I₃ from −3/2 to +3/2, Ω⁻ at the apex", () => {
    const omega = DECUPLET.find((m) => m.missing);
    expect(omega?.particle.id).toBe("Omega-");
    expect(omega?.isospin3).toBe(0);
    expect(DECUPLET.find((m) => m.particle.id === "Delta++")?.isospin3).toBe(1.5);
    expect(OCTET).toHaveLength(8);
  });

  it("rows step by about 150 MeV, and equal spacing predicts ≈ 1680 MeV", () => {
    expect(rowMeanMass(-1) - rowMeanMass(0)).toBeGreaterThan(140);
    expect(rowMeanMass(-1) - rowMeanMass(0)).toBeLessThan(160);
    expect(equalSpacingPrediction()).toBeGreaterThan(1660);
    expect(equalSpacingPrediction()).toBeLessThan(1700);
  });

  it("grades a correct prediction: sss, Q = −1, m ≈ 1680", () => {
    const model = new EightfoldWayModel();
    for (const slot of [0, 1, 2] as const) {
      model.setPredictedQuark(slot, "s");
    }
    model.predictedChargeProperty.value = -1;
    model.predictedMassProperty.value = 1680;
    expect(model.contentCorrectProperty.value).toBe(true);
    expect(model.contentChargeProperty.value).toBe(-1);
    expect(model.chargeCorrectProperty.value).toBe(true);
    expect(model.massCorrectProperty.value).toBe(true);
    model.predictedMassProperty.value = 1550;
    expect(model.massCorrectProperty.value).toBe(false);
  });

  it("describes each row on display and never leaks the hidden Ω⁻", () => {
    const hidden = multipletRows(DECUPLET, false);
    expect(hidden.map((row) => row.strangeness)).toEqual([0, -1, -2, -3]);
    expect(hidden[3]).toMatchObject({ particles: [], meanMass: null, step: null });
    expect(hidden[1]?.step).toBeCloseTo(rowMeanMass(-1) - rowMeanMass(0), 9);
    expect(multipletRows(DECUPLET, true)[3]?.particles.map((p) => p.id)).toEqual(["Omega-"]);
    expect(multipletRows(OCTET, false).map((row) => row.particles.length)).toEqual([2, 4, 2]);
  });

  it("reset hides the Ω⁻ and clears the prediction", () => {
    const model = new EightfoldWayModel();
    model.multipletProperty.value = "octet";
    model.setPredictedQuark(0, "s");
    model.predictedChargeProperty.value = -1;
    model.predictedMassProperty.value = 1700;
    model.check();
    model.reveal();
    model.reset();
    expect(model.multipletProperty.value).toBe("decuplet");
    expect(model.predictedQuarksProperty.value).toEqual(["u", "d", "s"]);
    expect(model.predictedChargeProperty.value).toBe(0);
    expect(model.predictedMassProperty.value).toBe(1600);
    expect(model.checkedProperty.value).toBe(false);
    expect(model.revealedProperty.value).toBe(false);
  });
});
