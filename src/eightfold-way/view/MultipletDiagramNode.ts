import { roundSymmetric } from "scenerystack/dot";
import { MULTIPLET_DIAGRAM_NODE_SETTINGS } from "../../ParticleZooConstants.js";
/**
 * MultipletDiagramNode.ts
 *
 * A baryon multiplet on weight-diagram axes: strangeness S down the side
 * (one row per value) and isospin I₃ across, so lines of constant charge Q
 * run diagonally. Each member shows its symbol and mass; the missing Ω⁻
 * slot is a dashed "?" until revealed. Members that share a position (the
 * octet's Σ⁰ and Λ⁰) sit side by side.
 */

import { Multilink } from "scenerystack/axon";
import { Circle, Line, Node, Text } from "scenerystack/scenery";
import ParticleZooColors from "../../ParticleZooColors.js";
import { EIGHTFOLD, FONTS } from "../../ParticleZooConstants.js";
import type { EightfoldWayModel, Member } from "../model/EightfoldWayModel.js";

type Placement = { readonly member: Member; readonly x: number; readonly y: number; readonly radius: number };

/**
 * Centre and radius of each member's circle, px. Members with the same I₃ and
 * S are drawn smaller and spread about their common point.
 * @internal Exported for unit tests; not part of the application API.
 */
export function memberPlacements(members: readonly Member[]): readonly Placement[] {
  return members.map((member) => {
    const sharing = members.filter(
      (m) => m.isospin3 === member.isospin3 && m.particle.strangeness === member.particle.strangeness,
    );
    const offset = (sharing.indexOf(member) - (sharing.length - 1) / 2) * EIGHTFOLD.SHARED_MEMBER_SPACING;
    return {
      member,
      x: member.isospin3 * EIGHTFOLD.COLUMN_WIDTH + offset,
      y: -member.particle.strangeness * EIGHTFOLD.ROW_HEIGHT,
      radius: sharing.length > 1 ? EIGHTFOLD.SHARED_MEMBER_RADIUS : EIGHTFOLD.MEMBER_RADIUS,
    };
  });
}

export class MultipletDiagramNode extends Node {
  private readonly multilinks: { dispose(): void }[] = [];
  public constructor(model: EightfoldWayModel) {
    super();
    const layer = new Node();
    this.addChild(layer);
    const radius = EIGHTFOLD.MEMBER_RADIUS;

    const x = (i3: number): number => i3 * EIGHTFOLD.COLUMN_WIDTH;
    const y = (s: number): number => -s * EIGHTFOLD.ROW_HEIGHT;

    const draw = (): void => {
      const members = model.members;
      const revealed = model.revealedProperty.value;
      const isDecuplet = model.multipletProperty.value === "decuplet";
      const children: Node[] = [];
      const strangenesses = [...new Set(members.map((m) => m.particle.strangeness))].sort((a, b) => b - a);
      const minI3 = Math.min(...members.map((m) => m.isospin3));
      const maxI3 = Math.max(...members.map((m) => m.isospin3));

      // Row guides and S labels.
      for (const s of strangenesses) {
        children.push(
          new Line(x(minI3) - radius - 10, y(s), x(maxI3) + radius + 10, y(s), {
            stroke: ParticleZooColors.panelBorderColorProperty,
            lineDash: [2, MULTIPLET_DIAGRAM_NODE_SETTINGS.DRAW_LINE_DASH_DASH],
          }),
          new Text(`S = ${s === 0 ? "0" : `−${-s}`}`, {
            font: FONTS.CONTROL,
            fill: ParticleZooColors.textColorProperty,
            right: x(minI3) - radius - MULTIPLET_DIAGRAM_NODE_SETTINGS.DRAW_RIGHT_OFFSET,
            centerY: y(s),
          }),
        );
      }

      // Charge diagonals. With B = 1, Q = I₃ + (1 + S)/2, so a line of constant Q
      // moves +½ in I₃ for every step down in S. Each line starts half a row
      // above the top row, where its Q label sits.
      const topS = strangenesses[0] ?? 0;
      const charges = [...new Set(members.map((m) => m.particle.charge))].sort((a, b) => a - b);
      for (const q of charges) {
        const along = members.filter((m) => m.particle.charge === q);
        const lowestS = Math.min(...along.map((m) => m.particle.strangeness));
        const i3At = (s: number): number => q - (1 + s) / 2;
        const startS = topS + 0.55;
        children.push(
          new Line(x(i3At(startS)), y(startS), x(i3At(lowestS)), y(lowestS), {
            stroke: ParticleZooColors.panelBorderColorProperty,
            lineWidth: MULTIPLET_DIAGRAM_NODE_SETTINGS.DRAW_LINE_WIDTH,
          }),
        );
        const label = new Text(q === 0 ? "Q = 0" : `Q = ${q > 0 ? "+" : "−"}${Math.abs(q)}`, {
          font: FONTS.BAG_HINT,
          fill: ParticleZooColors.textColorProperty,
          opacity: MULTIPLET_DIAGRAM_NODE_SETTINGS.LABEL_OPACITY,
        });
        label.centerX = x(i3At(startS));
        label.bottom = y(startS) - 2;
        children.push(label);
      }

      for (const placement of memberPlacements(members)) {
        children.push(this.memberNode(placement, revealed && isDecuplet));
      }
      for (const child of layer.children) {
        child.disposeSubtree();
      }
      layer.children = children;
    };
    this.multilinks.push(Multilink.multilink([model.multipletProperty, model.revealedProperty], draw));
  }

  private memberNode({ member: m, x: cx, y: cy, radius }: Placement, revealed: boolean): Node {
    const hidden = m.missing && !revealed;
    const circle = new Circle(radius, {
      fill: hidden ? null : ParticleZooColors.panelBackgroundColorProperty,
      stroke: m.missing ? ParticleZooColors.highlightProperty : ParticleZooColors.bagStrokeProperty,
      lineWidth: m.missing ? MULTIPLET_DIAGRAM_NODE_SETTINGS.CIRCLE_LINE_WIDTH : 2,
      lineDash: hidden
        ? [
            MULTIPLET_DIAGRAM_NODE_SETTINGS.CIRCLE_LINE_DASH_DASH,
            MULTIPLET_DIAGRAM_NODE_SETTINGS.MEMBER_NODE_CIRCLE_LINE_DASH_DASH,
          ]
        : [],
    });
    circle.centerX = cx;
    circle.centerY = cy;
    const symbol = new Text(hidden ? "?" : m.particle.symbol, {
      font: FONTS.MULTIPLET_SYMBOL,
      fill: m.missing ? ParticleZooColors.highlightProperty : ParticleZooColors.textColorProperty,
    });
    symbol.centerX = cx;
    symbol.centerY = cy - MULTIPLET_DIAGRAM_NODE_SETTINGS.MEMBER_NODE_CENTER_Y_OFFSET;
    const mass = new Text(hidden ? "" : `${roundSymmetric(m.particle.mass)}`, {
      font: FONTS.MULTIPLET_MASS,
      fill: ParticleZooColors.textColorProperty,
      opacity: MULTIPLET_DIAGRAM_NODE_SETTINGS.MASS_OPACITY,
    });
    mass.centerX = cx;
    mass.top = symbol.bottom;
    return new Node({ children: [circle, symbol, mass] });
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
