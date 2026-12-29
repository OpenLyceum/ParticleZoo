import { CONFINEMENT_SCREEN_VIEW_SETTINGS } from "../../ParticleZooConstants.js";
/**
 * ConfinementScreenView.ts
 *
 * Flux-tube stage across the top, separation slider beneath it, V(r) plot
 * bottom left, field-energy bar on the right, and the break report.
 */

import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { Dimension2, roundSymmetric, toFixed } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, RichText, Text, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { AquaRadioButtonGroup, Checkbox, HSlider, RectangularPushButton } from "scenerystack/sun";
import { quarkSymbol } from "../../common/model/quarks.js";
import {
  FLAT_PANEL_PUSH_BUTTON_OPTIONS,
  FLAT_RESET_ALL_BUTTON_OPTIONS,
  LIGHT_SURFACE_TEXT_FILL,
} from "../../common/ParticleZooButtonOptions.js";
import { PARTICLE_ZOO_CHECKBOX_OPTIONS, PARTICLE_ZOO_SLIDER_OPTIONS } from "../../common/ParticleZooControlOptions.js";
import { StringManager } from "../../i18n/StringManager.js";
import ParticleZooColors from "../../ParticleZooColors.js";
import { CONFINEMENT, CONTROLS, FONTS, SCREEN_VIEW_MARGIN } from "../../ParticleZooConstants.js";
import { type ConfinementModel, SEPARATION_RANGE } from "../model/ConfinementModel.js";
import { ConfinementScreenSummaryContent } from "./ConfinementScreenSummaryContent.js";
import { EnergyBarNode } from "./EnergyBarNode.js";
import { FluxTubeNode } from "./FluxTubeNode.js";
import { PotentialPlotNode } from "./PotentialPlotNode.js";

export type ConfinementScreenViewOptions = ScreenViewOptions;

export class ConfinementScreenView extends ScreenView {
  public constructor(model: ConfinementModel, providedOptions?: ConfinementScreenViewOptions) {
    const options = optionize<ConfinementScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new ConfinementScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);
    const strings = StringManager.getInstance().getConfinementStrings();
    const a11y = StringManager.getInstance().getConfinementA11yStrings();
    const text = (s: typeof strings.coulombStringProperty, bold = false) =>
      new Text(s, {
        font: bold ? FONTS.CONTROL_BOLD : FONTS.CONTROL,
        fill: ParticleZooColors.textColorProperty,
        maxWidth: CONFINEMENT_SCREEN_VIEW_SETTINGS.TEXT_MAX_WIDTH,
      });

    // ── controls ──
    const presetGroup = new AquaRadioButtonGroup(
      model.presetProperty,
      [
        {
          value: "piPlus",
          createNode: () => new Text("π⁺ = u d̄", { font: FONTS.CONTROL, fill: ParticleZooColors.textColorProperty }),
          options: { accessibleName: a11y.controls.presetPiPlusStringProperty },
        },
        {
          value: "kPlus",
          createNode: () => new Text("K⁺ = u s̄", { font: FONTS.CONTROL, fill: ParticleZooColors.textColorProperty }),
          options: { accessibleName: a11y.controls.presetKPlusStringProperty },
        },
        {
          value: "jpsi",
          createNode: () => new Text("J/ψ = c c̄", { font: FONTS.CONTROL, fill: ParticleZooColors.textColorProperty }),
          options: { accessibleName: a11y.controls.presetJpsiStringProperty },
        },
      ] as const,
      {
        orientation: "horizontal",
        spacing: CONFINEMENT.PRESET_RADIO_SPACING,
        radioButtonOptions: { radius: CONTROLS.RADIO_RADIUS },
        accessibleName: a11y.controls.presetStringProperty,
      },
    );
    const coulombCheckbox = new Checkbox(model.coulombProperty, text(strings.coulombStringProperty), {
      ...PARTICLE_ZOO_CHECKBOX_OPTIONS,
    });
    const controls = new VBox({
      spacing: CONFINEMENT.CONTROLS_SPACING,
      align: "left",
      children: [text(strings.presetTitleStringProperty, true), presetGroup, coulombCheckbox],
      left: this.layoutBounds.minX + SCREEN_VIEW_MARGIN,
      top: this.layoutBounds.minY + SCREEN_VIEW_MARGIN,
    });

    const rejoinButton = new RectangularPushButton({
      ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
      content: new Text(strings.rejoinStringProperty, { font: FONTS.CONTROL, fill: LIGHT_SURFACE_TEXT_FILL }),
      listener: () => {
        const restoreFocus = rejoinButton.focusedProperty.value;
        model.rejoin();
        if (restoreFocus) {
          queueMicrotask(() => stage.antiquarkHandle.focus());
        }
      },
      accessibleName: a11y.controls.rejoinStringProperty,
    });
    // ── stage ──
    const stage = new FluxTubeNode(model, () => {
      if (model.phaseProperty.value === "broken") {
        rejoinButton.focus();
      }
    });
    stage.x = this.layoutBounds.minX + CONFINEMENT.STAGE_X;
    stage.y = this.layoutBounds.minY + CONFINEMENT.STAGE_Y;
    const hint = new Text(strings.dragHintStringProperty, {
      font: FONTS.CONTROL_ITALIC,
      fill: ParticleZooColors.textColorProperty,
      opacity: CONFINEMENT.HINT_OPACITY,
      left: stage.x - CONFINEMENT.HINT_LEFT_OFFSET,
      top: stage.y + CONFINEMENT.HINT_TOP_OFFSET,
    });

