import { LEDGER_PANEL_SETTINGS } from "../../ParticleZooConstants.js";
/**
 * LedgerPanel.ts
 *
 * Conservation ledger: each quantity before and after, with a ✓ or ✗ (or a
 * note that a one-unit strangeness change is allowed only weakly), then the
 * mass–energy line.
 */

import { Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { GridBox, Node, RichText, Text, VBox } from "scenerystack/scenery";
import { formatSigned } from "../../common/model/quarks.js";
import { ParticleZooPanel } from "../../common/ParticleZooPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import ParticleZooColors from "../../ParticleZooColors.js";
import { FONTS } from "../../ParticleZooConstants.js";
import type { ReactionCourtModel } from "../model/ReactionCourtModel.js";
import { COURT_TEXT_DEPENDENCIES, energyLine } from "./courtStrings.js";

export class LedgerPanel extends ParticleZooPanel {
  public constructor(model: ReactionCourtModel, width: number) {
    const strings = StringManager.getInstance().getReactionCourtStrings();
    const text = (content: TReadOnlyProperty<string> | string, font: string) =>
      new Text(content, { font, fill: ParticleZooColors.textColorProperty, maxWidth: width * 0.5 });
    const title = new Text(strings.ledgerTitleStringProperty, {
      font: FONTS.CONTROL_BOLD,
      fill: ParticleZooColors.textColorProperty,
    });
    const grid = new GridBox({
      xSpacing: LEDGER_PANEL_SETTINGS.GRID_X_SPACING,
      ySpacing: LEDGER_PANEL_SETTINGS.GRID_Y_SPACING,
      xAlign: "center",
    });
    const energy = new Text("", {
      font: FONTS.CONTROL,
      fill: ParticleZooColors.textColorProperty,
      maxWidth: width - LEDGER_PANEL_SETTINGS.ENERGY_MAX_WIDTH_OFFSET,
    });
    const note = new Text(strings.spinNoteStringProperty, {
      font: FONTS.TICK,
      fill: ParticleZooColors.textColorProperty,
      opacity: LEDGER_PANEL_SETTINGS.NOTE_OPACITY,
      maxWidth: width - LEDGER_PANEL_SETTINGS.NOTE_MAX_WIDTH_OFFSET,
    });

    // One persistent row per quantity: labels follow the language, numbers follow the reaction.
    const header = (property: TReadOnlyProperty<string>) => text(property, FONTS.SMALL);
    const rows = model.judgementProperty.value.rows.map(({ key }) => ({
      label: new RichText(strings[`${key}StringProperty`], {
        font: FONTS.CONTROL,
        fill: ParticleZooColors.textColorProperty,
        maxWidth: width * 0.5,
        layoutOptions: { xAlign: "left" },
      }),
      before: text("", FONTS.CONTROL),
      after: text("", FONTS.CONTROL),
      mark: text("", FONTS.CONTROL_BOLD),
    }));
    grid.rows = [
      [new Node(), header(strings.ledgerBeforeStringProperty), header(strings.ledgerAfterStringProperty), new Node()],
      ...rows.map((row) => [row.label, row.before, row.after, row.mark]),
    ];

    Multilink.multilinkAny([model.judgementProperty, model.reactionProperty, ...COURT_TEXT_DEPENDENCIES], () => {
      const judgement = model.judgementProperty.value;
      const { before, after } = model.reactionProperty.value;
      const complete = before.length > 0 && after.length > 0;
      judgement.rows.forEach((result, i) => {
        const row = rows[i];
        if (!row) {
          return;
        }
        const weakOnly = result.key === "strangeness" && result.before !== result.after && result.conserved;
        row.before.string = formatSigned(result.before);
        row.after.string = formatSigned(result.after);
        row.mark.string = complete ? (weakOnly ? "~" : result.conserved ? "✓" : "✗") : "";
        row.mark.fill = weakOnly
          ? ParticleZooColors.highlightProperty
          : result.conserved
            ? ParticleZooColors.goodProperty
            : ParticleZooColors.badProperty;
      });
      // A lone product that cannot balance momentum fails whatever the energy, so it gets no ✓.
      const energyMark = judgement.energyAllowed ? (judgement.momentumAllowed ? "✓" : "") : "✗";
      energy.string = complete ? `${energyLine(judgement, before, after)}  ${energyMark}`.trim() : "";
      energy.fill = judgement.energyAllowed ? ParticleZooColors.textColorProperty : ParticleZooColors.badProperty;
    });

    super(
      new VBox({
        spacing: LEDGER_PANEL_SETTINGS.SPACING,
        align: "left",
        children: [title, grid, energy, note],
      }),
      {
        minWidth: width,
        maxWidth: width,
      },
    );
  }
}
