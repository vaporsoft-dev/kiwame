import { Uri, type WebviewView, type WebviewViewProvider } from "vscode";
import { page } from "./page.ts";

/** A panel that we draw. The extension sends what to show, and the page says what was pressed. */
export abstract class Panel<Shown, Said> implements WebviewViewProvider {
  #dist: Uri;
  #script: string;
  #view: WebviewView | undefined;
  #shown: Shown | undefined;
  #drawn = false;

  constructor(extension: Uri, script: string) {
    this.#dist = Uri.joinPath(extension, "dist");
    this.#script = script;
  }

  /** Whether a message from the page is one that we know. Anything else is dropped. */
  protected abstract accepts(message: unknown): message is Said;
  protected abstract said(message: Said): void;

  /** Shows this now, and again when the panel comes back. */
  show(what: Shown): void {
    this.#shown = what;
    this.tell({ show: what });
  }

  /** Whether the page is open and its script runs. */
  get drawn(): boolean {
    return this.#drawn;
  }

  /** The page is new, and knows nothing yet. */
  protected ready(): void {
    this.#drawn = true;
    this.tell({ show: this.#shown });
  }

  /** Says something to the page once. */
  protected tell(message: unknown): void {
    void this.#view?.webview.postMessage(message);
  }

  resolveWebviewView(view: WebviewView): void {
    this.#view = view;
    const { webview } = view;
    webview.options = { enableScripts: true, localResourceRoots: [this.#dist] };
    webview.onDidReceiveMessage((message: unknown) => {
      if (message === "ready") this.ready();
      else if (this.accepts(message)) this.said(message);
    });
    view.onDidDispose(() => { if (this.#view === view) { this.#view = undefined; this.#drawn = false; } });
    webview.html = page((file) => webview.asWebviewUri(Uri.joinPath(this.#dist, file)).toString(), webview.cspSource, this.#script);
  }
}
