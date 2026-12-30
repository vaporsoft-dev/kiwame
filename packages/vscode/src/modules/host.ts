import type { Disposable, ExtensionContext, LogOutputChannel } from "vscode";
import type { CheckerSwitch } from "../checker.ts";

export interface ModuleTools {
  checker: CheckerSwitch;
  context: ExtensionContext;
  log: LogOutputChannel;
}

/** A part of the extension with a switch of its own in the settings. */
export interface Module {
  id: string;
  /** The setting that switches it, such as "kiwame.seal.enabled". */
  switch: string;
  /** What this gives back is disposed of when the module goes off. */
  start(use: ModuleTools): Promise<Disposable>;
}

interface Slot {
  module: Module;
  started?: Disposable;
  /** Starts and stops of one module wait for each other here. */
  queue: Promise<void>;
}

/** Starts and stops the modules, so that each follows its switch. */
export class ModuleHost {
  #slots: Slot[];
  #use: ModuleTools;
  #isOn: (name: string) => boolean;
  #closed = false;

  constructor(modules: Module[], use: ModuleTools, isOn: (name: string) => boolean) {
    this.#slots = modules.map((module) => ({ module, queue: Promise.resolve() }));
    this.#use = use;
    this.#isOn = isOn;
  }

  running(id: string): boolean {
    return this.#slots.some((s) => s.module.id === id && s.started);
  }

  /** Brings every module in line with its switch, as the switch stands when its turn comes. */
  async update(): Promise<void> {
    await Promise.all(this.#slots.map((slot) => (slot.queue = slot.queue.then(() => this.#follow(slot)))));
  }

  dispose(): void {
    this.#closed = true;
    void this.update();
  }

  async #follow(slot: Slot): Promise<void> {
    const { module, started } = slot;
    const on = !this.#closed && this.#isOn(module.switch);
    if (on === Boolean(started)) return;
    try {
      if (on) slot.started = await module.start(this.#use);
      else {
        slot.started = undefined;
        started?.dispose();
      }
    } catch (error) {
      this.#use.log.error(`The module "${module.id}" didn't ${on ? "start" : "stop"}.`, error);
    }
  }
}
