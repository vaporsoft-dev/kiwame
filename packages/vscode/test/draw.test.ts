import { expect, test } from "vitest";
import { badgeStyle, type Look, readColors } from "../src/modules/badges/draw.ts";

const plain: Look = { look: "outlined", corners: "square", scrollBarMarks: true, highContrast: false, space: true };

test("reads one color or two, by name or as a code", () => {
  expect(readColors("yellow")).toEqual({ badge: "yellow" });
  expect(readColors(" blue ,ink ")).toEqual({ badge: "blue", text: "ink" });
  expect(readColors("#6CB6FF, #ffffff")).toEqual({ badge: "#6CB6FF", text: "#ffffff" });
  for (const wrong of ["", "grebn", "#fff", "blue,", "blue, ink, red", "toString"]) expect(readColors(wrong)).toBeUndefined();
});

test("a yellow badge, outlined", () => {
  expect(badgeStyle("yellow", plain)).toEqual({
    border: "1px solid", borderRadius: "2px", fontWeight: "600",
    textDecoration: "none; padding: 0 2px; margin: 0 -3px;",
    dark: { borderColor: "#fdb022", backgroundColor: "#fdb02224", color: "#fdb022", overviewRulerColor: "#fdb022" },
    light: { borderColor: "#b54708", backgroundColor: "#b547081f", color: "#a03f08", overviewRulerColor: "#b54708" },
  });
});

test("the text of a light theme is mixed with ink", () => {
  expect(badgeStyle("blue", plain).light?.color).toBe("#1552bb");
});

test("a text color of its own isn't mixed", () => {
  expect(badgeStyle("blue, ink", plain).dark?.color).toBe("#f2ede6");
  expect(badgeStyle("blue, red", plain).light?.color).toBe("#c4261b");
});

test("a color that isn't valid is gray", () => {
  expect(badgeStyle("grebn", plain).dark?.color).toBe("#8f8b84");
});

test("outline leaves the inside out, and text the line too", () => {
  const outline = badgeStyle("yellow", { ...plain, look: "outline" });
  expect(outline.border).toBe("1px solid");
  expect(outline.dark?.backgroundColor).toBeUndefined();
  const text = badgeStyle("yellow", { ...plain, look: "text" });
  expect(text).toEqual({ fontWeight: "600", dark: { color: "#fdb022", overviewRulerColor: "#fdb022" }, light: { color: "#a03f08", overviewRulerColor: "#b54708" } });
});

test("filled has the ground's color for its text, unless it has one of its own", () => {
  const filled: Look = { ...plain, look: "filled" };
  expect(badgeStyle("yellow", filled).dark).toMatchObject({ backgroundColor: "#fdb022", color: "#07080b" });
  expect(badgeStyle("yellow, ink", filled).dark?.color).toBe("#f2ede6");
});

test("a high contrast theme gets a line and no inside", () => {
  for (const look of ["outlined", "filled"] as const) {
    const { dark, border } = badgeStyle("yellow", { ...plain, look, highContrast: true });
    expect(border).toBe("1px solid");
    expect(dark?.backgroundColor).toBeUndefined();
    expect(dark?.color).toBe("#fdb022");
  }
});

test("without room inside, an outline takes the place of the border", () => {
  const style = badgeStyle("yellow", { ...plain, space: false });
  expect(style).toMatchObject({ outline: "1px solid", borderRadius: "2px", dark: { outlineColor: "#fdb022" } });
  expect(style.border).toBeUndefined();
  expect(style.textDecoration).toBeUndefined();
  expect(style.dark?.borderColor).toBeUndefined();
});

test("softer corners, and no marks beside the scroll bar", () => {
  const style = badgeStyle("yellow", { ...plain, corners: "soft", scrollBarMarks: false });
  expect(style.borderRadius).toBe("4px");
  expect(style.dark?.overviewRulerColor).toBeUndefined();
});
