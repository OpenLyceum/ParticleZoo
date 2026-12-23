/**
 * EightfoldWayScreenSummaryContent.ts
 *
 * Screen summary; current details name the multiplet on display and, for the
 * decuplet, read back the student's prediction and any check of it.
 */
import { DerivedProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { formatSigned, quark } from "../../common/model/quarks.js";
import { SPOKEN_NAME_DEPENDENCIES, spokenQuark } from "../../common/view/spokenNames.js";
import { stringPropertiesOf } from "../../common/view/stringPropertiesOf.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { EightfoldWayModel } from "../model/EightfoldWayModel.js";

export class EightfoldWayScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: EightfoldWayModel) {
    const a11y = StringManager.getInstance().getEightfoldWayA11yStrings();

    /** The ✓ and ✗ marks in words. */
    const checkText = (): string => {
      const items = [
        { name: a11y.items.quarksStringProperty.value, correct: model.contentCorrectProperty.value },
        { name: a11y.items.chargeStringProperty.value, correct: model.chargeCorrectProperty.value },
        { name: a11y.items.massStringProperty.value, correct: model.massCorrectProperty.value },
      ];
      const names = (correct: boolean) =>
        items
          .filter((item) => item.correct === correct)
          .map((item) => item.name)
          .join(", ");
      const wrong = names(false);
      if (wrong === "") {
        return a11y.responses.predictionAllCorrectStringProperty.value;
      }
      const wrongText = StringUtils.fillIn(a11y.responses.wrongItemsPatternStringProperty.value, { items: wrong });
      const right = names(true);
      return right === ""
        ? wrongText
        : `${wrongText} ${StringUtils.fillIn(a11y.responses.rightItemsPatternStringProperty.value, { items: right })}`;
    };

    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.multipletProperty,
        model.predictedQuarksProperty,
        model.predictedChargeProperty,
        model.predictedMassProperty,
        model.checkedProperty,
        model.revealedProperty,
        ...stringPropertiesOf(a11y),
        ...SPOKEN_NAME_DEPENDENCIES,
      ],
      () => {
        if (model.multipletProperty.value === "octet") {
          return a11y.octetDetailsStringProperty.value;
        }
        const sentences = [
          StringUtils.fillIn(a11y.currentDetailsPatternStringProperty.value, {
            quarks: model.predictedQuarksProperty.value.map((f) => spokenQuark(quark(f))).join(", "),
            charge: formatSigned(model.predictedChargeProperty.value),
            mass: model.predictedMassProperty.value,
          }),
        ];
        if (model.checkedProperty.value) {
          sentences.push(checkText());
        }
        if (model.revealedProperty.value) {
          sentences.push(a11y.revealedDetailsStringProperty.value);
        }
        return sentences.join(" ");
      },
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
      checkUtterance.alert = checkText();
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
    });
  }
}
