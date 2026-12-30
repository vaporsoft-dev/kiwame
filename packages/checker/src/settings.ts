import { type Connection, DidChangeConfigurationNotification, type InitializeParams } from "vscode-languageserver";
import type { Words } from "./rules/words.ts";

export interface Settings {
  words: Words;
}

/** What an editor without settings of ours gets. */
export const DEFAULTS: Settings = { words: { TODO: "yellow", FIX: "blue" } };

/** Asks the editor for the settings of a file, and keeps the answer until the editor says that one has changed. */
export class SettingsReader {
  #connection: Connection;
  #canAsk = false;
  #kept = new Map<string, Promise<Settings>>();

  /** `changed` is called when the settings may be different. */
  constructor(connection: Connection, changed: () => void) {
    this.#connection = connection;
    connection.onDidChangeConfiguration(() => {
      this.#kept.clear();
      changed();
    });
  }

  /** Call it while the editor and the checker introduce themselves. */
  meet({ capabilities }: InitializeParams): void {
    this.#canAsk = capabilities.workspace?.configuration ?? false;
    if (capabilities.workspace?.didChangeConfiguration?.dynamicRegistration) {
      this.#connection.onInitialized(() => void this.#connection.client.register(DidChangeConfigurationNotification.type));
    }
  }

  for(uri: string): Promise<Settings> {
    let settings = this.#kept.get(uri);
    if (!settings) this.#kept.set(uri, settings = this.#ask(uri));
    return settings;
  }

  forget(uri: string): void {
    this.#kept.delete(uri);
  }

  async #ask(uri: string): Promise<Settings> {
    if (!this.#canAsk) return DEFAULTS;
    const answer = await this.#connection.workspace.getConfiguration({ scopeUri: uri, section: "kiwame" }).catch(() => null);
    return { words: answer?.todoBadges?.words ?? DEFAULTS.words };
  }
}
