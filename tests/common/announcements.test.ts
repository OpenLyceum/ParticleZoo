/** Screen-reader responses: each one must describe a single, current state. */

import type { TAlertable } from "scenerystack/utterance-queue";
import { Utterance } from "scenerystack/utterance-queue";
import { describe, expect, it, vi } from "vitest";
import { EightfoldWayModel } from "../../src/eightfold-way/model/EightfoldWayModel.js";
import { EightfoldWayScreenSummaryContent } from "../../src/eightfold-way/view/EightfoldWayScreenSummaryContent.js";
import { PRESETS, type Preset, ReactionCourtModel } from "../../src/reaction-court/model/ReactionCourtModel.js";
import { ReactionCourtScreenSummaryContent } from "../../src/reaction-court/view/ReactionCourtScreenSummaryContent.js";
import { VertexDiagramNode } from "../../src/reaction-court/view/VertexDiagramNode.js";

/** Records the text of each response at the moment it is sent. */
function record(node: { addAccessibleContextResponse: (alertable: TAlertable) => void }): string[] {
  const alerts: string[] = [];
  vi.spyOn(node, "addAccessibleContextResponse").mockImplementation((alertable) => {
    alerts.push(String(Utterance.alertableToText(alertable)));
  });
  return alerts;
}

const preset = (id: string): Preset => {
  const found = PRESETS.find((p) => p.id === id);
  if (!found) {
    throw new Error(id);
  }
  return found;
};

describe("Reaction Court announcements", () => {
  it("pair each reaction with its own verdict", () => {
    const model = new ReactionCourtModel();
    const alerts = record(new ReactionCourtScreenSummaryContent(model));
    model.add("n");
    model.sideProperty.value = "after";
    for (const id of ["p", "e-", "anti-nu_e"]) {
      model.add(id);
    }
    expect(alerts).toEqual([
      "Reaction updated: neutron before the arrow; nothing after it. Put particles before and after the arrow.",
      "Reaction updated: neutron before the arrow; proton after it. Forbidden: charge not conserved; momentum cannot be conserved with a single product.",
      "Reaction updated: neutron before the arrow; proton, electron after it. Forbidden: electron number not conserved.",
      "Reaction updated: neutron before the arrow; proton, electron, electron antineutrino after it. Allowed via the weak force. Expect τ ~ 10⁻¹³ s or longer. Measured: τ(neutron) = 878.4 s",
    ]);
  });

  it("send one alert per preset, for the new reaction", () => {
    const model = new ReactionCourtModel();
    model.loadPreset(preset("betaDecay"));
    const alerts = record(new ReactionCourtScreenSummaryContent(model));
    model.loadPreset(preset("lambdaDecay"));
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toContain("lambda before the arrow; proton, pi minus after it. Allowed via the weak force");
  });

  it("quote no lifetime for a collision", () => {
    const model = new ReactionCourtModel();
    const alerts = record(new ReactionCourtScreenSummaryContent(model));
    model.loadPreset(preset("associatedProduction"));
    expect(alerts[0]).toMatch(/Allowed via the strong force\.$/);
  });
});

describe("quark diagram", () => {
  const kaon: Preset = { id: "", before: ["K+"], after: ["mu+", "nu_mu"] };

  it("announces each vertex result and rejects a balanced π⁺ fill for the K⁺", () => {
    const model = new ReactionCourtModel();
    model.loadPreset(kaon);
    const alerts = record(new VertexDiagramNode(model, 500, 450));
    model.bosonProperty.value = "W+";
    model.setSlotChoice(0, "anti-u");
    model.setSlotChoice(0, "anti-d");
    model.setSlotChoice(0, "anti-s");
    expect(alerts).toEqual([
      "Vertex 2: balances.",
      "Vertex 1: charge does not balance.",
      "Vertex 1: balances. Both vertices balance, but these lines do not make the particles in the reaction.",
      "This is the quark diagram of the reaction.",
    ]);
  });

  it("describes the fixed lines and names each blank by vertex and direction", () => {
    const model = new ReactionCourtModel();
    model.loadPreset(preset("betaDecay"));
    const node = new VertexDiagramNode(model, 500, 450);
    expect(node.description.accessibleParagraph).toBe(
      "Quark-level diagram, time running up, for neutron before the arrow; proton, electron, electron antineutrino after it. Spectators: up quark, down quark. Boson exchanged between the vertices: blank. Vertex 1: incoming down quark, outgoing blank; fill in the blanks. Vertex 2: outgoing electron, outgoing blank; fill in the blanks.",
    );
    expect(node.blanks.children.map((blank) => blank.accessibleName)).toEqual([
      "Exchanged boson: blank. Activate to change.",
      "Vertex 1, outgoing blank. Activate to change.",
      "Vertex 2, outgoing blank. Activate to change.",
    ]);
  });
});

describe("Eightfold Way check", () => {
  it("names the items that match and the ones that do not", () => {
    const model = new EightfoldWayModel();
    const alerts = record(new EightfoldWayScreenSummaryContent(model));
    model.predictedChargeProperty.value = -1;
    model.check();
    expect(alerts).toEqual(["Prediction checked. Does not match: quark content, mass. Matches: charge."]);
  });
});
