import { badges } from "./badges/index.ts";
import type { Module } from "./host.ts";

/** Every module of the extension, one line each. */
export const modules: Module[] = [
  badges,
];
