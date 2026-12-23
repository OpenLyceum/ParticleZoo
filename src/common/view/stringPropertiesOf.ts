/**
 * stringPropertiesOf.ts
 *
 * Every string Property in the given StringManager groups. A language switch
 * updates string Properties one at a time, so text assembled from several of
 * them must depend on all of them; a single trigger string would leave the
 * panel in a mix of languages.
 */

import { ReadOnlyProperty, type TReadOnlyProperty } from "scenerystack/axon";

export function stringPropertiesOf(...groups: readonly object[]): TReadOnlyProperty<unknown>[] {
  return groups.flatMap((group) =>
    Object.values(group).flatMap((entry: object) =>
      entry instanceof ReadOnlyProperty ? [entry] : stringPropertiesOf(entry),
    ),
  );
}
