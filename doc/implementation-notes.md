# Particle Zoo — Implementation Notes

See [the model](model.md) for the particle data and the limits of a verdict.

## Architecture

The four screen models share the definitions in `src/common/model/quarks.ts` and
`src/common/model/particleCatalog.ts`. Hadron Builder derives candidate particles from the bag
and twice the spin. Eightfold Way keeps the student's three answers independent so a charge can
disagree with the selected quarks. Confinement owns the separation and fragments. Reaction Court
derives both the ledger and a possible diagram from the same two arrays of particles.

## Key design decisions

- **Keep quantum numbers integral.** Use thirds for quark charges and baryon numbers and twice
  the spin for matches. Compare sorted content keys so permutations agree. Keep multiple matches
  for mixed neutral mesons and for Λ⁰ and Σ⁰.
- **Distinguish aliases from IDs.** The catalog accepts `pi-` for `anti-pi+`. Diagram lookup
  normalizes template aliases separately in `vertexDiagrams.ts` before sorting each side.
  Update both mappings if a new preset introduces an alias.

- **Explicit preferences plumbing.** `src/main.ts` constructs one `ParticleZooPreferencesModel`
  (seeded from `particleZooQueryParameters`, exposing `animateColorChargeProperty`, initially on unless `?animateColorCharge=false`) and passes it
  explicitly to `HadronBuilderScreen` → `HadronBuilderScreenView` → `BagNode`, as well as to
  `ParticleZooPreferencesNode`.
- **Read-only model state.** `HadronBuilderModel.bagProperty` and `ConfinementModel.phaseProperty` /
  `fragmentsProperty` are exposed as `TReadOnlyProperty` backed by private writable Properties so
  views mutate them only through model methods (`add`, `removeAt`, `clear`, `setContents`, `pull`,
  `rejoin`).
- **Symbols and typed strings.** Particle symbols are Unicode; `_x` marks a subscript Unicode lacks
  (ν_μ, Λ_c⁺) and `richSymbol()` turns it into RichText `<sub>`. Antiquark letters in `QuarkNode` get
  a drawn bar, not a combining overline, so they render in every font. `courtStrings.ts` and views
  use typed string lookups rather than unchecked key indexing.
- **Confinement slider.** The separation Property's range is narrowed to the breaking point, and the
  slider uses `enabledRangeProperty`; reaching the end snaps the string. This avoids writing back to
  the slider's Property from inside its own listener (an assertion-mode re-entry error).
- **Persistent drag target.** The antiquark node is rebuilt only when the preset changes, never
  during a drag, so pointer and keyboard drags are not interrupted.
- **Reaction Court menu.** The preset combo box and the reaction update each other; a flag breaks the
  loop. Vertex-diagram blanks are rebuilt on each change and restore focus to the same blank.

## Accessibility

Quark tiles accept a drop in the bag or a click with less than 6 px of travel. Enter and Space
activate the same tile. Bag buttons remove individual constituents. In `FluxTubeNode` the
antiquark handle supports left/right keyboard dragging, with Shift for finer control. When
the tube snaps during keyboard use, defer focus transfer to Rejoin until the control is
available. Rejoining returns focus to the handle.

## Testing

- `tests/common/catalog.test.ts` checks each component against the particle's quantum numbers
  and checks conjugation. Builder tests distinguish ambiguous uds from a disallowed uuu spin.
- Eightfold Way tests cover the prediction and grading. Confinement tests substitute the
  breaking distance back into both potentials and check the fragment identities.
- `tests/reaction-court/reactionRules.test.ts` exercises verdicts separately from the vertex
  and preset checks in `tests/reaction-court/vertexDiagrams.test.ts`.
- `tests/browser/confinement-keyboard.spec.ts` follows focus through break and rejoin.
  `tests/memory-leak.test.ts` checks for listener growth when `VertexDiagramNode` blanks
  and `BagNode` accessible names are rebuilt.

## Known gaps

`ConfinementModel.originalMesonProperty` uses the same spin-zero lookup as the fragments.
For the J/ψ preset this returns η_c. The preset's c c̄ content still drives the string correctly.
