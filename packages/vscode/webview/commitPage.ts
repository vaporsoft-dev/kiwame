import { commitPanel } from "./commit.ts";

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const vscode = acquireVsCodeApi();
const hear = commitPanel(document.body, (said) => vscode.postMessage(said));
// VS Code names the kind of its theme in the class of the body, and changes it when the theme changes.
const follow = () => { document.documentElement.dataset.theme = /vscode-(high-contrast-)?light/.test(document.body.className) ? "light" : "dark"; };
new MutationObserver(follow).observe(document.body, { attributes: true, attributeFilter: ["class"] });
follow();
addEventListener("message", (e: MessageEvent<unknown>) => hear(e.data));
vscode.postMessage("ready");
