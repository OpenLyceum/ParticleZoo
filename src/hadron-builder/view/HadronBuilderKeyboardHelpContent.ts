/**
 * HadronBuilderKeyboardHelpContent.ts
 *
 * Quark tiles are buttons (Enter/Space adds to the bag); the spin control is a
 * radio group covered by basic actions. A short section documents activating
 * the palette.
 */
import {
  BasicActionsKeyboardHelpSection,
  KeyboardHelpIconFactory,
  KeyboardHelpSection,
  KeyboardHelpSectionRow,
  TwoColumnKeyboardHelpContent,
} from "scenerystack/scenery-phet";
import { StringManager } from "../../i18n/StringManager.js";

export class HadronBuilderKeyboardHelpContent extends TwoColumnKeyboardHelpContent {
  public constructor() {
    const help = StringManager.getInstance().getHadronBuilderA11yStrings().keyboardHelp;
    const addQuarks = new KeyboardHelpSection(help.paletteTitleStringProperty, [
      KeyboardHelpSectionRow.labelWithIcon(help.addQuarkHelpStringProperty, KeyboardHelpIconFactory.spaceOrEnter(), {
        labelInnerContent: help.addQuarkHelpStringProperty,
        labelOptions: { lineWrap: 220 },
      }),
    ]);
    super([addQuarks], [new BasicActionsKeyboardHelpSection()]);
  }
}
