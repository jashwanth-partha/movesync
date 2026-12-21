import {
  parseCompanionInline,
  parseCompanionMarkdown,
} from "../features/companion/companionMarkdown.mjs";

function renderInline(text, keyPrefix) {
  return parseCompanionInline(text).flatMap((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (token.type === "strong") return <strong key={key}>{token.content}</strong>;
    if (token.type === "emphasis") return <em key={key}>{token.content}</em>;
    if (token.type === "code") return <code key={key}>{token.content}</code>;
    return token.content.split("\n").flatMap((line, lineIndex) =>
      lineIndex === 0
        ? [line]
        : [<br key={`${key}-break-${lineIndex}`} />, line],
    );
  });
}

export default function CompanionMarkdown({ text }) {
  const blocks = parseCompanionMarkdown(text);

  return (
    <div className="companion-markdown">
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        if (block.type === "heading") {
          const Heading = `h${Math.min(Math.max(block.level, 2), 6)}`;
          return <Heading key={key}>{renderInline(block.content, key)}</Heading>;
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={key} start={block.ordered ? block.start : undefined}>
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-item-${itemIndex}`}>
                  {renderInline(item, `${key}-item-${itemIndex}`)}
                </li>
              ))}
            </List>
          );
        }
        if (block.type === "code") {
          return (
            <pre key={key}>
              <code>{block.content}</code>
            </pre>
          );
        }
        return <p key={key}>{renderInline(block.content, key)}</p>;
      })}
    </div>
  );
}
