import { EventEmitter, type ExtensionContext, type LogOutputChannel, workspace } from "vscode";
import { LanguageClient, TransportKind } from "vscode-languageclient/node";
import { Message, type StartOptions, type State, type TodosParams } from "@vaporsoft-dev/kiwame-checker/protocol";
import type { RunningChecker } from "./checker.ts";

/** Starts dist/checker.js with the Node.js inside VS Code. If it crashes, the language client starts it again. */
export async function startChecker(context: ExtensionContext, log: LogOutputChannel): Promise<RunningChecker> {
  const todos = new EventEmitter<TodosParams>(), states = new EventEmitter<State>();
  const latest = new Map<string, TodosParams>();
  let state: State | undefined;

  const options: StartOptions = { storage: context.globalStorageUri.fsPath, knows: ["state", "todos"] };
  const client = new LanguageClient("kiwame", "Kiwame", {
    module: context.asAbsolutePath("dist/checker.js"),
    transport: TransportKind.ipc,
  }, { documentSelector: [{ scheme: "file" }], initializationOptions: options, outputChannel: log });

  client.onNotification(Message.todos, (params: TodosParams) => {
    latest.set(params.uri, params);
    todos.fire(params);
  });
  client.onNotification(Message.state, (params: State) => {
    state = params;
    states.fire(params);
  });
  const closing = workspace.onDidCloseTextDocument((file) => latest.delete(client.code2ProtocolConverter.asUri(file.uri)));
  await client.start();

  return {
    client: {
      onTodos: todos.event,
      todosOf: (uri) => latest.get(client.code2ProtocolConverter.asUri(uri)),
      onState: states.event,
      get state() { return state; },
      request: (name, params) => client.sendRequest(name, params),
      notify: (name, params) => void client.sendNotification(name, params),
    },
    async stop() {
      closing.dispose();
      todos.dispose();
      states.dispose();
      await client.stop();
    },
  };
}