    // ── separation slider (precise separation control) ──
    const slider = new HSlider(model.separationProperty, SEPARATION_RANGE, {
      // Only the stretch before the break is reachable.
      enabledRangeProperty: model.separationProperty.rangeProperty,
      ...PARTICLE_ZOO_SLIDER_OPTIONS,
      trackSize: new Dimension2(CONFINEMENT.SLIDER_TRACK_WIDTH, PARTICLE_ZOO_SLIDER_OPTIONS.trackSize.height),
      keyboardStep: CONFINEMENT.SLIDER_KEYBOARD_STEP,
      shiftKeyboardStep: CONFINEMENT.SLIDER_SHIFT_KEYBOARD_STEP,
      enabledProperty: new DerivedProperty([model.phaseProperty], (phase) => phase === "bound"),
      accessibleName: a11y.controls.separationStringProperty,
    });
    const readout = new Text("", { font: FONTS.CONTROL_BOLD, fill: ParticleZooColors.textColorProperty });
    const separationText = new PatternStringProperty(strings.separationPatternStringProperty, {
      value: new DerivedProperty([model.separationProperty], (r) =>
        toFixed(r, CONFINEMENT_SCREEN_VIEW_SETTINGS.SEPARATION_TEXT_DECIMAL_PLACES),
      ),
    });
    const energyText = new PatternStringProperty(strings.energyPatternStringProperty, {
      value: new DerivedProperty([model.energyProperty], (v) => `${roundSymmetric(v)}`),
    });
    const updateReadout = () => {
      readout.string = `${separationText.value}    ${energyText.value}`;
    };
    separationText.link(updateReadout);
    energyText.link(updateReadout);
    const sliderRow = new HBox({
      spacing: CONFINEMENT.SLIDER_ROW_SPACING,
      children: [text(strings.separationStringProperty), slider, readout],
      left: this.layoutBounds.minX + SCREEN_VIEW_MARGIN,
      top: stage.y + CONFINEMENT.SLIDER_ROW_TOP_GAP,
    });

    // ── plot, bar, report ──
    const plot = new PotentialPlotNode(model, CONFINEMENT.PLOT_WIDTH, CONFINEMENT.PLOT_HEIGHT);
    plot.left = this.layoutBounds.minX + SCREEN_VIEW_MARGIN;
    plot.bottom = this.layoutBounds.maxY - SCREEN_VIEW_MARGIN;

    const bar = new EnergyBarNode(model, CONFINEMENT.ENERGY_BAR_HEIGHT);
    bar.left = this.layoutBounds.maxX - CONFINEMENT.ENERGY_BAR_LEFT_INSET;
    bar.top = this.layoutBounds.minY + CONFINEMENT.ENERGY_BAR_TOP;

    const report = new RichText("", {
      font: FONTS.CONTROL,
      fill: ParticleZooColors.textColorProperty,
      lineWrap: CONFINEMENT.REPORT_LINE_WRAP,
    });
    const reportBox = new VBox({
      spacing: CONFINEMENT.REPORT_BOX_SPACING,
      align: "left",
      children: [report, rejoinButton],
    });
    const updateReport = () => {
      const fragments = model.fragmentsProperty.value;
      reportBox.visible = model.phaseProperty.value === "broken" && fragments !== null;
      hint.visible = !reportBox.visible;
      if (fragments) {
        const fragmentLabel = (f: (typeof fragments)[0]) =>
          `${f.meson?.symbol ?? strings.unknownMesonStringProperty.value} (${f.quarks.map(quarkSymbol).join(" ")})`;
        const popped = fragments[1].quarks[0];
        report.string = StringUtils.fillIn(strings.brokenPatternStringProperty, {
          r: toFixed(model.separationProperty.value, CONFINEMENT_SCREEN_VIEW_SETTINGS.REPORT_DECIMAL_PLACES),
          pair: `${popped.flavor} ${popped.flavor}̄`,
          left: fragmentLabel(fragments[0]),
          right: fragmentLabel(fragments[1]),
        });
      }
      reportBox.left = plot.right + CONFINEMENT.REPORT_GAP;
      reportBox.top = plot.top + CONFINEMENT.REPORT_TOP_INSET;
    };
    model.fragmentsProperty.link(updateReport);
    model.phaseProperty.link(updateReport);
    strings.brokenPatternStringProperty.lazyLink(updateReport);
    strings.unknownMesonStringProperty.lazyLink(updateReport);

    // Breaking the string disables the slider; a keyboard user moves on to Rejoin, as with the
    // drag handle. Deferred until the slider has finished handling the key press.
    model.phaseProperty.lazyLink((phase) => {
      if (phase === "broken" && slider.focused) {
        queueMicrotask(() => {
          if (model.phaseProperty.value === "broken") {
            rejoinButton.focus();
          }
        });
      }
    });

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => model.reset(),
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });

    this.children = [controls, stage, hint, sliderRow, plot, bar, reportBox, resetAllButton];
    this.addChild(
      new Node({
        pdomOrder: [presetGroup, coulombCheckbox, stage.antiquarkHandle, slider, rejoinButton, resetAllButton],
      }),
    );
  }
}
