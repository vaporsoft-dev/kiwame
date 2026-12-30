import { type Connection, TextDocumentSyncKind, TextDocuments } from "vscode-languageserver";
import { TextDocument } from "vscode-languageserver-textdocument";
import about from "../package.json" with { type: "json" };

/** Answers an editor over `connection` until the editor ends it. */
export function serve(connection: Connection): void {
  const files = new TextDocuments(TextDocument);

  connection.onInitialize(() => ({
    serverInfo: { name: "Kiwame", version: about.version },
    capabilities: { textDocumentSync: { openClose: true, change: TextDocumentSyncKind.Full } },
  }));

  files.listen(connection);
  connection.listen();
}
