/**
 * A language switch updates the string Properties one at a time. After the
 * last one, a screen that was already built must read the same as one built
 * fresh in the new language: any leftover is text that missed an update.
 */

import { type Node, RichText, Text } from "scenerystack/scenery";
import { afterEach, describe, expect, it } from "vitest";
import { parseContent } from "../../src/common/model/quarks.js";
import { ConfinementModel } from "../../src/confinement/model/ConfinementModel.js";
import { ConfinementScreenView } from "../../src/confinement/view/ConfinementScreenView.js";
import { EightfoldWayModel } from "../../src/eightfold-way/model/EightfoldWayModel.js";
import { EightfoldWayScreenView } from "../../src/eightfold-way/view/EightfoldWayScreenView.js";
import { HadronBuilderModel } from "../../src/hadron-builder/model/HadronBuilderModel.js";
import { HadronBuilderScreenView } from "../../src/hadron-builder/view/HadronBuilderScreenView.js";
import { StringManager } from "../../src/i18n/StringManager.js";
import stringsEn from "../../src/i18n/strings_en.json";
import stringsFr from "../../src/i18n/strings_fr.json";
import { ParticleZooPreferencesModel } from "../../src/preferences/ParticleZooPreferencesModel.js";
import { PRESETS, ReactionCourtModel } from "../../src/reaction-court/model/ReactionCourtModel.js";
import { ReactionCourtScreenView } from "../../src/reaction-court/view/ReactionCourtScreenView.js";

type Tree = { readonly [key: string]: string | Tree };

const manager = StringManager.getInstance();
const GROUPS: Readonly<Record<string, object>> = {
  particles: manager.getParticleStrings(),
  common: manager.getCommonStrings(),
  hadronBuilder: manager.getHadronBuilderStrings(),
  eightfoldWay: manager.getEightfoldWayStrings(),
  confinement: manager.getConfinementStrings(),
  reactionCourt: manager.getReactionCourtStrings(),
  a11y: manager.getA11yStrings(),
};

function assign(properties: object, strings: Tree): void {
  for (const [key, value] of Object.entries(strings)) {
    if (typeof value === "string") {
      (properties as Record<string, { value: string }>)[`${key}StringProperty`]!.value = value;
    } else {
      assign((properties as Record<string, object>)[key]!, value);
    }
  }
}

/** The test setup offers English only, so this writes each string in turn, as the locale change does. */
function switchTo(strings: typeof stringsEn): void {
  for (const [group, properties] of Object.entries(GROUPS)) {
    assign(properties, strings[group as keyof typeof strings] as unknown as Tree);
  }
}

function textOf(root: Node): string[] {
  const plain = (value: unknown): string =>
    value !== null && typeof value === "object" && "value" in value ? String(value.value) : String(value ?? "");
  return root
    .getSubtreeNodes()
    .flatMap((node) => [
      ...(node instanceof Text || node instanceof RichText ? [node.string] : []),
      plain(node.accessibleName),
      plain(node.accessibleParagraph),
      plain(node.innerContent),
    ])
    .filter((text) => text !== "");
}

const hadronBuilder = (content: string) => () => {
  const model = new HadronBuilderModel();
  model.setContents(parseContent(content));
  return () => new HadronBuilderScreenView(model, new ParticleZooPreferencesModel());
};
const reactionCourt =
  (presetId: string, showDiagram = false) =>
  () => {
    const model = new ReactionCourtModel();
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset) {
      model.loadPreset(preset);
    }
    model.showDiagramProperty.value = showDiagram;
    model.bosonProperty.value = showDiagram ? "W-" : null;
    return () => new ReactionCourtScreenView(model);
  };

const SCREENS: Readonly<Record<string, () => () => Node>> = {
  "Hadron Builder, K⁺": hadronBuilder("uS"),
  "Hadron Builder, uuu": hadronBuilder("uuu"),
  "Eightfold Way": () => {
    const model = new EightfoldWayModel();
    model.check();
    return () => new EightfoldWayScreenView(model);
  },
  "Confinement, broken": () => {
    const model = new ConfinementModel();
    model.pull(1.5);
    return () => new ConfinementScreenView(model);
  },
  "Reaction Court, β decay": reactionCourt("betaDecay"),
  "Reaction Court, forbidden": reactionCourt("wrongNeutrino"),
  "Reaction Court, diagram": reactionCourt("betaDecay", true),
};

describe("switching language on a built screen", () => {
  afterEach(() => switchTo(stringsEn));

  for (const [name, prepare] of Object.entries(SCREENS)) {
    it(`${name} leaves no text in the old language`, () => {
      const create = prepare();
      const built = create();
      const english = textOf(built);
      switchTo(stringsFr);
      const switched = textOf(built);
      expect(switched).toEqual(textOf(create()));
      expect(switched).not.toEqual(english);
    });
  }
});
