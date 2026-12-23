/**
 * ReactionCourtScreenSummaryContent.ts
 *
 * Screen summary; current details read back the reaction and the verdict.
 */
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { spokenParticle } from "../../common/view/spokenNames.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { ReactionCourtModel } from "../model/ReactionCourtModel.js";
import { SPOKEN_COURT_TEXT_DEPENDENCIES, spokenReaction, verdictSentences } from "./courtStrings.js";

export class ReactionCourtScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ReactionCourtModel) {
    const a11y = StringManager.getInstance().getReactionCourtA11yStrings();
    const reactionText = (): string => spokenReaction(model.reactionProperty.value);
    const verdictText = (): string => {
      const s = verdictSentences(model.judgementProperty.value, model.reactionProperty.value.before, spokenParticle);
      return `${s.verdict} ${s.measured}`.trim();
    };
    const reactionProperty = DerivedProperty.deriveAny(
      [model.reactionProperty, ...SPOKEN_COURT_TEXT_DEPENDENCIES],
      reactionText,
    );
    const verdictProperty = DerivedProperty.deriveAny(
      [model.judgementProperty, model.reactionProperty, ...SPOKEN_COURT_TEXT_DEPENDENCIES],
      verdictText,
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
        // Built from the model, not from the Properties above, so the two halves always match.
        reaction: reactionText(),
        verdict: verdictText(),
      });
      this.addAccessibleContextResponse(verdictUtterance);
    };
    // The model links its judgement to the reaction first, so the verdict is current here.
    model.reactionProperty.lazyLink(announceVerdict);
    this.disposeEmitter.addListener(() => {
      model.reactionProperty.unlink(announceVerdict);
      currentDetailsProperty.dispose();
      verdictProperty.dispose();
      reactionProperty.dispose();
    });
  }
}
