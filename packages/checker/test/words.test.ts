import { expect, test } from "vitest";
import file from "../../../cases/todos.json" with { type: "json" };
import { commentsIn } from "../src/rules/comments.ts";
import { findTodos, type Words } from "../src/rules/words.ts";

test.each(file.cases)("$what", ({ text, language, words, todos }) => {
  const lines = text.split("\n");
  const at = (line: number) => lines.slice(0, line).reduce((sum, l) => sum + l.length + 1, 0);
  const found = findTodos(text, language, words as unknown as Words).map((t) => ({
    word: t.name,
    line: t.line + 1,
    column: t.word[0] - at(t.line),
    shows: text.slice(...t.word),
    marks: text.slice(...t.marks),
    comment: text.slice(...t.comment),
  }));
  expect(found).toEqual(todos);
});

test.each([
  ["javascript", "/** a */ x /**/ y", [[0, 8, 3, 2], [11, 15, 2, 2]]],
  ["java", "a /* never closed\n", [[2, 18, 2, 0]]],
  ["html", "<!-- a --><!---->", [[0, 10, 4, 3], [10, 17, 4, 3]]],
  ["lua", "--[[ a ]] --b", [[0, 9, 4, 2], [10, 13, 2, 0]]],
  ["powershell", "<# a #> #b", [[0, 7, 2, 2], [8, 10, 1, 0]]],
  ["rust", "/// a", [[0, 5, 3, 0]]],
])("the marks of a comment in %s", (language, text, expected) => {
  expect(commentsIn(text, language).map((c) => [c.start, c.end, c.open, c.close])).toEqual(expected);
});

test.each([
  ["powershell", 'cd "C:\\" # TODO'],
  ["sql", "select 'C:\\' -- TODO"],
  ["dart", "var a = '''\n// FIX\n'''; // TODO"],
  ["php", "#[Pure] // TODO"],
  ["go", "a := `\\` // TODO"],
])("what is no comment hides none in %s", (language, text) => {
  expect(findTodos(text, language, { TODO: "yellow", FIX: "blue" }).map((t) => t.name)).toEqual(["TODO"]);
});

test("a file of 1 MB takes less than 200 ms", () => {
  const line = "const a = 'x'; // TODO: read the folder from https://x.test\n";
  const text = line.repeat(Math.ceil(2 ** 20 / line.length));
  findTodos(line, "typescript", { TODO: "yellow" });
  const begin = performance.now();
  expect(findTodos(text, "typescript", { TODO: "yellow", FIX: "blue" }).length).toBeGreaterThan(10_000);
  expect(performance.now() - begin).toBeLessThan(200);
});
