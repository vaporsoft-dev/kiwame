import * as assert from "node:assert/strict";
import { type TextEditor, window } from "vscode";
import type { Exports } from "../../src/extension.ts";
import { badgeStyle, type Look } from "../../src/modules/badges/draw.ts";
import { extension, onlyTheEditor, open, resetSettings, set, until } from "../help.ts";
import { shot } from "../shot.ts";

suite("badges", () => {
  let kiwame: Exports;
  suiteSetup(async () => { kiwame = await extension(); });
  // A test that switched the badges off is over only once they are back.
  teardown(async () => {
    await resetSettings();
    await until("the badges are on again", () => kiwame.running("badges") && kiwame.checkerRuns());
  });

  const texts = ({ document }: TextEditor) => kiwame.badgesIn(document.uri).map((b) => document.getText(b.range));
  const shows = (editor: TextEditor, ...expected: string[]) =>
    until(`${expected.join(", ") || "no badges"}, but there is ${texts(editor).join(", ") || "none"}`, () => texts(editor).join() === expected.join());

  test("TODO and FIX in a C# file have badges", async () => {
    await shows(await open("ReportWriter.cs"), "TODO:", "FIX:");
  });

  test("a new word in the settings gets one, with no reload", async () => {
    const editor = await open("ReportWriter.cs");
    await set("kiwame.todoBadges.words", { NOTE: "green" });
    await shows(editor, "NOTE:", "TODO:", "FIX:");
  });

  test("an empty color switches a word off", async () => {
    const editor = await open("ReportWriter.cs");
    await set("kiwame.todoBadges.words", { FIX: "" });
    await shows(editor, "TODO:");
  });

  test('covers "comment" takes the whole comment', async () => {
    const editor = await open("ReportWriter.cs");
    await set("kiwame.todoBadges.covers", "comment");
    await shows(editor, "// TODO: read the folder from the settings", "// FIX: a second report on the same day replaces the first");
  });

  test("a word that is typed gets a badge, and loses it again", async () => {
    const editor = await open("settings.ts");
    await shows(editor, "TODO:");
    await editor.edit((edit) => edit.insert(editor.document.lineAt(2).range.start, "// FIX\n"));
    await shows(editor, "TODO:", "FIX");
    await editor.edit((edit) => edit.delete(editor.document.lineAt(2).rangeIncludingLineBreak));
    await shows(editor, "TODO:");
  });

  test("off for [csharp] leaves TypeScript alone", async () => {
    await set("kiwame.todoBadges.enabled", false, "csharp");
    await shows(await open("ReportWriter.cs"));
    await shows(await open("settings.ts"), "TODO:");
  });

  test("off removes them all and stops the checker", async () => {
    const editor = await open("ReportWriter.cs");
    await shows(editor, "TODO:", "FIX:");
    await set("kiwame.todoBadges.enabled", false);
    await until("the checker stops", () => !kiwame.checkerRuns());
    assert.deepEqual(texts(editor), []);
    await set("kiwame.todoBadges.enabled", true);
    await shows(editor, "TODO:", "FIX:");
  });

  test("off, but on for one language, still shows them there", async () => {
    await set("kiwame.todoBadges.enabled", false);
    await set("kiwame.todoBadges.enabled", true, "csharp");
    await shows(await open("ReportWriter.cs"), "TODO:", "FIX:");
    await shows(await open("settings.ts"));
  });

  for (const theme of ["Dark", "Light"]) {
    test(`pictures in Vaporsoft ${theme}`, async () => {
      await set("workbench.colorTheme", `Vaporsoft ${theme}`);
      const editor = await open("ReportWriter.cs");
      await onlyTheEditor();
      await shows(editor, "TODO:", "FIX:");
      const name = `badges-${theme.toLowerCase()}`;
      await shot(name);

      // The same badges without the room inside, to compare where each letter stands.
      const found = kiwame.badgesIn(editor.document.uri);
      await set("kiwame.todoBadges.enabled", false);
      await until("the badges go", () => !kiwame.running("badges"));
      await shot(`${name}-none`);
      const look: Look = { look: "outlined", corners: "square", scrollBarMarks: true, highContrast: false, space: false };
      const types = [["TODO", "yellow"], ["FIX", "blue"]].map(([word, color]) => {
        const type = window.createTextEditorDecorationType(badgeStyle(color ?? "", look));
        editor.setDecorations(type, found.filter((b) => b.name === word).map((b) => b.range));
        return type;
      });
      await shot(`${name}-no-space`);
      for (const type of types) type.dispose();
    });
  }
});
