import { describe, expect, it } from "vitest";
import { DECUPLET, OCTET } from "../../src/eightfold-way/model/EightfoldWayModel.js";
import { memberPlacements } from "../../src/eightfold-way/view/MultipletDiagramNode.js";

describe("memberPlacements", () => {
  for (const [name, members] of [
    ["decuplet", DECUPLET],
    ["octet", OCTET],
  ] as const) {
    it(`no two ${name} members overlap`, () => {
      const placements = memberPlacements(members);
      expect(placements).toHaveLength(members.length);
      placements.forEach((a, i) => {
        for (const b of placements.slice(i + 1)) {
          expect(
            Math.hypot(a.x - b.x, a.y - b.y),
            `${a.member.particle.id} and ${b.member.particle.id}`,
          ).toBeGreaterThanOrEqual(a.radius + b.radius);
        }
      });
    });
  }
});
