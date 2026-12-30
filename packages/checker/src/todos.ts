import type { TextDocument } from "vscode-languageserver-textdocument";
import type { TodosParams } from "./protocol.ts";
import { findTodos } from "./rules/words.ts";
import type { Settings } from "./settings.ts";

const PAUSE = 300; // ms without a key before a file is read
const MOST = 2 ** 20; // characters

/** Tells the editor about the to-dos of its open files. */
export class TodoSender {
  #send: (params: TodosParams) => void;
  #settings: (uri: string) => Promise<Settings>;
  #open = new Map<string, { file: TextDocument; version: number; timer?: NodeJS.Timeout; shown: boolean }>();

  constructor(send: (params: TodosParams) => void, settings: (uri: string) => Promise<Settings>) {
    this.#send = send;
    this.#settings = settings;
  }

  async opened(file: TextDocument): Promise<void> {
    this.#open.set(file.uri, { file, version: file.version, shown: false });
    await this.#read(file.uri);
  }

  changed(file: TextDocument): void {
    const last = this.#open.get(file.uri);
    if (last?.version === file.version) return; // it was only opened
    clearTimeout(last?.timer);
    const timer = setTimeout(() => void this.#read(file.uri), PAUSE);
    this.#open.set(file.uri, { file, version: file.version, timer, shown: last?.shown ?? false });
  }

  closed(uri: string): void {
    clearTimeout(this.#open.get(uri)?.timer);
    this.#open.delete(uri);
  }

  async settingsChanged(): Promise<void> {
    await Promise.all([...this.#open.keys()].map((uri) => this.#read(uri)));
  }

  dispose(): void {
    for (const uri of [...this.#open.keys()]) this.closed(uri);
  }

  async #read(uri: string): Promise<void> {
    const version = this.#open.get(uri)?.version;
    const { words } = await this.#settings(uri);
    const now = this.#open.get(uri);
    if (!now || now.version !== version) return; // closed, or changed again since
    const { file } = now;
    const text = file.getText();
    const range = ([start, end]: [number, number]) => ({ start: file.positionAt(start), end: file.positionAt(end) });
    const todos = (text.length > MOST ? [] : findTodos(text, file.languageId, words))
      .map(({ name, word, marks, comment }) => ({ name, word: range(word), marks: range(marks), comment: range(comment) }));
    if (todos.length || now.shown) this.#send({ uri, version: file.version, todos });
    now.shown = todos.length > 0;
  }
}
