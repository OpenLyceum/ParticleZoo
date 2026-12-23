import { VERTEX_DIAGRAM_NODE_SETTINGS } from "../../ParticleZooConstants.js";
/**
 * VertexDiagramNode.ts
 *
 * Draws a constrained quark-level Feynman diagram (time upward) and lets the
 * student fill its blanks: the exchanged boson and one or two fermion lines,
 * each a button that cycles through a short list. Each vertex dot is grey
 * until its blanks are filled, then green (balanced) or red, with the reason.
 * Once both balance, a last line says whether the fill is this reaction. The
 * same content is described, and each new result announced, for screen readers.
 */

import { Multilink } from "scenerystack/axon";
import { roundSymmetric, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { StringUtils } from "scenerystack/phetcommon";
import { Circle, Line, Node, Path, Rectangle, RichText, Text, VBox } from "scenerystack/scenery";
import { RectangularPushButton } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import { particleById } from "../../common/model/particleCatalog.js";
import { type Flavor, quark } from "../../common/model/quarks.js";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../../common/ParticleZooButtonOptions.js";
import { richSymbol } from "../../common/view/richSymbol.js";
import { spokenParticle, spokenQuark } from "../../common/view/spokenNames.js";
import { StringManager } from "../../i18n/StringManager.js";
import ParticleZooColors from "../../ParticleZooColors.js";
import { FONTS, PANEL_CORNER_RADIUS, REACTION_COURT } from "../../ParticleZooConstants.js";
import type { ReactionCourtModel } from "../model/ReactionCourtModel.js";
import {
  BOSON_SYMBOLS,
  BOSONS,
  type Boson,
  type DiagramOutcome,
  type DiagramTemplate,
  diagramOutcome,
  fermion,
  type Leg,
  type VertexCheck,
} from "../model/vertexDiagrams.js";
import { SPOKEN_COURT_TEXT_DEPENDENCIES, spokenReaction } from "./courtStrings.js";

/** Catalog ids of the leptons that appear on diagram lines, by flavour. */
const LEPTON_IDS = new Map<string, string>([
  ["e", "e-"],
  ["nu_e", "nu_e"],
  ["mu", "mu-"],
  ["nu_mu", "nu_mu"],
]);

function spokenFermion(id: string): string {
  const { flavor, anti } = fermion(id);
  const lepton = LEPTON_IDS.get(flavor);
  return lepton
    ? spokenParticle(particleById(anti ? `anti-${lepton}` : lepton))
    : spokenQuark(quark(flavor as Flavor, anti));
}

const BOSON_IDS = { gamma: "gamma", Z0: "Z0", "W+": "W+", "W-": "W-" } as const;

/** Sinusoidal (photon/W/Z) or coiled (gluon) line from a to b. */
function bosonShape(a: Vector2, b: Vector2, boson: Boson | null): Shape {
  const shape = new Shape();
  if (boson === null) {
    return shape.moveToPoint(a).lineToPoint(b);
  }
  const length = a.distance(b);
  const dir = b.minus(a).normalized();
  const perp = dir.perpendicular;
  const gluon = boson === "gluon";
  const amplitude = gluon ? REACTION_COURT.GLUON_AMPLITUDE : REACTION_COURT.PHOTON_AMPLITUDE;
  const wavelength = gluon ? REACTION_COURT.GLUON_WAVELENGTH : REACTION_COURT.PHOTON_WAVELENGTH;
  const steps = Math.max(REACTION_COURT.BOSON_MIN_STEPS, roundSymmetric(length / 2));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * length;
    const phase = (2 * Math.PI * t) / wavelength;
    // A gluon's coil adds a back-and-forth component along the line.
    const along = gluon ? -amplitude * 0.9 * Math.cos(phase) + amplitude * 0.9 : 0;
    const point = a
      .plus(dir.timesScalar(Math.min(length, t + along)))
      .plus(perp.timesScalar(amplitude * Math.sin(phase)));
    i === 0 ? shape.moveToPoint(point) : shape.lineToPoint(point);
  }
  return shape;
}

