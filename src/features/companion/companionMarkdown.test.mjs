import assert from "node:assert/strict";
import test from "node:test";
import {
  parseCompanionInline,
  parseCompanionMarkdown,
} from "./companionMarkdown.mjs";

test("companion markdown separates paragraphs, headings, lists, and fenced code", () => {
  assert.deepEqual(
    parseCompanionMarkdown(
      "A clear answer.\n\n## Steps\n1. First\n2. Second\n\n```js\nconst value = 2;\n```",
    ),
    [
      { type: "paragraph", content: "A clear answer." },
      { type: "heading", level: 2, content: "Steps" },
      {
        type: "list",
        ordered: true,
        start: 1,
        items: ["First", "Second"],
      },
      {
        type: "code",
        language: "js",
        content: "const value = 2;",
      },
    ],
  );
});

test("companion inline parsing supports emphasis and leaves HTML as text", () => {
  assert.deepEqual(
    parseCompanionInline("**bold** and *italic* with `code` <img onerror=x>"),
    [
      { type: "strong", content: "bold" },
      { type: "text", content: " and " },
      { type: "emphasis", content: "italic" },
      { type: "text", content: " with " },
      { type: "code", content: "code" },
      { type: "text", content: " <img onerror=x>" },
    ],
  );
});

test("companion markdown preserves explicit line breaks and closes unfinished code fences", () => {
  assert.deepEqual(parseCompanionMarkdown("First line\nSecond line"), [
    { type: "paragraph", content: "First line\nSecond line" },
  ]);
  assert.deepEqual(parseCompanionMarkdown("```\nunfinished"), [
    { type: "code", language: "", content: "unfinished" },
  ]);
});
