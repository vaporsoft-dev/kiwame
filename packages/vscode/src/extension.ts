import { type Disposable, type ExtensionContext, window, workspace } from "vscode";
import { CheckerSwitch } from "./checker.ts";
import { startChecker } from "./checkerProgram.ts";
import { badgesIn } from "./modules/badges/index.ts";
import { type Module, ModuleHost, type ModuleTools } from "./modules/host.ts";
import { modules } from "./modules/list.ts";
import { startTab, type Tab } from "./tab/index.ts";

/** A switch counts as on if it is on anywhere, also only for one language. The module then looks at each file. */
function isOn(name: string): boolean {
  const settings = workspace.getConfiguration();
  return settings.get(name, false)
    || (settings.inspect(name)?.languageIds ?? []).some((languageId) => workspace.getConfiguration(undefined, { languageId }).get(name, false));
}

/** Keeps the modules in line with their switches until it is disposed of. */
export function follow(list: Module[], use: ModuleTools): { host: ModuleHost; ready: Promise<void> } & Disposable {
  const host = new ModuleHost(list, use, isOn);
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

export type { Tab };

/** What the tests see of the running extension. */
export interface Exports {
  running(module: string): boolean;
  checkerRuns(): boolean;
  badgesIn: typeof badgesIn;
  tab: Tab;
}

export async function activate(context: ExtensionContext): Promise<Exports> {
  const log = window.createOutputChannel("Kiwame", { log: true });
  const checker = new CheckerSwitch(() => startChecker(context, log));
  const tab = startTab(context);
  const following = follow(modules, { checker, context, log });
  context.subscriptions.push(tab, following, checker, log);
  await following.ready;
  return { running: (module) => following.host.running(module), checkerRuns: () => checker.running, badgesIn, tab };
}
