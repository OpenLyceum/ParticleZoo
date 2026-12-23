/**
 * HadronBuilderScreenSummaryContent.ts
 *
 * Screen summary; the current-details paragraph lists the bag's contentsProperty and
 * what they make.
 */
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { SPOKEN_NAME_DEPENDENCIES, spokenParticle, spokenQuark } from "../../common/view/spokenNames.js";
import { stringPropertiesOf } from "../../common/view/stringPropertiesOf.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { HadronBuilderModel } from "../model/HadronBuilderModel.js";

export class HadronBuilderScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: HadronBuilderModel) {
    const a11y = StringManager.getInstance().getHadronBuilderA11yStrings();
    const strings = StringManager.getInstance().getHadronBuilderStrings();
    const contentsProperty = DerivedProperty.deriveAny(
      [model.bagProperty, a11y.emptyBagStringProperty, ...SPOKEN_NAME_DEPENDENCIES],
      () => {
        const bag = model.bagProperty.value;
        return bag.length === 0 ? a11y.emptyBagStringProperty.value : bag.map(spokenQuark).join(", ");
      },
    );
    const resultText = (): string => {
      const verdict = model.verdictProperty.value;
      if (verdict === "hadron") {
        return `${model.matchesProperty.value.map(spokenParticle).join("; ")}.`;
      }
      const text = {
        empty: strings.emptyStringProperty,
        netColor: a11y.netColorStringProperty,
        pauli: strings.pauliStringProperty,
        unknown: strings.unknownStringProperty,
      }[verdict].value;
      const tryOther = (verdict === "pauli" || verdict === "unknown") && model.anySpinMatchesProperty.value.length > 0;
      return tryOther ? `${text} ${strings.tryOtherSpinStringProperty.value}` : text;
    };
    const resultProperty = DerivedProperty.deriveAny(
      [
        model.verdictProperty,
        model.matchesProperty,
        model.anySpinMatchesProperty,
        a11y.netColorStringProperty,
        ...stringPropertiesOf(strings),
        ...SPOKEN_NAME_DEPENDENCIES,
      ],
      resultText,
    );
    const currentDetailsProperty = new PatternStringProperty(a11y.currentDetailsPatternStringProperty, {
      contents: contentsProperty,
      result: resultProperty,
    });
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const bagUtterance = new Utterance();
    const announceBag = (): void => {
      bagUtterance.alert = StringUtils.fillIn(a11y.responses.bagUpdatedPatternStringProperty.value, {
        contents: contentsProperty.value,
        result: resultProperty.value,
      });
      this.addAccessibleContextResponse(bagUtterance);
    };
    model.bagProperty.lazyLink(announceBag);
    model.spin2Property.lazyLink(announceBag);
    this.disposeEmitter.addListener(() => {
      model.bagProperty.unlink(announceBag);
      model.spin2Property.unlink(announceBag);
      currentDetailsProperty.dispose();
      resultProperty.dispose();
      contentsProperty.dispose();
    });
  }
}
