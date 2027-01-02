import { type Connection, TextDocumentSyncKind, TextDocuments } from "vscode-languageserver";
import { TextDocument } from "vscode-languageserver-textdocument";
import about from "../package.json" with { type: "json" };
import { Message, type StartOptions } from "./protocol.ts";
import { SettingsReader } from "./settings.ts";
import { TodoSender } from "./todos.ts";

/** Answers an editor over `connection` until the editor ends it. */
export function serve(connection: Connection): void {
  const files = new TextDocuments(TextDocument);
  let knows: StartOptions["knows"] = [];
  const tell = (name: keyof typeof Message, params: unknown) => {
    if (knows?.includes(name)) void connection.sendNotification(Message[name], params);
  };

  const settings = new SettingsReader(connection, () => void todos.settingsChanged());
  const todos = new TodoSender((params) => tell("todos", params), (uri) => settings.for(uri));

  connection.onInitialize((params) => {
    knows = (params.initializationOptions as StartOptions | undefined)?.knows;
    settings.meet(params);
    return {
      serverInfo: { name: "Kiwame", version: about.version },
      capabilities: { textDocumentSync: { openClose: true, change: TextDocumentSyncKind.Full } },
    };
  });
  connection.onShutdown(() => todos.dispose());

  files.onDidOpen(({ document }) => void todos.opened(document));
  files.onDidChangeContent(({ document }) => todos.changed(document));
  files.onDidClose(({ document }) => {
    todos.closed(document.uri);
    settings.forget(document.uri);
  });

  files.listen(connection);
  connection.listen();
}
