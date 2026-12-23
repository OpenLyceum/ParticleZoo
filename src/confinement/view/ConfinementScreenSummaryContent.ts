/**
 * ConfinementScreenSummaryContent.ts
 *
 * Screen summary; current detailsProperty give the separation and stored energy, or
 * the break report once the string has snapped.
 */

import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { roundSymmetric, toFixed } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import type { Particle } from "../../common/model/particleCatalog.js";
import { SPOKEN_NAME_DEPENDENCIES, spokenParticle, spokenQuark } from "../../common/view/spokenNames.js";
import { StringManager } from "../../i18n/StringManager.js";
import { CONFINEMENT_SCREEN_SUMMARY_CONTENT_SETTINGS } from "../../ParticleZooConstants.js";
import type { ConfinementModel } from "../model/ConfinementModel.js";

export class ConfinementScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ConfinementModel) {
    const a11y = StringManager.getInstance().getConfinementA11yStrings();
    const strings = StringManager.getInstance().getConfinementStrings();
    const separationTextProperty = new DerivedProperty([model.separationProperty], (r) =>
      toFixed(r, CONFINEMENT_SCREEN_SUMMARY_CONTENT_SETTINGS.BOUND_DECIMAL_PLACES),
    );
    const energyTextProperty = new DerivedProperty([model.energyProperty], (v) => `${roundSymmetric(v)}`);
    const bound = new PatternStringProperty(a11y.currentDetailsBoundPatternStringProperty, {
      r: separationTextProperty,
      energy: energyTextProperty,
    });
    const mesonName = (meson: Particle | null) =>
      meson ? spokenParticle(meson) : strings.unknownMesonStringProperty.value;
    const detailsProperty = DerivedProperty.deriveAny(
      [
        bound,
        model.phaseProperty,
        model.fragmentsProperty,
        a11y.currentDetailsBrokenPatternStringProperty,
        strings.unknownMesonStringProperty,
        ...SPOKEN_NAME_DEPENDENCIES,
      ],
      () => {
        const fragments = model.fragmentsProperty.value;
        return model.phaseProperty.value === "broken" && fragments
          ? StringUtils.fillIn(a11y.currentDetailsBrokenPatternStringProperty.value, {
              r: toFixed(
                model.separationProperty.value,
                CONFINEMENT_SCREEN_SUMMARY_CONTENT_SETTINGS.DETAILS_DECIMAL_PLACES,
              ),
              quark: spokenQuark(fragments[1].quarks[0]),
              antiquark: spokenQuark(fragments[0].quarks[1]),
              left: mesonName(fragments[0].meson),
              right: mesonName(fragments[1].meson),
            })
          : bound.value;
      },
    );
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: detailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const phaseUtterance = new Utterance();
    const onPhaseChange = (phase: typeof model.phaseProperty.value): void => {
      phaseUtterance.alert = phase === "broken" ? detailsProperty.value : a11y.responses.pairRejoinedStringProperty;
      this.addAccessibleContextResponse(phaseUtterance);
    };
    model.phaseProperty.lazyLink(onPhaseChange);
    this.disposeEmitter.addListener(() => {
      model.phaseProperty.unlink(onPhaseChange);
      detailsProperty.dispose();
      bound.dispose();
      separationTextProperty.dispose();
      energyTextProperty.dispose();
    });
  }
}
