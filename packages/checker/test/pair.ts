// A server and a client that talk through two streams, without a process.
import { PassThrough } from "node:stream";
import { createProtocolConnection, type InitializeResult, type ProtocolConnection, StreamMessageReader, StreamMessageWriter } from "vscode-languageserver/node";
import { createConnection } from "vscode-languageserver";
import type { StartOptions } from "../src/protocol.ts";
import { serve } from "../src/server.ts";

export interface Pair {
  client: ProtocolConnection;
  /** The exit code, once the server has ended. */
  exit: { code?: number };
  start(options?: StartOptions, capabilities?: object): Promise<InitializeResult>;
  /** Everything of ours that the server has sent, in order. */
  sent: { method: string; params: unknown }[];
  end(): void;
}

export function pair(): Pair {
  const toServer = new PassThrough(), toClient = new PassThrough();
  const exit: Pair["exit"] = {}, sent: Pair["sent"] = [];
  const server = createConnection(
    (logger) => createProtocolConnection(new StreamMessageReader(toServer), new StreamMessageWriter(toClient), logger),
    { shutdownReceived: false, initialize() {}, exit(code) { exit.code = code; } },
  );
  serve(server);
  const client = createProtocolConnection(new StreamMessageReader(toClient), new StreamMessageWriter(toServer));
  client.onUnhandledNotification(({ method, params }) => { if (method.startsWith("kiwame/")) sent.push({ method, params }); });
  client.listen();
  return {
    client, exit, sent,
    async start(options, capabilities = {}) {
      const result = await client.sendRequest<InitializeResult>("initialize", { processId: null, rootUri: null, capabilities, initializationOptions: options });
      await client.sendNotification("initialized", {});
      return result;
    },
    end() { client.dispose(); server.dispose(); },
  };
}
