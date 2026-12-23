/**
 * MultipletRowsListNode.ts
 *
 * What the multiplet diagram and mass ladder show, as a list for screen
 * readers: each strangeness row's members and masses, its mean mass and the
 * step from the row above. It draws nothing.
 */

import { DerivedProperty } from "scenerystack/axon";
import { roundSymmetric } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { AccessibleListNode } from "scenerystack/scenery-phet";
import { formatSigned } from "../../common/model/quarks.js";
import { SPOKEN_NAME_DEPENDENCIES, spokenParticle } from "../../common/view/spokenNames.js";
import { stringPropertiesOf } from "../../common/view/stringPropertiesOf.js";
import { StringManager } from "../../i18n/StringManager.js";
import { DECUPLET, type EightfoldWayModel, multipletRows, type Row } from "../model/EightfoldWayModel.js";

/** Rows in the taller multiplet; the octet leaves the last one unused. */
const MAX_ROWS = multipletRows(DECUPLET, true).length;

export class MultipletRowsListNode extends AccessibleListNode {
  public constructor(model: EightfoldWayModel) {
    const a11y = StringManager.getInstance().getEightfoldWayA11yStrings();
    const mass = (m: number): string => `${roundSymmetric(m)}`;

    const rowText = (row: Row): string => {
      const members = row.particles.map((p) =>
        StringUtils.fillIn(a11y.memberPatternStringProperty.value, { particle: spokenParticle(p), mass: mass(p.mass) }),
      );
      const sentences = [
        StringUtils.fillIn(a11y.rowPatternStringProperty.value, {
          strangeness: formatSigned(row.strangeness),
          members: members.length > 0 ? members.join(", ") : a11y.emptyPlaceStringProperty.value,
        }),
      ];
      if (row.meanMass !== null) {
        sentences.push(StringUtils.fillIn(a11y.meanPatternStringProperty.value, { mean: mass(row.meanMass) }));
      }
      if (row.step !== null) {
        sentences.push(StringUtils.fillIn(a11y.stepPatternStringProperty.value, { step: mass(row.step) }));
      }
      return sentences.join(" ");
    };

    const rowsProperty = new DerivedProperty(
      [model.multipletProperty, model.revealedProperty],
      (_multiplet, revealed) => multipletRows(model.members, revealed),
    );
    const items = Array.from({ length: MAX_ROWS }, (_, i) => ({
      stringProperty: DerivedProperty.deriveAny(
        [rowsProperty, ...stringPropertiesOf(a11y), ...SPOKEN_NAME_DEPENDENCIES],
        () => {
          const row = rowsProperty.value[i];
          return row ? rowText(row) : "";
        },
      ),
      visibleProperty: new DerivedProperty([rowsProperty], (rows) => i < rows.length),
    }));
    super(items, { leadingParagraphStringProperty: a11y.rowsTitleStringProperty });
  }
}
