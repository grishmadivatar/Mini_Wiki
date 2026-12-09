import React from 'react';
import './ArticleCard.css';

function renderInline(text) {
  const parts = [];
  let remaining = text;
  let key = 0;
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/;

  while (remaining) {
    const match = pattern.exec(remaining);
    if (!match) {
      parts.push(remaining);
      break;
    }
    if (match.index > 0) {
      parts.push(remaining.slice(0, match.index));
    }
    const token = match[0];
    if (token.startsWith('`')) {
      parts.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('**')) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    remaining = remaining.slice(match.index + token.length);
  }
  return parts;
}

export function MarkdownViewer({ content = '' }) {
  const lines = String(content).split(/\r?\n/);
  const elements = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      elements.push(
        <pre key={key++}>
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      i += 1;
      continue;
    }

    if (line.startsWith('### ')) {
      elements.push(<h3 key={key++}>{renderInline(line.slice(4))}</h3>);
      i += 1;
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(<h2 key={key++}>{renderInline(line.slice(3))}</h2>);
      i += 1;
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(<h1 key={key++}>{renderInline(line.slice(2))}</h1>);
      i += 1;
      continue;
    }

    if (line.startsWith('> ')) {
      elements.push(<blockquote key={key++}>{renderInline(line.slice(2))}</blockquote>);
      i += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(<li key={i}>{renderInline(lines[i].replace(/^[-*]\s+/, ''))}</li>);
        i += 1;
      }
      elements.push(<ul key={key++}>{items}</ul>);
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    elements.push(<p key={key++}>{renderInline(line)}</p>);
    i += 1;
  }

  return <div className="article-markdown">{elements}</div>;
}

export default MarkdownViewer;