/** Puts a label just above a top endpoint or just below a bottom one. */
function placeAtEnd(node: Node, end: Vector2, isTop: boolean): void {
  node.centerX = end.x;
  if (isTop) {
    node.bottom = end.y - REACTION_COURT.LABEL_END_GAP;
  } else {
    node.top = end.y + REACTION_COURT.LABEL_END_GAP;
  }
}

export class VertexDiagramNode extends Node {
  private readonly multilinks: { dispose(): void }[] = [];
  /** Focusable blanks, rebuilt for each template. */
  public readonly blanks = new Node();
  /** The diagram in words. It draws nothing; the screen puts it before the blanks in reading order. */
  public readonly description = new Node();

  public constructor(model: ReactionCourtModel, width: number, height: number) {
    super();
    const strings = StringManager.getInstance().getReactionCourtStrings();
    const a11y = StringManager.getInstance().getReactionCourtA11yStrings();

    const frame = new Rectangle(0, 0, width, height, {
      fill: ParticleZooColors.panelBackgroundColorProperty,
      stroke: ParticleZooColors.panelBorderColorProperty,
      cornerRadius: PANEL_CORNER_RADIUS,
    });
    const title = new Text(strings.diagramTitleStringProperty, {
      font: FONTS.DIAGRAM_TITLE,
      fill: ParticleZooColors.textColorProperty,
      left: REACTION_COURT.DIAGRAM_TITLE_LEFT,
      top: REACTION_COURT.DIAGRAM_TITLE_TOP,
      maxWidth: width - 2 * REACTION_COURT.DIAGRAM_TITLE_LEFT,
    });
    const hint = new RichText(strings.diagramHintStringProperty, {
      font: FONTS.SMALL,
      fill: ParticleZooColors.textColorProperty,
      lineWrap: width - 2 * REACTION_COURT.DIAGRAM_TITLE_LEFT,
      left: REACTION_COURT.DIAGRAM_TITLE_LEFT,
      top: REACTION_COURT.DIAGRAM_HINT_TOP,
    });
    const diagramLayer = new Node();
    const status = new VBox({ spacing: REACTION_COURT.DIAGRAM_STATUS_SPACING, align: "left" });
    this.children = [frame, title, hint, diagramLayer, this.description, this.blanks, status];

    // Diagram box inside the frame.
    const box = {
      left: REACTION_COURT.DIAGRAM_BOX_LEFT,
      right: width - REACTION_COURT.DIAGRAM_BOX_RIGHT_INSET,
      top: REACTION_COURT.DIAGRAM_BOX_TOP,
      bottom: height - REACTION_COURT.DIAGRAM_BOX_BOTTOM_INSET,
    };
    const at = (x: number, y: number) =>
      new Vector2(box.left + x * (box.right - box.left), box.bottom - y * (box.bottom - box.top));

    const cycleButton = (label: string, accessibleName: string, onPress: () => void): RectangularPushButton =>
      new RectangularPushButton({
        ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
        xMargin: REACTION_COURT.DIAGRAM_BLANK_X_MARGIN,
        yMargin: REACTION_COURT.DIAGRAM_BLANK_Y_MARGIN,
        content: new RichText(richSymbol(label), { font: FONTS.DIAGRAM_LABEL, fill: LIGHT_SURFACE_TEXT_FILL }),
        listener: onPress,
        accessibleName,
      });

    // ── text, visible and spoken ──
    const problemText = (check: VertexCheck | null): string => {
      if (check === null) {
        return strings.unfilledStringProperty.value;
      }
      if (check.balanced) {
        return strings.balancedStringProperty.value;
      }
      const key = {
        charge: "problemCharge",
        baryon: "problemBaryon",
        lepton: "problemLepton",
        flavor: "problemFlavor",
        boson: "problemBoson",
      }[check.problem ?? "flavor"] as "problemCharge";
      return strings[`${key}StringProperty`].value;
    };
    const outcomeText = (outcome: DiagramOutcome): string =>
      outcome === null
        ? ""
        : {
            correct: strings.outcomeCorrectStringProperty,
            wrongLines: strings.outcomeWrongLinesStringProperty,
            wrongBoson: strings.outcomeWrongBosonStringProperty,
          }[outcome].value;
    const currentOutcome = (diagram: DiagramTemplate): DiagramOutcome =>
      diagramOutcome(
        diagram,
        model.bosonProperty.value,
        model.slotChoicesProperty.value,
        model.vertexChecksProperty.value,
      );
    const spokenLine = (leg: Leg): string => {
      const id = "slot" in leg ? model.slotChoicesProperty.value[leg.slot] : leg.fermion;
      const pattern =
        leg.direction === "in"
          ? a11y.diagram.incomingPatternStringProperty
          : a11y.diagram.outgoingPatternStringProperty;
      return StringUtils.fillIn(pattern.value, {
        line: id ? spokenFermion(id) : a11y.diagram.blankStringProperty.value,
      });
    };
    const spokenBoson = (boson: Boson | null): string => {
      if (boson === null) {
        return a11y.diagram.blankStringProperty.value;
      }
      return boson === "gluon"
        ? a11y.diagram.gluonStringProperty.value
        : spokenParticle(particleById(BOSON_IDS[boson]));
    };
    const describe = (diagram: DiagramTemplate): string => {
      const { diagram: d } = a11y;
      const checks = model.vertexChecksProperty.value;
      return [
        StringUtils.fillIn(d.introPatternStringProperty.value, {
          reaction: spokenReaction(model.reactionProperty.value),
        }),
        diagram.spectators.length > 0
          ? StringUtils.fillIn(d.spectatorsPatternStringProperty.value, {
              quarks: diagram.spectators.map(spokenFermion).join(", "),
            })
          : "",
        StringUtils.fillIn(d.bosonPatternStringProperty.value, { boson: spokenBoson(model.bosonProperty.value) }),
        ...diagram.vertices.map((vertex, i) =>
          StringUtils.fillIn(d.vertexPatternStringProperty.value, {
            n: i + 1,
            legs: vertex.legs.map(spokenLine).join(", "),
            status: problemText(checks[i] ?? null),
          }),
        ),
        outcomeText(currentOutcome(diagram)),
      ]
        .filter((sentence) => sentence !== "")
        .join(" ");
    };

    const build = (diagram: DiagramTemplate | null): void => {
      // Keep keyboard focus on the same blank across the rebuild.
      const focusedIndex = this.blanks.children.findIndex((child) => child.focused);
      // disposeSubtree(): Node.dispose() leaves RectangularPushButton chrome (and any nested
      // Text/Path) alive, retained through long-lived color and a11y Properties.
      for (const child of [...diagramLayer.children, ...this.blanks.children, ...status.children]) {
        child.disposeSubtree();
      }
      diagramLayer.children = [];
      this.blanks.children = [];
      status.children = [];
      this.description.accessibleParagraph = diagram ? describe(diagram) : null;
      if (!diagram) {
        return;
      }
      const boson = model.bosonProperty.value;
      const choices = model.slotChoicesProperty.value;
      const checks = model.vertexChecksProperty.value;
      const lines: Node[] = [];
      const labels: Node[] = [];
      const blanks: Node[] = [];

      const fermionLine = (a: Vector2, b: Vector2) =>
        new Line(a, b, {
          stroke: ParticleZooColors.textColorProperty,
          lineWidth: REACTION_COURT.DIAGRAM_LINE_WIDTH,
        });

      const legLabel = (leg: Leg, vertexNumber: number, end: Vector2, isTop: boolean): void => {
        if ("slot" in leg) {
          const slot = leg.slot;
          const current = choices[slot];
          const options = diagram.slotOptions[slot] ?? [];
          const shown = current ? fermion(current).symbol : "?";
          const button = cycleButton(
            shown,
            StringUtils.fillIn(a11y.controls.slotPatternStringProperty.value, {
              n: vertexNumber,
              line: spokenLine(leg),
            }),
            () => {
              const index = current ? options.indexOf(current) : -1;
              model.setSlotChoice(slot, options[(index + 1) % options.length] ?? "u");
            },
          );
          placeAtEnd(button, end, isTop);
          blanks.push(button);
        } else {
          const text = new RichText(richSymbol(fermion(leg.fermion).symbol), {
            font: FONTS.DIAGRAM_LABEL,
            fill: ParticleZooColors.textColorProperty,
          });
          placeAtEnd(text, end, isTop);
          labels.push(text);
        }
      };

      // Spectator quarks: straight lines from bottom to top.
      diagram.spectators.forEach((flavor, i) => {
        const x = 0.04 + 0.09 * i;
        const bottom = at(x, 0);
        const top = at(x, 1);
        lines.push(fermionLine(bottom, top));
        for (const [end, isTop] of [
          [bottom, false],
          [top, true],
        ] as const) {
          const text = new Text(fermion(flavor).symbol, {
            font: FONTS.DIAGRAM_LABEL,
            fill: ParticleZooColors.textColorProperty,
            opacity: VERTEX_DIAGRAM_NODE_SETTINGS.TEXT_OPACITY,
          });
          placeAtEnd(text, end, isTop);
          labels.push(text);
        }
      });

      const vertexPoints = diagram.vertices.map((v) => at(v.x, v.y));
      diagram.vertices.forEach((vertex, vi) => {
        const point = vertexPoints[vi] ?? at(0.5, 0.5);
        const ins = vertex.legs.filter((leg) => leg.direction === "in");
        const outs = vertex.legs.filter((leg) => leg.direction === "out");
        const spread = (count: number, index: number) => (count === 2 ? (index === 0 ? -0.13 : 0.13) : 0);
        ins.forEach((leg, i) => {
          const end = at(vertex.x + spread(ins.length, i), 0);
          lines.push(fermionLine(end, point));
          legLabel(leg, vi + 1, end, false);
        });
        outs.forEach((leg, i) => {
          // A single outgoing leg at a boson-emitting vertex leans away from the boson.
          const lean = outs.length === 1 && vertex.bosonDirection === "out" ? -0.06 : 0;
          const end = at(vertex.x + spread(outs.length, i) + lean, 1);
          lines.push(fermionLine(point, end));
          legLabel(leg, vi + 1, end, true);
        });
      });

      // Boson between the vertices.
      const [p0, p1] = vertexPoints;
      if (p0 && p1) {
        lines.push(
          new Path(bosonShape(p0, p1, boson), {
            stroke: ParticleZooColors.highlightProperty,
            lineWidth: REACTION_COURT.DIAGRAM_LINE_WIDTH,
            lineDash:
              boson === null
                ? [VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_LINE_DASH_DASH, VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_LINE_DASH_DASH]
                : [],
          }),
        );
        const shown = boson ? BOSON_SYMBOLS[boson] : "?";
        const bosonButton = cycleButton(
          shown,
          StringUtils.fillIn(a11y.controls.bosonPatternStringProperty.value, { value: spokenBoson(boson) }),
          () => {
            const index = boson ? BOSONS.indexOf(boson) : -1;
            model.bosonProperty.value = BOSONS[(index + 1) % BOSONS.length] ?? "gamma";
          },
        );
        const mid = p0.average(p1);
        bosonButton.left = mid.x + VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_LEFT_OFFSET;
        bosonButton.centerY = mid.y;
        blanks.unshift(bosonButton);
      }

      // Vertex dots.
      vertexPoints.forEach((point, i) => {
        const check = checks[i] ?? null;
        lines.push(
          new Circle(REACTION_COURT.DIAGRAM_VERTEX_RADIUS, {
            center: point,
            fill:
              check === null
                ? ParticleZooColors.panelBorderColorProperty
                : check.balanced
                  ? ParticleZooColors.goodProperty
                  : ParticleZooColors.badProperty,
            stroke: ParticleZooColors.textColorProperty,
          }),
          new Text(`${i + 1}`, {
            font: "bold 11px sans-serif",
            fill: ParticleZooColors.backgroundColorProperty,
            center: point,
          }),
        );
      });

      // Time arrow.
      const arrowX = REACTION_COURT.DIAGRAM_TIME_ARROW_X;
      lines.push(
        new Line(arrowX, box.bottom, arrowX, box.top, {
          stroke: ParticleZooColors.textColorProperty,
          lineWidth: VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_LINE_WIDTH,
          opacity: VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_OPACITY,
        }),
        new Path(
          new Shape()
            .moveTo(arrowX - 6, box.top + 10)
            .lineTo(arrowX, box.top)
            .lineTo(arrowX + 6, box.top + 10),
          {
            stroke: ParticleZooColors.textColorProperty,
            lineWidth: VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_LINE_WIDTH,
            opacity: VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_OPACITY,
          },
        ),
        // Plain text, not the live Property: the rebuild that follows a language change would dispose a
        // label while its own Property is still notifying it.
        new Text(strings.timeStringProperty.value, {
          font: "12px sans-serif",
          fill: ParticleZooColors.textColorProperty,
          opacity: VERTEX_DIAGRAM_NODE_SETTINGS.TIME_LABEL_OPACITY,
          rotation: -Math.PI / 2,
          centerX: arrowX - VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_CENTER_X_OFFSET,
          centerY: (box.top + box.bottom) / 2,
        }),
      );

      diagramLayer.children = [...lines, ...labels];
      this.blanks.children = blanks;
      if (focusedIndex >= 0) {
        blanks[focusedIndex]?.focus();
      }

      // Status lines.
      const statusLine = (text: string, good: boolean | null) =>
        new Text(text, {
          font: "13px sans-serif",
          fill:
            good === null
              ? ParticleZooColors.textColorProperty
              : good
                ? ParticleZooColors.goodProperty
                : ParticleZooColors.badProperty,
          maxWidth: width - VERTEX_DIAGRAM_NODE_SETTINGS.BUILD_MAX_WIDTH_OFFSET,
        });
      const outcome = currentOutcome(diagram);
      status.children = [
        ...checks.map((check, i) =>
          statusLine(
            `${StringUtils.fillIn(strings.vertexPatternStringProperty, { n: `${i + 1}` })}: ${problemText(check)}`,
            check ? check.balanced : null,
          ),
        ),
        ...(outcome ? [statusLine(outcomeText(outcome), outcome === "correct")] : []),
      ];
      status.left = REACTION_COURT.DIAGRAM_TITLE_LEFT;
      status.bottom = height - REACTION_COURT.DIAGRAM_STATUS_BOTTOM_INSET;
    };

    this.multilinks.push(
      Multilink.multilinkAny(
        [
          model.diagramProperty,
          model.bosonProperty,
          model.slotChoicesProperty,
          model.vertexChecksProperty,
          ...SPOKEN_COURT_TEXT_DEPENDENCIES,
        ],
        () => build(model.diagramProperty.value),
      ),
    );

    // Announce the vertices whose result changed, and the verdict on the whole diagram.
    const utterance = new Utterance();
    let previousDiagram: DiagramTemplate | null = null;
    let previous: readonly string[] = [];
    const announceResults = (checks: readonly (VertexCheck | null)[]): void => {
      const diagram = model.diagramProperty.value;
      const results = checks.map((check) => (check ? (check.problem ?? "balanced") : "unfilled"));
      const outcome = diagram ? currentOutcome(diagram) : null;
      const next = [...results, outcome ?? "none"];
      if (diagram && diagram === previousDiagram) {
        const sentences = checks.flatMap((check, i) =>
          next[i] === previous[i]
            ? []
            : [
                StringUtils.fillIn(a11y.responses.vertexUpdatedPatternStringProperty.value, {
                  n: i + 1,
                  status: problemText(check),
                }),
              ],
        );
        if (outcome && outcome !== previous[previous.length - 1]) {
          sentences.push(outcomeText(outcome));
        }
        if (sentences.length > 0 && this.visible) {
          utterance.alert = sentences.join(" ");
          this.addAccessibleContextResponse(utterance);
        }
      }
      previousDiagram = diagram;
      previous = next;
    };
    model.vertexChecksProperty.link(announceResults);
    this.multilinks.push({ dispose: () => model.vertexChecksProperty.unlink(announceResults) });
  }

  public override dispose(): void {
    for (const multilink of this.multilinks) {
      multilink.dispose();
    }
    for (const child of [...this.children]) {
      child.disposeSubtree();
    }
    super.dispose();
  }
}
