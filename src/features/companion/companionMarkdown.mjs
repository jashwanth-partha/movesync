const HEADING_PATTERN = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const LIST_PATTERN = /^ {0,3}([-*+]|\d+[.)])\s+(.*)$/;
const INLINE_PATTERN = /(`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\n]+?\*|_[^_\n]+?_)/g;

function isBlockStart(line) {
  return (
    /^ {0,3}```/.test(line) ||
    HEADING_PATTERN.test(line) ||
    LIST_PATTERN.test(line)
  );
}

export function parseCompanionMarkdown(markdown) {
  const lines = String(markdown ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^ {0,3}```\s*([^\s`]*)?.*$/);
    if (fence) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !/^ {0,3}```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({
        type: "code",
        language: fence[1] || "",
        content: codeLines.join("\n"),
      });
      continue;
    }

    const heading = line.match(HEADING_PATTERN);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length,
        content: heading[2],
      });
      index += 1;
      continue;
    }

    const listItem = line.match(LIST_PATTERN);
    if (listItem) {
      const ordered = /^\d/.test(listItem[1]);
      const items = [];
      const start = ordered ? Number.parseInt(listItem[1], 10) : 1;

      while (index < lines.length) {
        const item = lines[index].match(LIST_PATTERN);
        if (!item || /^\d/.test(item[1]) !== ordered) break;
        items.push(item[2]);
        index += 1;
      }

      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    const paragraphLines = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      (paragraphLines.length === 0 || !isBlockStart(lines[index]))
    ) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    blocks.push({ type: "paragraph", content: paragraphLines.join("\n") });
  }

  return blocks;
}

export function parseCompanionInline(text) {
  return String(text ?? "")
    .split(INLINE_PATTERN)
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith("`") && part.endsWith("`")) {
        return { type: "code", content: part.slice(1, -1) };
      }
      if (
        (part.startsWith("**") && part.endsWith("**")) ||
        (part.startsWith("__") && part.endsWith("__"))
      ) {
        return { type: "strong", content: part.slice(2, -2) };
      }
      if (
        (part.startsWith("*") && part.endsWith("*")) ||
        (part.startsWith("_") && part.endsWith("_"))
      ) {
        return { type: "emphasis", content: part.slice(1, -1) };
      }
      return { type: "text", content: part };
    });
}
