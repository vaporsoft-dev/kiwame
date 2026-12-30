// Small helpers for the tests that run inside VS Code.
import * as assert from "node:assert/strict";
import { join } from "node:path";
import { commands, ConfigurationTarget, extensions, type TextEditor, Uri, window, workspace } from "vscode";
import type { Exports } from "../src/extension.ts";

/** Waits up to 10 seconds until `is` holds. */
export async function until(what: string, is: () => boolean): Promise<void> {
  for (let i = 0; !is(); i++) {
    assert.ok(i < 200, `waited too long: ${what}`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

export async function extension(): Promise<Exports> {
  const found = extensions.getExtension<Exports>("vaporsoft.kiwame");
  assert.ok(found, "the extension is missing");
  return found.activate();
}

/** Opens a file of test/folder. */
export async function open(name: string): Promise<TextEditor> {
  const folder = workspace.workspaceFolders?.[0];
  assert.ok(folder, "no folder is open");
  return window.showTextDocument(Uri.file(join(folder.uri.fsPath, name)));
}

const changed = new Set<string>();

/** Changes a setting of the user until `resetSettings`. `languageId` changes it for one language only. */
export async function set(name: string, value: unknown, languageId?: string): Promise<void> {
  changed.add(JSON.stringify([name, languageId]));
  await workspace.getConfiguration(undefined, languageId ? { languageId } : undefined).update(name, value, ConfigurationTarget.Global, languageId !== undefined);
}

export async function resetSettings(): Promise<void> {
  for (const [name, languageId] of [...changed].map((c) => JSON.parse(c) as [string, string | undefined])) await set(name, undefined, languageId ?? undefined);
  changed.clear();
}

/** Only the editor, for a picture. */
export async function onlyTheEditor(): Promise<void> {
  for (const c of ["workbench.action.closeSidebar", "workbench.action.closePanel", "workbench.action.closeAuxiliaryBar", "notifications.clearAll"]) {
    await commands.executeCommand(c).then(undefined, () => {}); // an older VS Code may lack one
  }
}
