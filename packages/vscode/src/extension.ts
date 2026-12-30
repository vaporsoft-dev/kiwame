import { type Disposable, type ExtensionContext, window, workspace } from "vscode";
import { CheckerSwitch } from "./checker.ts";
import { startChecker } from "./checkerProgram.ts";
import { type Module, ModuleHost, type ModuleTools } from "./modules/host.ts";
import { modules } from "./modules/list.ts";

/** Keeps the modules in line with their switches until it is disposed of. */
export function follow(list: Module[], use: ModuleTools): { host: ModuleHost; ready: Promise<void> } & Disposable {
  const host = new ModuleHost(list, use, (name) => workspace.getConfiguration().get(name, false));
  const listening = workspace.onDidChangeConfiguration(() => host.update());
  return {
    host,
    ready: host.update(),
    dispose() {
      listening.dispose();
      host.dispose();
    },
  };
}

export async function activate(context: ExtensionContext): Promise<void> {
  const log = window.createOutputChannel("Kiwame", { log: true });
  const checker = new CheckerSwitch(() => startChecker(context, log));
  const following = follow(modules, { checker, context, log });
  context.subscriptions.push(following, checker, log);
  await following.ready;
}
