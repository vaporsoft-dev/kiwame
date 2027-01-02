import type { DecorationRenderOptions, ThemableDecorationRenderOptions } from "vscode";
import { ground, ink, numbers, palette } from "./palette.ts";

export interface Look {
  look: "outlined" | "outline" | "filled" | "text";
  corners: "square" | "soft";
  scrollBarMarks: boolean;
  highContrast: boolean;
  /** Room inside the badge. VS Code has no option for it, so it goes in as extra CSS. */
  space: boolean;
}

type Theme = "dark" | "light";
const CODE = /^#[0-9a-fA-F]{6}$/;
const isColor = (text: string) => Object.hasOwn(palette, text) || CODE.test(text);
const inTheme = (color: string, theme: Theme) => (Object.hasOwn(palette, color) ? palette[color as keyof typeof palette][theme] : color);

/** Reads "blue" or "blue, ink". Anything that isn't a color gives nothing. */
export function readColors(value: string): { badge: string; text?: string } | undefined {
  const [badge = "", text, ...more] = value.split(",").map((part) => part.trim());
  if (!isColor(badge) || more.length || (text !== undefined && !isColor(text))) return undefined;
  return text === undefined ? { badge } : { badge, text };
}

function mix(color: string, other: string, share: number): string {
  const part = (from: string, i: number) => parseInt(from.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(part(color, i) * (1 - share) + part(other, i) * share).toString(16).padStart(2, "0")).join("")}`;
}
const clear = (color: string, share: number) => color + Math.round(share * 255).toString(16).padStart(2, "0");

/** How VS Code draws a badge with the colors in `value`, one entry of the setting for words. */
export function badgeStyle(value: string, { look, corners, scrollBarMarks, highContrast, space }: Look): DecorationRenderOptions {
  const colors = readColors(value) ?? { badge: "gray" };
  const line = look !== "text";
  const filled = look === "filled" && !highContrast;

  const forTheme = (theme: Theme): ThemableDecorationRenderOptions => {
    const badge = inTheme(colors.badge, theme);
    const text = colors.text ? inTheme(colors.text, theme) : filled ? ground[theme] : mix(badge, ink[theme], numbers.inkInText[theme]);
    const inside = filled ? badge : look === "outlined" && !highContrast ? clear(badge, numbers.inside[theme]) : undefined;
    return {
      ...(line && { [space ? "borderColor" : "outlineColor"]: badge }),
      ...(inside && { backgroundColor: inside }),
      color: text,
      ...(scrollBarMarks && { overviewRulerColor: badge }),
    };
  };

  return {
    fontWeight: "600",
    ...(line && { [space ? "border" : "outline"]: "1px solid", borderRadius: `${numbers.corners[corners]}px` }),
    // The margin takes back what the room and the line add, so no letter moves.
    ...(line && space && { textDecoration: `none; padding: 0 ${numbers.space}px; margin: 0 -${numbers.space + 1}px;` }),
    dark: forTheme("dark"),
    light: forTheme("light"),
  };
}
