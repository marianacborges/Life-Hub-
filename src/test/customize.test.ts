import { describe, expect, it } from "vitest";
import { arrangeTabs, clampScale, DEFAULT_CUSTOMIZATION, moveTab } from "@/lib/customize";
const NAV = [{ title: "Painel", url: "/painel" }, { title: "Metas", url: "/metas" }, { title: "Reset", url: "/reset" }];
describe("customize", () => {
  it("renames, hides and reorders tabs", () => {
    const c = { ...DEFAULT_CUSTOMIZATION, order: ["/reset", "/painel"], tabs: { "/metas": { hidden: true }, "/painel": { label: "Início" } } };
    expect(arrangeTabs(NAV, c).map((t) => t.label)).toEqual(["Reset", "Início"]);
    expect(arrangeTabs(NAV, c, true)).toHaveLength(3);
  });
  it("moves a tab up", () => expect(moveTab([], NAV.map((n) => n.url), "/metas", -1)).toEqual(["/metas", "/painel", "/reset"]));
  it("limits font size", () => expect(clampScale(3)).toBe(1.3));
});
