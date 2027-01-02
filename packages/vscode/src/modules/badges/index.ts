import {
  ColorThemeKind, DecorationRangeBehavior, Disposable, Range, type TextEditor, type TextEditorDecorationType, Uri, window, workspace,
} from "vscode";
import type { TodoMark } from "@vaporsoft-dev/kiwame-checker/protocol";
import type { Module, ModuleTools } from "../host.ts";
import { badgeStyle, type Look } from "./draw.ts";

/** Whether a badge has room inside. It rests on extra CSS that VS Code lets through but doesn't promise. */
const SPACE = true;

const SECTION = "kiwame.todoBadges";

/** What each file shows, by the file's address. Tests read it. */
const shown = new Map<string, { name: string; range: Range }[]>();
export const badgesIn = (uri: Uri) => shown.get(uri.toString()) ?? [];

const toRange = ({ start, end }: TodoMark["word"]) => new Range(start.line, start.character, end.line, end.character);

async function start({ checker }: ModuleTools): Promise<Disposable> {
  const { client, release } = await checker.use();
  // One type for each way that a badge can look. Words that look the same share one.
  const types = new Map<string, TextEditorDecorationType>();

  function typeFor(value: string, look: Look): TextEditorDecorationType {
    const key = JSON.stringify([value, look]);
    let type = types.get(key);
    if (!type) {
      type = window.createTextEditorDecorationType({ ...badgeStyle(value, look), rangeBehavior: DecorationRangeBehavior.ClosedClosed });
      types.set(key, type);
    }
    return type;
  }

  function draw(editor: TextEditor): void {
    const { uri, version } = editor.document;
    const answer = client.todosOf(uri);
    if (answer && answer.version !== version) return; // a newer answer is on its way

    const settings = workspace.getConfiguration(SECTION, editor.document);
    const words = settings.get<Record<string, string>>("words", {});
    const covers = settings.get<"word" | "marks" | "comment">("covers", "word");
    const kind = window.activeColorTheme.kind;
    const look: Look = {
      look: settings.get("look", "outlined"),
      corners: settings.get("corners", "square"),
      scrollBarMarks: settings.get("scrollBarMarks", true),
      highContrast: kind === ColorThemeKind.HighContrast || kind === ColorThemeKind.HighContrastLight,
      space: SPACE,
    };

    const badges = (settings.get("enabled", true) ? answer?.todos ?? [] : [])
      .filter((todo) => words[todo.name]?.trim())
      .map((todo) => ({ name: todo.name, range: toRange(todo[covers]), type: typeFor(words[todo.name] ?? "", look) }));
    for (const type of types.values()) editor.setDecorations(type, badges.filter((b) => b.type === type).map((b) => b.range));
    shown.set(uri.toString(), badges.map(({ name, range }) => ({ name, range })));
  }

  const drawAll = () => window.visibleTextEditors.forEach(draw);
  const clear = () => {
    for (const type of types.values()) type.dispose();
    types.clear();
    shown.clear();
  };
  const anew = () => {
    clear();
    drawAll();
  };

  const listening = Disposable.from(
    client.onTodos(({ uri }) => window.visibleTextEditors.filter((e) => e.document.uri.toString() === Uri.parse(uri).toString()).forEach(draw)),
    window.onDidChangeVisibleTextEditors(drawAll),
    window.onDidChangeActiveColorTheme(anew),
    workspace.onDidChangeConfiguration((change) => { if (change.affectsConfiguration(SECTION)) anew(); }),
    workspace.onDidCloseTextDocument(({ uri }) => shown.delete(uri.toString())),
  );
  drawAll();
  return new Disposable(() => {
    listening.dispose();
    clear();
    release();
  });
}

/** Turns words such as TODO into badges when they stand in a comment. */
export const badges: Module = { id: "badges", switch: `${SECTION}.enabled`, start };
