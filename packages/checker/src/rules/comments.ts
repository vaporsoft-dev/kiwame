/** A comment. `open` and `close` are the lengths of its marks, and `close` is 0 without a closing one. */
export interface Comment {
  start: number;
  end: number;
  open: number;
  close: number;
}

// Pieces of a pattern that reads a file from left to right. Texts in quotes are read too, so that nothing in
// them counts as a comment. END is the end of the file, because a piece may be left open.
const END = "(?![^])";
const line = (mark: string) => `${mark}[^\\r\\n]*`;
const block = (open: string, close: string) => `${open}[^]*?(?:${close}|${END})`;
const quoted = (quote: string) => `${quote}(?:\\\\[^]|[^\\\\${quote}\\n])*${quote}?`;
const plain = (quote: string) => `${quote}[^${quote}\\n]*${quote}?`; // a backslash means nothing in it
const long = (quote: string) => block(quote, quote);

const SLASHES = line("(?<!:)//"); // not in an address such as https://
const STARS = block("/\\*", "\\*/");
const HASH = line("#");
const LONE_HASH = line("(?<=^|\\s)#");
const ARROWS = block("<!--", "-->");
const DOUBLE = quoted('"'), SINGLE = quoted("'");
const TEMPLATE = "`(?:\\\\[^]|[^\\\\`])*`?";

interface Syntax {
  comments: string[];
  texts?: string[];
}
const cLike = (...texts: string[]): Syntax => ({ comments: [SLASHES, STARS], texts });
const script = cLike(TEMPLATE, DOUBLE, SINGLE);
const long3 = [long('"""'), long("'''")];
const shell: Syntax = { comments: [LONE_HASH], texts: [DOUBLE, SINGLE] };

const SYNTAX: Record<string, Syntax> = {
  javascript: script, javascriptreact: script, typescript: script, typescriptreact: script,
  csharp: cLike('(?:@\\$?|\\$@)"(?:""|[^"])*"?', long('"""'), DOUBLE, SINGLE),
  java: cLike(long('"""'), DOUBLE, SINGLE),
  kotlin: cLike(long('"""'), DOUBLE, SINGLE),
  swift: cLike(long('"""'), DOUBLE),
  groovy: cLike(...long3, DOUBLE, SINGLE),
  dart: cLike(...long3, DOUBLE, SINGLE),
  c: cLike(DOUBLE, SINGLE), cpp: cLike(DOUBLE, SINGLE),
  go: cLike("`[^`]*`?", DOUBLE, SINGLE),
  // A lifetime such as 'a has one quote. A character has a second one right after it.
  rust: cLike(DOUBLE, "'(?:\\\\(?:u\\{[^}\\n]*\\}|x..|.)|[^\\\\'\\n])'"),
  jsonc: cLike(DOUBLE), scss: cLike(DOUBLE, SINGLE), less: cLike(DOUBLE, SINGLE),
  php: { comments: [SLASHES, STARS, line("#(?!\\[)")], texts: [DOUBLE, SINGLE] },
  css: { comments: [STARS], texts: [DOUBLE, SINGLE] },
  python: { comments: [HASH], texts: [...long3, DOUBLE, SINGLE] },
  toml: { comments: [HASH], texts: [...long3, DOUBLE, SINGLE] },
  ruby: { comments: [HASH], texts: [DOUBLE, SINGLE] }, r: { comments: [HASH], texts: [DOUBLE, SINGLE] },
  shellscript: shell, yaml: shell, dockerfile: shell, makefile: shell,
  powershell: { comments: [block("<#", "#>"), LONE_HASH], texts: [plain('"'), plain("'")] },
  html: { comments: [ARROWS] }, xml: { comments: [ARROWS] }, markdown: { comments: [ARROWS] },
  vue: { comments: [ARROWS, SLASHES, STARS], texts: script.texts }, svelte: { comments: [ARROWS, SLASHES, STARS], texts: script.texts },
  sql: { comments: [line("--"), STARS], texts: [plain('"'), plain("'")] },
  lua: { comments: [block("--\\[\\[", "\\]\\]"), line("--")], texts: [DOUBLE, SINGLE] },
};

const patterns = new Map<string, RegExp>();
function patternOf(languageId: string): RegExp | undefined {
  const syntax = Object.hasOwn(SYNTAX, languageId) ? SYNTAX[languageId] : undefined;
  if (!syntax) return undefined;
  let pattern = patterns.get(languageId);
  if (!pattern) {
    pattern = new RegExp([`(?<comment>${syntax.comments.join("|")})`, ...(syntax.texts ?? [])].join("|"), "gmu");
    patterns.set(languageId, pattern);
  }
  return pattern;
}

const CLOSE = /(?:\*\/|-->|\]\]|#>)$/;
const OPEN = /^(?:\/\*+|\/\/+|<!--|--\[\[|--+|<#|#+)/;

/** Every comment of a file, in order. A language that we don't know has none. */
export function commentsIn(text: string, languageId: string): Comment[] {
  const pattern = patternOf(languageId);
  if (!pattern) return [];
  const found: Comment[] = [];
  for (const match of text.matchAll(pattern)) {
    const comment = match.groups?.comment;
    if (!comment) continue;
    const isBlock = /^(?:\/\*|<|--\[\[)/.test(comment);
    const close = isBlock && CLOSE.exec(comment)?.[0].length || 0;
    const open = Math.min(OPEN.exec(comment)?.[0].length ?? 0, comment.length - close);
    found.push({ start: match.index, end: match.index + comment.length, open, close });
  }
  return found;
}
