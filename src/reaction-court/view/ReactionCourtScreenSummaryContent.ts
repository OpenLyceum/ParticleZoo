/**
 * ReactionCourtScreenSummaryContent.ts
 *
 * Screen summary; current details read the reactionProperty and the verdictProperty.
 */
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { StringManager } from "../../i18n/StringManager.js";
import type { ReactionCourtModel } from "../model/ReactionCourtModel.js";
import { verdictSentences } from "./courtStrings.js";

export class ReactionCourtScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ReactionCourtModel) {
    const a11y = StringManager.getInstance().getReactionCourtA11yStrings();
    const reactionProperty = new DerivedProperty(
      [model.beforeProperty, model.afterProperty, a11y.emptyReactionStringProperty],
      (before, after, empty) =>
        before.length + after.length === 0
          ? empty
          : `${before.map((p) => p.symbol).join(" + ")} → ${after.map((p) => p.symbol).join(" + ")}`,
    );
    const verdictProperty = new DerivedProperty(
      [model.judgementProperty, model.beforeProperty],
      (judgement, before) => {
        const s = verdictSentences(judgement, before);
        return `${s.verdict} ${s.measured}`.trim();
      },
    );
    const currentDetailsProperty = new PatternStringProperty(a11y.currentDetailsPatternStringProperty, {
      reaction: reactionProperty,
      verdict: verdictProperty,
    });
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const verdictUtterance = new Utterance();
    const announceVerdict = (): void => {
      verdictUtterance.alert = StringUtils.fillIn(a11y.responses.verdictUpdatedPatternStringProperty.value, {
        reaction: reactionProperty.value,
        verdict: verdictProperty.value,
      });
      this.addAccessibleContextResponse(verdictUtterance);
    };
    model.judgementProperty.lazyLink(announceVerdict);
    this.disposeEmitter.addListener(() => {
      model.judgementProperty.unlink(announceVerdict);
      currentDetailsProperty.dispose();
      verdictProperty.dispose();
      reactionProperty.dispose();
    });
  }
}
