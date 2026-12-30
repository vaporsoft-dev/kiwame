// Written by scripts/palette.mjs from @vaporsoft-dev/design-system 0.13.0-alpha. Do not edit.

/** The colors that a word can have by name. */
export const palette = {
  yellow: { dark: "#fdb022", light: "#b54708" },
  blue: { dark: "#6cb6ff", light: "#175cd3" },
  green: { dark: "#47cd89", light: "#067647" },
  red: { dark: "#f97066", light: "#c4261b" },
  carmine: { dark: "#e5566b", light: "#a11f31" },
  gray: { dark: "#8f8b84", light: "#5a687b" },
  ink: { dark: "#f2ede6", light: "#07080b" },
};

/** What a color is mixed with, and what stands on a filled badge. */
export const ink = { dark: "#f2ede6", light: "#07080b" };
export const ground = { dark: "#07080b", light: "#f2ede6" };

/** Shares from 0 to 1, and sizes in pixels. */
export const numbers = {
  inside: { dark: 0.14, light: 0.12 },
  inkInText: { dark: 0, light: 0.12 },
  space: 2,
  corners: { square: 2, soft: 4 },
};
