import { expect, type Locator, type Page, test } from "@playwright/test";

type SceneNode = {
  accessibleName: { value: string } | string | null;
  globalBounds: { centerX: number; centerY: number };
  getSubtreeNodes: () => SceneNode[];
};

/** Where the node with this accessible name is drawn: its DOM element is not placed over it. */
async function centerOf(page: Page, name: string): Promise<{ x: number; y: number }> {
  await expect(button(page, name)).toHaveCount(1);
  const center = await page.evaluate((target) => {
    const { phet } = globalThis as unknown as { phet: { joist: { sim: { rootNode: SceneNode } } } };
    const node = phet.joist.sim.rootNode.getSubtreeNodes().find(({ accessibleName }) => {
      const text = typeof accessibleName === "object" ? accessibleName?.value : accessibleName;
      return text === target;
    });
    return node ? { x: node.globalBounds.centerX, y: node.globalBounds.centerY } : null;
  }, name);
  if (!center) {
    throw new Error(`No node named "${name}"`);
  }
  return center;
}

/** Selects the radio button to the right of the selected one. */
async function selectNextRadio(page: Page, current: string, next: string): Promise<void> {
  await page.getByRole("radio", { name: current, exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: next, exact: true })).toBeChecked();
}

const button = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true });

test("a mouse click removes a quark from the bag", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  await button(page, "Add up quark to the bag").press("Enter");
  const inBag = button(page, "Remove up quark from the bag");
  const { x, y } = await centerOf(page, "Remove up quark from the bag");
  await page.mouse.click(x, y);
  await expect(inBag).toHaveCount(0);
});

test("removing quarks from the keyboard keeps focus in the bag, then moves to Empty bag", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  await button(page, "Add up quark to the bag").press("Enter");
  await button(page, "Add anti-strange quark to the bag").press("Enter");
  await button(page, "Remove up quark from the bag").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Remove anti-strange quark from the bag")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Empty the bag")).toBeFocused();
});

test("a cancelled touch drag adds nothing", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  const { x, y } = await centerOf(page, "Add strange quark to the bag");
  const client = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", points: { x: number; y: number }[]) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const inBag = button(page, "Remove strange quark from the bag");

  await touch("touchStart", [{ x, y }]);
  await touch("touchMove", [{ x: x + 150, y: y + 20 }]);
  await touch("touchCancel", []);
  // A plain tap still works, and gives the cancelled drag time to have shown up.
  await touch("touchStart", [{ x, y }]);
  await touch("touchEnd", []);
  await expect(inBag).toHaveCount(1);
});

test("removing particles from the keyboard keeps focus in the reaction, then moves to Clear", async ({ page }) => {
  await page.goto("/?ea&screens=4");
  await button(page, "Add muon neutrino").press("Enter");
  await button(page, "Add neutron").press("Enter");
  await button(page, "Remove muon neutrino").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Remove neutron")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Clear the reaction")).toBeFocused();
});

test("the quark diagram is described only while it is shown", async ({ page }) => {
  await page.goto("/?ea&screens=4");
  await button(page, "Add neutron").press("Enter");
  await selectNextRadio(page, "Before", "After");
  for (const name of ["Add proton", "Add electron", "Add electron antineutrino"]) {
    await button(page, name).press("Enter");
  }
  const description = page.getByText("Quark-level diagram, time running up");
  await expect(description).toBeHidden();
  await button(page, "Show or hide the quark diagram").press("Enter");
  await expect(description).toBeVisible();
  await expect(description).toContainText("Vertex 1: incoming down quark, outgoing blank");
  // Switching language rebuilds the open diagram; with ?ea a bad rebuild throws here.
  await page.evaluate(() => {
    const { phet } = globalThis as unknown as { phet: { joist: { localeProperty: { value: string } } } };
    phet.joist.localeProperty.value = "fr";
  });
  await expect(page.getByText("Diagramme au niveau des quarks, le temps vers le haut")).toBeVisible();
});

test("the multiplet rows are listed, without giving away the missing particle", async ({ page }) => {
  await page.goto("/?ea&screens=2");
  const rows = page.getByRole("listitem").filter({ hasText: /^Strangeness/ });
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText("Step from the row above: 153.");
  await expect(rows.nth(3)).toContainText("one empty place");
  await selectNextRadio(page, "Decuplet (spin 3/2)", "Octet (spin ½)");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText("sigma zero 1193, lambda 1116");
});
