import { VERDICT_PANEL_SETTINGS } from "../../ParticleZooConstants.js";
/**
 * VerdictPanel.ts
 *
 * The court's ruling: forbidden (and why), or allowed by which force, with
 * the lifetime scale that force implies and, for a decay, the measured
 * lifetime of the parent.
 */

import { Multilink } from "scenerystack/axon";
import { RichText, Text, VBox } from "scenerystack/scenery";
import { ParticleZooPanel } from "../../common/ParticleZooPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import ParticleZooColors from "../../ParticleZooColors.js";
import { FONTS } from "../../ParticleZooConstants.js";
import type { ReactionCourtModel } from "../model/ReactionCourtModel.js";
import { COURT_TEXT_DEPENDENCIES, verdictSentences } from "./courtStrings.js";

export class VerdictPanel extends ParticleZooPanel {
  public constructor(model: ReactionCourtModel, width: number) {
    const strings = StringManager.getInstance().getReactionCourtStrings();
    const title = new Text(strings.verdictTitleStringProperty, {
      font: FONTS.DIAGRAM_TITLE,
      fill: ParticleZooColors.textColorProperty,
    });
    const verdict = new RichText("", {
      font: FONTS.READOUT_BOLD,
      lineWrap: width - VERDICT_PANEL_SETTINGS.VERDICT_LINE_WRAP_OFFSET,
    });
    const measured = new RichText("", {
      font: FONTS.CONTROL,
      fill: ParticleZooColors.textColorProperty,
      lineWrap: width - VERDICT_PANEL_SETTINGS.MEASURED_LINE_WRAP_OFFSET,
    });

    Multilink.multilinkAny([model.judgementProperty, model.reactionProperty, ...COURT_TEXT_DEPENDENCIES], () => {
      const judgement = model.judgementProperty.value;
      const sentences = verdictSentences(judgement, model.reactionProperty.value.before);
      verdict.string = sentences.verdict;
      measured.string = sentences.measured;
      const kind = judgement.verdict.kind;
      verdict.fill =
        kind === "forbidden"
          ? ParticleZooColors.badProperty
          : kind === "allowed"
            ? ParticleZooColors.goodProperty
            : ParticleZooColors.textColorProperty;
    });

    super(
      new VBox({
        spacing: VERDICT_PANEL_SETTINGS.SPACING,
        align: "left",
        children: [title, verdict, measured],
      }),
      {
        minWidth: width,
        maxWidth: width,
        minHeight: VERDICT_PANEL_SETTINGS.PANEL_MIN_HEIGHT,
      },
    );
  }
}
