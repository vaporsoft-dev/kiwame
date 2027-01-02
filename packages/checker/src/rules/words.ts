import { commentsIn } from "./comments.ts";

/** The setting kiwame.todoBadges.words: a word, and its colors. An empty color switches the word off. */
export type Words = Record<string, string>;

/** One word in a comment. All ranges are offsets in the text. */
export interface Todo {
  /** The entry of the settings that it counts as. */
  name: string;
  /** Counted from 0. */
  line: number;
  /** The word, with a colon that follows directly. */
  word: [number, number];
  /** The same, from where its comment starts, if that is on the same line. */
  marks: [number, number];
  /** The part of the comment on this line, without the mark that closes it. */
  comment: [number, number];
}

/** A pattern for all words that are on, and the entry that each one counts as. */
function reader(words: Words): { pattern: RegExp; entry(word: string): string } | undefined {
  const on = Object.keys(words).filter((word) => word && words[word]?.trim());
  const fixme = on.includes("FIX") && !Object.hasOwn(words, "FIXME");
  const all = (fixme ? [...on, "FIXME"] : on).sort((a, b) => b.length - a.length);
  if (!all.length) return undefined;
  const either = all.map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")).join("|");
  return {
    pattern: new RegExp(`(?<![\\p{L}\\p{N}_])(${either})(?![\\p{L}\\p{N}_]):?`, "u"),
    entry: (word) => (fixme && word === "FIXME" ? "FIX" : word),
  };
}

/** The first word of the settings on each line of each comment. */
export function findTodos(text: string, languageId: string, words: Words): Todo[] {
  const read = reader(words);
  if (!read) return [];
  const found: Todo[] = [];
  let line = 0, counted = 0; // line breaks up to `counted`
  const lineAt = (offset: number) => {
    for (let i = text.indexOf("\n", counted); i >= 0 && i < offset; i = text.indexOf("\n", i + 1)) line++;
    counted = offset;
    return line;
  };

  for (const comment of commentsIn(text, languageId)) {
    const end = comment.end - comment.close;
    let from = comment.start + comment.open;
    while (from < end) {
      const lineEnd = text.indexOf("\n", from);
      const to = lineEnd < 0 || lineEnd > end ? end : lineEnd;
      const part = text.slice(from, to);
      const match = read.pattern.exec(part);
      if (match?.[1]) {
        const start = from + match.index, stop = start + match[0].length;
        const begin = from === comment.start + comment.open ? comment.start : start;
        found.push({ name: read.entry(match[1]), line: lineAt(start), word: [start, stop], marks: [begin, stop], comment: [begin, from + part.trimEnd().length] });
      }
      from = to + 1;
    }
  }
  return found;
}
