// The checker as a program. VS Code starts it over IPC, other editors with --stdio.
import { createConnection } from "vscode-languageserver/node";
import { serve } from "./server.ts";

serve(createConnection());
