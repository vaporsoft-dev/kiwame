import type { Event, Uri } from "vscode";
import type { State, TodosParams } from "@vaporsoft-dev/kiwame-checker/protocol";

/** What a module sees of the checker. */
export interface CheckerClient {
  onTodos: Event<TodosParams>;
  todosOf(uri: Uri): TodosParams | undefined;
  onState: Event<State>;
  readonly state?: State;
  request<T>(name: string, params?: unknown): Promise<T>;
  notify(name: string, params?: unknown): void;
}

export interface RunningChecker {
  client: CheckerClient;
  stop(): Promise<void>;
}

/** Runs one checker for everyone who needs it: it starts with the first and stops with the last. */
export class CheckerSwitch {
  #start: () => Promise<RunningChecker>;
  #users = 0;
  #current?: Promise<RunningChecker>;
  #stopped: Promise<void> = Promise.resolve();

  constructor(start: () => Promise<RunningChecker>) {
    this.#start = start;
  }

  get running(): boolean {
    return this.#current !== undefined;
  }

  async use(): Promise<{ client: CheckerClient; release(): void }> {
    this.#users++;
    let held = true;
    const release = () => {
      if (held) this.#leave();
      held = false;
    };
    // A new checker waits until the last one has gone, so two never run at once.
    const current = this.#current ??= this.#stopped.then(this.#start);
    try {
      return { client: (await current).client, release };
    } catch (error) {
      if (this.#current === current) this.#current = undefined;
      release();
      throw error;
    }
  }

  dispose(): void {
    this.#stop();
  }

  #leave(): void {
    this.#users--;
    if (this.#users === 0) this.#stop();
  }

  #stop(): void {
    const current = this.#current;
    this.#current = undefined;
    if (current) this.#stopped = current.then((c) => c.stop()).catch(() => {});
  }
}
