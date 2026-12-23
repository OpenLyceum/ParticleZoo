import { HADRON_READOUT_PANEL_SETTINGS } from "../../ParticleZooConstants.js";
/**
 * HadronReadoutPanel.ts
 *
 * Live quantum numbers of the bag: Q, B, S (and C, B̃ when non-zero), the
 * spin choice the constituents allow, and colour neutrality.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { GridBox, Text, VBox } from "scenerystack/scenery";
import { AquaRadioButtonGroup } from "scenerystack/sun";
import { formatSigned, formatThirds } from "../../common/model/quarks.js";
import { ParticleZooPanel } from "../../common/ParticleZooPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import ParticleZooColors from "../../ParticleZooColors.js";
import { CONTROLS, FONTS, HADRON_BUILDER } from "../../ParticleZooConstants.js";
import type { HadronBuilderModel } from "../model/HadronBuilderModel.js";

/** Spin in units of ħ/2 → "½", "3/2", "0", "1". */
function formatSpin(spin2: number): string {
  if (spin2 % 2 === 0) {
    return `${spin2 / 2}`;
  }
  return spin2 === 1 ? "½" : `${spin2}/2`;
}

export class HadronReadoutPanel extends ParticleZooPanel {
  public readonly spinGroup: AquaRadioButtonGroup<number>;

  public constructor(model: HadronBuilderModel, width: number) {
    const strings = StringManager.getInstance().getHadronBuilderStrings();
    const a11y = StringManager.getInstance().getHadronBuilderA11yStrings();
    const text = (s: TReadOnlyProperty<string>) =>
      new Text(s, {
        font: FONTS.READOUT,
        fill: ParticleZooColors.textColorProperty,
        maxWidth: width * HADRON_READOUT_PANEL_SETTINGS.TEXT_MAX_WIDTH_FACTOR,
      });
    const value = (property: TReadOnlyProperty<string>) =>
      new Text(property, { font: FONTS.READOUT_BOLD, fill: ParticleZooColors.textColorProperty });

    const sums = model.sumsProperty;
    const qProperty = new DerivedProperty([sums], (s) => formatThirds(s.charge3));
    const bProperty = new DerivedProperty([sums], (s) => formatThirds(s.baryon3));
    const stProperty = new DerivedProperty([sums], (s) => formatSigned(s.strangeness));
    const cProperty = new DerivedProperty([sums], (s) => formatSigned(s.charm));
    const btProperty = new DerivedProperty([sums], (s) => formatSigned(s.beauty));

    const charmLabel = text(strings.charmNumberStringProperty);
    const charmValue = value(cProperty);
    const beautyLabel = text(strings.beautyNumberStringProperty);
    const beautyValue = value(btProperty);
    sums.link((s) => {
      charmLabel.visible = charmValue.visible = s.charm !== 0;
      beautyLabel.visible = beautyValue.visible = s.beauty !== 0;
    });

    const neutralValue = new Text("", { font: FONTS.READOUT_BOLD });
    const updateNeutral = () => {
      const bag = model.bagProperty.value;
      const neutral = model.colorNeutralProperty.value;
      neutralValue.string =
        bag.length === 0 ? "—" : neutral ? strings.yesStringProperty.value : strings.noStringProperty.value;
      neutralValue.fill =
        bag.length === 0
          ? ParticleZooColors.textColorProperty
          : neutral
            ? ParticleZooColors.goodProperty
            : ParticleZooColors.badProperty;
    };
    model.colorNeutralProperty.link(updateNeutral);
    model.bagProperty.link(updateNeutral);
    strings.yesStringProperty.lazyLink(updateNeutral);
    strings.noStringProperty.lazyLink(updateNeutral);

    const grid = new GridBox({
      xSpacing: HADRON_BUILDER.READOUT_X_SPACING,
      ySpacing: HADRON_BUILDER.READOUT_Y_SPACING,
      xAlign: "left",
      rows: [
        [text(strings.chargeStringProperty), value(qProperty)],
        [text(strings.baryonNumberStringProperty), value(bProperty)],
        [text(strings.strangenessStringProperty), value(stProperty)],
        [charmLabel, charmValue],
        [beautyLabel, beautyValue],
        [text(strings.colorNeutralStringProperty), neutralValue],
      ],
    });

    // Spin choice: all four values exist; only the two the bag allows are enabled.
    const spinGroup = new AquaRadioButtonGroup<number>(
      model.spin2Property,
      [0, 1, 2, 3].map((spin2) => ({
        value: spin2,
        createNode: () =>
          new Text(formatSpin(spin2), { font: FONTS.READOUT, fill: ParticleZooColors.textColorProperty }),
        options: {
          accessibleName: formatSpin(spin2),
          enabledProperty: new DerivedProperty([model.allowedSpinsProperty], (allowed) => allowed.includes(spin2)),
        },
      })),
      {
        orientation: "horizontal",
        spacing: HADRON_BUILDER.SPIN_RADIO_SPACING,
        radioButtonOptions: { radius: CONTROLS.RADIO_RADIUS },
        accessibleName: a11y.controls.spinStringProperty,
      },
    );
    super(
      new VBox({
        spacing: HADRON_BUILDER.READOUT_V_SPACING,
        align: "left",
        children: [
          grid,
          new VBox({
            spacing: HADRON_BUILDER.SPIN_LABEL_SPACING,
            align: "left",
            children: [text(strings.spinStringProperty), spinGroup],
          }),
        ],
      }),
      { minWidth: width, maxWidth: width },
    );
    this.spinGroup = spinGroup;
  }
}
