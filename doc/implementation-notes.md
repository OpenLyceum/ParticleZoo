# Particle Zoo — implementation notes

Architecture and decisions; the physics is in [model.md](model.md).

## Layout

```
src/
  ParticleZoo{Colors,Constants,Namespace}.ts
  common/ParticleZoo{ButtonOptions,ControlOptions,Panel,ScreenIcons}.ts
  common/model/quarks.ts, particleCatalog.ts, formatting.ts
  common/view/QuarkNode.ts, richSymbol.ts
  preferences/ParticleZooPreferencesModel.ts, ParticleZooPreferencesNode.ts, particleZooQueryParameters.ts
  hadron-builder/   model/HadronBuilderModel.ts; view/BagNode, QuarkPaletteNode, HadronReadoutPanel,
                    HadronResultPanel, HadronBuilderKeyboardHelpContent, HadronBuilderScreenSummaryContent
  eightfold-way/    model/EightfoldWayModel.ts; view/MultipletDiagramNode, MassLadderNode, PredictionPanel
  confinement/      model/ConfinementModel.ts; view/FluxTubeNode, EnergyBarNode, PotentialPlotNode
  reaction-court/   model/reactionRules.ts, vertexDiagrams.ts, ReactionCourtModel.ts;
                    view/ParticlePaletteNode, ReactionEquationNode, LedgerPanel, VerdictPanel,
                    VertexDiagramNode, courtStrings.ts
```

## Decisions

- **Centralized constants.** `src/ParticleZooConstants.ts` holds all named physics parameters,
  layout/chrome metrics, fonts, and per-view settings (`HADRON_BUILDER`, `EIGHTFOLD`, `CONFINEMENT`,
  `REACTION_COURT`, `CONFINEMENT_NUMERICS`, and `*_SETTINGS` blocks).
- **Explicit preferences plumbing.** `src/main.ts` constructs one `ParticleZooPreferencesModel`
  (seeded from `particleZooQueryParameters`, exposing `animateColorChargeProperty`) and passes it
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
- **Drag, click, and keyboard paths.** Quark tiles in `QuarkPaletteNode` are focusable buttons
  (`tagName: "button"`): pointer drag into the bag (or a click with < 6 px of travel) adds a quark,
  and Enter/Space fires the button's `click` listener. `HadronBuilderKeyboardHelpContent` documents
  this Space/Enter palette activation in its own section. Bag constituents remove on click/activation.
  In `FluxTubeNode`, `antiquarkHandle` attaches both a pointer `DragListener` and a
  `KeyboardDragListener` (left/right arrows, Shift for fine steps) alongside the separation slider;
  snapping while focused moves focus via `focusAfterBreak`.
- **Confinement slider.** The separation Property's range is narrowed to the breaking point, and the
  slider uses `enabledRangeProperty`; reaching the end snaps the string. This avoids writing back to
  the slider's Property from inside its own listener (an assertion-mode re-entry error).
- **Persistent drag target.** The antiquark node is rebuilt only when the preset changes, never
  during a drag, so pointer and keyboard drags are not interrupted.
- **Reaction Court menu.** The preset combo box and the reaction update each other; a flag breaks the
  loop. Vertex-diagram blanks are rebuilt on each change and restore focus to the same blank.
- **Disposal on rebuilds.** Rebuilt children go through `disposeSubtree()` so nested push-button
  chrome, labels, and color/a11y links are torn down cleanly — covering `VertexDiagramNode`
  blanks/labels/status, `ReactionEquationNode` tokens (each disposing its owned accessible-name
  `PatternStringProperty`), `BagNode` constituents/labels, `FluxTubeNode` fragment labels,
  `PotentialPlotNode`, `MassLadderNode`, `MultipletDiagramNode`, `PredictionPanel`,
  `HadronResultPanel`, and `LedgerPanel`.

## Testing and runtime

- **Runtime.** Node >= 26 (`engines` / `devEngines`), TypeScript 7, Biome, dependency-cruiser
  (`npm run check:architecture`), and knip (`npm run check:unused`).
- **Unit & leak tests (`npm test`).** Vitest (`happy-dom`, `--expose-gc`) covers physics, models,
  and `tests/memory-leak.test.ts` (disposal checks plus `expectNoListenerGrowth` assertions for
  `VertexDiagramNode` and `BagNode` rebuilds).
- **Browser, fuzz, and soak.** Playwright runs `tests/browser/confinement-keyboard.spec.ts`
  (`npm run test:browser`), pointer/keyboard fuzz (`tests/fuzz/fuzz.spec.ts` via
  `npm run test:fuzz[:quick|:long]`), and headless + browser memory soaks
  (`tests/soak/headless.soak.ts` and `tests/soak/browser.spec.ts` via `npm run test:soak`).
