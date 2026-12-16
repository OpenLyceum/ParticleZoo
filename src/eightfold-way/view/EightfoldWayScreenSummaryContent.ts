/**
 * EightfoldWayScreenSummaryContent.ts
 *
 * Screen summary; current details read back the student's prediction.
 */
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { formatSigned } from "../../common/model/quarks.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { EightfoldWayModel } from "../model/EightfoldWayModel.js";

export class EightfoldWayScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: EightfoldWayModel) {
    const a11y = StringManager.getInstance().getEightfoldWayA11yStrings();
    const quarksProperty = new DerivedProperty([model.predictedQuarksProperty], (q) => q.join(" "));
    const chargeProperty = new DerivedProperty([model.predictedChargeProperty], formatSigned);
    const prediction = new PatternStringProperty(a11y.currentDetailsPatternStringProperty, {
      quarks: quarksProperty,
      charge: chargeProperty,
      mass: model.predictedMassProperty,
    });
    const currentDetailsProperty = new DerivedProperty(
      [prediction, model.revealedProperty, a11y.revealedDetailsStringProperty],
      (text, revealed, revealedText) => (revealed ? `${text} ${revealedText}` : text),
    );
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const checkUtterance = new Utterance();
    const onChecked = (checked: boolean): void => {
      if (!checked) {
        return;
      }
      const allCorrect =
        model.contentCorrectProperty.value && model.chargeCorrectProperty.value && model.massCorrectProperty.value;
      checkUtterance.alert = allCorrect
        ? a11y.responses.predictionAllCorrectStringProperty
        : a11y.responses.predictionNeedsAdjustmentStringProperty;
      this.addAccessibleContextResponse(checkUtterance);
    };
    model.checkedProperty.lazyLink(onChecked);

    const onRevealed = (revealed: boolean): void => {
      if (revealed) {
        this.addAccessibleContextResponse(a11y.responses.omegaRevealedStringProperty);
      }
    };
    model.revealedProperty.lazyLink(onRevealed);

    this.disposeEmitter.addListener(() => {
      model.checkedProperty.unlink(onChecked);
      model.revealedProperty.unlink(onRevealed);
      currentDetailsProperty.dispose();
      prediction.dispose();
      quarksProperty.dispose();
      chargeProperty.dispose();
    });
  }
}
